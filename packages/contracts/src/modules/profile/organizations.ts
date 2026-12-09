import { z } from "zod";

import { SlugParamsSchema } from "./catalogs.js";
import { HttpUrlSchema, mediaReference, SlugSchema, text, timestamps } from "./fields.js";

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
    slug: SlugSchema,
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

/** Stub until the identifier is accepted. */
export const OrganizationParamsSchema = SlugParamsSchema;
