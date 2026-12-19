CREATE TYPE "annotation_color" AS ENUM('yellow', 'green', 'blue', 'pink', 'red', 'black');--> statement-breakpoint
CREATE TYPE "annotation_kind" AS ENUM('highlight', 'underline', 'note', 'ink');--> statement-breakpoint
CREATE TYPE "book_source" AS ENUM('shamela', 'manual');--> statement-breakpoint
CREATE TABLE "annotation_tags" (
	"annotation_id" uuid,
	"tag_id" uuid,
	CONSTRAINT "annotation_tags_pkey" PRIMARY KEY("annotation_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "annotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"page_id" uuid NOT NULL,
	"kind" "annotation_kind" NOT NULL,
	"color" "annotation_color" NOT NULL,
	"start_offset" integer,
	"end_offset" integer,
	"body" text,
	"ink_path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "annotations_shape" CHECK (("kind" = 'ink' AND "ink_path" IS NOT NULL AND "start_offset" IS NULL AND "end_offset" IS NULL)
       OR ("kind" <> 'ink' AND "ink_path" IS NULL AND "start_offset" >= 0 AND "end_offset" > "start_offset"))
);
--> statement-breakpoint
CREATE TABLE "authors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"shamela_author_id" integer UNIQUE,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "book_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"book_id" uuid NOT NULL,
	"page_index" integer NOT NULL,
	"volume" text,
	"printed_page" integer,
	"body" text NOT NULL,
	"footnotes" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_pages_book_page_key" UNIQUE("book_id","page_index"),
	CONSTRAINT "book_pages_page_index_positive" CHECK ("page_index" > 0)
);
--> statement-breakpoint
CREATE TABLE "books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"source" "book_source" NOT NULL,
	"shamela_book_id" integer UNIQUE,
	"owner_id" uuid,
	"title" text NOT NULL,
	"author_id" uuid,
	"publisher" text,
	"page_count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "books_page_count_positive" CHECK ("page_count" > 0),
	CONSTRAINT "books_source_identity" CHECK (("source" = 'shamela' AND "shamela_book_id" IS NOT NULL AND "owner_id" IS NULL)
       OR ("source" = 'manual' AND "shamela_book_id" IS NULL AND "owner_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "shelf_entries" (
	"user_id" uuid,
	"book_id" uuid,
	"last_page_index" integer DEFAULT 1 NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shelf_entries_pkey" PRIMARY KEY("user_id","book_id")
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "toc_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"book_id" uuid NOT NULL,
	"parent_id" uuid,
	"title" text NOT NULL,
	"page_index" integer NOT NULL,
	CONSTRAINT "toc_entries_book_page_title_key" UNIQUE("book_id","page_index","title")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" text NOT NULL UNIQUE,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "annotation_tags_tag_id_idx" ON "annotation_tags" ("tag_id");--> statement-breakpoint
CREATE INDEX "annotations_user_page_idx" ON "annotations" ("user_id","page_id");--> statement-breakpoint
CREATE INDEX "annotations_page_id_idx" ON "annotations" ("page_id");--> statement-breakpoint
CREATE INDEX "annotations_user_created_idx" ON "annotations" ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "authors_manual_name_key" ON "authors" ("name") WHERE "shamela_author_id" IS NULL;--> statement-breakpoint
CREATE INDEX "books_owner_id_idx" ON "books" ("owner_id");--> statement-breakpoint
CREATE INDEX "shelf_entries_book_id_idx" ON "shelf_entries" ("book_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_user_name_key" ON "tags" ("user_id",lower("name"));--> statement-breakpoint
CREATE INDEX "toc_entries_parent_id_idx" ON "toc_entries" ("parent_id");--> statement-breakpoint
ALTER TABLE "annotation_tags" ADD CONSTRAINT "annotation_tags_annotation_id_annotations_id_fkey" FOREIGN KEY ("annotation_id") REFERENCES "annotations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "annotation_tags" ADD CONSTRAINT "annotation_tags_tag_id_tags_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "annotations" ADD CONSTRAINT "annotations_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "annotations" ADD CONSTRAINT "annotations_page_id_book_pages_id_fkey" FOREIGN KEY ("page_id") REFERENCES "book_pages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "book_pages" ADD CONSTRAINT "book_pages_book_id_books_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_owner_id_users_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_author_id_authors_id_fkey" FOREIGN KEY ("author_id") REFERENCES "authors"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_book_id_books_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "toc_entries" ADD CONSTRAINT "toc_entries_book_id_books_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "toc_entries" ADD CONSTRAINT "toc_entries_parent_id_toc_entries_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "toc_entries"("id") ON DELETE CASCADE;