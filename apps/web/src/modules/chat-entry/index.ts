// The way into the chat that pages other than the Ask page show: the hero's chat entry, the
// suggested questions, and the hand-off of a question to the Ask page in this tab (`/ask?c=<id>`;
// the question itself never goes into the address). A module of its own, apart from `chat`, so a
// page that shows the entry loads none of the chat's machinery (conversation store, transport,
// contract checks, person check): Next bundles every client component a page's imports reach,
// including those of a module's other templates. The Ask page reads the hand-off back with
// `handOffIdFromParam` and takes its question once with `takeHandOffQuestion`.
// Plain client code depending only on `_shared` and `@sebela/ui`; no server-only code.
export { HeroChatEntry } from "./components/hero-chat-entry";
export { askSuggestions } from "./data/suggestions";
export { handOffIdFromParam, takeHandOffQuestion } from "./stores/hand-off";
