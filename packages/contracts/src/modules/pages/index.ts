// The content page contracts (stub, replaced by the implementation).
import { z } from "zod";

export const pageTitleMaxLength = 200;
export const pageBodyMaxLength = 50_000;
export const reservedPageSlugs: readonly string[] = [];

const fields = { slug: z.string(), title: z.string(), body: z.string(), inFooter: z.boolean() };

export const PageSchema = z.object({
  id: z.uuid(),
  ...fields,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export const PageListSchema = z.array(PageSchema);
export const PageCreateSchema = z.object(fields);
export const PageUpdateSchema = z.object(fields).partial();

export type Page = z.infer<typeof PageSchema>;
export type PageList = z.infer<typeof PageListSchema>;
export type PageCreate = z.output<typeof PageCreateSchema>;
export type PageUpdate = z.output<typeof PageUpdateSchema>;
