// The chat module: the Ask page's chat, over the shared chat contract (`@sebela/contracts`). The
// visitor's conversation is stored by the API and reached through the website's same-origin chat
// routes (`modules/chat-relay`) by a `ChatAdapter`; a new question needs a person check
// (Turnstile). The question the hero hands off in the tab (`modules/chat-entry`) is asked once
// here. Importable from client components; no server-only code.
export { AskTemplate } from "./templates/ask";
