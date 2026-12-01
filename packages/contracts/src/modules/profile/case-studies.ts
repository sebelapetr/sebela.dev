import { z } from "zod";

import { key, SlugSchema, text, timestamps } from "./fields.js";

/** The narrative of a case study, the same when written and when read. */
const narrativeFields = {
  role: text(500).meta({
    description:
      "The person's own role in the project or exploration, as plain text, for example " +
      "`Lead engineer`.",
  }),
  body: text(50000).meta({
    description:
      "The long-form account of the project or exploration. Markdown, stored as written; never " +
      "HTML.",
  }),
};

/**
 * One figure of a case study: an uploaded image, with an optional dark-theme variant, its alt text
 * and a caption. The body shows it where a line reads `![](figure:<key>)`; images from anywhere
 * else are never shown.
 */
export const CaseStudyFigureSchema = z
  .strictObject({
    key: key(
      "The figure's name within its case study, for example `route-map`; the body refers to it " +
        "as `![](figure:route-map)` on a line of its own.",
    ),
    imageId: z.uuid().meta({ description: "The identifier of the figure, an uploaded image." }),
    imageDarkId: z
      .uuid()
      .nullable()
      .default(null)
      .meta({
        description:
          "The identifier of an uploaded image shown instead in the dark theme, or `null` to show " +
          "the same image in both themes.",
      }),
    alt: text(500).meta({ description: "What the image shows, for readers who cannot see it." }),
    caption: text(1000).meta({ description: "The visible caption under the image. Plain text." }),
  })
  .meta({ id: "CaseStudyFigure" });

const UNIQUE_FIGURES = "Give each figure its own key.";

const figuresField = z
  .array(CaseStudyFigureSchema)
  .max(30)
  .superRefine((figures, context) => {
    if (new Set(figures.map((figure) => figure.key)).size !== figures.length) {
      context.addIssue({ code: "custom", message: UNIQUE_FIGURES });
    }
  })
  .meta({
    description:
      "The figures the body can show, in their intended order. A sent list replaces every " +
      "stored figure; an omitted one keeps them. Every `figure:` reference in the body must name " +
      "one of them; a figure the body does not name is kept but not shown.",
  });

/**
 * The long-form case study of a project. A project has at most one; it is addressed through its
 * project at `/v1/projects/{slug}/case-study`.
 */
export const CaseStudySchema = z
  .object({
    id: z.uuid(),
    project: SlugSchema.meta({ description: "The slug of the project the case study explains." }),
    ...narrativeFields,
    figures: figuresField,
    ...timestamps,
  })
  .meta({ id: "CaseStudy" });

/**
 * Body of creating the case study of a project or an exploration; the owner is named by the
 * address. Omitted figures are empty.
 */
export const CaseStudyCreateSchema = z
  .strictObject({ ...narrativeFields, figures: figuresField.default([]) })
  .meta({ id: "CaseStudyCreate" });

/**
 * Body of updating a case study: at least one field; only the fields sent change, and a sent
 * figure list replaces the stored one.
 */
export const CaseStudyUpdateSchema = z
  .strictObject({ ...narrativeFields, figures: figuresField })
  .partial()
  .refine((change) => Object.keys(change).length > 0, { message: "Change at least one field." })
  .meta({ id: "CaseStudyUpdate" });

/**
 * The long-form case study of an exploration: the same narrative as a project's, owned by the
 * exploration instead. An exploration has at most one; it is addressed through its exploration at
 * `/v1/explorations/{slug}/case-study`.
 */
export const ExplorationCaseStudySchema = z
  .object({
    id: z.uuid(),
    exploration: SlugSchema.meta({
      description: "The slug of the exploration the case study explains.",
    }),
    ...narrativeFields,
    figures: figuresField,
    ...timestamps,
  })
  .meta({ id: "ExplorationCaseStudy" });

export type CaseStudyFigure = z.output<typeof CaseStudyFigureSchema>;
export type CaseStudy = z.infer<typeof CaseStudySchema>;
export type ExplorationCaseStudy = z.infer<typeof ExplorationCaseStudySchema>;
export type CaseStudyCreate = z.output<typeof CaseStudyCreateSchema>;
export type CaseStudyUpdate = z.output<typeof CaseStudyUpdateSchema>;
