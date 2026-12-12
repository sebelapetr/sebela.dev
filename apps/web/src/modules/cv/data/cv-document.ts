import type { ExplorationStatus } from "@sebela/api-client";

import {
  experienceKindLabel,
  explorationStatusText,
  formatPeriod,
  themeLogos,
  toEducationSections,
  type EducationSection,
  type MediaImageSource,
} from "../../_shared";
import type { CvContent, CvPdf } from "../../profile";

/** One experience as the CV lists it. */
export interface CvExperience {
  readonly slug: string;
  readonly title: string;
  readonly organization: string;
  /** For example `Side project`. */
  readonly kindLabel: string;
  /** For example `August 5th, 2022 – present`. */
  readonly period: string;
  /** Markdown. */
  readonly summary: string;
  readonly responsibilities: readonly string[];
  /** The technologies' names, in their order. */
  readonly technologies: readonly string[];
  /** The organization's logo when the CV shows logos; otherwise null. */
  readonly logo: MediaImageSource | null;
  /**
   * The logo's variant for the dark theme on screen, announced with the logo's alt text; null
   * without a logo, without a variant or when it cannot be shown. Print shows the logo itself.
   */
  readonly logoDark: MediaImageSource | null;
}

/** One exploration as the CV's independent R&D lists it: one line with its status. */
export interface CvExplorationLine {
  readonly slug: string;
  readonly name: string;
  readonly status: ExplorationStatus;
  /** For example `Designed`. */
  readonly statusLabel: string;
  /** For example `Unimplemented design, planned or architected only`. */
  readonly statusMeaning: string;
  readonly period: string;
  /** Markdown. */
  readonly summary: string;
}

/** One discipline of the skills: Software engineering or AI engineering. */
export interface CvSkillGroup {
  readonly key: "software" | "ai";
  /** `Software engineering` or `AI engineering`. */
  readonly label: string;
  /** The focus topics' names, in their order. */
  readonly focus: readonly string[];
  /** The primary technologies' names, in catalog order. */
  readonly stack: readonly string[];
  /** The secondary technologies' names, in catalog order; only Software engineering has any. */
  readonly other: readonly string[];
}

/** The CV as the page prints it, top to bottom. */
export interface CvDocument {
  readonly header: {
    readonly name: string;
    readonly headline: string;
    readonly location: string | null;
    readonly email: { readonly address: string; readonly href: string } | null;
    readonly links: readonly { readonly label: string; readonly url: string }[];
    /** The person's photo with the media's alt text; null without a usable one. */
    readonly photo: MediaImageSource | null;
  };
  /** Markdown. */
  readonly summary: string;
  readonly experiences: readonly CvExperience[];
  readonly explorations: readonly CvExplorationLine[];
  readonly skills: readonly CvSkillGroup[];
  readonly education: readonly EducationSection[];
  readonly pdf: CvPdf | null;
}

/**
 * The CV document from the content the profile module read. It keeps the API's selection and
 * order as they are: every experience the API selected for the CV, nothing else; the explorations
 * as independent R&D of their own with their stored status, never as experiences; the skills as
 * Software engineering (the engineering focus, the core and the other technologies) and AI
 * engineering (the AI engineering focus and its technologies), a discipline without any left out.
 * Each experience and education row has its logo and the logo's dark-theme variant when the profile
 * module read them (only with the CV's logos switched on); print shows the logo itself.
 */
export function toCvDocument(content: CvContent): CvDocument {
  const { primary, secondary } = content.technologies;
  const names = (records: readonly { readonly name: string }[]) => records.map(({ name }) => name);
  const skills: CvSkillGroup[] = [
    {
      key: "software" as const,
      label: "Software engineering",
      focus: names(content.engineeringFocus),
      stack: names(primary.core),
      other: names(secondary),
    },
    {
      key: "ai" as const,
      label: "AI engineering",
      focus: names(content.aiEngineeringFocus),
      stack: names(primary.aiEngineeringFocus),
      other: [],
    },
  ].filter((group) => group.focus.length + group.stack.length + group.other.length > 0);

  return {
    header: {
      name: content.name,
      headline: content.headline,
      location: content.location,
      email: content.contact.email,
      links: content.contact.links,
      photo: content.photo,
    },
    summary: content.shortBio,
    experiences: content.experiences.map((experience) => ({
      slug: experience.slug,
      title: experience.title,
      organization: experience.organization.name,
      kindLabel: experienceKindLabel(experience.kind),
      period: formatPeriod(experience.startedOn, experience.endedOn),
      summary: experience.summary,
      responsibilities: experience.responsibilities,
      technologies: experience.technologies.map(({ name }) => name),
      ...themeLogos(experience.organization, content.logos),
    })),
    explorations: content.explorations.map((exploration) => {
      const status = explorationStatusText(exploration.status);
      return {
        slug: exploration.slug,
        name: exploration.name,
        status: exploration.status,
        statusLabel: status.label,
        statusMeaning: status.meaning,
        period: formatPeriod(exploration.startedOn, exploration.endedOn),
        summary: exploration.summary,
      };
    }),
    skills,
    education: toEducationSections(content.education, content.logos),
    pdf: content.cvPdf,
  };
}
