CREATE TABLE "profile"."case_study_gallery_images" (
	"case_study_id" uuid NOT NULL,
	"block_position" integer NOT NULL,
	"item" integer NOT NULL,
	"image_id" uuid NOT NULL,
	"image_dark_id" uuid,
	CONSTRAINT "case_study_gallery_images_case_study_id_block_position_item_pk" PRIMARY KEY("case_study_id","block_position","item"),
	CONSTRAINT "case_study_gallery_images_item_not_negative" CHECK ("profile"."case_study_gallery_images"."item" >= 0)
);
--> statement-breakpoint
ALTER TABLE "profile"."case_study_gallery_images" ADD CONSTRAINT "case_study_gallery_images_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_study_gallery_images" ADD CONSTRAINT "case_study_gallery_images_image_dark_id_media_id_fk" FOREIGN KEY ("image_dark_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_study_gallery_images" ADD CONSTRAINT "case_study_gallery_images_block_fk" FOREIGN KEY ("case_study_id","block_position") REFERENCES "profile"."case_study_blocks"("case_study_id","position") ON DELETE cascade ON UPDATE no action;