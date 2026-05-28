
-- Move pgcrypto out of public
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO authenticated, anon, service_role;
ALTER EXTENSION pgcrypto SET SCHEMA extensions;

-- Replace function bodies to reference extensions.digest explicitly
CREATE OR REPLACE FUNCTION governance.write_audit_log(
  p_user_id       uuid,
  p_action        public.audit_action,
  p_resource_type text DEFAULT NULL,
  p_resource_id   text DEFAULT NULL,
  p_phi_accessed  boolean DEFAULT false,
  p_ip_address    inet DEFAULT NULL,
  p_user_agent    text DEFAULT NULL,
  p_details       jsonb DEFAULT '{}'::jsonb,
  p_agent_id      text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = governance, public, extensions
AS $$
DECLARE
  v_prev_hash text;
  v_canon     text;
  v_hash      text;
  v_id        uuid := gen_random_uuid();
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('governance.audit_log_chain'));
  SELECT current_hash INTO v_prev_hash
  FROM governance.audit_log
  ORDER BY created_at DESC, id DESC LIMIT 1;
  v_prev_hash := COALESCE(v_prev_hash, '0');
  v_canon := v_prev_hash || '|' || v_id::text || '|' ||
             COALESCE(p_user_id::text, '') || '|' || p_action::text || '|' ||
             COALESCE(p_resource_type, '') || '|' || COALESCE(p_resource_id, '') || '|' ||
             p_phi_accessed::text || '|' || COALESCE(host(p_ip_address), '') || '|' ||
             COALESCE(p_user_agent, '') || '|' || COALESCE(p_details::text, '{}') || '|' ||
             COALESCE(p_agent_id, '');
  v_hash := encode(extensions.digest(v_canon, 'sha256'), 'hex');
  INSERT INTO governance.audit_log (
    id, user_id, agent_id, action, resource_type, resource_id,
    phi_accessed, ip_address, user_agent, details, previous_hash, current_hash
  ) VALUES (
    v_id, p_user_id, p_agent_id, p_action, p_resource_type, p_resource_id,
    p_phi_accessed, p_ip_address, p_user_agent, p_details, v_prev_hash, v_hash
  );
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION governance.verify_audit_chain()
RETURNS TABLE(first_broken_id uuid, broken_at timestamptz, rows_checked int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = governance, public, extensions
AS $$
DECLARE
  r          governance.audit_log%ROWTYPE;
  v_prev     text := '0';
  v_expected text;
  v_canon    text;
  v_count    int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'system_admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  FOR r IN SELECT * FROM governance.audit_log ORDER BY created_at ASC, id ASC LOOP
    v_count := v_count + 1;
    v_canon := v_prev || '|' || r.id::text || '|' ||
               COALESCE(r.user_id::text, '') || '|' || r.action::text || '|' ||
               COALESCE(r.resource_type, '') || '|' || COALESCE(r.resource_id, '') || '|' ||
               r.phi_accessed::text || '|' || COALESCE(host(r.ip_address), '') || '|' ||
               COALESCE(r.user_agent, '') || '|' || COALESCE(r.details::text, '{}') || '|' ||
               COALESCE(r.agent_id, '');
    v_expected := encode(extensions.digest(v_canon, 'sha256'), 'hex');
    IF r.previous_hash IS DISTINCT FROM v_prev OR r.current_hash <> v_expected THEN
      first_broken_id := r.id; broken_at := r.created_at; rows_checked := v_count;
      RETURN NEXT; RETURN;
    END IF;
    v_prev := r.current_hash;
  END LOOP;
  first_broken_id := NULL; broken_at := NULL; rows_checked := v_count;
  RETURN NEXT;
END $$;

-- Lock down EXECUTE: only service_role calls write_audit_log directly via API.
-- Triggers and other SECURITY DEFINER functions own that EXECUTE permission inherently.
REVOKE EXECUTE ON FUNCTION governance.write_audit_log(uuid, public.audit_action, text, text, boolean, inet, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION governance.write_audit_log(uuid, public.audit_action, text, text, boolean, inet, text, jsonb, text) TO service_role;

-- verify_audit_chain: signed-in callers only (it self-gates to admin)
REVOKE EXECUTE ON FUNCTION governance.verify_audit_chain() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION governance.verify_audit_chain() TO authenticated, service_role;

-- check_rate_limit: anon must still call it for IP-based rate limits on public routes
-- (no change needed — explicit GRANTs from prior migration are intentional)

-- Also tighten check_price_alerts and rate_ai_explanation (pre-existing) to non-anon
REVOKE EXECUTE ON FUNCTION public.check_price_alerts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_price_alerts() TO service_role;

REVOKE EXECUTE ON FUNCTION public.rate_ai_explanation(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rate_ai_explanation(uuid, text) TO authenticated, service_role;
