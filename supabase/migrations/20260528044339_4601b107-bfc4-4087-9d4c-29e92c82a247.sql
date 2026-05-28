-- =========================================================================
-- ISSUE 4 (CRITICAL): user_roles privilege escalation
-- =========================================================================
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM authenticated, anon, PUBLIC;

CREATE POLICY user_roles_no_insert ON public.user_roles AS RESTRICTIVE
  FOR INSERT TO authenticated, anon WITH CHECK (false);
CREATE POLICY user_roles_no_update ON public.user_roles AS RESTRICTIVE
  FOR UPDATE TO authenticated, anon USING (false);
CREATE POLICY user_roles_no_delete ON public.user_roles AS RESTRICTIVE
  FOR DELETE TO authenticated, anon USING (false);

-- Promote has_role to SECURITY DEFINER so role checks cannot be bypassed
-- via user_roles RLS manipulation by the calling user.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- Audit every role change via existing governance trigger
DROP TRIGGER IF EXISTS audit_user_roles ON public.user_roles;
CREATE TRIGGER audit_user_roles
  AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_change();

-- =========================================================================
-- ISSUE 1: email_outbox — admin-only SELECT, no writes from clients
-- =========================================================================
DROP POLICY IF EXISTS email_outbox_admin_select ON public.email_outbox;
CREATE POLICY email_outbox_admin_select ON public.email_outbox
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'::app_role));
REVOKE INSERT, UPDATE, DELETE ON public.email_outbox FROM authenticated, anon, PUBLIC;

-- =========================================================================
-- ISSUE 2: organizations — restrict billing/tax to admin only
-- (org_owner / org_admin roles do not exist yet; using system_admin
--  as the only safe reader until a sanitized member view is built)
-- =========================================================================
DROP POLICY IF EXISTS organizations_select_member ON public.organizations;
CREATE POLICY organizations_select_admin ON public.organizations
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'::app_role));

-- =========================================================================
-- ISSUE 3: suspicious_activity — service-role-only writes, immutable
-- =========================================================================
REVOKE INSERT, UPDATE, DELETE ON public.suspicious_activity FROM authenticated, anon, PUBLIC;
CREATE POLICY susp_no_client_insert ON public.suspicious_activity AS RESTRICTIVE
  FOR INSERT TO authenticated, anon WITH CHECK (false);
CREATE POLICY susp_no_delete ON public.suspicious_activity AS RESTRICTIVE
  FOR DELETE TO authenticated, anon USING (false);

-- =========================================================================
-- ISSUE 5: consent_records — admin/compliance read, immutable for users
-- =========================================================================
CREATE POLICY consent_admin_select ON public.consent_records
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'system_admin'::app_role)
    OR public.has_role(auth.uid(), 'compliance_officer'::app_role)
  );
REVOKE UPDATE, DELETE ON public.consent_records FROM authenticated, anon, PUBLIC;
CREATE POLICY consent_no_update ON public.consent_records AS RESTRICTIVE
  FOR UPDATE TO authenticated, anon USING (false);
CREATE POLICY consent_no_delete ON public.consent_records AS RESTRICTIVE
  FOR DELETE TO authenticated, anon USING (false);

-- =========================================================================
-- ISSUE 6: ingest_status — admin SELECT, service-role writes only
-- =========================================================================
REVOKE INSERT, UPDATE, DELETE ON public.ingest_status FROM authenticated, anon, PUBLIC;

-- =========================================================================
-- ISSUE 7: rate_limits — service-role-only, no client reads at all.
-- check_rate_limit() is SECURITY DEFINER so it still works.
-- =========================================================================
DROP POLICY IF EXISTS rate_limits_admin_read ON public.rate_limits;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.rate_limits FROM authenticated, anon, PUBLIC;

-- =========================================================================
-- ISSUE 8: system_config — authenticated SELECT, service-role writes only
-- =========================================================================
DROP POLICY IF EXISTS system_config_select_admin ON public.system_config;
DROP POLICY IF EXISTS system_config_insert_admin ON public.system_config;
DROP POLICY IF EXISTS system_config_update_admin ON public.system_config;
DROP POLICY IF EXISTS system_config_delete_admin ON public.system_config;
CREATE POLICY system_config_select_authenticated ON public.system_config
  FOR SELECT TO authenticated USING (true);
