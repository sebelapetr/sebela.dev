// The content pages' HTTP routes: public reads of every page and of one by slug, and authenticated
// create, update and delete. A page is site content beside the profile and the roadmap; nothing
// references it, so a delete is refused only when the page is missing.
import {
  PageCreateSchema,
  PageListSchema,
  PageSchema,
  PageUpdateSchema,
  SlugParamsSchema,
} from "@sebela/contracts";
import type { PageService } from "@sebela/services";

import { defineRoute, type RouteDefinition } from "../../routing.js";

const PAGES = "/v1/pages";
const PAGE = "/v1/pages/:slug";

/** The routes of the content pages. */
export function pageRoutes(pages: PageService): RouteDefinition[] {
  return [
    defineRoute({
      operationId: "listPages",
      method: "GET",
      path: PAGES,
      access: "public",
      summary: "Read the content pages",
      description:
        "Every content page with all its fields, the footer flag among them. Ordered by title, " +
        "then slug; no filter, paging or sorting. None is the valid empty list.",
      response: { status: 200, description: "The content pages.", schema: PageListSchema },
      errors: [],
      handle: () => pages.listPages(),
    }),
    defineRoute({
      operationId: "getPage",
      method: "GET",
      path: PAGE,
      access: "public",
      summary: "Read a content page",
      params: SlugParamsSchema,
      response: { status: 200, description: "The content page.", schema: PageSchema },
      errors: ["not_found"],
      handle: ({ params }) => pages.getPage(params.slug),
    }),
    defineRoute({
      operationId: "createPage",
      method: "POST",
      content: "page",
      path: PAGES,
      access: "private",
      summary: "Add a content page",
      description:
        "The slug is unique and stable; a taken slug is a conflict, and a slug one of the " +
        "website's own routes uses is refused (`validation_failed` on `slug`). An omitted " +
        "`inFooter` leaves the page out of the footer.",
      body: PageCreateSchema,
      response: {
        status: 201,
        description: "The created content page.",
        schema: PageSchema,
        location: PAGE,
      },
      errors: ["conflict"],
      handle: ({ body }) => pages.createPage(body),
    }),
    defineRoute({
      operationId: "updatePage",
      method: "PATCH",
      content: "page",
      path: PAGE,
      access: "private",
      summary: "Update a content page",
      description: "Changes only the fields sent; the slug cannot change.",
      params: SlugParamsSchema,
      body: PageUpdateSchema,
      response: { status: 200, description: "The updated content page.", schema: PageSchema },
      errors: ["not_found"],
      handle: ({ params, body }) => pages.updatePage(params.slug, body),
    }),
    defineRoute({
      operationId: "deletePage",
      method: "DELETE",
      content: "page",
      path: PAGE,
      access: "private",
      summary: "Delete a content page",
      description: "Nothing references it, so it is deleted unless it is missing.",
      params: SlugParamsSchema,
      response: { status: 204, description: "The content page was deleted." },
      errors: ["not_found"],
      handle: async ({ params }) => {
        await pages.deletePage(params.slug);
        return undefined;
      },
    }),
  ];
}
