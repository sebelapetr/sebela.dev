import { describe, expect, it } from "vitest";

import { ARD_LINK_HEADER, ARD_MEDIA_TYPE, ardHeadLinks } from ".";

// A page points agents at the manifest under both relation names: `ai-catalog`, the one the ARD
// specification suggests to new publishers, and `ard`, the one issue #690 names.
describe("the links to the ARD manifest", () => {
  it("are head links under both relation names, each to its own well-known address", () => {
    expect(ardHeadLinks).toEqual([
      { rel: "ai-catalog", type: ARD_MEDIA_TYPE, href: "/.well-known/ai-catalog.json" },
      { rel: "ard", type: ARD_MEDIA_TYPE, href: "/.well-known/ard.json" },
    ]);
  });

  it("are one Link header value with both relations, relative to the origin", () => {
    expect(ARD_LINK_HEADER).toBe(
      '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json", ' +
        '</.well-known/ard.json>; rel="ard"; type="application/ai-catalog+json"',
    );
  });
});
