// The hero's hand-off of a question to the Ask page, kept apart from the conversation store so the
// homepage loads none of the chat's machinery (store, transport, contract checks, person check):
// the hero leaves the question in this tab's storage under a random identifier and opens the Ask
// page's address with that identifier; the Ask page's store takes it from the same storage once.
// The question never goes into the address. Plain code without dependencies; the browser parts
// (`tabChatStorage`, `handOff`) run only in the browser.
import { routes } from "../../_shared";

/** The part of `sessionStorage` the hand-off uses, so tests and a fallback can stand in for it. */
export interface ChatStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** What a hand-off needs besides the question. */
export interface HandOffOptions {
  /** A new random identifier (a UUID). */
  readonly createId: () => string;
  /** The longest question the chat takes (the contract's limit, given by the caller). */
  readonly maxLength: number;
}

const handOffKey = (id: string) => `sebela-chat-handoff:${id}`;

/** A storage that lives as long as the page: the fallback where the tab's storage is unusable. */
export function createMemoryStorage(): ChatStorage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

/**
 * Leaves a question from the hero for the Ask page and returns its random hand-off identifier; the
 * question is stored trimmed. Null for an empty or too long question or unusable storage.
 */
export function handOffQuestion(
  storage: ChatStorage,
  question: string,
  options: HandOffOptions,
): string | null {
  const trimmed = question.trim();
  if (trimmed.length === 0 || trimmed.length > options.maxLength) return null;
  const id = options.createId();
  try {
    storage.setItem(handOffKey(id), trimmed);
  } catch {
    return null;
  }
  return id;
}

/** The question left under `id`, removed so it is taken once; null when none is (or unreadable). */
export function takeHandOffQuestion(storage: ChatStorage, id: string): string | null {
  try {
    const question = storage.getItem(handOffKey(id));
    storage.removeItem(handOffKey(id));
    return question;
  } catch {
    return null;
  }
}

/** The Ask page's address that takes the hand-off there; the page itself without one. */
export function handOffHref(handOffId: string | null): string {
  return handOffId === null ? routes.ask : `${routes.ask}?c=${handOffId}`;
}

let storage: ChatStorage | undefined;

/**
 * The tab's session storage when it can be written; otherwise one that lasts as long as the page.
 * The same one for the hero and the Ask page's store, so a hand-off survives client navigation.
 */
export function tabChatStorage(): ChatStorage {
  if (storage !== undefined) return storage;
  try {
    const probe = "sebela-chat-probe";
    window.sessionStorage.setItem(probe, probe);
    window.sessionStorage.removeItem(probe);
    storage = window.sessionStorage;
  } catch {
    storage = createMemoryStorage();
  }
  return storage;
}

/**
 * Leaves the hero's question for the Ask page in this tab and returns the address that takes it
 * there; null for an empty or too long question or when it cannot be stored. Browser only.
 */
export function handOff(question: string, maxLength: number): string | null {
  const id = handOffQuestion(tabChatStorage(), question, {
    createId: () => crypto.randomUUID(),
    maxLength,
  });
  return id === null ? null : handOffHref(id);
}
