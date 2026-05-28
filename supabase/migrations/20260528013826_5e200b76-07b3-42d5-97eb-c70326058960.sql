
-- FIX 1: RPCs for ai_explanations cache (mirrors insert_rag_document pattern)
CREATE OR REPLACE FUNCTION public.insert_ai_explanation(
  p_user_id uuid,
  p_drug_id uuid,
  p_pharmacy_a_id uuid,
  p_pharmacy_b_id uuid,
  p_price_a numeric,
  p_price_b numeric,
  p_explanation_text text,
  p_citations jsonb,
  p_model_used text,
  p_tokens_in int,
  p_tokens_out int,
  p_latency_ms int,
  p_cache_key text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, observability
AS $$
DECLARE v_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  INSERT INTO observability.ai_explanations(
    user_id, drug_id, pharmacy_a_id, pharmacy_b_id, price_a, price_b,
    explanation_text, citations, model_used, tokens_in, tokens_out,
    latency_ms, cached, cache_key
  ) VALUES (
    p_user_id, p_drug_id, p_pharmacy_a_id, p_pharmacy_b_id, p_price_a, p_price_b,
    p_explanation_text, p_citations, p_model_used, p_tokens_in, p_tokens_out,
    p_latency_ms, false, p_cache_key
  ) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.get_ai_explanation_cache(
  p_cache_key text,
  p_since timestamptz
) RETURNS TABLE(id uuid, explanation_text text, citations jsonb, model_used text, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, observability
AS $$
  SELECT id, explanation_text, citations, model_used, created_at
  FROM observability.ai_explanations
  WHERE cache_key = p_cache_key AND created_at >= p_since
  ORDER BY created_at DESC
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.count_ai_explanations_since(
  p_since timestamptz,
  p_exclude_model text DEFAULT NULL
) RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, observability
AS $$
  SELECT count(*)
  FROM observability.ai_explanations
  WHERE created_at >= p_since
    AND (p_exclude_model IS NULL OR model_used <> p_exclude_model)
$$;

REVOKE ALL ON FUNCTION public.insert_ai_explanation(uuid,uuid,uuid,uuid,numeric,numeric,text,jsonb,text,int,int,int,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.insert_ai_explanation(uuid,uuid,uuid,uuid,numeric,numeric,text,jsonb,text,int,int,int,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_ai_explanation_cache(text, timestamptz) TO service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.count_ai_explanations_since(timestamptz, text) TO service_role;

-- FIX 3: document naming drift
COMMENT ON TABLE observability.find_alternatives_cache IS
  'Cache for find-alternatives edge function. Spec name was ai_alternatives — kept as find_alternatives_cache to match function name. Same shape and purpose.';
