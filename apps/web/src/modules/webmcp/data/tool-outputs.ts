// What each WebMCP tool answers about a record: only what the website's pages show, and the
// address of the page that shows it. Every output is an explicit shape built field by field, so a
// field the API adds later (an identifier, a timestamp, an ordering or homepage flag, a media id)
// never reaches an agent until a page shows it and a mapper here names it.
import type {
  Education,
  Experience,
  Exploration,
  Project,
  Roadmap,
  Service,
  Technology,
  Testimonial,
  Topic,
} from "@sebela/api-client";

import { anchorHref, bookshelfHref, caseStudyHref, roadmapHref } from "../../_shared";

type Block = NonNullable<Project["caseStudy"]>["blocks"][number];
type Area = Roadmap["areas"][number];
type RoadmapModule = Area["modules"][number];
type Resource = RoadmapModule["resources"][number];
type Evidence = Service["evidence"][number];

function technologyOutput(technology: Technology) {
  return {
    slug: technology.slug,
    name: technology.name,
    tier: technology.tier,
    group: technology.group,
  };
}

function topicOutput(topic: Topic) {
  return { slug: topic.slug, name: topic.name, group: topic.group };
}

function testimonialOutput(testimonial: Testimonial) {
  return {
    slug: testimonial.slug,
    quote: testimonial.quote,
    quoteLanguage: testimonial.quoteLanguage,
    translation: testimonial.translation,
    authorName: testimonial.authorName,
    authorRole: testimonial.authorRole,
  };
}

/** A project as the experience page shows it, with its place there. */
export function projectWork(project: Project) {
  return {
    slug: project.slug,
    name: project.name,
    summary: project.summary,
    problem: project.problem,
    workDone: project.workDone,
    result: project.result,
    startedOn: project.startedOn,
    endedOn: project.endedOn,
    links: project.links,
    technologies: project.technologies.map(technologyOutput),
    path: anchorHref({ kind: "project", slug: project.slug }),
  };
}

/** A project as the experience page shows it, with its place there and its case study's page. */
function projectOutput(project: Project) {
  return {
    ...projectWork(project),
    caseStudyPath:
      project.caseStudy === null ? null : caseStudyHref({ kind: "project", slug: project.slug }),
  };
}

/** An exploration as the experience page shows it, with its place there. */
export function explorationWork(exploration: Exploration) {
  return {
    slug: exploration.slug,
    name: exploration.name,
    summary: exploration.summary,
    status: exploration.status,
    concepts: exploration.concepts,
    startedOn: exploration.startedOn,
    endedOn: exploration.endedOn,
    technologies: exploration.technologies.map(technologyOutput),
    topics: exploration.topics.map(topicOutput),
    path: anchorHref({ kind: "exploration", slug: exploration.slug }),
  };
}

/** An exploration as the experience page shows it, with its place there and its case study's page. */
function explorationOutput(exploration: Exploration) {
  return {
    ...explorationWork(exploration),
    caseStudyPath:
      exploration.caseStudy === null
        ? null
        : caseStudyHref({ kind: "exploration", slug: exploration.slug }),
  };
}

function experienceOutput(experience: Experience) {
  const { organization } = experience;
  return {
    slug: experience.slug,
    title: experience.title,
    kind: experience.kind,
    startedOn: experience.startedOn,
    endedOn: experience.endedOn,
    summary: experience.summary,
    responsibilities: experience.responsibilities,
    organization: {
      slug: organization.slug,
      name: organization.name,
      website: organization.website,
      description: organization.description,
    },
    technologies: experience.technologies.map(technologyOutput),
    projects: experience.projects.map(projectOutput),
    testimonials: experience.testimonials.map(testimonialOutput),
    path: anchorHref({ kind: "experience", slug: experience.slug }),
  };
}

function educationOutput(education: Education) {
  return {
    slug: education.slug,
    kind: education.kind,
    title: education.title,
    institution: education.institution,
    startedOn: education.startedOn,
    endedOn: education.endedOn,
    description: education.description,
  };
}

