import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, BellOff, Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

/**
 * Inline save-drug + price-alert controls. Both write paths go through
 * Supabase with RLS scoped to auth.uid().
 */
export function SaveAlertActions({
  drugId,
  suggestedThreshold,
}: {
  drugId: string;
  suggestedThreshold?: number | null;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [alertOpen, setAlertOpen] = useState(false);
  const [threshold, setThreshold] = useState<string>(
    suggestedThreshold ? String(Math.floor(suggestedThreshold)) : "",
  );

  // Existing save row (if any)
  const { data: saved } = useQuery({
    queryKey: ["saved-drug", user?.id, drugId],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("saved_drugs")
        .select("id")
        .eq("user_id", user.id)
        .eq("drug_id", drugId)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // Existing active alert (if any)
  const { data: existingAlert } = useQuery({
    queryKey: ["alert", user?.id, drugId],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("alerts")
        .select("id, threshold_price, is_active")
        .eq("user_id", user.id)
        .eq("drug_id", drugId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const requireAuth = () => {
    if (!user) {
      toast("Sign in to save drugs and alerts", {
        action: { label: "Sign in", onClick: () => navigate({ to: "/auth" }) },
      });
      return false;
    }
    return true;
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("auth");
      if (saved) {
        const { error } = await supabase.from("saved_drugs").delete().eq("id", saved.id);
        if (error) throw error;
        return { action: "removed" as const };
      }
      const { error } = await supabase
        .from("saved_drugs")
        .insert({ user_id: user.id, drug_id: drugId });
      if (error) throw error;
      return { action: "saved" as const };
    },
    onSuccess: (res) => {
      toast.success(res.action === "saved" ? "Drug saved" : "Removed from saved");
      qc.invalidateQueries({ queryKey: ["saved-drug"] });
      qc.invalidateQueries({ queryKey: ["saved-drugs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alertMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("auth");
      const value = parseFloat(threshold);
      if (!Number.isFinite(value) || value <= 0) throw new Error("Enter a valid price");
      if (existingAlert) {
        const { error } = await supabase
          .from("alerts")
          .update({ threshold_price: value, is_active: true })
          .eq("id", existingAlert.id);
        if (error) throw error;
        return "updated";
      }
      const { error } = await supabase.from("alerts").insert({
        user_id: user.id,
        drug_id: drugId,
        threshold_price: value,
        alert_type: "price_drop",
        channel: "email",
        is_active: true,
      });
      if (error) throw error;
      return "created";
    },
    onSuccess: (action) => {
      toast.success(action === "created" ? "Alert created" : "Alert updated", {
        description: `We'll notify you when the price drops below $${threshold}.`,
      });
      setAlertOpen(false);
      qc.invalidateQueries({ queryKey: ["alert"] });
      qc.invalidateQueries({ queryKey: ["alerts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleAlertActive = useMutation({
    mutationFn: async () => {
      if (!existingAlert) return;
      const { error } = await supabase
        .from("alerts")
        .update({ is_active: !existingAlert.is_active })
        .eq("id", existingAlert.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Alert updated");
      qc.invalidateQueries({ queryKey: ["alert"] });
      qc.invalidateQueries({ queryKey: ["alerts"] });
    },
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => requireAuth() && saveMutation.mutate()}
        disabled={saveMutation.isPending}
        className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
          saved
            ? "border-accent/40 bg-accent/10 text-accent"
            : "border-border bg-card text-foreground hover:bg-secondary"
        }`}
      >
        {saveMutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : saved ? (
          <BookmarkCheck className="h-4 w-4" />
        ) : (
          <Bookmark className="h-4 w-4" />
        )}
        {saved ? "Saved" : "Save drug"}
      </button>

      {alertOpen ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (requireAuth()) alertMutation.mutate();
          }}
          className="inline-flex h-10 items-center gap-1 rounded-full border border-border bg-card pl-3 pr-1"
        >
          <span className="text-xs text-muted-foreground">Notify under</span>
          <span className="text-sm text-foreground">$</span>
          <input
            autoFocus
            type="number"
            min="0"
            step="0.01"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="h-8 w-20 bg-transparent font-mono text-sm tabular-nums outline-none"
            placeholder="0.00"
          />
          <button
            type="submit"
            disabled={alertMutation.isPending}
            className="inline-flex h-8 items-center rounded-full bg-foreground px-3 text-xs font-medium text-background"
          >
            {alertMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Set"}
          </button>
          <button
            type="button"
            onClick={() => setAlertOpen(false)}
            className="px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (!requireAuth()) return;
            setAlertOpen(true);
          }}
          className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
            existingAlert?.is_active
              ? "border-accent/40 bg-accent/10 text-accent"
              : "border-border bg-card text-foreground hover:bg-secondary"
          }`}
        >
          <Bell className="h-4 w-4" />
          {existingAlert?.is_active
            ? `Alert · $${Number(existingAlert.threshold_price).toFixed(2)}`
            : "Set price alert"}
        </button>
      )}

      {existingAlert && !alertOpen && (
        <button
          type="button"
          onClick={() => toggleAlertActive.mutate()}
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
          title={existingAlert.is_active ? "Pause alert" : "Resume alert"}
        >
          {existingAlert.is_active ? (
            <>
              <BellOff className="h-3.5 w-3.5" />
              Pause
            </>
          ) : (
            <>
              <Bell className="h-3.5 w-3.5" />
              Resume
            </>
          )}
        </button>
      )}
    </div>
  );
}
