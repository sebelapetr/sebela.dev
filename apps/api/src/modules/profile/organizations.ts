import {
  OrganizationCreateSchema,
  OrganizationListSchema,
  OrganizationParamsSchema,
  OrganizationSchema,
  OrganizationUpdateSchema,
} from "@sebela/contracts";
import type { ProfileService } from "@sebela/services";

import { defineRoute, type RouteDefinition } from "../../routing.js";

const LIST = "/v1/organizations";
const ITEM = "/v1/organizations/:slug";

const ADDRESS =
  "The path names the organization by its slug or by its identifier (`id`) as reads return it; a value in the form of a UUID names the organization with that identifier.";

/**
 * The HTTP routes of the organizations, addressed by stable slug or by the identifier reads return:
 * public list and read, authenticated create, update and delete. A write addressed by identifier
 * reports and audits the organization under its slug, as every other write does. Domain errors
 * become `not_found` and `conflict`; a delete of an organization that other records still refer
 * to is a `conflict`.
 */
export function organizationRoutes(profile: ProfileService): RouteDefinition[] {
  return [
    defineRoute({
      operationId: "listOrganizations",
      method: "GET",
      path: LIST,
      access: "public",
      summary: "List the organizations",
      description: "Ordered by name, ignoring case, then by slug.",
      response: {
        status: 200,
        description: "Every organization, in order.",
        schema: OrganizationListSchema,
      },
      errors: [],
      handle: () => profile.listOrganizations(),
    }),
    defineRoute({
      operationId: "getOrganization",
      method: "GET",
      path: ITEM,
      access: "public",
      summary: "Read an organization",
      description: ADDRESS,
      params: OrganizationParamsSchema,
      response: { status: 200, description: "The organization.", schema: OrganizationSchema },
      errors: ["not_found"],
      handle: ({ params }) => profile.getOrganization(params.slug),
    }),
    defineRoute({
      operationId: "createOrganization",
      method: "POST",
      content: "organization",
      path: LIST,
      access: "private",
      summary: "Create an organization",
      description:
        "The slug is unique and stable; a taken slug is a conflict, and a slug in the form of a UUID is refused. `logoId` attaches uploaded image media, and the optional `logoDarkId` its variant for the dark theme; a PDF or unknown media is refused.",
      body: OrganizationCreateSchema,
      response: {
        status: 201,
        description: "The created organization.",
        schema: OrganizationSchema,
        location: ITEM,
      },
      errors: ["conflict"],
      handle: ({ body }) => profile.createOrganization(body),
    }),
    defineRoute({
      operationId: "updateOrganization",
      method: "PATCH",
      content: "organization",
      path: ITEM,
      access: "private",
      summary: "Update an organization",
      description: `${ADDRESS} Changes only the fields sent; \`null\` clears an optional field, such as a logo; the slug cannot change.`,
      params: OrganizationParamsSchema,
      body: OrganizationUpdateSchema,
      response: {
        status: 200,
        description: "The updated organization.",
        schema: OrganizationSchema,
      },
      errors: ["not_found"],
      handle: ({ params, body }) => profile.updateOrganization(params.slug, body),
      records: ({ result }) => [result.slug],
    }),
    defineRoute({
      operationId: "deleteOrganization",
      method: "DELETE",
      content: "organization",
      path: ITEM,
      access: "private",
      summary: "Delete an organization",
      description: `${ADDRESS} An organization that other records, such as experiences, still refer to is not deleted; remove those references first.`,
      params: OrganizationParamsSchema,
      response: { status: 204, description: "The organization was deleted." },
      errors: ["not_found", "conflict"],
      // The deleted organization names its slug for the change report; the response has no body.
      handle: ({ params }) => profile.deleteOrganization(params.slug),
      records: ({ result }) => [result.slug],
    }),
  ];
}
