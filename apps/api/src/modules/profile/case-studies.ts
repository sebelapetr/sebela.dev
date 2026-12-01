import {
  CaseStudyCreateSchema,
  CaseStudySchema,
  CaseStudyUpdateSchema,
  ExplorationCaseStudySchema,
  SlugParamsSchema,
} from "@sebela/contracts";
import type { ProfileService } from "@sebela/services";

import { defineRoute, type RouteDefinition } from "../../routing.js";

/** The case study of the project with the slug; a project has at most one. */
const ITEM = "/v1/projects/:slug/case-study";
/** The `Location` of a created case study, filled from the slug of its project. */
const LOCATION = "/v1/projects/:project/case-study";

/**
 * The HTTP routes of the case studies, addressed through their project's stable slug: public read,
 * authenticated create, update and delete. An unknown project or a project without a case study is
 * `not_found`; a second case study of a project is a `conflict`.
 */
export function caseStudyRoutes(profile: ProfileService): RouteDefinition[] {
  return [
    defineRoute({
      operationId: "getCaseStudy",
      method: "GET",
      path: ITEM,
      access: "public",
      summary: "Read the case study of a project",
      description:
        "The long-form narrative of the project and the person's role in it, as typed content blocks in reading order; Markdown text is returned as written, never as HTML. The project's own read carries the same case study.",
      params: SlugParamsSchema,
      response: { status: 200, description: "The case study.", schema: CaseStudySchema },
      errors: ["not_found"],
      handle: ({ params }) => profile.getCaseStudy(params.slug),
    }),
    defineRoute({
      operationId: "createCaseStudy",
      method: "POST",
      content: "case-study",
      path: ITEM,
      access: "private",
      summary: "Create the case study of a project",
      description:
        "Stores the case study of the existing project named in the path. A project has at most one case study; a second one, also from a competing create, is a conflict. The narrative is one to 100 typed content blocks (`{ type, props }`), each validated by its type; an unknown type or prop, HTML in a plain-text prop, a Markdown image or an unsafe diagram source is refused; nothing is loaded from outside the site, although Markdown links may point anywhere, and a figure block names uploaded images with alt text and a caption.",
      params: SlugParamsSchema,
      body: CaseStudyCreateSchema,
      response: {
        status: 201,
        description: "The created case study.",
        schema: CaseStudySchema,
        location: LOCATION,
      },
      errors: ["not_found", "conflict"],
      handle: ({ params, body }) => profile.createCaseStudy(params.slug, body),
    }),
    defineRoute({
      operationId: "updateCaseStudy",
      method: "PATCH",
      content: "case-study",
      path: ITEM,
      access: "private",
      summary: "Update the case study of a project",
      description:
        "Changes only the fields sent; the project it belongs to cannot change. A sent `blocks` list replaces every block; omitted, the blocks are kept.",
      params: SlugParamsSchema,
      body: CaseStudyUpdateSchema,
      response: { status: 200, description: "The updated case study.", schema: CaseStudySchema },
      errors: ["not_found"],
      handle: ({ params, body }) => profile.updateCaseStudy(params.slug, body),
    }),
    defineRoute({
      operationId: "deleteCaseStudy",
      method: "DELETE",
      content: "case-study",
      path: ITEM,
      access: "private",
      summary: "Delete the case study of a project",
      description:
        "Removes the case study and leaves the project. A project with a case study cannot be deleted until its case study is.",
      params: SlugParamsSchema,
      response: { status: 204, description: "The case study was deleted." },
      errors: ["not_found"],
      handle: async ({ params }) => {
        await profile.deleteCaseStudy(params.slug);
        return undefined;
      },
    }),
  ];
}

/** The case study of the exploration with the slug; an exploration has at most one. */
const EXPLORATION_ITEM = "/v1/explorations/:slug/case-study";
/** The `Location` of a created exploration case study, filled from its exploration's slug. */
const EXPLORATION_LOCATION = "/v1/explorations/:exploration/case-study";

/**
 * The HTTP routes of the explorations' case studies, addressed through the exploration's stable
 * slug and shaped like a project's: public read, authenticated create, update and delete. An
 * unknown exploration or one without a case study is `not_found`; a second one is a `conflict`.
 */
export function explorationCaseStudyRoutes(profile: ProfileService): RouteDefinition[] {
  return [
    defineRoute({
      operationId: "getExplorationCaseStudy",
      method: "GET",
      path: EXPLORATION_ITEM,
      access: "public",
      summary: "Read the case study of an exploration",
      description:
        "The long-form narrative of the exploration and the person's role in it, as typed content blocks in reading order; Markdown text is returned as written, never as HTML. The exploration's own read carries the same case study.",
      params: SlugParamsSchema,
      response: {
        status: 200,
        description: "The case study.",
        schema: ExplorationCaseStudySchema,
      },
      errors: ["not_found"],
      handle: ({ params }) => profile.getExplorationCaseStudy(params.slug),
    }),
    defineRoute({
      operationId: "createExplorationCaseStudy",
      method: "POST",
      content: "exploration-case-study",
      path: EXPLORATION_ITEM,
      access: "private",
      summary: "Create the case study of an exploration",
      description:
        "Stores the case study of the existing exploration named in the path. An exploration has at most one case study; a second one, also from a competing create, is a conflict. The narrative is one to 100 typed content blocks (`{ type, props }`), each validated by its type; an unknown type or prop, HTML in a plain-text prop, a Markdown image or an unsafe diagram source is refused; nothing is loaded from outside the site, although Markdown links may point anywhere, and a figure block names uploaded images with alt text and a caption.",
      params: SlugParamsSchema,
      body: CaseStudyCreateSchema,
      response: {
        status: 201,
        description: "The created case study.",
        schema: ExplorationCaseStudySchema,
        location: EXPLORATION_LOCATION,
      },
      errors: ["not_found", "conflict"],
      handle: ({ params, body }) => profile.createExplorationCaseStudy(params.slug, body),
    }),
    defineRoute({
      operationId: "updateExplorationCaseStudy",
      method: "PATCH",
      content: "exploration-case-study",
      path: EXPLORATION_ITEM,
      access: "private",
      summary: "Update the case study of an exploration",
      description:
        "Changes only the fields sent; the exploration it belongs to cannot change. A sent `blocks` list replaces every block; omitted, the blocks are kept.",
      params: SlugParamsSchema,
      body: CaseStudyUpdateSchema,
      response: {
        status: 200,
        description: "The updated case study.",
        schema: ExplorationCaseStudySchema,
      },
      errors: ["not_found"],
      handle: ({ params, body }) => profile.updateExplorationCaseStudy(params.slug, body),
    }),
    defineRoute({
      operationId: "deleteExplorationCaseStudy",
      method: "DELETE",
      content: "exploration-case-study",
      path: EXPLORATION_ITEM,
      access: "private",
      summary: "Delete the case study of an exploration",
      description:
        "Removes the case study and leaves the exploration. An exploration with a case study cannot be deleted until its case study is.",
      params: SlugParamsSchema,
      response: { status: 204, description: "The case study was deleted." },
      errors: ["not_found"],
      handle: async ({ params }) => {
        await profile.deleteExplorationCaseStudy(params.slug);
        return undefined;
      },
    }),
  ];
}
