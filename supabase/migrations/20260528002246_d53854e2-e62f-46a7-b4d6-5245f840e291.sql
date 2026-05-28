
-- ============================================================
-- GOVERNANCE SCHEMA
-- ============================================================
CREATE SCHEMA IF NOT EXISTS governance;
GRANT USAGE ON SCHEMA governance TO authenticated, service_role;

-- Action enum lives in public so policies/triggers can reference easily
DO $$ BEGIN
  CREATE TYPE public.audit_action AS ENUM (
    'read','create','update','delete','login','logout','signup',
    'export','ai_call','rate_limit_hit','admin_action','data_access',
    'consent_change','phi_access'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- AUDIT LOG (immutable, hash-chained)
-- ============================================================
CREATE TABLE IF NOT EXISTS governance.audit_log (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid,
  agent_id        text,
  action          public.audit_action NOT NULL,
  resource_type   text,
  resource_id     text,
  phi_accessed    boolean NOT NULL DEFAULT false,
  ip_address      inet,
  user_agent      text,
  details         jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_hash   text,
  current_hash    text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_user_created_idx
  ON governance.audit_log (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_resource_idx
  ON governance.audit_log (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS audit_log_action_created_idx
  ON governance.audit_log (action, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_phi_idx
  ON governance.audit_log (created_at DESC) WHERE phi_accessed = true;

-- Permissions: SELECT only for system_admin, all for service_role.
-- Explicitly REVOKE update/delete so even superuser apps can't soft-mutate via API.
REVOKE ALL ON governance.audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON governance.audit_log TO authenticated;  -- gated by RLS below
GRANT ALL ON governance.audit_log TO service_role;

ALTER TABLE governance.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_log_admin_read" ON governance.audit_log;
CREATE POLICY "audit_log_admin_read"
  ON governance.audit_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'::public.app_role));

-- No INSERT/UPDATE/DELETE policies → only SECURITY DEFINER funcs can write.

-- ============================================================
-- write_audit_log() with SHA-256 hash chain + advisory lock
-- ============================================================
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
SET search_path = governance, public
AS $$
DECLARE
  v_prev_hash text;
  v_canon     text;
  v_hash      text;
  v_id        uuid := gen_random_uuid();
BEGIN
  -- Advisory lock prevents concurrent writers from racing the chain head.
  PERFORM pg_advisory_xact_lock(hashtext('governance.audit_log_chain'));

  SELECT current_hash INTO v_prev_hash
  FROM governance.audit_log
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  v_prev_hash := COALESCE(v_prev_hash, '0');

  v_canon := v_prev_hash || '|' || v_id::text || '|' ||
             COALESCE(p_user_id::text, '') || '|' ||
             p_action::text || '|' ||
             COALESCE(p_resource_type, '') || '|' ||
             COALESCE(p_resource_id, '') || '|' ||
             p_phi_accessed::text || '|' ||
             COALESCE(host(p_ip_address), '') || '|' ||
             COALESCE(p_user_agent, '') || '|' ||
             COALESCE(p_details::text, '{}') || '|' ||
             COALESCE(p_agent_id, '');

  v_hash := encode(digest(v_canon, 'sha256'), 'hex');

  INSERT INTO governance.audit_log (
    id, user_id, agent_id, action, resource_type, resource_id,
    phi_accessed, ip_address, user_agent, details,
    previous_hash, current_hash
  ) VALUES (
    v_id, p_user_id, p_agent_id, p_action, p_resource_type, p_resource_id,
    p_phi_accessed, p_ip_address, p_user_agent, p_details,
    v_prev_hash, v_hash
  );

  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION governance.write_audit_log(uuid, public.audit_action, text, text, boolean, inet, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION governance.write_audit_log(uuid, public.audit_action, text, text, boolean, inet, text, jsonb, text) TO authenticated, service_role;

-- Ensure pgcrypto is available for digest()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- verify_audit_chain() — walk the chain, return first broken id
-- ============================================================
CREATE OR REPLACE FUNCTION governance.verify_audit_chain()
RETURNS TABLE(first_broken_id uuid, broken_at timestamptz, rows_checked int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = governance, public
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

  FOR r IN
    SELECT * FROM governance.audit_log ORDER BY created_at ASC, id ASC
  LOOP
    v_count := v_count + 1;
    v_canon := v_prev || '|' || r.id::text || '|' ||
               COALESCE(r.user_id::text, '') || '|' ||
               r.action::text || '|' ||
               COALESCE(r.resource_type, '') || '|' ||
               COALESCE(r.resource_id, '') || '|' ||
               r.phi_accessed::text || '|' ||
               COALESCE(host(r.ip_address), '') || '|' ||
               COALESCE(r.user_agent, '') || '|' ||
               COALESCE(r.details::text, '{}') || '|' ||
               COALESCE(r.agent_id, '');
    v_expected := encode(digest(v_canon, 'sha256'), 'hex');

    IF r.previous_hash IS DISTINCT FROM v_prev OR r.current_hash <> v_expected THEN
      first_broken_id := r.id;
      broken_at       := r.created_at;
      rows_checked    := v_count;
      RETURN NEXT;
      RETURN;
    END IF;

    v_prev := r.current_hash;
  END LOOP;

  first_broken_id := NULL;
  broken_at       := NULL;
  rows_checked    := v_count;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION governance.verify_audit_chain() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION governance.verify_audit_chain() TO authenticated;

-- ============================================================
-- RATE LIMITS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id          bigserial PRIMARY KEY,
  bucket_key  text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_limits_bucket_time_idx
  ON public.rate_limits (bucket_key, occurred_at DESC);

GRANT SELECT, INSERT, DELETE ON public.rate_limits TO authenticated;
GRANT ALL ON public.rate_limits TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.rate_limits_id_seq TO authenticated, service_role;

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rate_limits_admin_read" ON public.rate_limits;
CREATE POLICY "rate_limits_admin_read"
  ON public.rate_limits FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'::public.app_role));
-- No insert/update/delete policies → server-side only via SECURITY DEFINER.

-- check_rate_limit: returns true if request is allowed, false if blocked.
-- p_window_seconds is sliding; older rows are NOT auto-purged here (cron job will).
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key            text,
  p_max            int,
  p_window_seconds int
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  IF p_key IS NULL OR length(p_key) = 0 THEN
    RETURN false;
  END IF;

  SELECT COUNT(*) INTO v_count
  FROM public.rate_limits
  WHERE bucket_key = p_key
    AND occurred_at >= now() - make_interval(secs => p_window_seconds);

  IF v_count >= p_max THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limits (bucket_key) VALUES (p_key);
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.check_rate_limit(text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, int, int) TO authenticated, service_role, anon;

-- ============================================================
-- SUSPICIOUS ACTIVITY
-- ============================================================
CREATE TABLE IF NOT EXISTS public.suspicious_activity (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid,
  ip_address  inet,
  kind        text NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS susp_user_idx ON public.suspicious_activity (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS susp_ip_idx   ON public.suspicious_activity (ip_address, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.suspicious_activity TO authenticated;
GRANT ALL ON public.suspicious_activity TO service_role;

ALTER TABLE public.suspicious_activity ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "susp_admin_select" ON public.suspicious_activity;
CREATE POLICY "susp_admin_select"
  ON public.suspicious_activity FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'::public.app_role));
DROP POLICY IF EXISTS "susp_admin_update" ON public.suspicious_activity;
CREATE POLICY "susp_admin_update"
  ON public.suspicious_activity FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'::public.app_role));

-- ============================================================
-- AUDIT TRIGGERS on user-facing tables
-- ============================================================
CREATE OR REPLACE FUNCTION public.audit_table_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, governance
AS $$
DECLARE
  v_action public.audit_action;
  v_uid uuid;
  v_rid text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create'; v_uid := COALESCE(NEW.user_id, auth.uid()); v_rid := NEW.id::text;
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := 'update'; v_uid := COALESCE(NEW.user_id, auth.uid()); v_rid := NEW.id::text;
  ELSE
    v_action := 'delete'; v_uid := COALESCE(OLD.user_id, auth.uid()); v_rid := OLD.id::text;
  END IF;

  PERFORM governance.write_audit_log(
    v_uid, v_action, TG_TABLE_NAME, v_rid, false, NULL, NULL,
    jsonb_build_object('schema', TG_TABLE_SCHEMA, 'op', TG_OP), NULL
  );

  RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS audit_alerts ON public.alerts;
CREATE TRIGGER audit_alerts AFTER INSERT OR UPDATE OR DELETE ON public.alerts
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_change();

DROP TRIGGER IF EXISTS audit_saved_drugs ON public.saved_drugs;
CREATE TRIGGER audit_saved_drugs AFTER INSERT OR UPDATE OR DELETE ON public.saved_drugs
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_change();

DROP TRIGGER IF EXISTS audit_consent_records ON public.consent_records;
CREATE TRIGGER audit_consent_records AFTER INSERT OR UPDATE OR DELETE ON public.consent_records
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_change();

-- Audit signup via auth.users insert
CREATE OR REPLACE FUNCTION public.audit_auth_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, governance
AS $$
BEGIN
  PERFORM governance.write_audit_log(
    NEW.id, 'signup', 'auth.users', NEW.id::text, false, NULL, NULL,
    jsonb_build_object('email_domain', split_part(NEW.email, '@', 2)), NULL
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block signup because of audit failure
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS audit_auth_signup_trg ON auth.users;
CREATE TRIGGER audit_auth_signup_trg
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.audit_auth_signup();
