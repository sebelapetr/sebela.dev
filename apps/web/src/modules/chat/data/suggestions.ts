// The chat's suggested questions: generic texts that name the person from the API, chosen to show
// what the assistant can do (judge a fit, explain its own engineering, think about a business,
// tell production from experiments). The hero shows four; the Ask page shows them and two more.

/** A suggested question: the whole question it submits and a short label for the hero. */
export interface AskSuggestion {
  /** Stable and unique among the suggestions; the kind of visitor for the hero's four. */
  readonly key: string;
  /** At most about 20 characters, so the hero's buttons fit on one line each. */
  readonly label: string;
  readonly question: string;
}

/** The hero's four suggested questions, one per kind of visitor, in this order. */
export function heroSuggestions(name: string): readonly AskSuggestion[] {
  return [
    {
      key: "hiring",
      label: "AI role fit?",
      question: `Would ${name} fit an AI engineering role?`,
    },
    {
      // About the assistant itself: the visitor uses it while it explains how it was built.
      key: "technical",
      label: "How was this built?",
      question: "How was this AI assistant built and evaluated?",
    },
    {
      key: "clients",
      label: "What to automate?",
      question: `What could ${name} automate for my business?`,
    },
    {
      key: "general",
      label: "What's in production?",
      question: `What has ${name} actually deployed to production?`,
    },
  ];
}

/**
 * The Ask page's suggested questions of an empty chat: the hero's four, then two that only the live
 * assistant answers honestly (it can say what the records do not hold). The page shows them only
 * while the chat is on, so they never reach a visitor the assistant cannot answer.
 */
export function askSuggestions(name: string): readonly AskSuggestion[] {
  return [
    ...heroSuggestions(name),
    {
      key: "projects",
      label: "Compare AI projects",
      question: `Compare ${name}'s AI projects and their architectures.`,
    },
    {
      key: "limits",
      label: "Strengths & limits?",
      question: `What are ${name}'s strengths and current limitations?`,
    },
  ];
}
