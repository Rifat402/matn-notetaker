-- Diacritic-insensitive substring search over notes and the matn text.
-- Expression indexes keep the vowelless form out of the tables themselves.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE OR REPLACE FUNCTION strip_tashkeel(input text) RETURNS text
  LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
  AS $$ SELECT regexp_replace(input, '[\u064B-\u065F\u0670\u0640]', '', 'g') $$;--> statement-breakpoint
CREATE INDEX "annotations_body_search_idx" ON "annotations" USING gin (strip_tashkeel("body") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "book_pages_body_search_idx" ON "book_pages" USING gin (strip_tashkeel("body") gin_trgm_ops);
