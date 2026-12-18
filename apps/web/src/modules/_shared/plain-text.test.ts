import { describe, expect, it } from "vitest";

import { plainText } from "./plain-text";

describe("plainText", () => {
  it("keeps the words of inline Markdown without its marks or link targets", () => {
    expect(
      plainText("Built **fictional** systems for [made-up](https://example.test) `code`."),
    ).toBe("Built fictional systems for made-up code.");
  });

  it("keeps the first paragraph on one line, without heading or list marks", () => {
    expect(plainText("# A heading\n- first line\n- second line\n\nAnother paragraph.")).toBe(
      "A heading first line second line",
    );
  });

  it("cuts a long text at a word, ending it with an ellipsis within the limit", () => {
    const text = plainText("alpha beta gamma delta epsilon", 17);
    expect(text).toBe("alpha beta gamma…");
    expect(text.length).toBeLessThanOrEqual(17);
  });

  it("drops a separator left at the cut before the ellipsis", () => {
    expect(plainText("alpha beta, gamma delta", 13)).toBe("alpha beta…");
    expect(plainText("alpha beta — gamma delta", 15)).toBe("alpha beta…");
    expect(plainText("alpha beta: gamma delta", 14)).toBe("alpha beta…");
    expect(plainText("alpha beta; gamma delta", 14)).toBe("alpha beta…");
    expect(plainText("alpha beta | gamma delta", 15)).toBe("alpha beta…");
    expect(plainText("alpha beta · gamma delta", 15)).toBe("alpha beta…");
  });

  it("keeps a percent sign, hash, closing quote or period that ends the last word", () => {
    expect(plainText("uses 40% more power", 10)).toBe("uses 40%…");
    expect(plainText("knows F#. Then more", 11)).toBe("knows F#.…");
    expect(plainText('says "hi" to all', 11)).toBe('says "hi"…');
    expect(plainText("ends here. Then more", 12)).toBe("ends here.…");
  });

  it("leaves markup that is not Markdown as plain characters, never as markup", () => {
    expect(plainText("A <script>alert(1)</script> note")).toBe("A <script>alert(1)</script> note");
  });

  it("keeps the label of a link or image and leaves brackets that make no link as they are", () => {
    expect(plainText("A ![photo](x.png) and [a [nested] link](y) and [open ( and ] end.")).toBe(
      "A photo and [a [nested] link](y) and [open ( and ] end.",
    );
  });

  it("takes linear time on a text built to make a pattern backtrack", () => {
    for (const unit of ["![", "[", "[a](", "![a](", "](", "- "]) {
      const started = performance.now();
      plainText(unit.repeat(50_000 / unit.length));

      expect(performance.now() - started, unit).toBeLessThan(500);
    }
  });

  it("gives nothing for a text without words", () => {
    expect(plainText("  \n\n **  ** ")).toBe("");
  });
});