REVOKE INSERT, UPDATE, DELETE ON public.system_config FROM authenticated, anon, PUBLIC;

-- =========================================================================
-- ISSUE 12 (RLS Policy Always True): contact_sales_anyone_insert
-- Public B2B lead-capture form requires anonymous insert. Keep policy,
-- document intent. No PII read path for anon (admin-read only).
-- =========================================================================
COMMENT ON POLICY contact_sales_anyone_insert ON public.contact_sales IS
  'INTENTIONAL: public B2B lead-capture form. Anonymous visitors must be able to submit. Reads are restricted to system_admin via contact_sales_admin_read.';

-- =========================================================================
-- ISSUES 9 & 10: document intentional SECURITY DEFINER functions
-- =========================================================================
COMMENT ON FUNCTION public.check_rate_limit(text, integer, integer) IS
  'INTENTIONAL anon-callable SECURITY DEFINER. Enforces IP/key-based throttling on public/anonymous endpoints. Self-gates by bucket_key parameter; cannot be abused to read other buckets.';
COMMENT ON FUNCTION public.has_role(uuid, public.app_role) IS
  'INTENTIONAL SECURITY DEFINER. Wraps user_roles read so RLS lockdown on that table cannot be exploited to spoof role membership.';
COMMENT ON FUNCTION public.handle_new_user() IS
  'INTENTIONAL trigger-only SECURITY DEFINER. Bootstraps profile + default patient role on auth.users insert. Not callable directly.';
COMMENT ON FUNCTION public.set_updated_at() IS
  'INTENTIONAL trigger-only SECURITY DEFINER. updated_at maintenance for tables with updated_at column.';
COMMENT ON FUNCTION public.audit_table_change() IS
  'INTENTIONAL trigger-only SECURITY DEFINER. Writes to governance.audit_log on data changes; users do not have direct access to governance schema.';
COMMENT ON FUNCTION public.audit_auth_signup() IS
  'INTENTIONAL trigger-only SECURITY DEFINER. Records signup events in governance.audit_log. Never blocks signup on audit failure.';
COMMENT ON FUNCTION public.check_price_alerts() IS
  'INTENTIONAL SECURITY DEFINER. Called by the (currently paused) hourly cron under service-role; reads alerts/prices/profiles to queue at most one price-drop email per alert per 24h.';
COMMENT ON FUNCTION public.rate_ai_explanation(uuid, text) IS
  'INTENTIONAL SECURITY DEFINER. Lets a signed-in user update user_rating on their own AI explanation row (WHERE user_id=auth.uid()).';
COMMENT ON FUNCTION public.insert_ai_explanation(uuid, uuid, uuid, uuid, numeric, numeric, text, jsonb, text, integer, integer, integer, text) IS
  'INTENTIONAL SECURITY DEFINER. Bridge from edge function to observability.ai_explanations; self-gates with auth.role()=service_role check inside the function body.';
COMMENT ON FUNCTION public.get_ai_explanation_cache(text, timestamptz) IS
  'INTENTIONAL SECURITY DEFINER. Read-through cache lookup against observability.ai_explanations (schema not exposed to PostgREST).';
COMMENT ON FUNCTION public.count_ai_explanations_since(timestamptz, text) IS
  'INTENTIONAL SECURITY DEFINER. Counts cached AI explanations for rate enforcement; reads observability schema not exposed to PostgREST.';
COMMENT ON FUNCTION public.upsert_alternatives_cache(text, uuid, jsonb, timestamptz) IS
  'INTENTIONAL SECURITY DEFINER. Bridge for find-alternatives edge function; self-gates with auth.role()=service_role check.';
COMMENT ON FUNCTION public.get_alternatives_cache(text) IS
  'INTENTIONAL SECURITY DEFINER. Read-through cache lookup against observability.find_alternatives_cache.';
COMMENT ON FUNCTION public.insert_rag_document(text, text, vector) IS
  'INTENTIONAL SECURITY DEFINER. Bridge for seed-rag-kb edge function; self-gates with auth.role()=service_role check.';
COMMENT ON FUNCTION public.list_rag_topics() IS
  'INTENTIONAL SECURITY DEFINER. Read-only listing of internal_kb topics for admin UI; observability schema not exposed to PostgREST.';
