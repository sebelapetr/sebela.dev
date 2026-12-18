import { describe, expect, it } from "vitest";

import { originTrialMeta } from "./origin-trial";

describe("originTrialMeta", () => {
  it("renders the origin-trial meta tag's attributes when WEB_WEBMCP_ORIGIN_TRIAL_TOKEN is set", () => {
    expect(originTrialMeta({ WEB_WEBMCP_ORIGIN_TRIAL_TOKEN: "  fictional-token==  " })).toEqual({
      httpEquiv: "origin-trial",
      content: "fictional-token==",
    });
  });

  it("renders nothing when the token is unset or empty", () => {
    expect(originTrialMeta({})).toBeNull();
    expect(originTrialMeta({ WEB_WEBMCP_ORIGIN_TRIAL_TOKEN: "" })).toBeNull();
    expect(originTrialMeta({ WEB_WEBMCP_ORIGIN_TRIAL_TOKEN: "   " })).toBeNull();
  });
});
