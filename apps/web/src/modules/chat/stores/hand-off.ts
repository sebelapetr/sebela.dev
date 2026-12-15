// Stub for the failing test; implemented in the next commit.

/** The part of `sessionStorage` the hand-off uses, so tests and a fallback can stand in for it. */
export interface ChatStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): ChatStorage {
  throw new Error("not implemented");
}

export function handOffQuestion(
  storage: ChatStorage,
  question: string,
  options: { readonly createId: () => string; readonly maxLength: number },
): string | null {
  throw new Error("not implemented", { cause: [storage, question, options] });
}

export function takeHandOffQuestion(storage: ChatStorage, id: string): string | null {
  throw new Error("not implemented", { cause: [storage, id] });
}

export function handOffHref(handOffId: string | null): string {
  throw new Error("not implemented", { cause: handOffId });
}
