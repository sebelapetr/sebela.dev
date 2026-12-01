import type { ApiClient, Exploration, Project } from "@sebela/api-client";

import type { ImageMedia } from "./image";

/** The record a case study explains, addressed by its kind and slug. */
export interface CaseStudyAddress {
  readonly kind: "project" | "exploration";
  readonly slug: string;
}

/** A figure of the case study, its images already read as the site's own media. */
export interface CaseStudyFigure {
  /** What the body names it by: `![](figure:<key>)`. */
  readonly key: string;
  readonly image: ImageMedia;
  /** The variant shown in the dark theme, or null when the image works in both or cannot be shown. */
  readonly imageDark: ImageMedia | null;
  /** The figure's own alternative text; the media's alt text is not used. */
  readonly alt: string;
  readonly caption: string;
}

/** The record the case study explains, exactly as the API answered it. */
export type CaseStudyRecord =
  ({ readonly kind: "project" } & Project) | ({ readonly kind: "exploration" } & Exploration);

/** The content of a case study's page, all of it from the API. */
export interface CaseStudyContent {
  readonly name: string;
  readonly headline: string;
  readonly record: CaseStudyRecord;
  /** The person's role and the Markdown body of the case study. */
  readonly caseStudy: { readonly role: string; readonly body: string };
  /** The figures whose image can be shown, in their intended order. */
  readonly figures: readonly CaseStudyFigure[];
}

/** What a case study's page can show: its content, no such case study, or not readable now. */
export type CaseStudyResult =
  | { readonly status: "ready"; readonly content: CaseStudyContent }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadCaseStudyOptions {
  /** The public base the API's media addresses start with; images outside it are not shown. */
  readonly mediaBaseUrl: string;
  /** How long each request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

export function loadCaseStudy(
  client: ApiClient,
  address: CaseStudyAddress,
  options: LoadCaseStudyOptions,
): Promise<CaseStudyResult> {
  throw new Error("not implemented", { cause: [client, address, options] });
}
