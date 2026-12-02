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
-- becomes a figure block (or nothing, for a key without a figure). A paragraph ends at a blank
-- line and where a heading, fence, quote, list, table, thematic break or HTML block starts, and
-- it starts after a heading, fence or break; a line inside fenced code is never a figure. The
-- text between figures becomes Markdown blocks with every other image removed, because the page
-- never showed them and blocks refuse them; image syntax in code stays as text, and a `![` that
-- is no image is escaped, as the page showed it literally. Two helper functions do the inline
-- work and are dropped at the end. `body` and `case_study_figures` stay for the previous release.
CREATE FUNCTION profile.case_study_blocks_strip_inline(prose text, body text) RETURNS text
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  n integer := length(prose);
  k integer := 1;
  result text := '';
  c text;
  run integer;
  j integer;
  other integer;
  closing integer;
  depth integer;
  label_end integer;
  target_end integer;
  label text;
  bare_bang boolean := false;
BEGIN
  WHILE k <= n LOOP
    c := substr(prose, k, 1);
    IF c = '\' THEN
      -- A backslash escape is copied as it is.
      result := result || substr(prose, k, 2);
      k := k + 2;
      bare_bang := false;
    ELSIF c = '`' THEN
      -- A code span runs to the next backtick run of the same length; without one the run is text.
      run := length(substring(substr(prose, k) FROM '^`+'));
      j := k + run;
      closing := NULL;
      WHILE j <= n AND closing IS NULL LOOP
        IF substr(prose, j, 1) = '`' THEN
          other := length(substring(substr(prose, j) FROM '^`+'));
          IF other = run THEN closing := j; END IF;
          j := j + other;
        ELSE
          j := j + 1;
        END IF;
      END LOOP;
      IF closing IS NULL THEN
        result := result || repeat('`', run);
        k := k + run;
      ELSE
        result := result || substr(prose, k, closing + run - k);
        k := closing + run;
      END IF;
      bare_bang := false;
    ELSIF c = '!' AND substr(prose, k + 1, 1) = '[' THEN
      -- An image: its label, with nested brackets, then a target in parentheses or a reference.
      depth := 0;
      label_end := NULL;
      j := k + 1;
      WHILE j <= n AND label_end IS NULL LOOP
        c := substr(prose, j, 1);
        IF c = '\' THEN
          j := j + 1;
        ELSIF c = '[' THEN
          depth := depth + 1;
        ELSIF c = ']' THEN
          depth := depth - 1;
          IF depth = 0 THEN label_end := j; END IF;
        END IF;
        j := j + 1;
      END LOOP;
      target_end := NULL;
      label := NULL;
      IF label_end IS NOT NULL AND substr(prose, label_end + 1, 1) = '(' THEN
        depth := 0;
        j := label_end + 1;
        WHILE j <= n AND target_end IS NULL LOOP
          c := substr(prose, j, 1);
          IF c = '\' THEN
            j := j + 1;
          ELSIF c = '(' THEN
            depth := depth + 1;
          ELSIF c = ')' THEN
            depth := depth - 1;
            IF depth = 0 THEN target_end := j; END IF;
          END IF;
          j := j + 1;
        END LOOP;
      END IF;
      IF target_end IS NULL AND label_end IS NOT NULL THEN
        -- A reference image was shown only when its reference is defined.
        j := position(']' IN substr(prose, label_end + 2));
        IF substr(prose, label_end + 1, 1) = '[' AND j > 0 THEN
          label := substr(prose, label_end + 2, j - 1);
          target_end := label_end + 1 + j;
        END IF;
        IF label IS NULL OR btrim(label) = '' THEN
          label := substr(prose, k + 2, label_end - k - 2);
          IF target_end IS NULL THEN target_end := label_end; END IF;
        END IF;
        IF position(lower('[' || btrim(label) || ']:') IN lower(body)) = 0 THEN
          target_end := NULL;
        END IF;
      END IF;
      IF target_end IS NULL THEN
        result := result || '\!';
        k := k + 1;
        bare_bang := false;
      ELSE
        k := target_end + 1;
      END IF;
    ELSE
      IF c = '[' AND bare_bang THEN
        -- A removed image must not join an exclamation mark and a bracket into a new one.
        result := left(result, -1) || '\!';
      END IF;
      result := result || c;
      k := k + 1;
      bare_bang := c = '!';
    END IF;
  END LOOP;
  RETURN result;
END
$$;
--> statement-breakpoint
CREATE FUNCTION profile.case_study_blocks_strip_images(part text, body text) RETURNS text
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  line text;
  marker text;
  fence text;
  prose text;
  kept text[] := '{}';
