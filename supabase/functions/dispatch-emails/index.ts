// Dispatcher: drains pending rows from public.email_outbox and sends via Resend.
//
// Implemented hardening measures (not a production-readiness claim):
//   - Daily send cap (configurable via system_config.daily_email_cap):
//       * Hard cap defaults to 90 (10-row buffer under Resend free tier 100/day).
//       * Warning fires once/day when sent_today >= warning_threshold (default 75).
//       * Cap-reached fires once/day when sent_today >= limit. Both leave an
//         audit row in email_outbox (status='failed', template='admin_alert').
//       * Partial-batch slicing: never pull more rows than (cap - sent_today).
//   - BATCH_SIZE 20 per invocation (under Resend free-tier ~2 req/s ceiling).
//   - SEND_DELAY_MS 600ms between Resend calls (~1.6 req/s sustained).
//   - DEADLINE_MS 25s per invocation: stop pulling new rows once exceeded;
//     remaining work picks up on the next 5-minute cron tick.
//   - MAX_ATTEMPTS 3: after the 3rd failure, mark status='failed' permanently
//     (no more retries) with last_error captured for review.
//   - Structured JSON logging per send for observability.
//
// TODO: Swap FROM to "PharmaTrack Alerts <alerts@pharmatrack.com>" once a custom domain is verified.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const FROM = "PharmaTrack Alerts <onboarding@resend.dev>";
const BATCH_SIZE = 20;
const SEND_DELAY_MS = 600;
const DEADLINE_MS = 25_000;
const MAX_ATTEMPTS = 3;

// Fallbacks if system_config is missing/unreadable.
const DEFAULT_DAILY_CAP = 90;
const DEFAULT_WARNING_THRESHOLD = 75;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type OutboxRow = {
  id: string;
  to_email: string;
  to_name: string | null;
  template: string;
  payload: Record<string, unknown>;
  attempts: number;
};

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(n: unknown): string {
  const v = typeof n === "number" ? n : parseFloat(String(n));
  if (!Number.isFinite(v)) return "—";
  return v.toFixed(2);
}

function renderPriceDrop(p: Record<string, unknown>): { subject: string; html: string } {
  const drug = escapeHtml(String(p.drug_name ?? "your drug"));
  const price = formatPrice(p.price);
  const threshold = formatPrice(p.threshold);
  const pharmacy = escapeHtml(String(p.pharmacy ?? "a pharmacy"));
  const zip = escapeHtml(String(p.zip ?? ""));
  const compareUrl = escapeHtml(String(p.compare_url ?? "#"));

  const subject = `Price drop: ${String(p.drug_name ?? "your drug")} is now $${price}`;

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#FAFAF7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAFAF7;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #E2E8F0;border-radius:12px;padding:40px;">
        <tr><td>
          <div style="color:#059669;font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;">PRICE DROP ALERT</div>
          <h1 style="font-size:28px;color:#0F172A;line-height:1.2;margin:16px 0 12px 0;font-weight:600;">${drug}</h1>
          <p style="font-size:18px;color:#475569;line-height:1.5;margin:0 0 20px 0;">
            Now <strong style="color:#059669">$${price}</strong> at ${pharmacy} (ZIP ${zip})
          </p>
          <p style="font-size:14px;color:#64748B;line-height:1.5;margin:0 0 28px 0;">
            You set an alert for $${threshold} or below. This price was verified within the last 24 hours.
          </p>
          <a href="${compareUrl}" style="display:inline-block;background:#1E3A8A;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:14px 24px;border-radius:8px;">See all prices</a>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:32px 0 20px 0;">
          <p style="font-size:12px;color:#94A3B8;line-height:1.5;margin:0;">
            You're receiving this because you set a price alert on PharmaTrack.
            <br><a href="https://id-preview--c715768d-18a5-4bc4-b4e7-2249d01d0dae.lovable.app/dashboard" style="color:#94A3B8;text-decoration:underline;">Manage alerts</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  return { subject, html };
}

