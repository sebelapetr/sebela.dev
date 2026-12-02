import type { Topic } from "@sebela/api-client";

import type { TechnologyGroup } from "./technologies";

/** One discipline of the experience page: its focus topics and its technology groups. */
export interface Discipline {
  readonly key: "software" | "ai";
  /** `Software engineering` or `AI engineering`. */
  readonly heading: string;
  /** The focus topics in the given order; empty leaves the focus out. */
  readonly focus: readonly { readonly slug: string; readonly name: string }[];
  /** The discipline's technology groups in their order; empty leaves the stack out. */
  readonly technologyGroups: readonly TechnologyGroup[];
}

export interface DisciplinesSource {
  /** The technology groups as `toTechnologyGroups` made them. */
  readonly technologyGroups: readonly TechnologyGroup[];
  readonly engineeringFocus: readonly Topic[];
  readonly aiEngineeringFocus: readonly Topic[];
}

export function toDisciplines(source: DisciplinesSource): Discipline[] {
  throw new Error("not implemented", { cause: source });
}
