import { asc, eq, sql } from "drizzle-orm";

import type { Database } from "../../database.js";
import { isStillReferenced } from "./database-errors.js";
import { checkMediaReferences, type MediaReference, refusingMedia } from "./media.js";
import { organizations } from "./schema.js";
import type { OrganizationMedia, OrganizationPersistence } from "./types.js";

/** The returned columns of an organization, also when another record resolves it. */
export const organizationColumns = {
  id: organizations.id,
  slug: organizations.slug,
  name: organizations.name,
  website: organizations.website,
  description: organizations.description,
  logoId: organizations.logoId,
  logoDarkId: organizations.logoDarkId,
  createdAt: organizations.createdAt,
  updatedAt: organizations.updatedAt,
};

/** The form of a record identifier (a UUID), in either case. */
const IDENTIFIER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The condition that selects the organization a slug or identifier names, as reads return both: a
 * value in the form of a UUID is compared with the identifier only, anything else with the slug.
 * A slug in the form of a UUID can therefore never shadow another organization; the contract
 * refuses such a slug when an organization is created.
 */
export function organizationNamed(identifier: string) {
  return IDENTIFIER.test(identifier)
    ? eq(organizations.id, identifier.toLowerCase())
    : eq(organizations.slug, identifier);
}

/** Both logo variants must be images. */
const logo = (fields: Partial<OrganizationMedia>): MediaReference[] => [
  { field: "logoId", id: fields.logoId, kind: "image" },
  { field: "logoDarkId", id: fields.logoDarkId, kind: "image" },
];

/** `clock_timestamp()`, not `now()`: it advances also within one transaction. */
const now = sql`clock_timestamp()`;

/**
 * The organizations, each found, updated and deleted by its slug or its identifier. Slugs are
 * unique in the database, so concurrent creates of one slug leave exactly one row; referencing
 * tables hold foreign keys, so a referenced row is never deleted. A write that sets a logo variant
 * checks it and locks it in the same transaction.
 */
export function createOrganizationPersistence(db: Database): OrganizationPersistence {
  return {
    listOrganizations() {
      return db
        .select(organizationColumns)
        .from(organizations)
        .orderBy(asc(sql`lower(${organizations.name})`), asc(organizations.slug));
    },
    async findOrganization(identifier) {
      const [row] = await db
        .select(organizationColumns)
        .from(organizations)
        .where(organizationNamed(identifier));
      return row ?? null;
    },
    createOrganization(fields) {
      return refusingMedia(() =>
        db.transaction(async (tx) => {
          await checkMediaReferences(tx, logo(fields));
          const [row] = await tx
            .insert(organizations)
            .values(fields)
            .onConflictDoNothing({ target: organizations.slug })
            .returning(organizationColumns);
          return row
            ? ({ ok: true, organization: row } as const)
            : ({ ok: false, reason: "conflict" } as const);
        }),
      );
    },
    updateOrganization(identifier, changes) {
      return refusingMedia(() =>
        db.transaction(async (tx) => {
          await checkMediaReferences(tx, logo(changes));
          const [row] = await tx
            .update(organizations)
            .set({ ...changes, updatedAt: now })
            .where(organizationNamed(identifier))
            .returning(organizationColumns);
          return row
            ? ({ ok: true, organization: row } as const)
            : ({ ok: false, reason: "not_found" } as const);
        }),
      );
    },
    async deleteOrganization(identifier) {
      try {
        const [row] = await db
          .delete(organizations)
          .where(organizationNamed(identifier))
          .returning(organizationColumns);
        return row ? { ok: true, organization: row } : { ok: false, reason: "not_found" };
      } catch (error) {
        if (isStillReferenced(error)) return { ok: false, reason: "referenced" };
        throw error;
      }
    },
  };
}
