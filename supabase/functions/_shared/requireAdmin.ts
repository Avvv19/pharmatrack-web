// Shared auth helper: verify the caller is an authenticated system_admin.
// Used by privileged edge functions that perform service-role writes.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

export async function requireSystemAdmin(req: Request): Promise<Response | null> {
  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return new Response("Unauthorized", { status: 401 });
  }
  const sb = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userRes, error: userErr } = await sb.auth.getUser();
  if (userErr || !userRes?.user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { data: roleRow } = await sb
    .from("user_roles")
    .select("role")
    .eq("user_id", userRes.user.id)
    .eq("role", "system_admin")
    .maybeSingle();
  if (!roleRow) {
    return new Response("Forbidden", { status: 403 });
  }
  return null;
}
