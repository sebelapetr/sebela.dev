import type { ReactNode } from "react";

import { ProseMarkdown } from "../../_shared";
import type { TimelineProject } from "../data/timeline";
import { CaseStudyLink } from "../../case-study";

/**
 * The projects of one experience as editorial rows, in their order. Each row names the project and
 * its period, then its context, its problem, solution and result. A project with a case study adds
 * the link to the case study's own page, which holds the person's role and the long account. The
 * technologies close the row. Nothing is shown in place of a missing case study.
 */
export function ProjectList({ projects }: { readonly projects: readonly TimelineProject[] }) {
  return (
    <ol aria-label="Projects" className="flex flex-col gap-8">
      {projects.map((project) => (
        <li
          key={project.slug}
          id={project.anchor}
          tabIndex={-1}
          className="anchor-target flex flex-col gap-3 border-l border-border pl-4"
        >
          <div className="flex flex-col gap-1">
            <h3 className="type-item">{project.name}</h3>
            <p className="type-label text-balance">{project.period}</p>
          </div>
          <div className="text-muted-foreground [&>*+*]:mt-3">
            <ProseMarkdown>{project.summary}</ProseMarkdown>
          </div>
          <Evidence project={project} />
          {project.caseStudy === null ? null : (
            <CaseStudyLink href={project.caseStudy.href} name={project.name} />
          )}
          {project.technologies.length === 0 ? null : (
            <ul
              aria-label={`${project.name} technologies`}
              className="type-label flex flex-wrap gap-x-3 gap-y-1"
            >
              {project.technologies.map((technology) => (
                <li key={technology.slug}>{technology.name}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Problem, solution and result, each labelled. */
function Evidence({ project }: { readonly project: TimelineProject }) {
  return (
    <dl className="flex flex-col gap-4">
      <Part label="Problem">
        <ProseMarkdown>{project.problem}</ProseMarkdown>
      </Part>
      <Part label="Solution">
        <ProseMarkdown>{project.workDone}</ProseMarkdown>
      </Part>
      <Part label="Result">
        <ProseMarkdown>{project.result}</ProseMarkdown>
      </Part>
    </dl>
  );
}

function Part({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="type-label">{label}</dt>
      <dd className="[&>*+*]:mt-3">{children}</dd>
    </div>
  );
}
