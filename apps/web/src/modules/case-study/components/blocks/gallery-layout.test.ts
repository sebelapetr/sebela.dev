import { describe, expect, it } from "vitest";

import { galleryColumns, galleryStep } from "./gallery-layout";

describe("galleryColumns", () => {
  it.each([
    [2, 2],
    [3, 3],
    [4, 2],
    [5, 2],
    [6, 3],
    [7, 3],
    [8, 3],
  ])("lays %i thumbnails out in %i columns from md", (count, columns) => {
    expect(galleryColumns(count)).toBe(columns);
  });

  it("keeps a single remaining thumbnail in the two-column grid", () => {
    expect(galleryColumns(1)).toBe(2);
  });
});

describe("galleryStep", () => {
  it("moves to the next and the previous image", () => {
    expect(galleryStep(1, 1, 4)).toBe(2);
    expect(galleryStep(2, -1, 4)).toBe(1);
  });

  it("wraps around at both ends", () => {
    expect(galleryStep(3, 1, 4)).toBe(0);
    expect(galleryStep(0, -1, 4)).toBe(3);
  });
});
