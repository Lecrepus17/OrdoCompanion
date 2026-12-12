-- Migração Lote 6 (SOL-ERR-004): Storage privado e registro de provas reais de posse de PDF
-- Bucket privado (sem políticas públicas/anônimas): entrega exclusiva via Signed URL na Edge Function `curated-book-pack`.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'curated-book-packs',
  'curated-book-packs',
  false,
  10485760,
  ARRAY['application/json']
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.curated_book_proofs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  book_id TEXT NOT NULL,
  edition_label TEXT NOT NULL DEFAULT '',
  file_size BIGINT NOT NULL,
  full_sha256 TEXT,
  sample_sha256 TEXT,
  head_sha256 TEXT,
  mid_sha256 TEXT,
  tail_sha256 TEXT,
  page_count INTEGER,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_curated_book_proofs_book_size UNIQUE (book_id, file_size)
);

CREATE INDEX IF NOT EXISTS idx_curated_book_proofs_book_size
  ON public.curated_book_proofs (book_id, file_size)
  WHERE active = TRUE;

ALTER TABLE public.curated_book_proofs ENABLE ROW LEVEL SECURITY;

-- Nenhuma policy pública/anônima: acesso exclusivo via service_role da Edge Function.

CREATE TABLE IF NOT EXISTS public.curated_pack_rate_limits (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_curated_pack_rate_limits_ip_hash_created_at
  ON public.curated_pack_rate_limits (ip_hash, created_at DESC);

ALTER TABLE public.curated_pack_rate_limits ENABLE ROW LEVEL SECURITY;

-- Nenhuma policy pública/anônima: acesso exclusivo via service_role da Edge Function.
