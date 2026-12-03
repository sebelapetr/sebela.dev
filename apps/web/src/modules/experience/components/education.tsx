import { EntityLogo, ProseMarkdown, type EducationSection } from "../../_shared";

/**
 * One education section, low on the page — Education, Certifications, Courses or Milestones — with
 * its own heading and anchor: compact editorial rows in their order, each with the title, the
 * institution when there is one, the period and the description when there is one, with the
 * record's logo (decorative, in the theme's variant) above the title when it has one. The heading says
 * what the records are, so a row carries no kind label. The caller leaves out a section without
 * records.
 */
export function EducationSectionList({ section }: { readonly section: EducationSection }) {
  const headingId = `${section.anchor}-heading`;
  return (
    <section
      id={section.anchor}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="anchor-target flex max-w-3xl flex-col gap-10"
    >
      <h2 id={headingId} className="type-heading">
        {section.heading}
      </h2>
      <ol aria-label={section.heading} className="flex flex-col gap-6">
        {section.rows.map((row) => (
          <li key={row.slug} className="flex flex-col gap-1.5 border-l border-border pl-4">
            {row.logo === null ? null : (
              <span className="mb-0.5 flex">
                <EntityLogo
                  logo={row.logo}
                  logoDark={row.logoDark}
                  size="education"
                  slot="education-logo"
                  decorative
                />
              </span>
            )}
            <h3 className="type-item">{row.title}</h3>
            {row.institution === null ? null : (
              <p className="text-muted-foreground">{row.institution}</p>
            )}
            {row.period === null ? null : (
              <p className="type-label text-balance text-muted-foreground">{row.period}</p>
            )}
            {row.description === null ? null : (
              <div className="mt-1 max-w-prose text-sm text-muted-foreground [&>*+*]:mt-3">
                <ProseMarkdown>{row.description}</ProseMarkdown>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
