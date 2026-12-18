import type {
  ApiClient,
  CurrentFocus,
  Experience,
  Exploration,
  Person,
  Project,
  RoadmapCurrentArea,
  Service,
  Technology,
  Testimonial,
  Topic,
} from "@sebela/api-client";

import { toContact, type Contact } from "./contact";
import { coverFrom, type Cover } from "./cover";
import { readCvPdf, type CvPdf } from "./cv-pdf";
import { aiEngineeringFocusOf, engineeringFocusOf } from "./engineering-focus";
import { readImage, readImages, type ImageMedia, type ReadInit } from "./image";

/** The person's photo, ready for an image element. */
export type HomepagePhoto = ImageMedia;

/**
 * The covers of the records in Selected work that have one that can be shown, by slug for each
 * kind (a project and an exploration may share a slug).
 */
export interface HomepageCovers {
  readonly projects: ReadonlyMap<string, Cover>;
  readonly explorations: ReadonlyMap<string, Cover>;
}

/** The assistant's evaluation evidence shown under the hero's chat entry, as the API answered it. */
export type AssistantEvidence = NonNullable<Person["assistantEvidence"]>;

/** One kind of work the person does, as What I do shows it: a short title and one sentence. */
export type FocusArea = Person["focusAreas"][number];

/** The testimonial selected for the homepage, with what the homepage shows beside it. */
export interface SelectedTestimonial {
  readonly testimonial: Testimonial;
  /** The start of the experience it belongs to, `YYYY-MM-DD`. */
  readonly experienceStartedOn: string;
  /** The author's photo; null without one or when it cannot be shown. */
  readonly authorPhoto: ImageMedia | null;
}

/** The content of the homepage, all of it from the API. */
export interface HomepageProfile {
  readonly name: string;
  readonly headline: string;
  /** Markdown. */
  readonly shortBio: string;
  readonly photo: HomepagePhoto | null;
  readonly contact: Contact;
  /** The date the career started, `YYYY-MM-DD`; null when the profile has none. */
  readonly careerStartedOn: string | null;
  /** The one-sentence summary under the career's years; null without one. */
  readonly experienceSummary: string | null;
  /** The assistant's evaluation evidence; null leaves the hero without it. */
  readonly assistantEvidence: AssistantEvidence | null;
  /** The kinds of work the person does, in the API's order; empty leaves out What I do. */
  readonly focusAreas: readonly FocusArea[];
  /** Other spellings of the person's name, for structured data; empty for none. */
  readonly alternateNames: readonly string[];
  /** The homepage's own title for search results; null keeps `<name> · <headline>`. */
  readonly searchTitle: string | null;
  /** The homepage's own description for search results; null keeps the short bio's. */
  readonly searchDescription: string | null;
  /** The published experiences in the API's order: current first, then the latest start. */
  readonly experiences: readonly Experience[];
  /**
   * Every published project in the API's order (by experience, then position), taken from the
   * experiences; the homepage shows the selected ones.
   */
  readonly projects: readonly Project[];
  /** The technologies in the API's order: by tier, group, position, then slug. */
  readonly technologies: readonly Technology[];
  /** The topics in the engineering focus, in the API's order: by position, then slug. */
  readonly engineeringFocus: readonly Topic[];
  /** The topics in the AI engineering focus, in the API's order: by position, then slug. */
  readonly aiEngineeringFocus: readonly Topic[];
  /** What is being worked on now, in the API's order: by position, then slug. */
  readonly currentFocus: readonly CurrentFocus[];
  /** The explorations (independent R&D) in the API's order: by position, then slug. */
  readonly explorations: readonly Exploration[];
  /** The services in the API's order: by position, then slug. */
  readonly services: readonly Service[];
  /**
   * The AI Roadmap's current learning: the areas with in-progress modules and those modules, in
   * the roadmap's order, exactly as the API answered them. Empty when nothing is in progress.
   */
  readonly currentLearning: readonly RoadmapCurrentArea[];
  /** The current CV PDF; null without one or when it cannot be offered. */
  readonly cvPdf: CvPdf | null;
  /** The covers of the records selected for the homepage. */
  readonly covers: HomepageCovers;
  /** The one testimonial selected for the homepage; null when none is. */
  readonly selectedTestimonial: SelectedTestimonial | null;
}

/**
 * What the homepage can show: the content, a profile that is not published yet, or content that
 * cannot be read now (the API failed, was unreachable or too slow). Never an empty profile.
 */
export type HomepageResult =
  | { readonly status: "ready"; readonly profile: HomepageProfile }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadHomepageOptions {
  /** How long each request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
  /** The configured media base (`WEB_MEDIA_BASE_URL`); an image outside it is not shown. */
  readonly mediaBaseUrl: string;
}

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads the homepage's content from the API's public routes: the person, the experiences (with
 * their projects and testimonials), the technologies, the topics (kept are those in the
 * engineering and AI engineering focus), the current focus, the explorations, the services, the AI
 * Roadmap's current learning and, if the person has them, its photo and its CV PDF, the photo of
 * the author of the testimonial selected for the homepage, and the covers of the records selected
 * for the homepage (each image once; a dark variant only beside a cover). Every request is
 * uncached and limited in time. A photo, cover or PDF that cannot be shown or offered leaves the
 * profile without one; a person or a list that cannot be read makes the whole content unavailable,
 * so a failed read never looks like a section with nothing to show.
 */
