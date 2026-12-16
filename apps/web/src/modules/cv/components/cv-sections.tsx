import type { ReactNode } from "react";

import {
  EntityLogo,
  ProseMarkdown,
  type EducationRow,
  type EducationSection,
  type MediaImageSource,
} from "../../_shared";
import type { CvExperience, CvExplorationLine, CvSkillGroup } from "../data/cv-document";

const tagClass = "type-tag rounded-sm border border-border px-1.5";

/** One section of the CV: an `h2` and its content, 24 px apart. */
export function CvSection({
  id,
  heading,
  children,
}: {
  readonly id: string;
  readonly heading: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-6 print:gap-3">
      <h2 id={`${id}-heading`} className="type-heading">
        {heading}
      </h2>
      {children}
    </section>
  );
}

/**
 * A row's title line with the row's logo, when it has one: small, its dark-theme variant in the
 * dark theme on screen and the logo itself in print, at the end of the line's first text line,
 * both in the same box, so it adds no height and the CV keeps its length. On screen the line keeps
 * the readable measure, so the logo stays near its title on the wide page frame; in print it spans
 * the page. Without a logo the title renders exactly as it does without the logo switch.
 */
function TitleWithLogo({
  logo,
  logoDark,
  children,
}: {
  readonly logo: MediaImageSource | null;
  readonly logoDark: MediaImageSource | null;
  readonly children: ReactNode;
}) {
  if (logo === null) return children;
  return (
    <div className="flex max-w-prose items-start gap-3 print:max-w-none">
      <div className="min-w-0 flex-1">{children}</div>
      <span className="mt-1 flex shrink-0">
        <EntityLogo logo={logo} logoDark={logoDark} size="cv" slot="cv-logo" decorative />
      </span>
    </div>
  );
}

/** The summary: the short bio as prose. */
export function CvSummary({ summary }: { readonly summary: string }) {
  return (
    <div className="max-w-prose text-pretty [&>*+*]:mt-3">
      <ProseMarkdown>{summary}</ProseMarkdown>
    </div>
  );
}

/**
 * The experiences the API selected for the CV, in its order, all written out: the period and the
 * kind, the role and the organization (with its logo when the CV shows logos), the summary, the
 * responsibilities and the technologies.
 */
