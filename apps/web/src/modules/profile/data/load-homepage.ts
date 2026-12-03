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
import { readCvPdf, type CvPdf } from "./cv-pdf";
import { aiEngineeringFocusOf, engineeringFocusOf } from "./engineering-focus";
import { readImage, type ImageMedia } from "./image";

/** The person's photo, ready for an image element. */
export type HomepagePhoto = ImageMedia;

/** The assistant's evaluation evidence shown under the hero's chat entry, as the API answered it. */
export type AssistantEvidence = NonNullable<Person["assistantEvidence"]>;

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
 * their projects and testimonials), the technologies, the topics (kept are those in the engineering and AI engineering focus), the current focus, the explorations, the services, the AI Roadmap's current learning and, if the
 * person has them, its photo and its CV PDF, and the photo of the author of the testimonial selected
 * for the homepage. Every request is uncached and limited in time. A photo
 * or PDF that cannot be shown or offered leaves the profile without one; a person or a list that
 * cannot be read makes the whole content unavailable, so a failed read never looks like a section
 * with nothing to show.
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

    const selected = selectedTestimonialOf(experiences.data);
    const authorPhotoId = selected?.testimonial.authorPhotoId ?? null;
    const [photo, cvPdf, authorPhoto] = await Promise.all([
      person.photoId === null
        ? null
        : readImage(client, person.photoId, init(), options.mediaBaseUrl),
      person.cvPdfId === null ? null : readCvPdf(client, person.cvPdfId, init()),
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
        experiences: experiences.data,
        projects: experiences.data.flatMap((experience) => experience.projects),
        technologies: technologies.data,
        engineeringFocus: engineeringFocusOf(topics.data),
        aiEngineeringFocus: aiEngineeringFocusOf(topics.data),
        currentFocus: currentFocus.data,
        explorations: explorations.data,
        services: services.data,
        currentLearning: currentLearning.data.areas,
        cvPdf,
        selectedTestimonial: selected === null ? null : { ...selected, authorPhoto },
      },
    };
  } catch {
    return { status: "unavailable" };
  }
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
