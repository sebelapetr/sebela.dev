// The input each WebMCP tool takes, as the website's tool route validates it. The browser side
// declares the same inputs as JSON Schema literals (`hooks/register-tools.ts`), so its chunk
// carries no schema library; a test keeps the two equal.
import { z } from "zod";

import { SlugParamsSchema } from "@sebela/contracts";

/** A tool that takes no arguments; any argument is refused. */
const NoInput = z.strictObject({});

/** Which case study to read: the kind and slug `list_case_studies` names. */
const CaseStudyInput = z.strictObject({
  kind: z.enum(["project", "exploration"]).meta({
    description: "Whether the case study explains a project or an exploration.",
  }),
  slug: SlugParamsSchema.shape.slug.meta({
    description: "The case study's slug, as list_case_studies names it.",
  }),
});

/** Every tool's input by its name; the names are the only tools the route answers. */
export const toolInputSchemas = {
  get_profile: NoInput,
  get_experience: NoInput,
  get_services: NoInput,
  get_roadmap: NoInput,
  list_case_studies: NoInput,
  get_case_study: CaseStudyInput,
} as const;

/** The name of a tool. */
export type ToolName = keyof typeof toolInputSchemas;
