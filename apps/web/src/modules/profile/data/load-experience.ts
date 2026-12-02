import type {
  ApiClient,
  Education,
  Experience,
  Exploration,
  Person,
  Technology,
  Topic,
} from "@sebela/api-client";

import { readCvPdf, type CvPdf } from "./cv-pdf";
import { aiEngineeringFocusOf, engineeringFocusOf } from "./engineering-focus";
import { readImage, type ImageMedia, type ReadInit } from "./image";

/** The content of the experience page, all of it from the API. */
export interface ExperienceContent {
  readonly name: string;
  readonly headline: string;
  /** The date the career started, `YYYY-MM-DD`; null when the profile has none. */
  readonly careerStartedOn: string | null;
  /** The published experiences in the API's order: current first, then the latest start. */
  readonly experiences: readonly Experience[];
  /** The explorations (independent R&D) in the API's order: by position, then slug. */
  readonly explorations: readonly Exploration[];
  /** The technologies in the API's order: by tier, group, position, then slug. */
  readonly technologies: readonly Technology[];
  /** The education records in the API's order: by position, then slug. */
  readonly education: readonly Education[];
  /** The topics in the engineering focus, in the API's order: by position, then slug. */
  readonly engineeringFocus: readonly Topic[];
  /** The topics in the AI engineering focus, in the API's order: by position, then slug. */
  readonly aiEngineeringFocus: readonly Topic[];
  /**
   * The organizations' logos and their dark-theme variants that can be shown, by media id
   * (`organization.logoId`, `organization.logoDarkId`; a variant is read only beside a logo). A
   * logo or variant that is absent, unusable or could not be read is simply not here.
   */
  readonly logos: ReadonlyMap<string, ImageMedia>;
  /**
   * The testimonial authors' photos that can be shown, by media id (`testimonial.authorPhotoId`).
   * A photo that is absent, unusable or could not be read is simply not here.
   */
  readonly authorPhotos: ReadonlyMap<string, ImageMedia>;
  /** The current CV PDF; null without one or when it cannot be offered. */
  readonly cvPdf: CvPdf | null;
}

/**
 * What the experience page can show: the content (possibly without experiences), a profile that
 * is not published yet, or content that cannot be read now. Never an empty profile.
 */
export type ExperienceResult =
  | { readonly status: "ready"; readonly content: ExperienceContent }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadExperienceOptions {
  /** How long each request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
  /** The configured media base (`WEB_MEDIA_BASE_URL`); an image outside it is not shown. */
  readonly mediaBaseUrl: string;
}

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads each distinct media id once and keeps the images that can be shown, by id; the rest are
 * left out.
 */
async function readImages(
  client: ApiClient,
  ids: readonly string[],
  init: () => ReadInit,
  mediaBaseUrl: string,
): Promise<ReadonlyMap<string, ImageMedia>> {
  const distinct = [...new Set(ids)];
  const images = await Promise.all(
    distinct.map((id) => readImage(client, id, init(), mediaBaseUrl)),
  );
  const usable = new Map<string, ImageMedia>();
  distinct.forEach((id, index) => {
    const image = images[index];
    if (image) usable.set(id, image);
  });
  return usable;
}

/**
 * Reads the experience page's content from the API's public routes: the person, the experiences,
 * the explorations, the technologies, the education and the topics (kept are those in the
 * engineering and the AI engineering focus), then each organization's logo (and its
 * dark-theme variant), each
 * testimonial author's photo and the CV PDF once, uncached and limited in time. A person that does not exist
 * makes the page missing; a failed read of any of the six lists or of the person makes the whole
 * content unavailable (never a page with a section silently left out), while a logo, photo or PDF
 * that cannot be read, shown or offered is only left out.
 */
export async function loadExperience(
  client: ApiClient,
  options: LoadExperienceOptions,
): Promise<ExperienceResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const init = () => ({ cache: "no-store" as const, signal: AbortSignal.timeout(timeoutMs) });

  let person: Person;
  let experiences: readonly Experience[];
  let explorations: readonly Exploration[];
  let technologies: readonly Technology[];
  let education: readonly Education[];
  let topics: readonly Topic[];
  try {
    const [
      personRead,
      experiencesRead,
      explorationsRead,
      technologiesRead,
      educationRead,
      topicsRead,
    ] = await Promise.all([
      client.GET("/v1/person", init()),
      client.GET("/v1/experiences", init()),
      client.GET("/v1/explorations", init()),
      client.GET("/v1/technologies", init()),
      client.GET("/v1/education", init()),
      client.GET("/v1/topics", init()),
    ]);
    if (personRead.data === undefined) {
      return personRead.response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    if (
      experiencesRead.data === undefined ||
      explorationsRead.data === undefined ||
      technologiesRead.data === undefined ||
      educationRead.data === undefined ||
      topicsRead.data === undefined
    ) {
      return { status: "unavailable" };
    }
    person = personRead.data;
    experiences = experiencesRead.data;
    explorations = explorationsRead.data;
    technologies = technologiesRead.data;
    education = educationRead.data;
    topics = topicsRead.data;
  } catch {
    return { status: "unavailable" };
  }

  // A dark-theme variant is read only beside a logo: without one it is never shown.
  const logoIds = experiences.flatMap(({ organization: { logoId, logoDarkId } }) =>
    logoId === null ? [] : logoDarkId === null ? [logoId] : [logoId, logoDarkId],
  );
  const authorPhotoIds = experiences.flatMap(({ testimonials }) =>
    testimonials.flatMap(({ authorPhotoId }) => (authorPhotoId === null ? [] : [authorPhotoId])),
  );
  const [logos, authorPhotos, cvPdf] = await Promise.all([
    readImages(client, logoIds, init, options.mediaBaseUrl),
    readImages(client, authorPhotoIds, init, options.mediaBaseUrl),
    person.cvPdfId === null ? null : readCvPdf(client, person.cvPdfId, init()),
  ]);

  return {
    status: "ready",
    content: {
      name: person.name,
      headline: person.headline,
      careerStartedOn: person.careerStartedOn,
      experiences,
      explorations,
      technologies,
      education,
      engineeringFocus: engineeringFocusOf(topics),
      aiEngineeringFocus: aiEngineeringFocusOf(topics),
      logos,
      authorPhotos,
      cvPdf,
    },
  };
}
