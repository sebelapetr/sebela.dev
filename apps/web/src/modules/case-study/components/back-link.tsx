"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useSyncExternalStore, type MouseEvent } from "react";

import { cn } from "@sebela/ui/lib/utils";

import { fallbackBackLink, resolveBackLink, type BackLink as Resolved } from "../data/back-link";

function browserNavigation(): Navigation | null {
  return typeof navigation === "undefined" ? null : navigation;
}

function subscribe(onChange: () => void): () => void {
  const api = browserNavigation();
  if (!api) return () => undefined;
  api.addEventListener("currententrychange", onChange);
  return () => {
    api.removeEventListener("currententrychange", onChange);
  };
}

/** The history entries before the current one, nearest first, where the browser lists them. */
function earlierUrls(): (string | null)[] | null {
  const api = browserNavigation();
  const current = api?.currentEntry;
  if (!api || !current) return null;
  return api
    .entries()
    .slice(0, current.index)
    .reverse()
    .map((entry) => entry.url);
}

function documentUrl(): string | null {
  const [entry] = performance.getEntriesByType("navigation");
  return entry?.name ?? null;
}

function clientSnapshot(workHref: string): string {
  return JSON.stringify(
    resolveBackLink({
      currentUrl: window.location.href,
      workHref,
      earlierUrls: earlierUrls(),
      documentUrl: documentUrl(),
      referrer: document.referrer,
    }),
  );
}

function useBackLink(workHref: string): Resolved {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => clientSnapshot(workHref),
    () => JSON.stringify(fallbackBackLink(workHref)),
  );
  return JSON.parse(snapshot) as Resolved;
}

/**
 * Goes `delta` entries back: to that entry by its key where the Navigation API lists the
 * entries, so the step cannot land elsewhere, otherwise through the session history.
 */
function goBack(delta: number) {
  const api = browserNavigation();
  const current = api?.currentEntry;
  const target = api && current ? api.entries()[current.index + delta] : undefined;
  if (api && target) {
    // A traversal the browser cancels leaves the visitor on the case study; nothing to report.
    const { committed, finished } = api.traverseTo(target.key);
    committed?.catch(() => undefined);
    finished?.catch(() => undefined);
    return;
  }
  history.go(delta);
}

function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

const LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-sm underline-offset-4 hover:underline focus-visible:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

/**
 * The way back from a case study to the page the visitor opened it from: the homepage's Selected
 * work, the experience page or the services page. When that page is the previous history entry
 * the link goes back in history, so the browser restores its scroll position; otherwise, and
 * before the script runs or without it, it is a plain link, by default to the work's place on the
 * experience page. The `top` variant names the page above the title; the `bottom` one says the
 * whole phrase after the content.
 */
export function BackLink({
  workHref,
  variant,
}: {
  readonly workHref: string;
  readonly variant: "top" | "bottom";
}) {
  const link = useBackLink(workHref);

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (link.historyDelta === null || !isPlainClick(event)) return;
    event.preventDefault();
    goBack(link.historyDelta);
  }

  return (
    <Link
      href={link.href}
      prefetch={false}
      onClick={onClick}
      data-slot={`case-study-back-${variant}`}
      aria-label={variant === "top" ? link.phrase : undefined}
      className={cn(
        LINK,
        variant === "top" ? "text-sm text-muted-foreground hover:text-foreground" : "font-medium",
      )}
    >
      <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
      {variant === "top" ? link.name : link.phrase}
    </Link>
  );
}
