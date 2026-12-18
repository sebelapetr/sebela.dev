import { z } from "zod";

import { HttpUrlSchema, mediaReference, SitePathSchema, text } from "./fields.js";

export const PersonLinkSchema = z
  .strictObject({
    label: text(100),
    url: HttpUrlSchema,
  })
  .meta({ id: "PersonLink", description: "A link of the person, in its intended order." });

export const CollaborationStepSchema = z
  .strictObject({
    title: text(100),
    description: text(1000).meta({ description: "Markdown." }),
  })
  .meta({
    id: "CollaborationStep",
    description: "One step of how the person works with a client, in its intended order.",
  });

export const FocusAreaSchema = z
  .strictObject({
    title: text(60).meta({ description: "Plain text: the name of the area." }),
    sentence: text(240).meta({ description: "Plain text: one sentence on the area." }),
  })
  .meta({
    id: "FocusArea",
    description: "One area of the person's work, shown on the homepage, in its intended order.",
  });

export const AssistantEvidenceItemSchema = z
  .strictObject({
    value: text(8).meta({
      description: "The number as shown, at most eight characters, for example `42/42` or `1.2 s`.",
    }),
    label: text(40).meta({
      description: "What the number measures, for example `test cases passed`.",
    }),
  })
  .meta({ id: "AssistantEvidenceItem", description: "One number of the assistant evidence." });

export const AssistantEvidenceLinkSchema = z
  .strictObject({
    label: text(60).meta({
      description: "The text of the link, for example `Read the case study`.",
    }),
    href: SitePathSchema,
  })
  .meta({
    id: "AssistantEvidenceLink",
    description:
      "Where the evidence is explained, a path within the site; external addresses are rejected.",
  });

export const AssistantEvidenceSchema = z
  .strictObject({
    label: text(60).meta({ description: "Plain text: what the evidence is about." }),
    status: text(30).meta({
      description: "Plain text: the word of the status tag, for example `Passing`.",
    }),
    items: z.array(AssistantEvidenceItemSchema).min(2).max(3).meta({
      description: "Two or three numbers, in their intended order.",
    }),
    link: AssistantEvidenceLinkSchema,
  })
  .meta({
    id: "AssistantEvidence",
    description:
      "Evaluation evidence of the website's assistant, shown under the hero chat. The numbers " +
      "match the latest accepted evaluation run described in the site's case study.",
  });

const LINE_BREAK_RULE = "Write it on one line, without line breaks.";
const UNIQUE_NAMES = "List each alternate name once, different from the name, ignoring case.";

/** Plain text on one line: trimmed, non-empty, at most `max` characters, no line break. */
const oneLine = (max: number) => text(max).regex(/^[^\r\n]*$/, LINE_BREAK_RULE);

/** The comparison key of a name: trimmed and lower-cased. */
const nameKey = (name: string) => name.trim().toLowerCase();

/**
 * Each alternate name differs from the earlier ones and from the name, ignoring case. Checked
 * when the name is in the same body; otherwise only among the alternate names.
 */
function distinctAlternateNames(
  value: { name?: string | undefined; alternateNames?: string[] | undefined },
  context: z.core.$RefinementCtx,
) {
  const seen = new Set(value.name === undefined ? [] : [nameKey(value.name)]);
  value.alternateNames?.forEach((alternate, index) => {
    const key = nameKey(alternate);
    if (seen.has(key)) {
      context.addIssue({ code: "custom", message: UNIQUE_NAMES, path: ["alternateNames", index] });
    }
    seen.add(key);
  });
}

/** Required writable fields of the person. */
const required = {
  name: text(200),
  headline: text(300),
  shortBio: text(2000).meta({ description: "Markdown." }),
};

