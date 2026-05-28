import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/trust";

type Alt = {
  drug_id: string;
  name: string;
  generic_name: string;
  strength: string | null;
  is_generic: boolean;
  reason: string;
  lowest_cash_price: number | null;
};

/**
 * AlternativesPanel — calls find-alternatives edge function for a given drug
 * and renders up to 5 therapeutic / generic alternatives. Includes the
 * required educational-info-only disclaimer at the bottom.
 */
export function AlternativesPanel({ drugId }: { drugId: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["alternatives", drugId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("find-alternatives", {
        body: { drug_id: drugId },
      });
      if (error) throw error;
      return data as { alternatives: Alt[]; disclaimer: string; cached?: boolean };
    },
    staleTime: 1000 * 60 * 60, // 1h
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Finding alternatives…
        </div>
      </div>
    );
  }

  if (error || !data?.alternatives?.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">
          No alternative medications found in our database.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="h-4 w-4 text-accent" />
        <h3 className="text-sm font-medium uppercase tracking-wider">
          Potential alternatives
        </h3>
      </div>

      <div className="space-y-2">
        {data.alternatives.map((alt, i) => (
          <motion.div
            key={alt.drug_id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: i * 0.04 }}
          >
            <Link
              to="/drug/$id"
              params={{ id: alt.drug_id }}
              className="group flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-background p-4 transition-colors hover:border-accent/40"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium">{alt.name}</span>
                  {alt.is_generic && (
                    <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-accent">
                      Generic
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{alt.reason}</p>
              </div>
              <div className="text-right">
                {alt.lowest_cash_price != null && (
                  <div className="font-mono text-sm tabular-nums">
                    from {formatPrice(alt.lowest_cash_price)}
                  </div>
                )}
                <ArrowRight className="ml-auto mt-1 h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          </motion.div>
        ))}
      </div>

      <p className="mt-4 border-t border-border/60 pt-3 text-[11px] leading-relaxed text-muted-foreground">
        {data.disclaimer}
      </p>
    </div>
  );
}
