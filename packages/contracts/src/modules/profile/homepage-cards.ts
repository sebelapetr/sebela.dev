// The homepage card of a selected project or exploration; private to the profile module.
import { z } from "zod";

import { text } from "./fields.js";

/** An absolute `https` address with a domain host; a card links nowhere else. */
const HttpsUrlSchema = z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(2048);

const HomepageCardFactSchema = z
  .strictObject({
    label: text(30).meta({ description: "What the fact is about, for example `Framework`." }),
    value: text(40).meta({ description: "The fact itself, for example `LangGraph`." }),
  })
  .meta({ id: "HomepageCardFact" });

const HomepageCardLinkSchema = z
  .strictObject({
    label: text(40).meta({ description: "The link text, for example `Visit example.com`." }),
    url: HttpsUrlSchema.meta({ description: "An absolute `https` address." }),
  })
  .meta({ id: "HomepageCardLink" });

/** The card fields a project and an exploration share. */
const cardFields = {
  category: text(60).meta({
    description: "A short category shown above the name, for example `Applied AI · Open Source`.",
  }),
  teaser: text(240).meta({
    description: "One or two plain-text sentences under the name; no Markdown.",
  }),
  tags: z.array(text(30)).min(1).max(5).meta({
    description:
      "One to five plain labels shown as chips, in their intended order. They are not topics.",
  }),
  facts: z
    .array(HomepageCardFactSchema)
    .max(3)
    .default([])
    .meta({ description: "Up to three label–value facts; omitted means none." }),
  link: HomepageCardLinkSchema.nullable()
    .default(null)
    .meta({
      description:
        "An external link shown beside the case-study link, `https` only; omitted or `null` " +
        "means none.",
    }),
};

const CARD_RULES =
  "Sent as a whole: a written card replaces the stored one and `null` removes it. Without a card " +
  "the homepage shows the first sentence of an exploration's summary or a project's problem, and " +
  "an exploration's topics.";

/** The homepage card of a project; only a project may carry a badge. */
export const ProjectHomepageCardSchema = z
  .strictObject({
    ...cardFields,
    badge: text(30)
      .nullable()
      .default(null)
      .meta({
        description:
          "A short claim shown under the name before the period, for example `In production`. " +
          "Only a project carries one, and it must be true of the project.",
      }),
  })
  .meta({
    id: "ProjectHomepageCard",
    description: `How the project shows in the homepage's Selected work. ${CARD_RULES}`,
  });

/**
 * The homepage card of an exploration. It has no badge: an exploration always shows its stored
 * status, so the card can never claim more than the record does.
 */
export const ExplorationHomepageCardSchema = z.strictObject(cardFields).meta({
  id: "ExplorationHomepageCard",
  description:
    `How the exploration shows in the homepage's Selected work. ${CARD_RULES} It has no badge: ` +
    "the stored status is shown instead and is never upgraded.",
});

export type ProjectHomepageCard = z.output<typeof ProjectHomepageCardSchema>;
export type ExplorationHomepageCard = z.output<typeof ExplorationHomepageCardSchema>;
