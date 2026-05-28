
-- Extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

-- Trigram & FTS search on drugs
CREATE INDEX IF NOT EXISTS drugs_generic_trgm ON public.drugs USING GIN (generic_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS drugs_brand_trgm   ON public.drugs USING GIN (brand_name   gin_trgm_ops);
CREATE INDEX IF NOT EXISTS drugs_fts ON public.drugs USING GIN (
  to_tsvector('english', coalesce(generic_name,'') || ' ' || coalesce(brand_name,'') || ' ' || coalesce(manufacturer,''))
);

-- Ingest status (resume cursors)
CREATE TABLE IF NOT EXISTS public.ingest_status (
  source TEXT PRIMARY KEY,
  cursor TEXT,
  rows_processed BIGINT NOT NULL DEFAULT 0,
  total_estimate BIGINT,
  status TEXT NOT NULL DEFAULT 'idle',
  last_error TEXT,
  started_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ingest_status TO authenticated;
GRANT ALL    ON public.ingest_status TO service_role;
ALTER TABLE public.ingest_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY ingest_status_admin_read ON public.ingest_status
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'system_admin'));

-- RAG documents
CREATE TABLE IF NOT EXISTS observability.rag_documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source      TEXT NOT NULL,        -- 'internal_kb', 'fda', etc.
  topic       TEXT NOT NULL,
  content     TEXT NOT NULL,
  embedding   vector(768),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rag_documents_embedding_idx
  ON observability.rag_documents USING hnsw (embedding vector_cosine_ops);
GRANT SELECT ON observability.rag_documents TO authenticated;
GRANT ALL    ON observability.rag_documents TO service_role;
ALTER TABLE observability.rag_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY rag_admin_read ON observability.rag_documents
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'system_admin'));

-- match_rag_documents helper
CREATE OR REPLACE FUNCTION public.match_rag_documents(
  query_embedding vector(768),
  match_count int DEFAULT 3,
  min_similarity float DEFAULT 0.7
) RETURNS TABLE (id uuid, content text, topic text, similarity float)
LANGUAGE sql STABLE SET search_path = pg_catalog, public, observability AS $$
  SELECT d.id, d.content, d.topic, 1 - (d.embedding <=> query_embedding) as similarity
  FROM observability.rag_documents d
  WHERE d.embedding IS NOT NULL
    AND 1 - (d.embedding <=> query_embedding) >= min_similarity
  ORDER BY d.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- Alternatives cache
CREATE TABLE IF NOT EXISTS observability.find_alternatives_cache (
  cache_key TEXT PRIMARY KEY,
  drug_id UUID NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '24 hours'
);
GRANT SELECT ON observability.find_alternatives_cache TO authenticated;
GRANT ALL    ON observability.find_alternatives_cache TO service_role;
ALTER TABLE observability.find_alternatives_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY alt_cache_authenticated_read ON observability.find_alternatives_cache
  FOR SELECT TO authenticated USING (true);

-- =====================================================================
-- SECURITY DEFINER hardening: pin search_path = pg_catalog, public
-- on the 8 pre-approved functions. Preserves behaviour; just blocks
-- search-path hijack.
-- =====================================================================

ALTER FUNCTION public.handle_new_user()        SET search_path = pg_catalog, public;
ALTER FUNCTION public.set_updated_at()         SET search_path = pg_catalog, public;
ALTER FUNCTION public.has_role(uuid, app_role) SET search_path = pg_catalog, public;
ALTER FUNCTION public.check_rate_limit(text,int,int) SET search_path = pg_catalog, public;
ALTER FUNCTION public.audit_table_change()     SET search_path = pg_catalog, public, governance;
ALTER FUNCTION public.audit_auth_signup()      SET search_path = pg_catalog, public, governance;
ALTER FUNCTION public.rate_ai_explanation(uuid, text) SET search_path = pg_catalog, public, observability;
-- verify_audit_chain lives in governance schema
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
             WHERE n.nspname='governance' AND p.proname='verify_audit_chain') THEN
    EXECUTE 'ALTER FUNCTION governance.verify_audit_chain() SET search_path = pg_catalog, public, governance';
  END IF;
END $$;
