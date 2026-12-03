ALTER TYPE "profile"."topic_group" ADD VALUE 'ai_engineering_focus';--> statement-breakpoint
ALTER TABLE "profile"."persons" ADD COLUMN "experience_summary" text;--> statement-breakpoint
ALTER TABLE "profile"."persons" ADD COLUMN "assistant_evidence" jsonb;