/** `get_experience`: the experience page's work history, explorations, education and technologies. */
export function experienceToolOutput(content: {
  readonly experiences: readonly Experience[];
  readonly explorations: readonly Exploration[];
  readonly education: readonly Education[];
  readonly technologies: readonly Technology[];
}) {
  return {
    experiences: content.experiences.map(experienceOutput),
    explorations: content.explorations.map(explorationOutput),
    education: content.education.map(educationOutput),
    technologies: content.technologies.map(technologyOutput),
  };
}

function evidenceOutput(evidence: Evidence) {
  switch (evidence.kind) {
    case "project":
      return {
        kind: evidence.kind,
        slug: evidence.project.slug,
        name: evidence.project.name,
        summary: evidence.project.summary,
        path: anchorHref({ kind: "project", slug: evidence.project.slug }),
      };
    case "exploration":
      return {
        kind: evidence.kind,
        slug: evidence.exploration.slug,
        name: evidence.exploration.name,
        summary: evidence.exploration.summary,
        status: evidence.exploration.status,
        path: anchorHref({ kind: "exploration", slug: evidence.exploration.slug }),
      };
    case "link":
      return { kind: evidence.kind, label: evidence.label, path: evidence.path };
  }
}

/** A service as the services page shows it, with the evidence it links to and its place there. */
export function serviceOutput(service: Service) {
  return {
    slug: service.slug,
    name: service.name,
    summary: service.summary,
    audience: service.audience,
    deliverable: service.deliverable,
    evidence: service.evidence.map(evidenceOutput),
    path: anchorHref({ kind: "service", slug: service.slug }),
  };
}

function resourceOutput(area: Area, module: RoadmapModule, resource: Resource) {
  return {
    slug: resource.slug,
    name: resource.name,
    description: resource.description,
    type: resource.type,
    status: resource.status,
    estimatedMinutes: resource.estimatedMinutes,
    startedAt: resource.startedAt,
    finishedAt: resource.finishedAt,
    link: resource.link,
    bookPath: resource.book === null ? null : bookshelfHref(resource.book),
    topics: resource.topics.map(topicOutput),
    path: anchorHref({
      kind: "roadmap-resource",
      area: area.slug,
      module: module.slug,
      slug: resource.slug,
    }),
  };
}

/** `get_roadmap`: the roadmap pages' tree with its derived progress, totals and page addresses. */
export function roadmapToolOutput(roadmap: Roadmap) {
  return {
    summary: roadmap.summary,
    areas: roadmap.areas.map((area) => ({
      slug: area.slug,
      name: area.name,
      description: area.description,
      weight: area.weight,
      progress: area.progress,
      path: roadmapHref({ area: area.slug }),
      modules: area.modules.map((module) => ({
        slug: module.slug,
        name: module.name,
        description: module.description,
        progress: module.progress,
        path: roadmapHref({ area: area.slug, module: module.slug }),
        resources: module.resources.map((resource) => resourceOutput(area, module, resource)),
      })),
    })),
  };
}

/** The image's words without the identifiers of its stored files, which no page prints. */
function imageWords<Image extends { readonly imageId: string; readonly imageDarkId: unknown }>(
  image: Image,
): Omit<Image, "imageId" | "imageDarkId"> {
  return Object.fromEntries(
    Object.entries(image).filter(([key]) => key !== "imageId" && key !== "imageDarkId"),
  ) as Omit<Image, "imageId" | "imageDarkId">;
}

/** A case study's content block as its page shows it: figures and galleries without media ids. */
export function blockOutput(block: Block) {
  switch (block.type) {
    case "figure":
      return { type: block.type, props: imageWords(block.props) };
    case "gallery":
      return {
        type: block.type,
        props: { ...block.props, items: block.props.items.map(imageWords) },
      };
    default:
      return block;
  }
}
