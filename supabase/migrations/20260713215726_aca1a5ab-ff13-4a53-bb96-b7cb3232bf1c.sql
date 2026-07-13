DROP POLICY IF EXISTS system_config_select_authenticated ON public.system_config;
CREATE POLICY system_config_select_admin ON public.system_config
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'system_admin'));