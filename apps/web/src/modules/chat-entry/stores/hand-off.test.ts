import { afterEach, describe, expect, it, vi } from "vitest";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ID = "6f1c3a52-8f0b-4e1d-9a7c-2b4d5e6f7a80";

/** A tab's `sessionStorage`; `blocked` throws on every use, as a browser with storage off does. */
function sessionStorageOf(items: Map<string, string>, blocked = false) {
  const guard = () => {
    if (blocked) throw new Error("blocked");
  };
  return {
    getItem: (key: string) => (guard(), items.get(key) ?? null),
    setItem: (key: string, value: string) => (guard(), void items.set(key, value)),
    removeItem: (key: string) => (guard(), void items.delete(key)),
  };
}

/**
 * The hand-off as a fresh page load sees it: the module is loaded again, so the tab's storage is
 * chosen again, with the `sessionStorage` given, or none outside the browser.
 */
async function loadPage(sessionStorage?: ReturnType<typeof sessionStorageOf>) {
  vi.resetModules();
  vi.unstubAllGlobals();
  if (sessionStorage !== undefined) vi.stubGlobal("sessionStorage", sessionStorage);
  return import("./hand-off");
}

/** The identifier an Ask address names, read back as the Ask page reads it. */
async function idOf(href: string | null): Promise<string | null> {
  const { handOffIdFromParam } = await import("./hand-off");
  if (href === null) return null;
  return handOffIdFromParam(new URL(href, "https://example.test").searchParams.get("c"));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("handing the hero's question off to the Ask page", () => {
  it("opens the Ask page under a random identifier that does not carry the question", async () => {
    const { handOff } = await loadPage(sessionStorageOf(new Map()));

    const href = handOff("  What does Ilsa build?  ", 100);

    expect(href).toMatch(/^\/ask\?c=/);
    expect(href).not.toContain("Ilsa");
    expect(await idOf(href)).toMatch(UUID);
  });

  it("gives the Ask page the trimmed question once", async () => {
    const { handOff, takeHandOffQuestion } = await loadPage(sessionStorageOf(new Map()));
    const id = (await idOf(handOff("  What does Ilsa build?  ", 100))) ?? "";

    expect(takeHandOffQuestion(id)).toBe("What does Ilsa build?");
    expect(takeHandOffQuestion(id)).toBeNull();
  });

  it("keeps the question in the tab's storage, so a new page load in the tab takes it", async () => {
    const tab = new Map<string, string>();
    const hero = await loadPage(sessionStorageOf(tab));
    const id = (await idOf(hero.handOff("Q?", 100))) ?? "";

    const ask = await loadPage(sessionStorageOf(tab));

    expect(ask.takeHandOffQuestion(id)).toBe("Q?");
    expect(tab.size).toBe(0);
  });

  it("works for the page's lifetime where the tab's storage is off, and outside the browser", async () => {
    for (const tab of [sessionStorageOf(new Map(), true), undefined]) {
      const { handOff, takeHandOffQuestion } = await loadPage(tab);
      const id = (await idOf(handOff("Q?", 100))) ?? "";

      expect(takeHandOffQuestion(id)).toBe("Q?");
    }
  });

  it("refuses an empty question and one longer than the limit", async () => {
    const { handOff } = await loadPage(sessionStorageOf(new Map()));

    expect(handOff("  ", 5)).toBeNull();
    expect(handOff("Six ch", 5)).toBeNull();
    expect(handOff(" Five ", 5)).not.toBeNull();
  });

  it("gives nothing for an identifier nobody left a question under", async () => {
    const { takeHandOffQuestion } = await loadPage(sessionStorageOf(new Map()));

    expect(takeHandOffQuestion(ID)).toBeNull();
  });
});

describe("reading the hand-off back from the Ask address", () => {
  it("reads a hand-off identifier, in upper case as the same one", async () => {
    const { handOffIdFromParam } = await loadPage();

    expect(handOffIdFromParam(ID)).toBe(ID);
    expect(handOffIdFromParam(ID.toUpperCase())).toBe(ID);
  });

  it.each([
    null,
    "",
    "hello",
    "What is Casey Morrow working on now?",
    `${ID}x`,
    ` ${ID}`,
    "6f1c3a52-8f0b-0e1d-9a7c-2b4d5e6f7a80",
    "6f1c3a52-8f0b-4e1d-7a7c-2b4d5e6f7a80",
  ])("names no hand-off for %j", async (param) => {
    const { handOffIdFromParam } = await loadPage();

    expect(handOffIdFromParam(param)).toBeNull();
  });
});
