import type { Experience, Project } from "@sebela/api-client";

import type { ImageMedia } from "../../profile";

import {
  anchorId,
  caseStudyHref,
  experienceKindLabel,
  formatMonthPeriod,
  formatPeriod,
  plainText,
  testimonialQuote,
  type TestimonialQuote,
  themeLogos,
} from "../../_shared";

export type ExperienceKind = Experience["kind"];

/** One testimonial, shown only beside the experience it belongs to. */
export interface TimelineTestimonial {
  readonly slug: string;
  /** The approved English translation with the original one step away, or the quote as written. */
  readonly quote: TestimonialQuote;
  readonly authorName: string;
  readonly authorRole: string;
  /** The author's photo; null without one or when it cannot be shown. */
  readonly authorPhoto: ImageMedia | null;
}

/** A project's case study, read on its own page; the timeline shows only the teaser link. */
export interface TimelineCaseStudy {
  /** The case study's own page, `/case-studies/projects/<project slug>`. */
  readonly href: string;
}

/** What every project row shows. */
interface TimelineProjectBase {
  readonly slug: string;
  /** The stable anchor of the project, `project-<slug>`. */
  readonly anchor: string;
  readonly name: string;
  /**
   * By month, never by day (the stored day is often a placeholder): for example
   * `Jan 2024 – present`, `Mar 2021 – Jun 2022` or `Jan – Nov 2022`.
   */
  readonly period: string;
  /** Markdown: the context, what the project is. */
  readonly summary: string;
}

/**
 * A project with its own case study: the row is a teaser. The case study's page holds the problem,
 * solution and result, and the experience already lists its technologies.
 */
export interface TimelineCaseStudyProject extends TimelineProjectBase {
  readonly caseStudy: TimelineCaseStudy;
}

/** A project without a case study: the row carries its evidence and its own technologies. */
export interface TimelineEvidenceProject extends TimelineProjectBase {
  /** Markdown: the problem the project solved. */
  readonly problem: string;
  /** Markdown: the work done, the solution. */
  readonly workDone: string;
  /** Markdown: the project's outcome, which may be the team's rather than the person's own. */
  readonly result: string;
  readonly technologies: readonly { readonly slug: string; readonly name: string }[];
  /** None: nothing is shown in its place. */
  readonly caseStudy: null;
}

/** One project inside its experience, told apart by whether it has a case study. */
export type TimelineProject = TimelineCaseStudyProject | TimelineEvidenceProject;

/** One experience as the timeline shows it. */
export interface TimelineEntry {
  readonly slug: string;
  /** The stable anchor of the experience on the page, `experience-<slug>`. */
  readonly anchor: string;
  readonly title: string;
  readonly organization: {
    readonly name: string;
    readonly website: string | null;
    /**
     * Plain text: the first paragraph of the organization's description, without marks or links;
     * null when it has none or it has no words.
     */
    readonly description: string | null;
    /** The organization's logo; null without one or when it cannot be shown. */
    readonly logo: ImageMedia | null;
    /**
     * The logo's variant for the dark theme; null when there is no logo, no variant, or the
     * variant cannot be shown, so the one logo shows in both themes.
     */
    readonly logoDark: ImageMedia | null;
  };
  readonly kind: ExperienceKind;
  /** The small label that tells concurrent experiences apart, for example `Side project`. */
  readonly kindLabel: string;
  /** For example `October 1st, 2023 – July 10th, 2024` or `August 5th, 2022 – present`. */
  readonly period: string;
  /** Whether the experience is ongoing; only these are expanded when the page opens. */
  readonly current: boolean;
  /** Markdown. */
  readonly summary: string;
  readonly responsibilities: readonly string[];
  readonly technologies: readonly { readonly slug: string; readonly name: string }[];
  /** The projects delivered within this experience, by their position, then slug. */
  readonly projects: readonly TimelineProject[];
  readonly testimonials: readonly TimelineTestimonial[];
}

/**
 * The timeline's entries from the API's experiences, in the API's order (current first, then the
 * latest start). Every experience stays its own entry with its own kind: nothing is grouped under
 * an employer and nothing is inferred from names. `logos` holds the logos and their dark-theme
 * variants that can be shown, by media id; an organization whose logo is not there has none, and
 * one whose variant is not there shows its logo in both themes. `authorPhotos` holds the testimonial
 * authors' photos the same way; a testimonial whose photo is not there has none.
 */
export function toTimelineEntries(
  experiences: readonly Experience[],
  logos: ReadonlyMap<string, ImageMedia> = new Map(),
  authorPhotos: ReadonlyMap<string, ImageMedia> = new Map(),
): TimelineEntry[] {
  return experiences.map((experience) => ({
    slug: experience.slug,
    anchor: anchorId({ kind: "experience", slug: experience.slug }),
    title: experience.title,
    organization: {
      name: experience.organization.name,
      website: experience.organization.website,
      description: organizationDescription(experience.organization.description),
      ...themeLogos(experience.organization, logos),
    },
    kind: experience.kind,
    kindLabel: experienceKindLabel(experience.kind),
    period: formatPeriod(experience.startedOn, experience.endedOn),
    current: experience.endedOn === null,
    summary: experience.summary,
    responsibilities: experience.responsibilities,
    technologies: experience.technologies.map(({ slug, name }) => ({ slug, name })),
    projects: experience.projects
      .filter((project) => project.experience === experience.slug)
      .toSorted((a, b) => a.position - b.position || compareText(a.slug, b.slug))
      .map(toTimelineProject),
    testimonials: experience.testimonials
      .filter((testimonial) => testimonial.experience === experience.slug)
      .toSorted((a, b) => a.position - b.position)
      .map((testimonial) => ({
        slug: testimonial.slug,
        quote: testimonialQuote(testimonial),
        authorName: testimonial.authorName,
        authorRole: testimonial.authorRole,
        authorPhoto:
          testimonial.authorPhotoId === null
            ? null
            : (authorPhotos.get(testimonial.authorPhotoId) ?? null),
      })),
  }));
}

/** The first paragraph of the organization's description as plain words; null without words. */
function organizationDescription(description: string | null): string | null {
  const words = description === null ? "" : plainText(description);
  return words === "" ? null : words;
}

function toTimelineProject(project: Project): TimelineProject {
  const base = {
    slug: project.slug,
    anchor: anchorId({ kind: "project", slug: project.slug }),
    name: project.name,
    period: formatMonthPeriod(project.startedOn, project.endedOn),
    summary: project.summary,
  };
  if (project.caseStudy !== null) {
    return { ...base, caseStudy: { href: caseStudyHref({ kind: "project", slug: project.slug }) } };
  }
  return {
    ...base,
    problem: project.problem,
    workDone: project.workDone,
    result: project.result,
    technologies: project.technologies.map(({ slug, name }) => ({ slug, name })),
    caseStudy: null,
  };
}

/** Code-point order, the same in every locale, so the server and the browser agree. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
