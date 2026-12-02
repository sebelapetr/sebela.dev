import { describe, expect, it } from "vitest";

import { askSuggestions, heroSuggestions } from "./suggestions";

const NAME = "Casey Morrow";

const HIRING = `Would ${NAME} fit an AI engineering role?`;
const TECHNICAL = "How was this AI assistant built and evaluated?";
const CLIENTS = `What could ${NAME} automate for my business?`;
const GENERAL = `What has ${NAME} actually deployed to production?`;
const PROJECTS = `Compare ${NAME}'s AI projects and their architectures.`;
const LIMITS = `What are ${NAME}'s strengths and current limitations?`;

describe("heroSuggestions", () => {
  it("offers four questions that show what the assistant can do, one per kind of visitor", () => {
    expect(heroSuggestions(NAME).map(({ key, label, question }) => [key, label, question])).toEqual(
      [
        ["hiring", "AI role fit?", HIRING],
        ["technical", "How was this built?", TECHNICAL],
        ["clients", "What to automate?", CLIENTS],
        ["general", "What's in production?", GENERAL],
      ],
    );
  });
});

describe("askSuggestions", () => {
  it("offers the hero's four, then the two that need the live assistant", () => {
    expect(askSuggestions(NAME).map(({ question }) => question)).toEqual([
      HIRING,
      TECHNICAL,
      CLIENTS,
      GENERAL,
      PROJECTS,
      LIMITS,
    ]);
    expect(askSuggestions(NAME).slice(0, 4)).toEqual(heroSuggestions(NAME));
  });

  it("gives every suggestion a distinct key and a short label of about 20 characters", () => {
    const suggestions = askSuggestions(NAME);
    expect(new Set(suggestions.map(({ key }) => key)).size).toBe(suggestions.length);
    for (const { label } of suggestions) {
      expect(label.length).toBeGreaterThan(0);
      expect(label.length).toBeLessThanOrEqual(21);
    }
  });
});
