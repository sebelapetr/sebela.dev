import { caseStudyStructuredData, type CaseStudyPageFacts } from "../data/case-study-page";
import { serializeJsonLd } from "../data/structured-data";
import { siteOrigin } from "../data/site-origin";

/**
 * A case study page's schema.org JSON-LD on the canonical origin: the page, its breadcrumbs and the
 * person's Article. Serialized so that no name from the profile can close the script element.
 */
export function CaseStudyStructuredData({ facts }: { readonly facts: CaseStudyPageFacts }) {
  const json = serializeJsonLd(caseStudyStructuredData(siteOrigin(), facts));
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
