import type { Experience, Project } from "@sebela/api-client";

import type { ImageMedia } from "../../profile";

import {
  anchorId,
  caseStudyHref,
  experienceKindLabel,
  formatPeriod,
  plainText,
  testimonialQuote,
  type TestimonialQuote,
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

/** One project inside its experience. */
export interface TimelineProject {
  readonly slug: string;
  /** The stable anchor of the project, `project-<slug>`. */
  readonly anchor: string;
  readonly name: string;
  /** For example `March 1st, 2022 – present`. */
  readonly period: string;
  /** Markdown: the context, what the project is. */
  readonly summary: string;
  /** Markdown: the problem the project solved. */
  readonly problem: string;
  /** Markdown: the work done, the solution. */
  readonly workDone: string;
  /** Markdown: the project's outcome, which may be the team's rather than the person's own. */
  readonly result: string;
  readonly technologies: readonly { readonly slug: string; readonly name: string }[];
  /** Null when the project has none: nothing is shown in its place. */
  readonly caseStudy: TimelineCaseStudy | null;
}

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
      ...organizationLogos(experience.organization, logos),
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

/**
 * An organization's logo and its dark-theme variant. The variant belongs to the logo: without a
 * logo that can be shown there is no variant either, and nothing is shown in either theme. The
 * variant is announced with the logo's own alt text, so the organization is named the same in
 * both themes.
 */
function organizationLogos(
  organization: Experience["organization"],
  logos: ReadonlyMap<string, ImageMedia>,
): Pick<TimelineEntry["organization"], "logo" | "logoDark"> {
  const logo = organization.logoId === null ? null : (logos.get(organization.logoId) ?? null);
  const variant =
    logo === null || organization.logoDarkId === null
      ? undefined
      : logos.get(organization.logoDarkId);
  const logoDark =
    logo === null || variant === undefined ? null : { ...variant, altText: logo.altText };
  return { logo, logoDark };
}

function toTimelineProject(project: Project): TimelineProject {
  return {
    slug: project.slug,
    anchor: anchorId({ kind: "project", slug: project.slug }),
    name: project.name,
    period: formatPeriod(project.startedOn, project.endedOn),
    summary: project.summary,
    problem: project.problem,
    workDone: project.workDone,
    result: project.result,
    technologies: project.technologies.map(({ slug, name }) => ({ slug, name })),
    caseStudy:
      project.caseStudy === null
        ? null
        : { href: caseStudyHref({ kind: "project", slug: project.slug }) },
  };
}

/** Code-point order, the same in every locale, so the server and the browser agree. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
