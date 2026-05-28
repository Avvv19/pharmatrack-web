// axiomLogger — batched, PHI-scrubbed structured logging for edge functions.
//
// Ingests to https://api.axiom.co/v1/datasets/{dataset}/ingest
// Batches up to 10 events or flushes every 5s, whichever first.
// Failures are swallowed: logging must NEVER block a user request.
//
// Usage:
//   import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";
//   logEvent({ function_name: "explain-price-difference", status: "success", duration_ms: 123 });
//   ctx.waitUntil?.(flushLogs()); // optional — happens automatically on the timer

import { scrubPhi } from "./scrubPhi.ts";

const AXIOM_TOKEN = Deno.env.get("AXIOM_TOKEN") ?? "";
const AXIOM_DATASET = Deno.env.get("AXIOM_DATASET") ?? "";
const ENABLED = !!(AXIOM_TOKEN && AXIOM_DATASET);
const ENDPOINT = ENABLED
  ? `https://api.axiom.co/v1/datasets/${encodeURIComponent(AXIOM_DATASET)}/ingest`
  : "";

const MAX_BATCH = 10;
const FLUSH_MS = 5000;

export type LogEvent = {
  function_name: string;
  status: "success" | "error" | "rate_limited" | "info" | "warn";
  duration_ms?: number;
  user_id_hash?: string;
  request_id?: string;
  error_message?: string;
  // deno-lint-ignore no-explicit-any
  [k: string]: any;
};

let buffer: Record<string, unknown>[] = [];
let timer: number | null = null;

function scheduleFlush() {
  if (timer != null) return;
  timer = setTimeout(() => {
    timer = null;
    void flushLogs();
  }, FLUSH_MS) as unknown as number;
}

export function logEvent(ev: LogEvent): void {
  if (!ENABLED) return;
  const safe = scrubPhi({ _time: new Date().toISOString(), ...ev });
  buffer.push(safe);
  if (buffer.length >= MAX_BATCH) {
    void flushLogs();
  } else {
    scheduleFlush();
  }
}

export async function flushLogs(): Promise<void> {
  if (!ENABLED || buffer.length === 0) return;
  const toSend = buffer;
  buffer = [];
  if (timer != null) {
    clearTimeout(timer);
    timer = null;
  }
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AXIOM_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(toSend),
    });
    if (!res.ok) {
      console.error(`axiom ingest non-200: ${res.status}`);
    }
  } catch (e) {
    console.error("axiom ingest threw", e);
  }
}
