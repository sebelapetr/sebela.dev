// The content page contracts: a small page of site content (slug, title, Markdown body and a footer
// flag) as written and as read. A page is not about the person's work; nothing refers to it and it
// refers to nothing. Its slug is its website address, so a slug a website route already uses is
// reserved.
import { z } from "zod";

import { SlugParamsSchema } from "../profile/index.js";

/** Longest title, in characters. */
export const pageTitleMaxLength = 200;

/** Longest Markdown body, in characters. */
export const pageBodyMaxLength = 50_000;

/**
 * Top-level website segments in use or planned; no page may take one, because the website serves a
 * page at `/<slug>` and its own routes take precedence. `privacy` is the website's own privacy
 * route, which stays a route of its own. A website test keeps this list equal to the folders of its
 * `src/app` plus the planned `mcp` and `_next`, the framework's own segment, which the slug format
 * already refuses and which is listed so the website can check its routes against one list.
 */
export const reservedPageSlugs = [
  "ai-roadmap",
  "api",
  "ask",
  "case-studies",
  "cv",
  "experience",
  "health",
  "internal",
  "mcp",
  "media",
  "og",
  "privacy",
  "services",
  "_next",
] as const;

const RESERVED_SLUG = "This slug is reserved for a website route.";
const NON_EMPTY = { message: "Change at least one field." };

const nonEmpty = (change: object) => Object.keys(change).length > 0;

const InstantSchema = z.iso.datetime();

const PageSlugSchema = SlugParamsSchema.shape.slug.meta({
  description: "The stable address of the page on the website, `/<slug>`; it cannot change.",
});

const PageCreateSlugSchema = PageSlugSchema.refine(
  (slug) => !(reservedPageSlugs as readonly string[]).includes(slug),
  { error: RESERVED_SLUG },
).meta({
  description:
    "The stable address of the page on the website, `/<slug>`; it cannot change and is never " +
    `one of the website's own segments (${reservedPageSlugs.join(", ")}).`,
});

const fields = {
  title: z
    .string()
    .trim()
    .min(1)
    .max(pageTitleMaxLength)
    .meta({ description: "Plain text; the page's only heading." }),
  body: z
    .string()
    .trim()
    .min(1)
    .max(pageBodyMaxLength)
    .meta({ description: "Markdown; the website renders a safe subset of it." }),
};

const InFooterSchema = z.boolean().meta({
  description: "Whether the website's footer links to the page.",
});

/** A content page as read. */
export const PageSchema = z
  .object({
    id: z.uuid(),
    slug: PageSlugSchema,
    ...fields,
    inFooter: InFooterSchema,
    createdAt: InstantSchema,
    updatedAt: InstantSchema.meta({ description: "When the page last changed in any field." }),
  })
  .meta({ id: "Page" });

/** Every content page, ordered by title and then slug. */
export const PageListSchema = z.array(PageSchema).meta({
  id: "PageList",
  description: "Ordered by title, then slug.",
});

/** Body of creating a content page; it is left out of the footer unless `inFooter` is sent. */
export const PageCreateSchema = z
  .strictObject({
    slug: PageCreateSlugSchema,
    ...fields,
    inFooter: InFooterSchema.default(false).meta({
      description: "Whether the website's footer links to the page; `false` when omitted.",
    }),
  })
  .meta({ id: "PageCreate" });

/** Body of updating a content page: at least one field; the slug cannot change. */
export const PageUpdateSchema = z
  .strictObject({ ...fields, inFooter: InFooterSchema })
  .partial()
  .refine(nonEmpty, NON_EMPTY)
  .meta({ id: "PageUpdate" });

export type Page = z.infer<typeof PageSchema>;
export type PageList = z.infer<typeof PageListSchema>;
export type PageCreate = z.output<typeof PageCreateSchema>;
export type PageUpdate = z.output<typeof PageUpdateSchema>;
