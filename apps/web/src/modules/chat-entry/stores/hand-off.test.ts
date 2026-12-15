import { describe, expect, it } from "vitest";

import {
  createMemoryStorage,
  handOffHref,
  handOffQuestion,
  takeHandOffQuestion,
  type ChatStorage,
} from "./hand-off";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ID = "6f1c3a52-8f0b-4e1d-9a7c-2b4d5e6f7a80";

function sequentialIds(): () => string {
  let next = 0;
  return () => {
    next += 1;
    return `00000000-0000-4000-8000-${String(next).padStart(12, "0")}`;
  };
}

const blocked: ChatStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

describe("handOffQuestion", () => {
  it("leaves the trimmed question under a random address that does not carry it", () => {
    const storage = createMemoryStorage();

    const id = handOffQuestion(storage, "  What does Ilsa build?  ", {
      createId: sequentialIds(),
      maxLength: 100,
    });

    expect(id).toMatch(UUID);
    expect(id).not.toContain("Ilsa");
    expect(takeHandOffQuestion(storage, id ?? "")).toBe("What does Ilsa build?");
  });

  it("refuses an empty question, a too long one and a storage that cannot be written", () => {
    const options = { createId: sequentialIds(), maxLength: 5 };

    expect(handOffQuestion(createMemoryStorage(), "  ", options)).toBeNull();
    expect(handOffQuestion(createMemoryStorage(), "Six ch", options)).toBeNull();
    expect(handOffQuestion(createMemoryStorage(), " Five ", options)).not.toBeNull();
    expect(handOffQuestion(blocked, "Q?", options)).toBeNull();
  });
});

describe("takeHandOffQuestion", () => {
  it("gives the question once and forgets it", () => {
    const storage = createMemoryStorage();
    const id = handOffQuestion(storage, "Q?", { createId: sequentialIds(), maxLength: 100 }) ?? "";

    expect(takeHandOffQuestion(storage, id)).toBe("Q?");
    expect(takeHandOffQuestion(storage, id)).toBeNull();
  });

  it("names nothing for an unknown address or a storage that cannot be read", () => {
    expect(takeHandOffQuestion(createMemoryStorage(), ID)).toBeNull();
    expect(takeHandOffQuestion(blocked, ID)).toBeNull();
  });
});

describe("handOffHref", () => {
  it("puts only the hand-off's identifier into the Ask address", () => {
    expect(handOffHref(ID)).toBe(`/ask?c=${ID}`);
  });

  it("leads to the Ask page itself without an identifier", () => {
    expect(handOffHref(null)).toBe("/ask");
  });
});
