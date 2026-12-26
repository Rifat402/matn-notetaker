CREATE TABLE "reading_positions" (
	"user_id" uuid,
	"book_id" uuid,
	"last_page_index" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "reading_positions_pkey" PRIMARY KEY("user_id","book_id"),
	CONSTRAINT "reading_positions_page_positive" CHECK ("last_page_index" > 0)
);
--> statement-breakpoint
ALTER TABLE "shelf_entries" ADD COLUMN "id" uuid DEFAULT gen_random_uuid();--> statement-breakpoint
-- Hand-written: keep every student's reading ribbon before the column goes.
INSERT INTO "reading_positions" ("user_id", "book_id", "last_page_index")
SELECT "user_id", "book_id", "last_page_index" FROM "shelf_entries";--> statement-breakpoint
ALTER TABLE "shelf_entries" DROP COLUMN "last_page_index";--> statement-breakpoint
ALTER TABLE "shelf_entries" DROP CONSTRAINT "shelf_entries_pkey";--> statement-breakpoint
ALTER TABLE "shelf_entries" ADD PRIMARY KEY ("id");--> statement-breakpoint
CREATE UNIQUE INDEX "shelf_entries_user_book_folder_key" ON "shelf_entries" ("user_id","book_id",coalesce("folder_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
ALTER TABLE "reading_positions" ADD CONSTRAINT "reading_positions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reading_positions" ADD CONSTRAINT "reading_positions_book_id_books_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE;