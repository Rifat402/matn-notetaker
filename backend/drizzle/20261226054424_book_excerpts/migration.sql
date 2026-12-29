ALTER TABLE "books" ADD COLUMN "source_book_id" uuid;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "source_first_page" integer;--> statement-breakpoint
CREATE INDEX "books_source_book_id_idx" ON "books" ("source_book_id");--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_source_book_id_books_id_fkey" FOREIGN KEY ("source_book_id") REFERENCES "books"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_excerpt_shape" CHECK ("source_first_page" IS NULL OR ("source" = 'manual' AND "source_first_page" > 0));--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_excerpt_source_has_start" CHECK ("source_book_id" IS NULL OR "source_first_page" IS NOT NULL);