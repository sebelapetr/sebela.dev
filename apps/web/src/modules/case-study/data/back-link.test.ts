import { describe, expect, it } from "vitest";

import { fallbackBackLink, resolveBackLink, type BackLinkSituation } from "./back-link";

const SITE = "https://site.example.test";
const PAGE = `${SITE}/case-studies/projects/route-planner`;
const WORK = "/experience#project-route-planner";

const FALLBACK = {
  name: "Experience",
  phrase: "Back to experience",
  href: WORK,
  historyDelta: null,
};

function situation(overrides: Partial<BackLinkSituation> = {}): BackLinkSituation {
  return {
    currentUrl: PAGE,
    workHref: WORK,
    earlierUrls: [],
    documentUrl: PAGE,
    referrer: "",
    ...overrides,
  };
}

describe("fallbackBackLink", () => {
  it("leads to the work's place on the experience page, as the server renders it", () => {
    expect(fallbackBackLink(WORK)).toEqual(FALLBACK);
  });
});

describe("resolveBackLink", () => {
  it("returns through history to the homepage's Selected work the visitor came from", () => {
    expect(resolveBackLink(situation({ earlierUrls: [`${SITE}/`] }))).toEqual({
      name: "Selected work",
      phrase: "Back to selected work",
      href: "/#selected-work",
      historyDelta: -1,
    });
  });

  it("returns through history to the experience page the visitor came from", () => {
    expect(resolveBackLink(situation({ earlierUrls: [`${SITE}/experience`] }))).toEqual({
      name: "Experience",
      phrase: "Back to experience",
      href: WORK,
      historyDelta: -1,
    });
  });

  it("returns through history to the services page the visitor came from", () => {
    expect(resolveBackLink(situation({ earlierUrls: [`${SITE}/services#service-audit`] }))).toEqual(
      {
        name: "Services",
        phrase: "Back to services",
        href: "/services",
        historyDelta: -1,
      },
    );
  });

  it("ignores a hash or query on the page the visitor came from", () => {
    expect(
      resolveBackLink(situation({ earlierUrls: [`${SITE}/experience?x=1#project-route-planner`] })),
    ).toMatchObject({ name: "Experience", historyDelta: -1 });
  });

  it("skips the case study's own earlier entries, such as an anchor followed on it", () => {
    expect(
      resolveBackLink(
        situation({
          currentUrl: `${PAGE}#approach`,
          earlierUrls: [`${PAGE}#context`, PAGE, `${SITE}/`, `${SITE}/experience`],
        }),
      ),
    ).toMatchObject({ name: "Selected work", historyDelta: -3 });
  });

  it("falls back when the page before is another page of the site", () => {
    expect(resolveBackLink(situation({ earlierUrls: [`${SITE}/ai-roadmap`, `${SITE}/`] }))).toEqual(
      FALLBACK,
    );
    expect(
      resolveBackLink(situation({ earlierUrls: [`${SITE}/case-studies/projects/clinic`] })),
    ).toEqual(FALLBACK);
  });

  it("falls back when the page before is on another site or unknown", () => {
    expect(
      resolveBackLink(situation({ earlierUrls: ["https://elsewhere.example.test/"] })),
    ).toEqual(FALLBACK);
    expect(resolveBackLink(situation({ earlierUrls: [null, `${SITE}/`] }))).toEqual(FALLBACK);
    expect(resolveBackLink(situation({ earlierUrls: ["not a url"] }))).toEqual(FALLBACK);
  });

  it("names the page that opened a direct load of the case study, as a link", () => {
    // A new tab opened from the homepage: no earlier entry, but the referrer says where from.
    expect(resolveBackLink(situation({ referrer: `${SITE}/` }))).toEqual({
      name: "Selected work",
      phrase: "Back to selected work",
      href: "/#selected-work",
      historyDelta: null,
    });
    // Without a history the browser can read, the referrer of the loaded page still counts.
    expect(
      resolveBackLink(situation({ earlierUrls: null, referrer: `${SITE}/experience` })),
    ).toEqual({ ...FALLBACK, historyDelta: null });
  });

  it("ignores the referrer of a page the case study was not loaded as", () => {
    // Loaded as /ai-roadmap from the homepage, then reached inside the site: the referrer is stale.
    expect(
      resolveBackLink(
        situation({ earlierUrls: null, documentUrl: `${SITE}/ai-roadmap`, referrer: `${SITE}/` }),
      ),
    ).toEqual(FALLBACK);
    expect(
      resolveBackLink(situation({ earlierUrls: null, documentUrl: null, referrer: `${SITE}/` })),
    ).toEqual(FALLBACK);
  });

  it("ignores a referrer from another site or another page", () => {
    expect(resolveBackLink(situation({ referrer: "https://search.example.test/" }))).toEqual(
      FALLBACK,
    );
    expect(resolveBackLink(situation({ referrer: `${SITE}/cv` }))).toEqual(FALLBACK);
    expect(resolveBackLink(situation({ referrer: "nonsense" }))).toEqual(FALLBACK);
  });

  it("prefers history over the referrer when there is an earlier page", () => {
    expect(
      resolveBackLink(situation({ earlierUrls: [`${SITE}/experience`], referrer: `${SITE}/` })),
    ).toMatchObject({ name: "Experience", historyDelta: -1 });
    expect(
      resolveBackLink(situation({ earlierUrls: [`${SITE}/cv`], referrer: `${SITE}/` })),
    ).toEqual(FALLBACK);
  });
});
