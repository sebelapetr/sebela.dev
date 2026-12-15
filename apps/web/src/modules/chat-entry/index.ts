// The way into the chat that pages other than the Ask page show: the hero's chat entry, the
// suggested questions, and the hand-off of a question to the Ask page in this tab (never in the
// address). A module of its own, apart from `chat`, so a page that shows the entry loads none of
// the chat's machinery (conversation store, transport, contract checks, person check): Next bundles
// every client component a page's imports reach, including those of a module's other templates.
// Plain client code without dependencies on other modules but `_shared`; no server-only code.
export { HeroChatEntry } from "./components/hero-chat-entry";
export { askSuggestions, type AskSuggestion } from "./data/suggestions";
export {
  createMemoryStorage,
  handOffQuestion,
  tabChatStorage,
  takeHandOffQuestion,
  type ChatStorage,
} from "./stores/hand-off";