export function CvExperiences({ experiences }: { readonly experiences: readonly CvExperience[] }) {
  return (
    <ol aria-label="Experience" className="flex flex-col gap-10 print:gap-5">
      {experiences.map((experience) => (
        <li
          key={experience.slug}
          className="flex break-inside-avoid flex-col gap-3 border-l border-border pl-4"
        >
          <div className="flex flex-col gap-1">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
              <span className="type-label text-balance">{experience.period}</span>
              <span className={tagClass}>{experience.kindLabel}</span>
            </p>
            <TitleWithLogo logo={experience.logo} logoDark={experience.logoDark}>
              <h3 className="type-item">
                {experience.title}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {experience.organization}
                </span>
              </h3>
            </TitleWithLogo>
          </div>
          <div className="max-w-prose text-pretty text-muted-foreground [&>*+*]:mt-3">
            <ProseMarkdown>{experience.summary}</ProseMarkdown>
          </div>
          {experience.responsibilities.length === 0 ? null : (
            <ul
              aria-label={`${experience.title} responsibilities`}
              className="max-w-prose list-disc space-y-1 pl-6 text-muted-foreground"
            >
              {experience.responsibilities.map((responsibility) => (
                <li key={responsibility}>{responsibility}</li>
              ))}
            </ul>
          )}
          {experience.technologies.length === 0 ? null : (
            <ul
              aria-label={`${experience.title} technologies`}
              className="type-label flex flex-wrap gap-x-3 gap-y-1"
            >
              {experience.technologies.map((technology) => (
                <li key={technology}>{technology}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * The independent R&D, apart from the experiences: one line each, wrapping only where the width
 * ends — the name, the stored status as visible text with what it means (a designed one reads as an
 * unimplemented design, on screen and in print), the period and the one-sentence summary.
 */
export function CvIndependentRd({
  explorations,
}: {
  readonly explorations: readonly CvExplorationLine[];
}) {
  return (
    <ol aria-label="Explorations" className="flex flex-col gap-3 print:gap-2">
      {explorations.map((exploration) => (
        <li
          key={exploration.slug}
          className="max-w-prose break-inside-avoid border-l border-border pl-4 text-pretty"
        >
          <h3 className="inline font-semibold">{exploration.name}</h3>{" "}
          <span className={`${tagClass} ml-1 whitespace-nowrap`}>{exploration.statusLabel}</span>{" "}
          <span className="type-label">
            {exploration.statusMeaning} · {exploration.period}.
          </span>{" "}
          <div className="inline text-muted-foreground [&_p]:inline">
            <ProseMarkdown>{exploration.summary}</ProseMarkdown>
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * The skills: each discipline's heading, then its focus topics, its stack and its other
 * technologies, each as one labelled plain line; an empty line is left out.
 */
export function CvSkills({ groups }: { readonly groups: readonly CvSkillGroup[] }) {
  return (
    <div className="flex flex-col gap-6 print:gap-3">
      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`cv-skills-${group.key}`}
          className="flex break-inside-avoid flex-col gap-2 print:gap-1"
        >
          <h3 id={`cv-skills-${group.key}`} className="font-semibold">
            {group.label}
          </h3>
          <dl className="flex flex-col gap-2 print:gap-1">
            <SkillLine label="Focus" names={group.focus} />
            <SkillLine label="Stack" names={group.stack} />
            <SkillLine label="Other" names={group.other} />
          </dl>
        </section>
      ))}
    </div>
  );
}

function SkillLine({
  label,
  names,
}: {
  readonly label: string;
  readonly names: readonly string[];
}) {
  if (names.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:gap-6 print:flex-row print:gap-6">
      <dt className="type-label shrink-0 sm:w-24 print:w-24">{label}</dt>
      <dd className="max-w-prose text-pretty print:max-w-none">{names.join(", ")}</dd>
    </div>
  );
}

/**
 * One education section's rows in their order. Schools: the title · institution and the period.
 * Certifications: the title · issuer, the date and the verification link printed as its address,
 * so a printed CV still carries it. Courses: one compact line, `Title · Institution · year`.
 * Milestones: one compact line, `Title · year`, with the institution when there is one. No row
 * carries a kind label; the section's heading says what the records are. A row's logo, when the CV
 * shows logos and the record has one, sits at the end of its title line.
 */
export function CvEducation({ section }: { readonly section: EducationSection }) {
  const compact = section.kind === "course" || section.kind === "milestone";
  return (
    <ol
      aria-label={section.heading}
      className={compact ? "flex flex-col gap-2 print:gap-1" : "flex flex-col gap-4 print:gap-2"}
    >
      {section.rows.map((row) => (
        <li
          key={row.slug}
          className="flex break-inside-avoid flex-col gap-1 border-l border-border pl-4"
        >
          {compact ? <CompactRow row={row} /> : <FullRow row={row} />}
        </li>
      ))}
    </ol>
  );
}

function FullRow({ row }: { readonly row: EducationRow }) {
  return (
    <>
      <TitleWithLogo logo={row.logo} logoDark={row.logoDark}>
        <h3 className="font-semibold text-pretty">
          {row.title}
          {row.institution === null ? null : (
            <span className="font-normal text-muted-foreground"> · {row.institution}</span>
          )}
        </h3>
      </TitleWithLogo>
      {row.period === null ? null : (
        <p className="type-label text-balance text-muted-foreground">{row.period}</p>
      )}
      {row.verificationUrl === null ? null : (
        <p className="text-sm text-muted-foreground">
          Verification:{" "}
          <a
            href={row.verificationUrl}
            className="inline-flex min-h-11 items-center font-medium wrap-anywhere text-foreground underline underline-offset-4 print:min-h-0"
          >
            {row.verificationUrl}
          </a>
        </p>
      )}
    </>
  );
}

function CompactRow({ row }: { readonly row: EducationRow }) {
  return (
    <TitleWithLogo logo={row.logo} logoDark={row.logoDark}>
      <h3 className="font-semibold text-pretty">
        {row.title}
        <span className="font-normal text-muted-foreground">
          {[row.institution, row.year].map((part) => (part === null ? "" : ` · ${part}`)).join("")}
        </span>
      </h3>
    </TitleWithLogo>
  );
}
