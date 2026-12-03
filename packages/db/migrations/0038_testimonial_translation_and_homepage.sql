ALTER TABLE "profile"."testimonials" ADD COLUMN "quote_language" text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "profile"."testimonials" ADD COLUMN "translation" text;--> statement-breakpoint
ALTER TABLE "profile"."testimonials" ADD COLUMN "selected_for_homepage" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "testimonials_one_on_homepage" ON "profile"."testimonials" USING btree ((true)) WHERE "profile"."testimonials"."selected_for_homepage";--> statement-breakpoint
ALTER TABLE "profile"."testimonials" ADD CONSTRAINT "testimonials_translation_not_english" CHECK ("profile"."testimonials"."translation" IS NULL OR "profile"."testimonials"."quote_language" <> 'en');