CREATE TYPE "hadith_collection" AS ENUM('bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah');--> statement-breakpoint
CREATE TABLE "hadiths" (
	"collection" "hadith_collection",
	"number" integer NOT NULL,
	"variant" integer NOT NULL,
	"label" text,
	"text" text NOT NULL,
	CONSTRAINT "hadiths_pkey" PRIMARY KEY("collection","label")
);
--> statement-breakpoint
CREATE TABLE "quran_ayat" (
	"surah" integer,
	"ayah" integer,
	"text" text NOT NULL,
	CONSTRAINT "quran_ayat_pkey" PRIMARY KEY("surah","ayah")
);
--> statement-breakpoint
CREATE TABLE "source_datasets" (
	"name" text PRIMARY KEY,
	"version" text NOT NULL,
	"loaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "hadiths_collection_number_idx" ON "hadiths" ("collection","number","variant");--> statement-breakpoint
-- Hand-written: search folds harakat and hamza forms the same way notes search does.
CREATE INDEX "quran_ayat_text_search_idx" ON "quran_ayat" USING gin (normalize_arabic("text") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "hadiths_text_search_idx" ON "hadiths" USING gin (normalize_arabic("text") gin_trgm_ops);
