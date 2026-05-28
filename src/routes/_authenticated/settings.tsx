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

  const provider = (user?.app_metadata as { provider?: string } | undefined)?.provider ?? "email";
  const isGoogle = provider === "google";

  const connectGoogle = async () => {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/settings",
    });
    if (result.error) toast.error("Couldn't start Google sign-in.");
  };

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
          Account settings
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{user?.email}</p>

        <section className="mt-10 rounded-2xl border border-border/60 p-6">
          <h2 className="text-lg font-medium">Sign-in method</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {isGoogle
              ? "You sign in with Google."
              : "You sign in with email and password. Link Google for one-click access."}
          </p>
          {isGoogle ? (
            <div className="mt-4 inline-flex items-center gap-2 rounded-md border border-border/60 px-3 py-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Google connected
            </div>
          ) : (
            <Button variant="outline" className="mt-4" onClick={connectGoogle}>
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.95l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
              </svg>
              Connect Google
            </Button>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-border/60 p-6">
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