BEGIN
  FOREACH line IN ARRAY string_to_array(part, E'\n') LOOP
    marker := substring(line FROM '^ {0,3}(`{3,}|~{3,})');
    IF fence IS NULL AND marker IS NULL THEN
      prose := CASE WHEN prose IS NULL THEN line ELSE prose || E'\n' || line END;
      CONTINUE;
    END IF;
    IF fence IS NULL THEN
      fence := marker;
    ELSIF marker IS NOT NULL AND starts_with(marker, fence) AND btrim(line) = marker THEN
      fence := NULL;
    END IF;
    IF prose IS NOT NULL THEN
      kept := kept || profile.case_study_blocks_strip_inline(prose, body);
      prose := NULL;
    END IF;
    kept := kept || line;
  END LOOP;
  IF prose IS NOT NULL THEN
    kept := kept || profile.case_study_blocks_strip_inline(prose, body);
  END IF;
  RETURN array_to_string(kept, E'\n');
END
$$;
--> statement-breakpoint
DO $$
DECLARE
  study record;
  lines text[];
  line_count integer;
  i integer;
  part text;
  marker text;
  fence text;
  previous text;
  following text;
  figure_key text;
  figure record;
  next_position integer;
  is_figure boolean;
BEGIN
  FOR study IN SELECT id, body FROM profile.case_studies LOOP
    lines := regexp_split_to_array(study.body, E'\r?\n');
    line_count := coalesce(array_length(lines, 1), 0);
    part := NULL;
    fence := NULL;
    next_position := 0;
    FOR i IN 1 .. line_count + 1 LOOP
      is_figure := false;
      figure_key := NULL;
      IF i <= line_count THEN
        marker := substring(lines[i] FROM '^ {0,3}(`{3,}|~{3,})');
        IF fence IS NOT NULL THEN
          IF marker IS NOT NULL AND starts_with(marker, fence) AND btrim(lines[i]) = marker THEN
            fence := NULL;
          END IF;
        ELSIF marker IS NOT NULL THEN
          fence := marker;
        ELSE
          figure_key := substring(
            lines[i] FROM '^ {0,3}!\[[^\]]*\]\(\s*<?figure:([^)\s>]*)>?(?:\s[^)]*)?\)\s*$'
          );
        END IF;
        IF figure_key IS NOT NULL THEN
          previous := CASE WHEN i > 1 THEN lines[i - 1] END;
          following := CASE WHEN i < line_count THEN lines[i + 1] END;
          is_figure := (
            previous IS NULL
            OR previous ~ '^\s*$'
            OR previous ~ '^ {0,3}#{1,6}([ \t]|$)'
            OR previous ~ '^ {0,3}(`{3,}|~{3,})\s*$'
            OR previous ~ '^ {0,3}(=+|-+)[ \t]*$'
            OR previous ~ '^ {0,3}((\*[ \t]*){3,}|(_[ \t]*){3,}|(-[ \t]*){3,})$'
            OR previous ~ '-->\s*$'
          ) AND (
            following IS NULL
            OR following ~ '^\s*$'
            OR following ~ '^ {0,3}#{1,6}([ \t]|$)'
            OR following ~ '^ {0,3}(`{3,}|~{3,})'
            OR following ~ '^ {0,3}>'
            OR following ~ '^ {0,3}[-+*][ \t]+\S'
            OR following ~ '^ {0,3}1[.)][ \t]+\S'
            OR following ~ '^ {0,3}((\*[ \t]*){3,}|(_[ \t]*){3,})$'
            OR (following ~ '^ {0,3}(-[ \t]*){3,}$' AND following !~ '^ {0,3}-+[ \t]*$')
            OR (
              following ~ '\|'
              AND i + 1 < line_count
              AND lines[i + 2] ~ '\|'
              AND lines[i + 2] ~ '^ {0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$'
            )
            OR following ~* '^ {0,3}<(!--|\?|![a-z]|!\[CDATA\[|(script|pre|style|textarea)([ \t>]|$))'
            OR following ~* '^ {0,3}</?(address|article|aside|blockquote|details|div|dl|fieldset|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|section|summary|table|ul)([ \t/>]|$)'
          );
        END IF;
      END IF;
      IF i > line_count OR is_figure THEN
        IF part IS NOT NULL THEN
          part := btrim(profile.case_study_blocks_strip_images(part, study.body), E' \t\r\n');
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
--> statement-breakpoint
DROP FUNCTION profile.case_study_blocks_strip_images(text, text);
--> statement-breakpoint
DROP FUNCTION profile.case_study_blocks_strip_inline(text, text);
