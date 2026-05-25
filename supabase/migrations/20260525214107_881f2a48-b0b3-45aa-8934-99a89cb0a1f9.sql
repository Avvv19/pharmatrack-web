
-- system_config: runtime-tunable knobs
CREATE TABLE IF NOT EXISTS public.system_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS system_config_select_admin ON public.system_config;
CREATE POLICY system_config_select_admin
  ON public.system_config FOR SELECT
  USING (has_role(auth.uid(), 'system_admin'::app_role));

DROP POLICY IF EXISTS system_config_insert_admin ON public.system_config;
CREATE POLICY system_config_insert_admin
  ON public.system_config FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'system_admin'::app_role));

DROP POLICY IF EXISTS system_config_update_admin ON public.system_config;
CREATE POLICY system_config_update_admin
  ON public.system_config FOR UPDATE
  USING (has_role(auth.uid(), 'system_admin'::app_role));

DROP POLICY IF EXISTS system_config_delete_admin ON public.system_config;
CREATE POLICY system_config_delete_admin
  ON public.system_config FOR DELETE
  USING (has_role(auth.uid(), 'system_admin'::app_role));

-- updated_at maintenance
DROP TRIGGER IF EXISTS system_config_set_updated_at ON public.system_config;
CREATE TRIGGER system_config_set_updated_at
  BEFORE UPDATE ON public.system_config
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed the daily email cap
INSERT INTO public.system_config (key, value)
VALUES ('daily_email_cap', '{"limit": 90, "warning_threshold": 75}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Operational view (runs as owner; safe to expose without leaking config rows)
CREATE OR REPLACE VIEW public.email_health_today AS
SELECT
  COUNT(*) FILTER (WHERE status = 'sent' AND sent_at >= CURRENT_DATE) AS sent_today,
  COUNT(*) FILTER (WHERE status = 'pending')                          AS pending_now,
  COUNT(*) FILTER (WHERE status = 'failed' AND created_at >= CURRENT_DATE) AS failed_today,
  COUNT(*) FILTER (WHERE status = 'sending')                          AS in_flight,
  (SELECT (value->>'limit')::int FROM public.system_config WHERE key = 'daily_email_cap') AS daily_cap,
  (SELECT (value->>'warning_threshold')::int FROM public.system_config WHERE key = 'daily_email_cap') AS warning_threshold,
  CASE
    WHEN COUNT(*) FILTER (WHERE status = 'sent' AND sent_at >= CURRENT_DATE) >=
         COALESCE((SELECT (value->>'limit')::int FROM public.system_config WHERE key = 'daily_email_cap'), 90)
      THEN 'CAP_REACHED'
    WHEN COUNT(*) FILTER (WHERE status = 'sent' AND sent_at >= CURRENT_DATE) >=
         COALESCE((SELECT (value->>'warning_threshold')::int FROM public.system_config WHERE key = 'daily_email_cap'), 75)
      THEN 'WARNING'
    ELSE 'OK'
  END AS health_status
FROM public.email_outbox;
