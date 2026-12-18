"use client";

import { useId, useRef, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUp } from "lucide-react";

import { Button } from "@sebela/ui/components/button";
import { Input } from "@sebela/ui/components/input";

import { routes } from "../../_shared";
import { heroSuggestions } from "../data/suggestions";
import { handOff } from "../stores/hand-off";

/**
 * The hero's way into the chat: one input line with its submit and its four suggested questions
 * below it, two by two, each label on one line (a column narrower than 320 px wraps them instead),
 * then a 44 px text link to the MCP page for a visitor who would rather ask from their own client.
 * A question, typed or suggested, is handed off under a random address to the Ask page, which asks
 * it once in the visitor's conversation; the question is carried there in this tab, never in the
 * address. Sends once however often it is pressed. A suggestion's short label is its accessible
 * name; the full question it sends is its visually hidden description. `maxLength` is the chat's
 * question limit, given by the server so the homepage loads none of the chat's contract code.
 */
export function HeroChatEntry({
  name,
  maxLength,
}: {
  readonly name: string;
  readonly maxLength: number;
}) {
  const router = useRouter();
  const describedBy = useId();
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const sent = useRef(false);

  function ask(text: string): void {
    if (sent.current) return;
    const href = handOff(text, maxLength);
    if (href === null) return;
    sent.current = true;
    setSending(true);
    router.push(href);
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    ask(question);
  }

  return (
    <div data-testid="hero-chat-entry" className="@container flex flex-col gap-3">
      <form aria-label="Ask my AI" onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor="hero-chat-question" className="sr-only">
          Ask anything about my work, experience or skills
        </label>
        <Input
          id="hero-chat-question"
          name="question"
          type="text"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={maxLength}
          placeholder="Ask about my work or skills"
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value);
          }}
        />
        <Button
          type="submit"
          variant="outline"
          className="size-12"
          aria-label="Ask"
          disabled={sending || question.trim().length === 0}
        >
          <ArrowUp aria-hidden="true" />
        </Button>
      </form>
      <ul
        aria-label="Suggested questions"
        className="flex flex-wrap gap-2 @xs:grid @xs:grid-cols-[repeat(2,auto)] @xs:justify-start"
      >
        {heroSuggestions(name).map((suggestion) => (
          <li key={suggestion.key} className="justify-self-start">
            <span id={`${describedBy}-${suggestion.key}`} className="sr-only">
              {suggestion.question}
            </span>
            <Button
              type="button"
              variant="ghost"
              aria-describedby={`${describedBy}-${suggestion.key}`}
              className="bg-muted/60 px-2 whitespace-nowrap sm:px-3 text-muted-foreground hover:text-foreground dark:bg-muted/60"
              disabled={sending}
              onClick={() => {
                ask(suggestion.question);
              }}
            >
              {suggestion.label}
            </Button>
          </li>
        ))}
      </ul>
      <Link
        href={routes.mcp}
        prefetch={false}
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:underline"
      >
        Or connect your AI client over MCP
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}
