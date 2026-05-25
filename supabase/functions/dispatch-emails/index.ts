// Dispatcher: drains pending rows from public.email_outbox and sends via Resend.
// TODO: Swap FROM to "PharmaTrack Alerts <alerts@pharmatrack.com>" once a custom domain is verified.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// TODO: Swap FROM to "PharmaTrack Alerts <alerts@pharmatrack.com>" once a custom domain is verified.
const FROM = "PharmaTrack Alerts <onboarding@resend.dev>";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  // Pull pending rows (attempts < 3)
  const { data: rows, error: selErr } = await supabase
    .from("email_outbox")
    .select("id, to_email, to_name, template, payload, attempts")
    .eq("status", "pending")
    .lt("attempts", 3)
    .order("created_at", { ascending: true })
    .limit(50);

  if (selErr) {
    return new Response(JSON.stringify({ error: selErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const results: Array<{ id: string; status: string; resend_id?: string; error?: string }> = [];

  for (const row of (rows ?? []) as OutboxRow[]) {
    // Mark as sending + increment attempts
    await supabase
      .from("email_outbox")
      .update({ status: "sending", attempts: row.attempts + 1 })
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
          // TODO: Swap FROM to "PharmaTrack Alerts <alerts@pharmatrack.com>" once a custom domain is verified.
          from: FROM,
          to: [row.to_email],
          subject,
          html,
        }),
      });

      const respText = await resp.text();

      if (!resp.ok) {
        await supabase
          .from("email_outbox")
          .update({
            status: "pending",
            last_error: `${resp.status}: ${respText.slice(0, 500)}`,
          })
          .eq("id", row.id);
        results.push({ id: row.id, status: "retry", error: `${resp.status}` });
        continue;
      }

      let resendId: string | undefined;
      try {
        const j = JSON.parse(respText);
        resendId = j.id;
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

      console.log(`[dispatch-emails] sent ${row.id} -> ${row.to_email} (resend_id=${resendId})`);
      results.push({ id: row.id, status: "sent", resend_id: resendId });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabase
        .from("email_outbox")
        .update({ status: "pending", last_error: msg.slice(0, 500) })
        .eq("id", row.id);
      results.push({ id: row.id, status: "error", error: msg });
    }
  }

  return new Response(JSON.stringify({ processed: results.length, results }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
