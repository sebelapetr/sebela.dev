"use client";

import { useEffect, useId, useState } from "react";

import { colorTokens, type ColorTokens } from "@sebela/ui/lib/tokens";

type Theme = "light" | "dark";
type Drawn = Readonly<Record<Theme, string>>;

/**
 * Mermaid is configured globally, so drawings run one after another: each sets the theme it draws
 * in. The chain never rejects, so one failed drawing does not stop the next.
 */
let queue: Promise<unknown> = Promise.resolve();

function themeVariables(tokens: ColorTokens, fontFamily: string) {
  return {
    fontFamily,
    background: tokens.background,
    primaryColor: tokens.card,
    primaryTextColor: tokens.foreground,
    primaryBorderColor: tokens.mutedForeground,
    secondaryColor: tokens.background,
    tertiaryColor: tokens.background,
    lineColor: tokens.mutedForeground,
    textColor: tokens.foreground,
    mainBkg: tokens.card,
    nodeBorder: tokens.mutedForeground,
    clusterBkg: tokens.background,
    clusterBorder: tokens.border,
    edgeLabelBackground: tokens.background,
    titleColor: tokens.foreground,
    noteBkgColor: tokens.card,
    noteTextColor: tokens.foreground,
    noteBorderColor: tokens.border,
    actorBkg: tokens.card,
    actorBorder: tokens.mutedForeground,
    actorTextColor: tokens.foreground,
    signalColor: tokens.foreground,
    signalTextColor: tokens.foreground,
  };
}

/**
 * Mermaid lays a diagram out by measuring its labels right after it sizes them. Under reduced
 * motion the site gives every element a near-zero transition, so such a measurement would read
 * the size before the change and spread the diagram far apart. Mermaid therefore draws inside a
 * hidden host of its own, where nothing transitions.
 */
const measuringHost =
  "pointer-events-none invisible fixed top-0 left-0 -z-10 [&_*]:transition-none";

/** Draws a source in both themes with Mermaid's strict security level and no external resources. */
async function draw(source: string, id: string): Promise<Drawn> {
  const { default: mermaid } = await import("mermaid");
  const fontFamily = getComputedStyle(document.body).fontFamily;
  const host = document.createElement("div");
  host.className = measuringHost;
  host.setAttribute("aria-hidden", "true");
  document.body.append(host);
  try {
    const drawn: Partial<Record<Theme, string>> = {};
    for (const theme of ["light", "dark"] as const) {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        fontFamily,
        themeVariables: themeVariables(colorTokens[theme], fontFamily),
      });
      const { svg } = await mermaid.render(`${id}-${theme}`, source, host);
      drawn[theme] = svg;
    }
    return { light: drawn.light ?? "", dark: drawn.dark ?? "" };
  } finally {
    host.remove();
  }
}

/**
 * A Mermaid diagram drawn in the browser, once for each theme, the one matching the theme shown.
 * Until it is drawn (and without JavaScript, or when the source cannot be drawn) nothing shows
 * here; the diagram's source beside it stays the text alternative either way.
 */
export function MermaidDiagram({
  source,
  name,
}: {
  readonly source: string;
  readonly name: string;
}) {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [drawn, setDrawn] = useState<Drawn | null>(null);

  useEffect(() => {
    let current = true;
    const run = queue.then(() => draw(source, id));
    queue = run.catch(() => undefined);
    run.then(
      (result) => {
        if (current) setDrawn(result);
      },
      () => {
        // A source that cannot be drawn leaves only its text, which is always shown.
      },
    );
    return () => {
      current = false;
    };
  }, [source, id]);

  if (drawn === null) return null;
  return (
    <div
      role="img"
      aria-label={name}
      data-slot="case-study-diagram"
      className="max-w-full overflow-x-auto [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
    >
      {/* Mermaid's output at its strict security level: labels are escaped, nothing is clickable. */}
      <div className="dark:hidden print:block" dangerouslySetInnerHTML={{ __html: drawn.light }} />
      <div
        className="hidden dark:block print:hidden"
        dangerouslySetInnerHTML={{ __html: drawn.dark }}
      />
    </div>
  );
}
