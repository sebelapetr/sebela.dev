ALTER TABLE "profile"."explorations" ADD COLUMN "cover_id" uuid;--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD COLUMN "cover_dark_id" uuid;--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD COLUMN "homepage_card" jsonb;--> statement-breakpoint
ALTER TABLE "profile"."projects" ADD COLUMN "cover_dark_id" uuid;--> statement-breakpoint
ALTER TABLE "profile"."projects" ADD COLUMN "homepage_card" jsonb;--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD CONSTRAINT "explorations_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD CONSTRAINT "explorations_cover_dark_id_media_id_fk" FOREIGN KEY ("cover_dark_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."projects" ADD CONSTRAINT "projects_cover_dark_id_media_id_fk" FOREIGN KEY ("cover_dark_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;