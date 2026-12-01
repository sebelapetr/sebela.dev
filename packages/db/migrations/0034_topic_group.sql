CREATE TYPE "profile"."topic_group" AS ENUM('engineering_focus');--> statement-breakpoint
ALTER TABLE "profile"."topics" ADD COLUMN "group" "profile"."topic_group";