import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set new password — PharmaTrack AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Supabase parses the recovery token from the URL hash automatically and
    // emits PASSWORD_RECOVERY. We just need to wait for a session.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated");
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-sm">
        <Logo />
        <h1
          className="mt-10 text-3xl font-medium tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Set a new password
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {ready
            ? "Choose a strong password — at least 8 characters."
            : "Verifying your reset link..."}
        </p>

        <form onSubmit={submit} className="mt-8 space-y-3">
          <div>
            <label className="text-xs font-medium">New password</label>
            <input
              type="password"
              required
              minLength={8}
              disabled={!ready}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-accent disabled:opacity-50"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Confirm password</label>
            <input
              type="password"
              required
              minLength={8}
              disabled={!ready}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-accent disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !ready}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}
