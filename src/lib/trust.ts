/**
 * Map a numeric trust score (0..1) to a display badge.
 * Scores below 0.3 are suppressed by callers (return null).
 */
export type TrustTier = {
  label: string;
  tone: "success" | "accent" | "warning";
  classes: string;
};

export function getTrustTier(score: number | null | undefined): TrustTier | null {
  const s = typeof score === "number" ? score : 0;
  if (s < 0.3) return null;
  if (s >= 0.8) {
    return {
      label: "Highly Trusted",
      tone: "success",
      classes: "bg-success/10 text-success border-success/20",
    };
  }
  if (s >= 0.6) {
    return {
      label: "Verified",
      tone: "accent",
      classes: "bg-accent/10 text-accent border-accent/20",
    };
  }
  return {
    label: "Verify Before Use",
    tone: "warning",
    classes: "bg-warning/10 text-warning border-warning/20",
  };
}

export function formatPrice(value: number | null | undefined): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
