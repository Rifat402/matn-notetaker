-- Search folds more than vowel marks: hamza-carrying alefs and alef wasla
-- read as a bare alef, and alef maqsura as ya, the way students type.
-- Mirrors normalizeArabic() in @matn/contracts.
CREATE OR REPLACE FUNCTION normalize_arabic(input text) RETURNS text
  LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
  AS $$ SELECT translate(regexp_replace(input, '[\u064B-\u065F\u0670\u0640]', '', 'g'), 'أإآٱى', 'ااااي') $$;--> statement-breakpoint
DROP INDEX IF EXISTS "annotations_body_search_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "book_pages_body_search_idx";--> statement-breakpoint
DROP FUNCTION IF EXISTS strip_tashkeel(text);--> statement-breakpoint
CREATE INDEX "annotations_body_search_idx" ON "annotations" USING gin (normalize_arabic("body") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "book_pages_body_search_idx" ON "book_pages" USING gin (normalize_arabic("body") gin_trgm_ops);
