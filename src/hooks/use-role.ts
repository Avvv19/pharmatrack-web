import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./use-auth";

export type AppRole =
  | "patient"
  | "pharmacy_admin"
  | "enterprise"
  | "system_admin"
  | "compliance_officer";

export function useRoles() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["roles", user?.id],
    queryFn: async (): Promise<AppRole[]> => {
      if (!user) return [];
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      return ((data ?? []).map((r) => r.role) as AppRole[]) ?? [];
    },
    enabled: !!user,
  });
  const roles = query.data ?? [];
  return {
    roles,
    loading: query.isLoading,
    has: (r: AppRole) => roles.includes(r),
    isAdmin: roles.includes("system_admin"),
    refetch: query.refetch,
  };
}
