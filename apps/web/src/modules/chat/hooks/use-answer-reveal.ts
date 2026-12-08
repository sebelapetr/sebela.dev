"use client";

import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "../../_shared";
import { isChatTurnOpen, type ChatTurn } from "../data/conversation";
import { chatRevealDurationMs, revealChatText, type ChatReveal } from "../data/reveal";

const whole = (text: string): ChatReveal => ({ shown: text, rest: "", done: true });

/**
 * How much of a turn's approved text is shown: word by word for an answer this page saw arrive,
 * all of it at once for an answer restored from history or under reduced motion. The text only
 * arrives once the Output Guard approved it, so the reveal never shows an unapproved word; it is a
 * visual effect only, and the caller keeps the rest in the page and the accessibility tree.
 * Re-arms when a retry empties the turn again.
 */
export function useAnswerReveal(turn: ChatTurn): ChatReveal {
  const reduced = useReducedMotion();
  const { text } = turn;
  const waiting = isChatTurnOpen(turn) && text.length === 0;
  const [armed, setArmed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // Set during render, as React allows for state derived from props: seeing the turn wait for its
  // text arms the reveal and starts it again from nothing.
  if (waiting && (!armed || elapsed !== 0)) {
    setArmed(true);
    setElapsed(0);
  }

  const startedAt = useRef<number | null>(null);
  useEffect(() => {
    if (waiting) startedAt.current = null;
  }, [waiting]);

  const running = armed && !reduced && text.length > 0;
  useEffect(() => {
    if (!running) return;
    const duration = chatRevealDurationMs(text);
    let frame = 0;
    function step(now: number): void {
      startedAt.current ??= now;
      const since = now - startedAt.current;
      setElapsed(since);
      if (since < duration) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [running, text]);

  return running ? revealChatText(text, elapsed) : whole(text);
}
