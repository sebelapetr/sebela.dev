-- Every existing case study belongs to a project, so it satisfies the one-owner check unchanged.
ALTER TABLE "profile"."case_studies" ALTER COLUMN "project_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "profile"."case_studies" ADD COLUMN "exploration_id" uuid;--> statement-breakpoint
ALTER TABLE "profile"."case_studies" ADD CONSTRAINT "case_studies_exploration_id_explorations_id_fk" FOREIGN KEY ("exploration_id") REFERENCES "profile"."explorations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_studies" ADD CONSTRAINT "case_studies_exploration_id_unique" UNIQUE("exploration_id");--> statement-breakpoint
ALTER TABLE "profile"."case_studies" ADD CONSTRAINT "case_studies_has_one_owner" CHECK (num_nonnulls("profile"."case_studies"."project_id", "profile"."case_studies"."exploration_id") = 1);