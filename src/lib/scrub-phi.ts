/**
 * scrubPhi — recursive PHI/PII redactor.
 *
 * Used in every logging path (Sentry beforeSend, PostHog sanitize_properties,
 * Axiom payloads, console logs in production). The contract: nothing that
 * passes through this function may contain identifiable patient information,
 * even if a future caller forgets to filter their input.
 *
 * Coverage:
 *   - Keys whose name matches a PHI pattern → value replaced with '[REDACTED]'.
 *   - String values matching SSN / phone / email patterns → redacted inline.
 *   - Arrays + nested objects traversed recursively.
 *   - Cycle-safe via a WeakSet of seen objects.
 *
 * Performance: this is called on every log event. Keep regex set small and
 * pre-compiled at module scope.
 */

const PHI_KEY_REGEX =
  /^(email|phone|dob|ssn|mrn|address|first_?name|last_?name|full_?name|zip|date_of_birth|date_of_service|patient_id|member_id|rx_number|prescription_number|insurance_id)$/i;

const SSN_REGEX = /\b\d{3}-\d{2}-\d{4}\b/g;
const PHONE_REGEX =
  /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const CREDIT_CARD_REGEX = /\b(?:\d[ -]*?){13,19}\b/g;

const REDACTED = "[REDACTED]";

function scrubString(value: string): string {
  return value
    .replace(SSN_REGEX, REDACTED)
    .replace(CREDIT_CARD_REGEX, (m) => (m.replace(/\D/g, "").length >= 13 ? REDACTED : m))
    .replace(PHONE_REGEX, REDACTED)
    .replace(EMAIL_REGEX, REDACTED);
}

export function scrubPhi<T = unknown>(input: T, seen: WeakSet<object> = new WeakSet()): T {
  if (input == null) return input;
  const t = typeof input;
  if (t === "string") return scrubString(input as unknown as string) as unknown as T;
  if (t !== "object") return input;

  const obj = input as unknown as object;
  if (seen.has(obj)) return input;
  seen.add(obj);

  if (Array.isArray(input)) {
    return (input as unknown[]).map((v) => scrubPhi(v, seen)) as unknown as T;
  }

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (PHI_KEY_REGEX.test(key)) {
      out[key] = REDACTED;
      continue;
    }
    out[key] = scrubPhi(value, seen);
  }
  return out as unknown as T;
}

/** Quick boolean: does this string contain PHI patterns? */
export function looksLikePhi(value: string): boolean {
  return (
    SSN_REGEX.test(value) ||
    EMAIL_REGEX.test(value) ||
    PHONE_REGEX.test(value)
  );
}

/** SHA-256 hex digest (browser + edge). For user_id_hash in logs. */
export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
