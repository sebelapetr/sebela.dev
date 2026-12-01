import type { CaseStudyContent, CaseStudyFigure } from "../../profile";

/** A case study's page as its template shows it. */
export interface CaseStudyPage {
  readonly kind: "project" | "exploration";
  readonly name: string;
  readonly period: string;
  readonly status: { readonly label: string; readonly meaning: string } | null;
  readonly role: string;
  readonly lead: string;
  readonly body: string;
  readonly figures: readonly CaseStudyFigure[];
  readonly technologies: readonly { readonly slug: string; readonly name: string }[];
  readonly links: readonly { readonly label: string; readonly url: string }[];
  readonly backHref: string;
}

/** What the page's metadata rests on (the seo module's `CaseStudyPageFacts`). */
export interface CaseStudyPageFacts {
  readonly name: string;
  readonly kind: "project" | "exploration";
  readonly title: string;
  readonly href: string;
  readonly summary: string;
}

export function toCaseStudyPage(content: CaseStudyContent): CaseStudyPage {
  throw new Error("not implemented", { cause: content });
}

export function caseStudyPageFacts(content: CaseStudyContent): CaseStudyPageFacts {
  throw new Error("not implemented", { cause: content });
}
