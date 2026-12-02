import type { ApiClient, Cv } from "@sebela/api-client";

import { toContact, type Contact } from "./contact";
import { toCvPdf, type CvPdf } from "./cv-pdf";
import { readImages, type ImageMedia } from "./image";

/**
 * The content of the CV page: the API's assembled CV, unchanged in its selection and order, with
 * the person's header facts and contacts ready for links and the PDF's upload day.
 */
export interface CvContent {
  readonly name: string;
  readonly headline: string;
  readonly location: string | null;
  /** Markdown. */
  readonly shortBio: string;
  readonly contact: Contact;
  /** The experiences the API selected for the CV, in its order: current first, then the latest start. */
  readonly experiences: Cv["experiences"];
  /** The technologies in their tiers and groups, each in catalog order. */
  readonly technologies: Cv["technologies"];
  /** The education records by position, then slug. */
  readonly education: Cv["education"];
  /** The explorations (independent R&D) with their stored status, by position, then slug. */
  readonly explorations: Cv["explorations"];
  /** The current, manually uploaded PDF; null without one or when it cannot be offered. */
  readonly cvPdf: CvPdf | null;
  /**
   * The logos the CV shows, by media id: with the person's `cvShowLogos` on, each organization's
   * and education record's own (light) logo that can be shown; empty with it off.
   */
  readonly logos: ReadonlyMap<string, ImageMedia>;
}

/**
 * What the CV page can show: the content, a profile that is not published yet, or content that
 * cannot be read now. Never an empty CV.
 */
export type CvResult =
  | { readonly status: "ready"; readonly content: CvContent }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadCvOptions {
  /** The configured public media base the logos' files must be directly below. */
  readonly mediaBaseUrl: string;
  /** How long the request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads the CV from the API's public CV route, uncached and limited in time. The API assembles
 * the CV (which experiences it holds, in what order); nothing here selects or reorders it. A
 * person that does not exist makes the page missing; any other failed read makes it unavailable.
 * With the person's `cvShowLogos` on, it then reads each organization's and education record's
 * own logo once (never a dark-theme variant: the CV is a print document); a logo that cannot be
 * read or shown is only left out. With it off, nothing else is read.
 */
export async function loadCv(client: ApiClient, options: LoadCvOptions): Promise<CvResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let cv: Cv;
  try {
    const { data, response } = await client.GET("/v1/cv", {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (data === undefined) {
      return response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    cv = data;
  } catch {
    return { status: "unavailable" };
  }

  const { person } = cv;
  // A printed CV shows the light logo only, so a dark-theme variant is never read.
  const logoIds = person.cvShowLogos
    ? [...cv.experiences.map(({ organization }) => organization), ...cv.education].flatMap(
        ({ logoId }) => (logoId === null ? [] : [logoId]),
      )
    : [];
  const logos = await readImages(
    client,
    logoIds,
    () => ({ cache: "no-store", signal: AbortSignal.timeout(timeoutMs) }),
    options.mediaBaseUrl,
  );
  return {
    status: "ready",
    content: {
      name: person.name,
      headline: person.headline,
      location: person.location,
      shortBio: person.shortBio,
      contact: toContact(person),
      experiences: cv.experiences,
      technologies: cv.technologies,
      education: cv.education,
      explorations: cv.explorations,
      cvPdf: toCvPdf(cv.cvPdf),
      logos,
    },
  };
}
