CREATE TABLE "review_cards" (
	"annotation_id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"due_at" timestamp with time zone DEFAULT now() NOT NULL,
	"interval_days" integer DEFAULT 0 NOT NULL,
	"ease" double precision DEFAULT 2.5 NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"last_reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_cards_schedule" CHECK ("interval_days" >= 0 AND "ease" >= 1.3 AND "reps" >= 0 AND "lapses" >= 0)
);
--> statement-breakpoint
CREATE INDEX "review_cards_user_due_idx" ON "review_cards" ("user_id","due_at");--> statement-breakpoint
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_annotation_id_annotations_id_fkey" FOREIGN KEY ("annotation_id") REFERENCES "annotations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;