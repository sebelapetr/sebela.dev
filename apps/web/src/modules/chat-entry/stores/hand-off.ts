// The hero's hand-off of a question to the Ask page, kept apart from the conversation store so the
// homepage loads none of the chat's machinery (store, transport, contract checks, person check).
// The hero leaves the question in this tab's storage under a random identifier and opens
// `/ask?c=<id>`; the Ask page reads the identifier back from its address and takes the question
// from the same storage once. The identifier names only the question left in this tab, never a
// conversation (the API resolves the visitor's conversation from its cookie), and the question is
// never part of the address. This file owns the address's form on both sides. It depends only on
// `_shared` (the Ask page's route) and needs no schema library, so the homepage does not load one;
// the storage parts run only in the browser and fall back to memory elsewhere.
import { routes } from "../../_shared";

/** The part of `sessionStorage` the hand-off uses. */
interface ChatStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const handOffKey = (id: string) => `sebela-chat-handoff:${id}`;

// A UUID as RFC 9562 writes it (versions 1 to 8), lower case.
const handOffIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A storage that lives as long as the page: the fallback where the tab's storage is unusable. */
function createMemoryStorage(): ChatStorage {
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

let storage: ChatStorage | undefined;

/**
 * The tab's session storage when it can be written; otherwise one that lasts as long as the page.
 * The same one for the hero and the Ask page, so a hand-off survives client navigation.
 */
function tabChatStorage(): ChatStorage {
  if (storage !== undefined) return storage;
  try {
    const probe = "sebela-chat-probe";
    const tab = globalThis.sessionStorage;
    tab.setItem(probe, probe);
    tab.removeItem(probe);
    storage = tab;
  } catch {
    storage = createMemoryStorage();
  }
  return storage;
}

/**
 * Leaves the hero's question (trimmed) for the Ask page in this tab and returns the Ask page's
 * address that takes it there, `/ask?c=<random id>`. Null for an empty or too long question
 * (`maxLength`, the contract's limit, given by the caller) or when it cannot be stored.
 */
export function handOff(question: string, maxLength: number): string | null {
  const trimmed = question.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) return null;
  const id = crypto.randomUUID();
  try {
    tabChatStorage().setItem(handOffKey(id), trimmed);
  } catch {
    return null;
  }
  return `${routes.ask}?c=${id}`;
}

/** The hand-off an Ask address's `c` parameter names (lower case); null when it names none. */
export function handOffIdFromParam(param: string | null): string | null {
  if (param === null) return null;
  const id = param.toLowerCase();
  return handOffIdPattern.test(id) ? id : null;
}

/**
 * The question the hero left in this tab under `id`, removed so it is taken once; null when there
 * is none or the storage cannot be read.
 */
export function takeHandOffQuestion(id: string): string | null {
  try {
    const store = tabChatStorage();
    const question = store.getItem(handOffKey(id));
    store.removeItem(handOffKey(id));
    return question;
  } catch {
    return null;
  }
}
