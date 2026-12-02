import type { Education, EducationKind } from "@sebela/api-client";

import type { MediaImageSource } from "./components/media-image";
import { formatDate, formatMonth, formatPeriod } from "./period";
import { themeLogos } from "./theme-logos";

/** One education record as its section shows it. */
export interface EducationRow {
  readonly slug: string;
  readonly kind: EducationKind;
  readonly title: string;
  readonly institution: string | null;
  /**
   * For example `September 1st, 2010 – June 30th, 2014`; a milestone's by month and year only, for
   * example `December 2018`. Null when the record has no date.
   */
  readonly period: string | null;
  /**
   * The year for the CV's compact rows: the year of completion, `2025 – present` for ongoing
   * learning, a milestone's own year. Null when the record has no date.
   */
  readonly year: string | null;
  /** Markdown, or null. */
  readonly description: string | null;
  /** A certification's verification link: the first web link of its description; otherwise null. */
  readonly verificationUrl: string | null;
  /** The record's logo; null without one or when it cannot be shown. */
  readonly logo: MediaImageSource | null;
  /** The logo's variant for the dark theme; null without a logo or a variant that can be shown. */
  readonly logoDark: MediaImageSource | null;
}

/** The anchor of an education section on `/experience`. */
export type EducationSectionAnchor = "education" | "certifications" | "courses" | "milestones";

/** The records of one kind, under the heading that says what they are. */
export interface EducationSection {
  readonly kind: EducationKind;
  readonly anchor: EducationSectionAnchor;
  readonly heading: string;
  /** In the API's order. */
  readonly rows: readonly EducationRow[];
}

// The sections in the order a page shows them. A course is never shown as a certification.
const SECTIONS: readonly {
  readonly kind: EducationKind;
  readonly anchor: EducationSectionAnchor;
  readonly heading: string;
}[] = [
  { kind: "school", anchor: "education", heading: "Education" },
  { kind: "certification", anchor: "certifications", heading: "Certifications" },
  { kind: "course", anchor: "courses", heading: "Courses" },
  { kind: "milestone", anchor: "milestones", heading: "Milestones" },
];

/**
 * The education records grouped as Education (schools), Certifications, Courses and Milestones, in
 * this order, each in the API's order (by position, then slug); a kind without records is left
 * out. The website's `/experience` and the CV both show these sections. `logos` holds the logos and
 * their dark-theme variants that can be shown, by media id (`themeLogos`); without it no row has a
 * logo.
 */
export function toEducationSections(
  education: readonly Education[],
  logos: ReadonlyMap<string, MediaImageSource> = new Map(),
): EducationSection[] {
  return SECTIONS.flatMap((section) => {
    const rows = education
      .filter((record) => record.kind === section.kind)
      .map((record) => toRow(record, logos));
    return rows.length === 0 ? [] : [{ ...section, rows }];
  });
}

function toRow(record: Education, logos: ReadonlyMap<string, MediaImageSource>): EducationRow {
  const milestone = record.kind === "milestone";
  return {
    slug: record.slug,
    kind: record.kind,
    title: record.title,
    institution: record.institution,
    period: milestone ? pointInTime(record, formatMonth) : period(record.startedOn, record.endedOn),
    year: milestone ? pointInTime(record, yearOf) : year(record.startedOn, record.endedOn),
    description: record.description,
    verificationUrl:
      record.kind === "certification" && record.description !== null
        ? firstWebLink(record.description)
        : null,
    ...themeLogos(record, logos),
  };
}

// A start alone is ongoing learning; an end alone was completed on that day.
function period(startedOn: string | null, endedOn: string | null): string | null {
  if (startedOn !== null) return formatPeriod(startedOn, endedOn);
  return endedOn === null ? null : formatDate(endedOn);
}

function year(startedOn: string | null, endedOn: string | null): string | null {
  if (endedOn !== null) return yearOf(endedOn);
  return startedOn === null ? null : `${yearOf(startedOn)} – present`;
}

// A milestone happened at one time: the day it was reached, else the day it is dated from.
function pointInTime(record: Education, format: (isoDate: string) => string): string | null {
  const date = record.endedOn ?? record.startedOn;
  return date === null ? null : format(date);
}

function yearOf(isoDate: string): string {
  return isoDate.slice(0, 4);
}

// The first of: a Markdown link `[label](destination "title")`, whose destination may be wrapped
// in angle brackets (and then hold spaces) or hold balanced parentheses and whose optional title
// is quoted or parenthesised; an autolink `<url>`; a bare address. Neighbouring parts never accept
// the same character and each part stops at its own delimiter, so a long, hostile description is
// read in time proportional to its length. Rarer forms are out of scope: a linked image gives the
// image's address, and code spans are not recognised.
const LINK =
  /\[[^[\]]*\]\(\s*(?:<([^<>\n]*)>|((?:[^\s()]|\([^\s()]*\))+))\s*(?:(?:"[^"]*"|'[^']*'|\([^()]*\))\s*)?\)|<([^<>\s]+)>|(https?:\/\/(?:[^\s<>()[\]]|\([^\s<>()]*\))+)/giu;

function firstWebLink(markdown: string): string | null {
  for (const match of markdown.matchAll(LINK)) {
    const bare = match[4]?.replace(/[.,;:!?]+$/u, "");
    const candidate = (match[1] ?? match[2] ?? match[3] ?? bare ?? "").trim();
    if (/^https?:\/\//iu.test(candidate) && URL.canParse(candidate)) {
      return new URL(candidate).href;
    }
  }
  return null;
}
