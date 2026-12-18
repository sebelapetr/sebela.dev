ALTER TABLE "profile"."persons" ADD COLUMN "alternate_names" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "profile"."persons" ADD COLUMN "search_title" text;--> statement-breakpoint
ALTER TABLE "profile"."persons" ADD COLUMN "search_description" text;