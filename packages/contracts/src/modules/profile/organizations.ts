import { z } from "zod";

import { HttpUrlSchema, mediaReference, SlugSchema, text, timestamps } from "./fields.js";

/** A record identifier (a UUID) in either case; reads return it in lower case. */
const IDENTIFIER_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** A slug or an identifier; without flags, so OpenAPI states the same pattern. */
const REFERENCE_PATTERN =
  /^(?:[a-z0-9]+(?:-[a-z0-9]+)*|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

/**
 * Names an existing organization by its slug or by its identifier (`id`), as reads return both. A
 * value in the form of a UUID names the organization with that identifier only, any other value the
 * organization with that slug; no slug has the form of a UUID (`OrganizationCreateSchema`).
 */
export const OrganizationReferenceSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(
    REFERENCE_PATTERN,
    "Use the organization's slug (lower-case words joined by hyphens) or its identifier.",
  );

/** The slug of a new organization: never in the form of a UUID, so it cannot shadow another. */
const OrganizationSlugSchema = SlugSchema.refine((slug) => !IDENTIFIER_PATTERN.test(slug), {
  error: "A slug cannot have the form of an identifier (UUID).",
}).meta({
  description:
    "The stable, unique address of the organization, for example `northwind-freight`; never in " +
    "the form of an identifier (UUID), which addresses an organization by its `id`.",
});

/** Path parameters of a route that addresses one organization by its slug or identifier. */
export const OrganizationParamsSchema = z.strictObject({
  slug: OrganizationReferenceSchema.meta({
    description:
      "The organization's slug, or its identifier (`id`) as reads return it. A value in the form " +
      "of a UUID names the organization with that identifier.",
  }),
});

/** Writable fields of an organization, the same when written and when read. */
const organizationFields = {
  name: text(200),
  website: HttpUrlSchema.nullable().meta({ description: "The organization's own website." }),
  description: text(5000).nullable().meta({ description: "Markdown." }),
  logoId: mediaReference("The identifier of the organization's logo, an uploaded image."),
  logoDarkId: mediaReference(
    "The identifier of an optional variant of the logo for the dark theme, an uploaded image. Set only when the logo does not work on a dark background; without it the logo shows in both themes.",
  ),
};

/** An organization: a company or client that experiences refer to. */
export const OrganizationSchema = z
  .object({ id: z.uuid(), slug: SlugSchema, ...organizationFields, ...timestamps })
  .meta({ id: "Organization" });

/** Every organization, ordered by name and slug. */
export const OrganizationListSchema = z.array(OrganizationSchema).meta({
  id: "OrganizationList",
  description: "Ordered by name, ignoring case, then by slug.",
});

/** Body of creating an organization. An omitted website, description or logo variant is `null`. */
export const OrganizationCreateSchema = z
  .strictObject({
    slug: OrganizationSlugSchema,
    ...organizationFields,
    website: organizationFields.website.default(null),
    description: organizationFields.description.default(null),
    logoId: organizationFields.logoId.default(null),
    logoDarkId: organizationFields.logoDarkId.default(null),
  })
  .meta({ id: "OrganizationCreate" });

/** Body of updating an organization: at least one field; the slug cannot be changed. */
export const OrganizationUpdateSchema = z
  .strictObject(organizationFields)
  .partial()
  .refine((change) => Object.keys(change).length > 0, { error: "Change at least one field." })
  .meta({ id: "OrganizationUpdate" });

export type Organization = z.infer<typeof OrganizationSchema>;
export type OrganizationCreate = z.output<typeof OrganizationCreateSchema>;
export type OrganizationUpdate = z.output<typeof OrganizationUpdateSchema>;
