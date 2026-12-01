// The case-study module: a project's or an exploration's case study on its own page, its metadata
// facts, the renderer of its Markdown body with figures from the site's media and GFM tables, and
// the teaser's link to the page.
export { CaseStudyLink } from "./components/case-study-link";
export { CaseStudyMarkdown } from "./components/case-study-markdown";
export {
  caseStudyPageFacts,
  toCaseStudyPage,
  type CaseStudyPage,
  type CaseStudyPageFacts,
} from "./data/case-study-page";
export { CaseStudyTemplate } from "./templates/case-study";
