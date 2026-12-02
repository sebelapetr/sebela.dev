import { describe, expect, it } from "vitest";

import { coverFrom } from "./cover";
import type { ImageMedia } from "./image";

const LIGHT_ID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const DARK_ID = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";

const light: ImageMedia = {
  url: "/media/cover.png",
  altText: "A fictional dashboard.",
  width: 1600,
  height: 1000,
};
const dark: ImageMedia = { url: "/media/cover-dark.png", altText: "", width: 1600, height: 1000 };

const images = new Map([
  [LIGHT_ID, light],
  [DARK_ID, dark],
]);

describe("coverFrom", () => {
  it("pairs the cover with its dark variant, which says what the cover says", () => {
    expect(coverFrom(images, LIGHT_ID, DARK_ID)).toEqual({
      image: light,
      imageDark: { ...dark, altText: "A fictional dashboard." },
    });
  });

  it("shows the cover in both themes without a dark variant", () => {
    expect(coverFrom(images, LIGHT_ID, null)).toEqual({ image: light, imageDark: null });
  });

  it("shows the cover in both themes when its dark variant was not read", () => {
    expect(coverFrom(new Map([[LIGHT_ID, light]]), LIGHT_ID, DARK_ID)).toEqual({
      image: light,
      imageDark: null,
    });
  });

  it("is null without a cover, even with a dark variant", () => {
    expect(coverFrom(images, null, DARK_ID)).toBeNull();
  });

  it("is null when the cover was not read", () => {
    expect(coverFrom(new Map([[DARK_ID, dark]]), LIGHT_ID, DARK_ID)).toBeNull();
  });
});
