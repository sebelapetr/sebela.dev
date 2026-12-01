CREATE TABLE "profile"."case_study_figures" (
	"case_study_id" uuid NOT NULL,
	"key" text NOT NULL,
	"position" integer NOT NULL,
	"image_id" uuid NOT NULL,
	"image_dark_id" uuid,
	"alt" text NOT NULL,
	"caption" text NOT NULL,
	CONSTRAINT "case_study_figures_case_study_id_key_pk" PRIMARY KEY("case_study_id","key"),
	CONSTRAINT "case_study_figures_position_not_negative" CHECK ("profile"."case_study_figures"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD COLUMN "selected_for_homepage" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD COLUMN "homepage_position" integer;--> statement-breakpoint
ALTER TABLE "profile"."projects" ADD COLUMN "homepage_position" integer;--> statement-breakpoint
ALTER TABLE "profile"."case_study_figures" ADD CONSTRAINT "case_study_figures_case_study_id_case_studies_id_fk" FOREIGN KEY ("case_study_id") REFERENCES "profile"."case_studies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_study_figures" ADD CONSTRAINT "case_study_figures_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_study_figures" ADD CONSTRAINT "case_study_figures_image_dark_id_media_id_fk" FOREIGN KEY ("image_dark_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD CONSTRAINT "explorations_homepage_position_not_negative" CHECK ("profile"."explorations"."homepage_position" >= 0);--> statement-breakpoint
ALTER TABLE "profile"."explorations" ADD CONSTRAINT "explorations_designed_not_selected" CHECK (NOT ("profile"."explorations"."selected_for_homepage" AND "profile"."explorations"."status" = 'designed'));--> statement-breakpoint
ALTER TABLE "profile"."projects" ADD CONSTRAINT "projects_homepage_position_not_negative" CHECK ("profile"."projects"."homepage_position" >= 0);