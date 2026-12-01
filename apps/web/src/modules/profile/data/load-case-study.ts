import type { ApiClient, CaseStudy, Exploration, Project } from "@sebela/api-client";

import { readImage, type ImageMedia, type ReadInit } from "./image";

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

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads a case study's page from the API's public routes: the person, the project or exploration
 * it explains and the images of its figures, uncached and limited in time. A record that does not
 * exist or has no case study, an address that is not a slug or a person that does not exist makes
 * the page missing; any other failed read of the person or the record makes it unavailable. A
 * figure whose image cannot be shown is left out, and a dark variant that cannot be shown leaves
 * the image alone in both themes, so a missing image never takes the page down.
 */
export async function loadCaseStudy(
  client: ApiClient,
  address: CaseStudyAddress,
  options: LoadCaseStudyOptions,
): Promise<CaseStudyResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const init = () => ({ cache: "no-store" as const, signal: AbortSignal.timeout(timeoutMs) });
  try {
    const params = { params: { path: { slug: address.slug } } };
    const [personRead, recordRead] = await Promise.all([
      client.GET("/v1/person", init()),
      address.kind === "project"
        ? client.GET("/v1/projects/{slug}", { ...params, ...init() })
        : client.GET("/v1/explorations/{slug}", { ...params, ...init() }),
    ]);
    if (personRead.data === undefined) {
      return personRead.response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    if (recordRead.data === undefined) {
      const { status } = recordRead.response;
      return status === 404 || status === 400 ? { status: "missing" } : { status: "unavailable" };
    }
    const record: CaseStudyRecord =
      address.kind === "project"
        ? { kind: "project", ...(recordRead.data as Project) }
        : { kind: "exploration", ...(recordRead.data as Exploration) };
    const { caseStudy } = record;
    if (caseStudy === null) return { status: "missing" };
    const figures = await readFigures(client, caseStudy.figures, init, options.mediaBaseUrl);
    return {
      status: "ready",
      content: {
        name: personRead.data.name,
        headline: personRead.data.headline,
        record,
        caseStudy: { role: caseStudy.role, body: caseStudy.body },
        figures,
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}

async function readFigures(
  client: ApiClient,
  figures: CaseStudy["figures"],
  init: () => ReadInit,
  mediaBaseUrl: string,
): Promise<CaseStudyFigure[]> {
  const read = await Promise.all(
    figures.map(async (figure) => {
      const [image, imageDark] = await Promise.all([
        readImage(client, figure.imageId, init(), mediaBaseUrl),
        figure.imageDarkId === null
          ? Promise.resolve(null)
          : readImage(client, figure.imageDarkId, init(), mediaBaseUrl),
      ]);
      return image === null
        ? null
        : { key: figure.key, image, imageDark, alt: figure.alt, caption: figure.caption };
    }),
  );
  return read.filter((figure) => figure !== null);
}
