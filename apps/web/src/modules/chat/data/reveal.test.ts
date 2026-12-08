import { describe, expect, it } from "vitest";

import { chatRevealDurationMs, revealChatText } from "./reveal";

const TEXT = "Casey Morrow builds fictional systems for demo clients.";

describe("revealChatText", () => {
  it("shows nothing at the start and keeps the whole text in the rest", () => {
    expect(revealChatText(TEXT, 0)).toEqual({ shown: "", rest: TEXT, done: false });
  });

  it("shows the text word by word, each word with the space after it", () => {
    const { shown, rest, done } = revealChatText(TEXT, 60);

    expect(shown).toBe("Casey Morrow ");
    expect(rest).toBe("builds fictional systems for demo clients.");
    expect(done).toBe(false);
  });

  it("always splits the text into exactly the text", () => {
    for (const elapsed of [0, 15, 30, 100, 170, 400, 10_000]) {
      const { shown, rest } = revealChatText(TEXT, elapsed);
      expect(shown + rest).toBe(TEXT);
    }
  });

  it("is done once every word is shown", () => {
    expect(revealChatText(TEXT, chatRevealDurationMs(TEXT))).toEqual({
      shown: TEXT,
      rest: "",
      done: true,
    });
  });

  it("never takes longer than a second and a half, however long the answer", () => {
    const long = Array.from({ length: 900 }, (_, index) => `word${String(index)}`).join(" ");

    expect(chatRevealDurationMs(long)).toBeLessThanOrEqual(1500);
    expect(revealChatText(long, 1500).done).toBe(true);
    expect(revealChatText(long, 750).shown.length).toBeGreaterThan(0);
    expect(revealChatText(long, 750).done).toBe(false);
  });

  it("shows more words, never fewer, as time passes", () => {
    let before = 0;
    for (let elapsed = 0; elapsed <= 400; elapsed += 10) {
      const length = revealChatText(TEXT, elapsed).shown.length;
      expect(length).toBeGreaterThanOrEqual(before);
      before = length;
    }
  });

  it("is done at once for an empty text", () => {
    expect(revealChatText("", 0)).toEqual({ shown: "", rest: "", done: true });
  });

  it("keeps line breaks and leading space where they are", () => {
    const text = "  First line.\n\nSecond line.";
    const { shown, rest } = revealChatText(text, 30);

    expect(shown).toBe("  First ");
    expect(rest).toBe("line.\n\nSecond line.");
  });
});