function render(template: string, payload: Record<string, unknown>) {
  switch (template) {
    case "price_drop":
      return renderPriceDrop(payload);
    default:
      throw new Error(`Unknown template: ${template}`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// Insert a once-per-day admin sentinel row. Uses a check-then-insert
// pattern keyed on (template='admin_alert', last_error=<event>, created_at >= CURRENT_DATE).
// Returns true if a new sentinel was inserted (i.e. this is the first
// occurrence today), false if one already exists.
async function logDailySentinelOnce(
  supabase: ReturnType<typeof createClient>,
  event: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  const todayUtc = new Date().toISOString().slice(0, 10) + "T00:00:00.000Z";

  const { data: existing, error: selErr } = await supabase
    .from("email_outbox")
    .select("id")
    .eq("template", "admin_alert")
    .eq("last_error", event)
    .gte("created_at", todayUtc)
    .limit(1);

  if (selErr) {
    console.log(JSON.stringify({ event: "sentinel_select_error", which: event, error: selErr.message }));
    return false;
  }
  if (existing && existing.length > 0) return false;

  const { error: insErr } = await supabase.from("email_outbox").insert({
    to_email: "admin@pharmatrack.local",
    template: "admin_alert",
    payload,
    status: "failed",
    last_error: event,
    attempts: 99,
  });

  if (insErr) {
    console.log(JSON.stringify({ event: "sentinel_insert_error", which: event, error: insErr.message }));
    return false;
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const startedAt = Date.now();
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

  // Auth gate: only callers presenting the service-role key (cron / ops) may
  // trigger a dispatch run. This function is verify_jwt=false so cron can hit
  // it without a user session — we enforce auth via a shared-secret header.
  const provided =
    req.headers.get("x-dispatch-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!provided || provided !== SERVICE_KEY) {
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  // -----------------------------------------------------------------
  // Daily-cap guard. Runs BEFORE pulling pending rows.
  // -----------------------------------------------------------------
  let dailyCap = DEFAULT_DAILY_CAP;
  let warningThreshold = DEFAULT_WARNING_THRESHOLD;

  const { data: cfgRow, error: cfgErr } = await supabase
    .from("system_config")
    .select("value")
    .eq("key", "daily_email_cap")
    .maybeSingle();

  if (cfgErr) {
    console.log(JSON.stringify({ event: "system_config_read_error", error: cfgErr.message }));
  } else if (cfgRow?.value) {
    const v = cfgRow.value as { limit?: number; warning_threshold?: number };
    if (typeof v.limit === "number" && v.limit > 0) dailyCap = v.limit;
    if (typeof v.warning_threshold === "number" && v.warning_threshold > 0) {
      warningThreshold = v.warning_threshold;
    }
  }

  const todayUtc = new Date().toISOString().slice(0, 10) + "T00:00:00.000Z";
  const { count: sentToday, error: countErr } = await supabase
    .from("email_outbox")
    .select("*", { count: "exact", head: true })
    .eq("status", "sent")
    .gte("sent_at", todayUtc);

  if (countErr) {
    console.log(JSON.stringify({ event: "sent_count_error", error: countErr.message }));
    return new Response(JSON.stringify({ error: countErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const alreadySent = sentToday ?? 0;

  // Cap reached -> log once, leave audit row, return early.
  if (alreadySent >= dailyCap) {
    console.log(JSON.stringify({
      event: "daily_cap_reached",
      sent_today: alreadySent,
      cap: dailyCap,
      timestamp: new Date().toISOString(),
    }));

    await logDailySentinelOnce(supabase, "daily_cap_reached", {
      event: "daily_cap_reached",
      sent_today: alreadySent,
      cap: dailyCap,
      ts: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({
        processed: 0,
        reason: "daily_cap_reached",
        sent_today: alreadySent,
        cap: dailyCap,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  // Warning threshold crossed -> log once, leave audit row, continue.
  if (alreadySent >= warningThreshold) {
    const inserted = await logDailySentinelOnce(supabase, "daily_cap_warning", {
      event: "daily_cap_warning",
      sent_today: alreadySent,
      cap: dailyCap,
      warning_threshold: warningThreshold,
      percentage: Math.round((alreadySent / dailyCap) * 100),
      ts: new Date().toISOString(),
    });
    if (inserted) {
      console.log(JSON.stringify({
        event: "daily_cap_warning",
        sent_today: alreadySent,
        cap: dailyCap,
        percentage: Math.round((alreadySent / dailyCap) * 100),
      }));
    }
  }

  // Slice batch so we never overshoot the cap.
  const remainingBudget = dailyCap - alreadySent;
  const effectiveBatch = Math.max(0, Math.min(BATCH_SIZE, remainingBudget));

  if (effectiveBatch === 0) {
    return new Response(
      JSON.stringify({ processed: 0, reason: "no_budget", sent_today: alreadySent, cap: dailyCap }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  const { data: rows, error: selErr } = await supabase
    .from("email_outbox")
    .select("id, to_email, to_name, template, payload, attempts")
    .eq("status", "pending")
    .lt("attempts", MAX_ATTEMPTS)
    .order("created_at", { ascending: true })
    .limit(effectiveBatch);

  if (selErr) {
    console.log(JSON.stringify({ event: "select_error", error: selErr.message }));
    return new Response(JSON.stringify({ error: selErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const results: Array<{ id: string; status: string; resend_id?: string; error?: string }> = [];
  let deadlineHit = false;

  for (const row of (rows ?? []) as OutboxRow[]) {
    if (Date.now() - startedAt > DEADLINE_MS) {
      deadlineHit = true;
      console.log(JSON.stringify({ event: "deadline_reached", processed: results.length }));
      break;
    }

    const newAttempts = row.attempts + 1;
    const sendStartedAt = Date.now();

    await supabase
      .from("email_outbox")
      .update({ status: "sending", attempts: newAttempts })
      .eq("id", row.id);

    try {
      const { subject, html } = render(row.template, row.payload);

      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          to: [row.to_email],
          subject,
          html,
        }),
      });

      const respText = await resp.text();
      const latencyMs = Date.now() - sendStartedAt;

      if (!resp.ok) {
        // Permanent failure once we've hit MAX_ATTEMPTS, else retry next tick.
        const terminal = newAttempts >= MAX_ATTEMPTS;
        const errMsg = `${resp.status}: ${respText.slice(0, 500)}`;

        await supabase
          .from("email_outbox")
          .update({
            status: terminal ? "failed" : "pending",
            last_error: errMsg,
          })
          .eq("id", row.id);

        console.log(JSON.stringify({
          outbox_id: row.id,
          status: terminal ? "failed_terminal" : "retry",
          attempts: newAttempts,
          error: errMsg,
          latency_ms: latencyMs,
        }));

        results.push({ id: row.id, status: terminal ? "failed" : "retry", error: errMsg });
      } else {
        let resendId: string | undefined;
        try {
          resendId = JSON.parse(respText).id;
        } catch {
          // ignore
        }

        await supabase
          .from("email_outbox")
          .update({
            status: "sent",
            sent_at: new Date().toISOString(),
            resend_id: resendId ?? null,
            last_error: null,
          })
          .eq("id", row.id);

        console.log(JSON.stringify({
          outbox_id: row.id,
          status: "sent",
          resend_id: resendId ?? null,
          latency_ms: latencyMs,
        }));

        results.push({ id: row.id, status: "sent", resend_id: resendId });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const terminal = newAttempts >= MAX_ATTEMPTS;

      await supabase
        .from("email_outbox")
        .update({
          status: terminal ? "failed" : "pending",
          last_error: msg.slice(0, 500),
        })
        .eq("id", row.id);

      console.log(JSON.stringify({
        outbox_id: row.id,
        status: terminal ? "failed_terminal" : "error",
        attempts: newAttempts,
        error: msg,
        latency_ms: Date.now() - sendStartedAt,
      }));

      results.push({ id: row.id, status: terminal ? "failed" : "error", error: msg });
    }

    // Rate-limit pacing: stay safely under Resend's free-tier ~2 req/s.
    await sleep(SEND_DELAY_MS);
  }

  return new Response(
    JSON.stringify({
      processed: results.length,
      deadline_hit: deadlineHit,
      sent_today_before: alreadySent,
      cap: dailyCap,
      warning_threshold: warningThreshold,
      effective_batch: effectiveBatch,
      duration_ms: Date.now() - startedAt,
      results,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});