/** Optional writable fields of the person; `null` means not set. */
const optional = {
  longBio: text(20000).nullable().meta({ description: "Markdown." }),
  location: text(200).nullable(),
  email: z.email().max(320).nullable(),
  links: z.array(PersonLinkSchema).max(20),
  availability: text(500).nullable(),
  careerStartedOn: z.iso.date().nullable().meta({ description: "The date the career started." }),
  servicesIntro: text(2000)
    .nullable()
    .meta({ description: "Markdown: the introduction of the services page, before the services." }),
  collaborationSteps: z.array(CollaborationStepSchema).max(8).meta({
    description: "How the person works with a client, as steps in their intended order.",
  }),
  servicesNote: text(2000)
    .nullable()
    .meta({
      description:
        "Markdown: the note before the services page's closing action, for example what is " +
        "long-standing practice and what is a newer focus.",
    }),
  experienceSummary: text(300)
    .nullable()
    .meta({
      description:
        "Plain text: one sentence on what the experience is about, shown after the years of " +
        "experience on the homepage.",
    }),
  assistantEvidence: AssistantEvidenceSchema.nullable(),
  focusAreas: z
    .array(FocusAreaSchema)
    .max(6)
    .meta({
      description:
        "The areas of the person's work the homepage shows under What I do, at most six, in their " +
        "intended order. A list replaces the stored one as a whole; an empty list clears them.",
    }),
  alternateNames: z
    .array(oneLine(200))
    .max(5)
    .meta({
      description:
        "Plain text: other spellings of the person's name that people search for, for example " +
        "the name without diacritics, at most five, in their intended order. The website gives " +
        "them to search engines as the Person's alternate names. Each is on one line and differs " +
        "from the name and from the others, ignoring case. A list replaces the stored one as a " +
        "whole; an empty list clears them.",
    }),
  searchTitle: oneLine(60)
    .nullable()
    .meta({
      description:
        "Plain text on one line: the homepage's title in search results and link previews, at " +
        "most 60 characters. Unset, the website uses the name and the headline.",
    }),
  searchDescription: oneLine(160)
    .nullable()
    .meta({
      description:
        "Plain text on one line: the homepage's description in search results and link " +
        "previews, about 150 and at most 160 characters. Unset, the website uses the start of the short bio.",
    }),
  photoId: mediaReference("The identifier of the person's photo, an uploaded image."),
  cvPdfId: mediaReference(
    "The identifier of the current CV PDF, an uploaded, manually prepared PDF. It is never generated.",
  ),
  cvShowLogos: z.boolean().meta({
    description:
      "Whether the printable CV shows the organization and education logos, small: on screen in the variant of the current theme, in print always the light logo. Off by default; off keeps the CV without logos.",
  }),
};

/** The person, the singleton profile record. */
export const PersonSchema = z
  .object({
    id: z.uuid(),
    ...required,
    ...optional,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "Person" });

/**
 * Body of creating the person. Unknown fields are rejected; unset optional fields become empty and
 * the CV logos are off.
 */
export const PersonCreateSchema = z
  .strictObject({
    ...required,
    longBio: optional.longBio.default(null),
    location: optional.location.default(null),
    email: optional.email.default(null),
    links: optional.links.default([]),
    availability: optional.availability.default(null),
    careerStartedOn: optional.careerStartedOn.default(null),
    servicesIntro: optional.servicesIntro.default(null),
    collaborationSteps: optional.collaborationSteps.default([]),
    servicesNote: optional.servicesNote.default(null),
    experienceSummary: optional.experienceSummary.default(null),
    assistantEvidence: optional.assistantEvidence.default(null),
    focusAreas: optional.focusAreas.default([]),
    alternateNames: optional.alternateNames.default([]),
    searchTitle: optional.searchTitle.default(null),
    searchDescription: optional.searchDescription.default(null),
    photoId: optional.photoId.default(null),
    cvPdfId: optional.cvPdfId.default(null),
    cvShowLogos: optional.cvShowLogos.default(false),
  })
  .superRefine(distinctAlternateNames)
  .meta({ id: "PersonCreate" });

/** Body of updating the person: at least one field; only the fields sent are changed. */
export const PersonUpdateSchema = z
  .strictObject({ ...required, ...optional })
  .partial()
  .refine((change) => Object.keys(change).length > 0, { error: "Change at least one field." })
  .superRefine(distinctAlternateNames)
  .meta({ id: "PersonUpdate" });

export type PersonLink = z.infer<typeof PersonLinkSchema>;
export type AssistantEvidence = z.infer<typeof AssistantEvidenceSchema>;
export type AssistantEvidenceItem = z.infer<typeof AssistantEvidenceItemSchema>;
export type AssistantEvidenceLink = z.infer<typeof AssistantEvidenceLinkSchema>;
export type CollaborationStep = z.infer<typeof CollaborationStepSchema>;
export type FocusArea = z.infer<typeof FocusAreaSchema>;
export type Person = z.infer<typeof PersonSchema>;
export type PersonCreate = z.output<typeof PersonCreateSchema>;
export type PersonUpdate = z.output<typeof PersonUpdateSchema>;
