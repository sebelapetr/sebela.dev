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

/**
 * The experience page's two disciplines, in this order: Software engineering (the engineering
 * focus topics with the core and secondary technologies) and AI engineering (the AI engineering
 * focus topics with the AI engineering technologies). Topics and groups keep their given order;
 * a discipline with neither focus nor technologies is left out.
 */
export function toDisciplines(source: DisciplinesSource): Discipline[] {
  const disciplines: Discipline[] = [
    {
      key: "software",
      heading: "Software engineering",
      focus: source.engineeringFocus.map(toFocus),
      technologyGroups: source.technologyGroups.filter(
        (group) => group.key !== "ai-engineering-focus",
      ),
    },
    {
      key: "ai",
      heading: "AI engineering",
      focus: source.aiEngineeringFocus.map(toFocus),
      technologyGroups: source.technologyGroups.filter(
        (group) => group.key === "ai-engineering-focus",
      ),
    },
  ];
  return disciplines.filter(
    (discipline) => discipline.focus.length > 0 || discipline.technologyGroups.length > 0,
  );
}

function toFocus({ slug, name }: Topic): Discipline["focus"][number] {
  return { slug, name };
}