export async function loadHomepage(
  client: ApiClient,
  options: LoadHomepageOptions,
): Promise<HomepageResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const init = () => ({ cache: "no-store" as const, signal: AbortSignal.timeout(timeoutMs) });

  try {
    const [
      personRead,
      experiences,
      technologies,
      currentFocus,
      explorations,
      services,
      currentLearning,
      topics,
    ] = await Promise.all([
      client.GET("/v1/person", init()),
      client.GET("/v1/experiences", init()),
      client.GET("/v1/technologies", init()),
      client.GET("/v1/current-focus", init()),
      client.GET("/v1/explorations", init()),
      client.GET("/v1/services", init()),
      client.GET("/v1/roadmap/current", init()),
      client.GET("/v1/topics", init()),
    ]);
    const person = personRead.data;
    if (person === undefined) {
      return personRead.response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    if (
      experiences.data === undefined ||
      technologies.data === undefined ||
      currentFocus.data === undefined ||
      explorations.data === undefined ||
      services.data === undefined ||
      currentLearning.data === undefined ||
      topics.data === undefined
    ) {
      return { status: "unavailable" };
    }

    const projects = experiences.data.flatMap((experience) => experience.projects);
    const selected = selectedTestimonialOf(experiences.data);
    const authorPhotoId = selected?.testimonial.authorPhotoId ?? null;
    const [photo, cvPdf, covers, authorPhoto] = await Promise.all([
      person.photoId === null
        ? null
        : readImage(client, person.photoId, init(), options.mediaBaseUrl),
      person.cvPdfId === null ? null : readCvPdf(client, person.cvPdfId, init()),
      readCovers(client, projects, explorations.data, init, options.mediaBaseUrl),
      authorPhotoId === null
        ? null
        : readImage(client, authorPhotoId, init(), options.mediaBaseUrl),
    ]);
    return {
      status: "ready",
      profile: {
        name: person.name,
        headline: person.headline,
        shortBio: person.shortBio,
        photo,
        contact: toContact(person),
        careerStartedOn: person.careerStartedOn,
        experienceSummary: person.experienceSummary,
        assistantEvidence: person.assistantEvidence,
        focusAreas: person.focusAreas,
        alternateNames: person.alternateNames,
        searchTitle: person.searchTitle,
        searchDescription: person.searchDescription,
        experiences: experiences.data,
        projects,
        technologies: technologies.data,
        engineeringFocus: engineeringFocusOf(topics.data),
        aiEngineeringFocus: aiEngineeringFocusOf(topics.data),
        currentFocus: currentFocus.data,
        explorations: explorations.data,
        services: services.data,
        currentLearning: currentLearning.data.areas,
        cvPdf,
        covers,
        selectedTestimonial: selected === null ? null : { ...selected, authorPhoto },
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}

interface CoverIds {
  readonly slug: string;
  readonly coverId: string | null;
  readonly coverDarkId: string | null;
}

/**
 * The covers of the records Selected work can show: the selected projects and the selected
 * explorations that are not designed. A record without a cover has no dark variant read.
 */
async function readCovers(
  client: ApiClient,
  projects: readonly Project[],
  explorations: readonly Exploration[],
  init: () => ReadInit,
  mediaBaseUrl: string,
): Promise<HomepageCovers> {
  const selectedProjects = projects.filter((project) => project.selectedForHomepage);
  const selectedExplorations = explorations.filter(
    (exploration) => exploration.selectedForHomepage && exploration.status !== "designed",
  );
  const ids = [...selectedProjects, ...selectedExplorations].flatMap(({ coverId, coverDarkId }) =>
    coverId === null ? [] : coverDarkId === null ? [coverId] : [coverId, coverDarkId],
  );
  const images = await readImages(client, ids, init, mediaBaseUrl);
  const bySlug = (records: readonly CoverIds[]) => {
    const covers = new Map<string, Cover>();
    for (const { slug, coverId, coverDarkId } of records) {
      const cover = coverFrom(images, coverId, coverDarkId);
      if (cover !== null) covers.set(slug, cover);
    }
    return covers;
  };
  return { projects: bySlug(selectedProjects), explorations: bySlug(selectedExplorations) };
}

/**
 * The testimonial selected for the homepage, with the start of the experience it belongs to. The
 * API keeps at most one selected; a testimonial embedded beside another experience is not taken.
 */
function selectedTestimonialOf(
  experiences: readonly Experience[],
): Omit<SelectedTestimonial, "authorPhoto"> | null {
  for (const experience of experiences) {
    const testimonial = experience.testimonials.find(
      (candidate) => candidate.selectedForHomepage && candidate.experience === experience.slug,
    );
    if (testimonial !== undefined) {
      return { testimonial, experienceStartedOn: experience.startedOn };
    }
  }
  return null;
}
