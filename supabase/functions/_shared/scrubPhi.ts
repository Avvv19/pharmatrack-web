// Deno-side mirror of src/lib/scrub-phi.ts for use in edge functions.
// Keep these two files behaviourally identical.

const PHI_KEY_REGEX =
  /^(email|phone|dob|ssn|mrn|address|first_?name|last_?name|full_?name|zip|date_of_birth|date_of_service|patient_id|member_id|rx_number|prescription_number|insurance_id)$/i;
const SSN_REGEX = /\b\d{3}-\d{2}-\d{4}\b/g;
const PHONE_REGEX = /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const CREDIT_CARD_REGEX = /\b(?:\d[ -]*?){13,19}\b/g;
const REDACTED = "[REDACTED]";

function scrubString(v: string): string {
  return v
    .replace(SSN_REGEX, REDACTED)
    .replace(CREDIT_CARD_REGEX, (m) => (m.replace(/\D/g, "").length >= 13 ? REDACTED : m))
    .replace(PHONE_REGEX, REDACTED)
    .replace(EMAIL_REGEX, REDACTED);
}

// deno-lint-ignore no-explicit-any
export function scrubPhi(input: any, seen: WeakSet<object> = new WeakSet()): any {
  if (input == null) return input;
  const t = typeof input;
  if (t === "string") return scrubString(input);
  if (t !== "object") return input;
  if (seen.has(input)) return input;
  seen.add(input);
  if (Array.isArray(input)) return input.map((v) => scrubPhi(v, seen));
  // deno-lint-ignore no-explicit-any
  const out: any = {};
  for (const [k, v] of Object.entries(input)) {
    out[k] = PHI_KEY_REGEX.test(k) ? REDACTED : scrubPhi(v, seen);
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
