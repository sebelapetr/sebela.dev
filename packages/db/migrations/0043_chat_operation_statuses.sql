CREATE TABLE "chat"."operation_statuses" (
	"operation_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"code" text NOT NULL,
	"tool" text,
	"language" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "operation_statuses_operation_id_seq_pk" PRIMARY KEY("operation_id","seq"),
	CONSTRAINT "operation_statuses_seq_nonnegative" CHECK ("chat"."operation_statuses"."seq" >= 0),
	CONSTRAINT "operation_statuses_tool_reading" CHECK (("chat"."operation_statuses"."code" = 'reading') = ("chat"."operation_statuses"."tool" IS NOT NULL)),
	CONSTRAINT "operation_statuses_language_known" CHECK ("chat"."operation_statuses"."language" IN ('en', 'cs'))
);
--> statement-breakpoint
ALTER TABLE "chat"."operation_statuses" ADD CONSTRAINT "operation_statuses_operation_id_operations_id_fk" FOREIGN KEY ("operation_id") REFERENCES "chat"."operations"("id") ON DELETE cascade ON UPDATE no action;