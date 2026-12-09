// The shared module: what the website's modules and routes have in common — the site header (the
// navigation, its mobile menu, the skip link and the theme toggle) and the id of the `<main>` it
// skips to, the theme's pre-paint script, the footer, the GitHub mark beside links to the public
// repository, a work's cover in both themes, the CV's actions (the PDF's download and date, the
// live CV), the site's own addresses, the anchors of items on its pages, the career's length in
// years, an exploration's status and an experience's kind in words, the technology groups, mailto
// links, Markdown as plain text, the education records in their sections (Education,
// Certifications, Courses, Milestones), a record's logo and its dark-theme variant, and the one
// logo component that shows them, dates and periods in words, safe Markdown prose, and a
// testimonial's quote with its approved translation and the figure that shows it, and whether the
// visitor asked for less motion. Importable from client components; imports no other module.
export { CoverImage } from "./components/cover-image";
export { CvActions } from "./components/cv-actions";
export { Footer, type FooterPageLink } from "./components/footer";
export { GitHubMark } from "./components/github-mark";
export { EntityLogo } from "./components/entity-logo";
export { MediaImage, type MediaImageSource } from "./components/media-image";
export { SiteHeader } from "./components/site-header";
export { TestimonialFigure, type TestimonialFigureContent } from "./components/testimonial-figure";
export { ProseMarkdown, proseComponents } from "./components/markdown";
export { careerYears } from "./career";
export {
  anchorHref,
  anchorId,
  bookshelfHref,
  caseStudyHref,
  diaryHref,
  roadmapHref,
  selectedWorkAnchor,
  type AnchorTarget,
  type CaseStudyTarget,
  type RoadmapPageTarget,
} from "./anchors";
export {
  toEducationSections,
  type EducationRow,
  type EducationSection,
  type EducationSectionAnchor,
} from "./education";
export { experienceKindLabel } from "./experience-kind";
export { explorationStatusText, type ExplorationStatusText } from "./exploration-status";
export { formatDate, formatMonthPeriod, formatPeriod } from "./period";
export { mailtoHref } from "./mailto";
export { plainText, withoutImagesAndTags } from "./plain-text";
export { mainContentId } from "./navigation";
export { cvPdfRoutes, repositoryUrl, roadmapRoutes, routes } from "./site";
export {
  TECHNOLOGY_GROUP_KEYS,
  technologyGroupLabel,
  technologyGroupOf,
  type TechnologyGroupKey,
} from "./technology-group";
export {
  languageName,
  testimonialQuote,
  type TestimonialOriginal,
  type TestimonialQuote,
} from "./testimonial-quote";
export { themeLogos, type ThemeLogos } from "./theme-logos";
export { themeScript } from "./theme";
export { useReducedMotion } from "./hooks/use-reduced-motion";
