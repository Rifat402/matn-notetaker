ALTER TYPE "book_source" ADD VALUE 'notebook';--> statement-breakpoint
CREATE TABLE "notebooks" (
	"book_id" uuid PRIMARY KEY,
	"body" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notebooks" ADD CONSTRAINT "notebooks_book_id_books_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "books" DROP CONSTRAINT "books_source_identity", ADD CONSTRAINT "books_source_identity" CHECK (("source" = 'shamela' AND "shamela_book_id" IS NOT NULL AND "owner_id" IS NULL)
       OR ("source" <> 'shamela' AND "shamela_book_id" IS NULL AND "owner_id" IS NOT NULL));