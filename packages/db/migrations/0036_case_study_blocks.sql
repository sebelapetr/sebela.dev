CREATE TABLE "profile"."case_study_blocks" (
	"case_study_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"type" text NOT NULL,
	"props" jsonb NOT NULL,
	"image_id" uuid,
	"image_dark_id" uuid,
	CONSTRAINT "case_study_blocks_case_study_id_position_pk" PRIMARY KEY("case_study_id","position"),
	CONSTRAINT "case_study_blocks_position_not_negative" CHECK ("profile"."case_study_blocks"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "profile"."case_studies" ALTER COLUMN "body" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "profile"."case_study_blocks" ADD CONSTRAINT "case_study_blocks_case_study_id_case_studies_id_fk" FOREIGN KEY ("case_study_id") REFERENCES "profile"."case_studies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_study_blocks" ADD CONSTRAINT "case_study_blocks_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile"."case_study_blocks" ADD CONSTRAINT "case_study_blocks_image_dark_id_media_id_fk" FOREIGN KEY ("image_dark_id") REFERENCES "profile"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Converts every stored Markdown body and its figures into blocks, as the page showed them. A
-- paragraph that holds nothing but one `![…](figure:<key>)` image was shown as that figure: it
-- becomes a figure block (or nothing, for a key without a figure). The text between such
-- paragraphs becomes Markdown blocks with every other image removed, because the page never
-- showed them and blocks refuse them. `body` and `case_study_figures` stay for the previous
-- release.
DO $$
DECLARE
  study record;
  lines text[];
  line_count integer;
  i integer;
  part text;
  figure_key text;
  figure record;
  next_position integer;
  is_figure boolean;
BEGIN
  FOR study IN SELECT id, body FROM profile.case_studies LOOP
    lines := regexp_split_to_array(study.body, E'\r?\n');
    line_count := coalesce(array_length(lines, 1), 0);
    part := NULL;
    next_position := 0;
    FOR i IN 1 .. line_count + 1 LOOP
      is_figure := false;
      figure_key := NULL;
      IF i <= line_count THEN
        figure_key := substring(
          lines[i] FROM '^\s{0,3}!\[[^\]]*\]\(\s*<?figure:([^)\s>]*)>?(?:\s[^)]*)?\)\s*$'
        );
        is_figure := figure_key IS NOT NULL
          AND (i = 1 OR lines[i - 1] ~ '^\s*$')
          AND (i = line_count OR lines[i + 1] ~ '^\s*$');
      END IF;
      IF i > line_count OR is_figure THEN
        IF part IS NOT NULL THEN
          part := btrim(
            regexp_replace(part, '!\[[^\]]*\]\s*(\([^)]*\)|\[[^\]]*\])', '', 'g'),
            E' \t\r\n'
          );
          IF part <> '' THEN
            INSERT INTO profile.case_study_blocks (case_study_id, position, type, props)
            VALUES (study.id, next_position, 'markdown', jsonb_build_object('text', part));
            next_position := next_position + 1;
          END IF;
          part := NULL;
        END IF;
        IF is_figure THEN
          SELECT f.image_id, f.image_dark_id, f.alt, f.caption INTO figure
          FROM profile.case_study_figures f
          WHERE f.case_study_id = study.id AND f.key = figure_key;
          IF FOUND THEN
            INSERT INTO profile.case_study_blocks
              (case_study_id, position, type, props, image_id, image_dark_id)
            VALUES (
              study.id, next_position, 'figure',
              jsonb_build_object('alt', figure.alt, 'caption', figure.caption),
              figure.image_id, figure.image_dark_id
            );
            next_position := next_position + 1;
          END IF;
        END IF;
      ELSE
        part := CASE WHEN part IS NULL THEN lines[i] ELSE part || E'\n' || lines[i] END;
      END IF;
    END LOOP;
  END LOOP;
END
$$;
