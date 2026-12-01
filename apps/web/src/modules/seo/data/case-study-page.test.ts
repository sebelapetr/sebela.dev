import { describe, expect, it } from "vitest";

import {
  caseStudyOpenGraphCard,
  caseStudyPageMetadata,
  caseStudyStructuredData,
  type CaseStudyPageFacts,
} from "./case-study-page";

const ORIGIN = "https://site.example.test";

const PROJECT: CaseStudyPageFacts = {
  name: "Robin Example",
  kind: "project",
  title: "Route planner",
  href: "/case-studies/projects/fictional-route-planner",
  summary: "Plans **fictional** delivery routes.\n\nMore later.",
};

const EXPLORATION: CaseStudyPageFacts = {
  name: "Robin Example",
  kind: "exploration",
  title: "Fictional exploration",
  href: "/case-studies/explorations/fictional-exploration",
  summary: "",
};

describe("caseStudyPageMetadata", () => {
  it("titles the page by the work's name and what it is, then the person", () => {
    expect(caseStudyPageMetadata(ORIGIN, PROJECT).title).toBe(
      "Route planner · Case study · Robin Example",
    );
  });

  it("describes the page with the summary's first paragraph, or with what it is", () => {
    expect(caseStudyPageMetadata(ORIGIN, PROJECT).description).toBe(
      "Plans fictional delivery routes.",
    );
    expect(caseStudyPageMetadata(ORIGIN, EXPLORATION).description).toBe(
      "Fictional exploration, a case study by Robin Example.",
    );
  });

  it("points the canonical address and the preview image at the page's own path", () => {
    const metadata = caseStudyPageMetadata(ORIGIN, PROJECT);
    const url = `${ORIGIN}/case-studies/projects/fictional-route-planner`;
    const image = `${ORIGIN}/og/case-studies/projects/fictional-route-planner`;
    expect(metadata.alternates).toEqual({ canonical: url });
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      url,
      siteName: "Robin Example",
      images: [{ url: image, width: 1200, height: 630, type: "image/png" }],
    });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: [image] });
  });
});

describe("caseStudyStructuredData", () => {
  it("describes the page, its breadcrumbs from the experience page and the person's article", () => {
    const url = `${ORIGIN}/case-studies/explorations/fictional-exploration`;
    expect(caseStudyStructuredData(ORIGIN, EXPLORATION)).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${url}#webpage`,
          url,
          name: "Fictional exploration · Case study · Robin Example",
          description: "Fictional exploration, a case study by Robin Example.",
          inLanguage: "en",
          isPartOf: { "@id": `${ORIGIN}/#website` },
          breadcrumb: { "@id": `${url}#breadcrumb` },
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${url}#breadcrumb`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Experience", item: `${ORIGIN}/experience` },
            { "@type": "ListItem", position: 2, name: "Fictional exploration", item: url },
          ],
        },
        {
          "@type": "Article",
          "@id": `${url}#article`,
          url,
          headline: "Fictional exploration",
          description: "Fictional exploration, a case study by Robin Example.",
          inLanguage: "en",
          author: { "@type": "Person", "@id": `${ORIGIN}/#person`, name: "Robin Example" },
          mainEntityOfPage: { "@id": `${url}#webpage` },
        },
      ],
    });
  });
});

describe("caseStudyOpenGraphCard", () => {
  it("shows that it is a case study, the work's name and whose it is", () => {
    expect(caseStudyOpenGraphCard(ORIGIN, PROJECT)).toEqual({
      site: "site.example.test",
      label: "Case study",
      title: "Route planner",
      subtitle: "By Robin Example",
    });
  });

  it("falls back to the site's own card when the page cannot be read", () => {
    expect(caseStudyOpenGraphCard(ORIGIN, null)).toEqual({
      site: "site.example.test",
      label: "Case study",
      title: "site.example.test",
      subtitle: null,
    });
  });
});
