"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@sebela/ui/components/button";

/** How long "Copied" (or the failure) stays before the button is ready again. */
const STATUS_MS = 3000;

type CopyState = "idle" | "copied" | "failed";

/**
 * A button that copies `text` to the clipboard. Its visible label is "Copy", its accessible name
 * adds `label` ("Copy Claude Code command"), and the outcome is announced in a polite live region
 * beside it: "Copied", or a request to select the text when the browser refuses the clipboard.
 */
export function CopyButton({ text, label }: { readonly text: string; readonly label: string }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return undefined;
    const timer = setTimeout(() => {
      setState("idle");
    }, STATUS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [state]);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="flex items-center">
      {/* Always rendered, so the live region exists before it is filled; empty it takes no space. */}
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground not-empty:pr-2">
        {state === "copied" ? "Copied" : null}
        {state === "failed" ? "Select the text to copy it" : null}
      </p>
      <Button
        type="button"
        variant="ghost"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => {
          void copy();
        }}
      >
        {state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        Copy<span className="sr-only"> {label}</span>
      </Button>
    </div>
  );
}
