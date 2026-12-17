import type { ReactNode } from "react";

import { ProseMarkdown } from "../../_shared";
import type { TimelineEvidenceProject, TimelineProject } from "../data/timeline";
import { CaseStudyLink } from "../../case-study";

/**
 * The projects of one experience as editorial rows, in their order. Each row names the project and
 * its period by month, then its context. A project with a case study stops there with the link to
 * the case study's own page, which holds the person's role, the problem, solution and result; the
 * experience already lists its technologies. A project without one shows its problem, solution and
 * result, then its own technologies. Nothing is shown in place of a missing case study.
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
          <div className="max-w-prose text-muted-foreground [&>*+*]:mt-3">
            <ProseMarkdown>{project.summary}</ProseMarkdown>
          </div>
          {project.caseStudy === null ? (
            <Evidence project={project} />
          ) : (
            <CaseStudyLink href={project.caseStudy.href} name={project.name} />
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * Problem, solution and result, each labelled (stacked, and side by side across the frame from
 * `lg`), then the project's own technologies.
 */
function Evidence({ project }: { readonly project: TimelineEvidenceProject }) {
  return (
    <>
      <dl className="grid gap-4 lg:grid-cols-3 lg:gap-8">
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
    </>
  );
}

function Part({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="type-label">{label}</dt>
      <dd className="max-w-prose [&>*+*]:mt-3">{children}</dd>
    </div>
  );
}
