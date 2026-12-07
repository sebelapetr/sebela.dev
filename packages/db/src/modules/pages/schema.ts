import { boolean, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** Site content: records the website shows that are not about the person's work. */
export const siteSchema = pgSchema("site");

/** Content pages: a slug, a plain-text title, a Markdown body and whether the footer links to it. */
export const pages = siteSchema.table("pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  inFooter: boolean("in_footer").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
