// The case-study module: a project's or an exploration's case study on its own page, its metadata
// facts, and the renderer of its Markdown body with figures from the site's media and GFM tables.
export { CaseStudyMarkdown } from "./components/case-study-markdown";
export {
  caseStudyPageFacts,
  toCaseStudyPage,
  type CaseStudyPage,
  type CaseStudyPageFacts,
} from "./data/case-study-page";
export { CaseStudyTemplate } from "./templates/case-study";
