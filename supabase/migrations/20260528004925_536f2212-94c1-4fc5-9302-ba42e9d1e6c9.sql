
CREATE OR REPLACE FUNCTION public.insert_rag_document(
  p_topic text, p_content text, p_embedding vector(768)
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, observability
AS $$
DECLARE v_id uuid;
BEGIN
  -- service role only
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  INSERT INTO observability.rag_documents(source, topic, content, embedding)
    VALUES ('internal_kb', p_topic, p_content, p_embedding)
    RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.insert_rag_document(text,text,vector) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.insert_rag_document(text,text,vector) TO service_role;

CREATE OR REPLACE FUNCTION public.list_rag_topics() RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, observability
AS $$ SELECT topic FROM observability.rag_documents WHERE source='internal_kb' $$;
GRANT EXECUTE ON FUNCTION public.list_rag_topics() TO service_role;

CREATE OR REPLACE FUNCTION public.upsert_alternatives_cache(
  p_cache_key text, p_drug_id uuid, p_result jsonb, p_expires_at timestamptz
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, observability
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  INSERT INTO observability.find_alternatives_cache(cache_key, drug_id, result, expires_at)
    VALUES (p_cache_key, p_drug_id, p_result, p_expires_at)
    ON CONFLICT (cache_key) DO UPDATE
    SET result=EXCLUDED.result, expires_at=EXCLUDED.expires_at, created_at=now();
END $$;
REVOKE ALL ON FUNCTION public.upsert_alternatives_cache(text,uuid,jsonb,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_alternatives_cache(text,uuid,jsonb,timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.get_alternatives_cache(p_cache_key text)
RETURNS TABLE(result jsonb, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, observability
AS $$ SELECT result, expires_at FROM observability.find_alternatives_cache WHERE cache_key=p_cache_key $$;
GRANT EXECUTE ON FUNCTION public.get_alternatives_cache(text) TO service_role, authenticated;
