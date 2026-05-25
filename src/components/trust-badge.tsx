import { ShieldCheck } from "lucide-react";
import { getTrustTier } from "@/lib/trust";

export function TrustBadge({ score }: { score: number | null | undefined }) {
  const tier = getTrustTier(score);
  if (!tier) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tier.classes}`}
    >
      <ShieldCheck className="h-3 w-3" />
      {tier.label}
      <span className="font-mono opacity-60">· {Number(score).toFixed(2)}</span>
    </span>
  );
}
