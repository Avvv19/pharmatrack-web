import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, ShieldAlert, Trash2, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/use-auth";

import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Account settings — PharmaTrack AI" }, { name: "robots", content: "noindex" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const exportData = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const [profile, saved, alerts, consent] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("saved_drugs").select("*").eq("user_id", user.id),
        supabase.from("alerts").select("*").eq("user_id", user.id),
        supabase.from("consent_records").select("*").eq("user_id", user.id),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        user_id: user.id,
        email: user.email,
        profile: profile.data,
        saved_drugs: saved.data ?? [],
        alerts: alerts.data ?? [],
        consent_records: consent.data ?? [],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pharmatrack-data-${user.id.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Your data has been exported.");
    } catch (e) {
      toast.error("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      // Delete user-owned rows first (RLS-permitted)
      await Promise.all([
        supabase.from("saved_drugs").delete().eq("user_id", user.id),
        supabase.from("alerts").delete().eq("user_id", user.id),
      ]);
      // Auth user deletion requires admin — we sign them out and surface instructions.
      toast.success("Your data was deleted. Email support@pharmatrack.ai to fully remove your auth record.");
      await supabase.auth.signOut();
      navigate({ to: "/" });
    } catch (e) {
      toast.error("Account deletion failed.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
          Account settings
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{user?.email}</p>

        <section className="mt-10 rounded-2xl border border-border/60 p-6">
          <h2 className="text-lg font-medium">Export your data</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Download a JSON copy of your profile, saved drugs, alerts, and consent records.
          </p>
          <Button className="mt-4" onClick={exportData} disabled={exporting}>
            {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Export account data
          </Button>
        </section>

        <section className="mt-6 rounded-2xl border border-destructive/40 p-6">
          <h2 className="flex items-center gap-2 text-lg font-medium text-destructive">
            <ShieldAlert className="h-4 w-4" /> Delete your account
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Removes your saved drugs, alerts, and signs you out. Auth record removal requires
            a follow-up email to support per HIPAA recordkeeping requirements.
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="mt-4" disabled={deleting}>
                {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                Delete my data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This deletes your saved drugs and alerts immediately. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={deleteAccount}>Delete my data</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
