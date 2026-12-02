ALTER TABLE "profile"."education" ADD COLUMN "logo_id" uuid;--> statement-breakpoint
ALTER TABLE "profile"."education" ADD COLUMN "logo_dark_id" uuid;--> statement-breakpoint
ALTER TABLE "profile"."persons" ADD COLUMN "cv_show_logos" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profile"."education" ADD CONSTRAINT "education_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."education" ADD CONSTRAINT "education_logo_dark_id_media_id_fk" FOREIGN KEY ("logo_dark_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;