import type { Discipline } from "../data/disciplines";
import type { TechnologyGroup } from "../data/technologies";
import { SecondaryTechnologiesDisclosure } from "./disclosures";
import { TechnologyLogo } from "./technology-logo";

/**
 * One discipline's section, Software engineering or AI engineering: its focus topics as bordered
 * tags, then its stack. Under Software engineering the stack is the core technologies, each with
 * its static logo when the website has one, and the secondary technologies as a collapsed
 * plain-text list; under AI engineering it is the AI engineering technologies as plain text with
 * the note that they are a current specialisation. Each technology group keeps its own anchor.
 * The caller leaves out a discipline with nothing; an empty focus or group is not shown.
 */
export function DisciplineSection({ discipline }: { readonly discipline: Discipline }) {
  const headingId = `discipline-${discipline.key}-heading`;
  return (
    <section aria-labelledby={headingId} className="flex max-w-3xl flex-col gap-10">
      <h2 id={headingId} className="type-heading">
        {discipline.heading}
      </h2>
      {discipline.focus.length === 0 ? null : (
        <div className="flex flex-col gap-4">
          <h3 className="type-label">Focus</h3>
          <ul aria-label={`${discipline.heading} focus`} className="flex flex-wrap gap-1.5">
            {discipline.focus.map((topic) => (
              <li
                key={topic.slug}
                className="rounded-sm border border-border px-2 py-1 text-[0.8125rem] leading-5 font-medium"
              >
                {topic.name}
              </li>
            ))}
          </ul>
        </div>
      )}
      {discipline.technologyGroups.map((group) => (
        <Group key={group.key} group={group} discipline={discipline.heading} />
      ))}
    </section>
  );
}

function Group({
  group,
  discipline,
}: {
  readonly group: TechnologyGroup;
  readonly discipline: string;
}) {
  switch (group.key) {
    case "core":
      return (
        <div id={group.anchor} tabIndex={-1} className="anchor-target flex flex-col gap-4">
          <h3 className="type-label">Stack</h3>
          <ul aria-label={`${discipline} stack`} className="flex flex-wrap gap-x-8 gap-y-4">
            {group.technologies.map((technology) => (
              <li key={technology.slug} className="type-item flex min-h-8 items-center gap-3">
                {technology.logoKey === null ? null : (
                  <TechnologyLogo logoKey={technology.logoKey} />
                )}
                {technology.name}
              </li>
            ))}
          </ul>
        </div>
      );
    case "ai-engineering-focus":
      return (
        <div id={group.anchor} tabIndex={-1} className="anchor-target flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="type-label">Stack</h3>
            <p className="text-sm text-muted-foreground">
              A current specialisation, not years of core expertise.
            </p>
          </div>
          <ul aria-label={`${discipline} stack`} className="flex flex-wrap gap-x-4 gap-y-1">
            {group.technologies.map((technology) => (
              <li key={technology.slug} className="font-medium">
                {technology.name}
              </li>
            ))}
          </ul>
        </div>
      );
    case "secondary":
      return (
        <SecondaryTechnologiesDisclosure
          anchor={group.anchor}
          label={otherCount(group.technologies.length)}
        >
          <ul
            aria-label={group.label}
            className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground"
          >
            {group.technologies.map((technology) => (
              <li key={technology.slug}>{technology.name}</li>
            ))}
          </ul>
        </SecondaryTechnologiesDisclosure>
      );
  }
}

function otherCount(count: number): string {
  return count === 1
    ? "+ 1 other technology or tool"
    : `+ ${String(count)} other technologies & tools`;
}
