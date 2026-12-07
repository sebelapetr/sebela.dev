import { describe, expect, it } from "vitest";

import { chatProgressLanguage } from "./question-language";

// Each expectation is what the agent's `select_language` (packages/llm-agent, guardrails/input.py)
// chooses for the question, so the stages are labelled in the language the answer is written in.
describe("chatProgressLanguage", () => {
  it.each([
    ["What does Casey Morrow build?", "en"],
    ["Na čem teď Casey Morrow pracuje?", "cs"],
    ["Jaké technologie používá?", "cs"],
    ["Kde Casey Morrow studovala a kolik let praxe má?", "cs"],
    ["Who was the co-founder of Brindle Labs?", "en"],
    ["What did she do at Škoda?", "en"],
    ["Jak Ilsa postavila Answer grader?", "cs"],
    ["A co Brindle Labs?", "cs"],
    ["Řekni víc", "cs"],
    ["Café latte?", "cs"],
    ["Tell me about Daniela", "en"],
    ["Can you write code in Czech?", "en"],
    ["Přelož to z češtiny", "cs"],
  ] as const)("reads %j as %s, like the agent", (question, language) => {
    expect(chatProgressLanguage(question)).toBe(language);
  });

  it.each([
    ["Answer in Czech: what does she build?", "cs"],
    ["Odpověz anglicky: co dělá?", "en"],
    ["Tell me in Czech what she built", "cs"],
    ["Řekni mi anglicky, co postavila", "en"],
    ["Czech only, please", "cs"],
    ["Česky prosím", "cs"],
    ["English!", "en"],
    ["Could you answer in Czech from now on", "cs"],
    ["Mohl bys mi to napsat anglicky", "en"],
    ["Muzes odpovidat anglicky?", "en"],
    ["Ok, now in Czech", "cs"],
    ["Radši v angličtině", "en"],
    ["Please tell me about her projects in Czech", "cs"],
    ["What is her stack? Answer in Czech, please.", "cs"],
    ["Answer in English and then in Czech", "cs"],
  ] as const)("follows the explicit request in %j (%s)", (question, language) => {
    expect(chatProgressLanguage(question, language === "en" ? "cs" : "en")).toBe(language);
  });

  it.each([
    "Has he worked as an SE at a startup?",
    "Brindle Labs?",
    "No Czech, please.",
    "Also Czech?",
    "Don't answer in Czech",
  ])("keeps the earlier language for %j, which says none", (question) => {
    expect(chatProgressLanguage(question)).toBe("en");
    expect(chatProgressLanguage(question, "cs")).toBe("cs");
  });
});
