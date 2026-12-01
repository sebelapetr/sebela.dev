# 0030 — Case study blocks are drawn by the site, with two named motions

Status: accepted
Date: 2026-12-01

## Decision

A case study is composed of typed content blocks ([#498](https://github.com/sebelapetr/sebela.dev/issues/498)), and the website draws every block type with its own component in `apps/web/src/modules/case-study`. Blocks carry data, never markup.

- **Server first.** Every block renders on the server and reads in full without JavaScript. Client code only adds interaction: toggles with `aria-pressed`, a polite live caption, and a pipeline's playback.
- **Nothing plays on its own.** A pipeline steps through its stages only after the visitor presses "Play". The one motion that starts by itself is a metric's count-up, once, when the figure first scrolls into view; it never runs under reduced motion. Both are named exceptions in `docs/design.md` (Motion).
- **Charts and the architecture diagram are the site's own code**: plain HTML, CSS and an `aria-hidden` SVG for the connections, with a text equivalent (a table, a list) that assistive technology always reads.
- **Mermaid is the one drawing library**, pinned exactly in `apps/web` and loaded only on a page with a diagram. It draws in the browser at `securityLevel: "strict"`, once in each theme's colours taken from the design tokens. The source is always on the page as text under "Diagram source"; it is the text alternative and all a reader without JavaScript gets.
- **Code is shown as written**, without syntax highlighting.

## Why

- Blocks as data keep raw HTML and outside resources out of a case study by construction; the API refuses anything else, and the site decides how each block looks in both themes.
- The design forbids motion that is not functional. A count-up once and a playback the visitor starts explain a number and a sequence; neither loops nor carries meaning the text does not.
- Drawing charts and the architecture ourselves keeps them in the type scale and tokens, accessible, and free of a charting dependency.
- Mermaid renders through the DOM, so it cannot run on the server without a headless browser. Drawing it in the browser in both themes keeps the theme switch instant and the server free of a browser.
- A highlighter adds weight and its own colour scheme for little gain in short listings.

## Rejected

- Rendering Mermaid on the server or at build time: it needs a headless browser in the image or the build, and a case study changes without a build.
- A charting library: more weight, its own visual language, and accessibility we would have to patch.
- Auto-playing pipelines or entrance animations: motion the visitor did not ask for, against `docs/design.md` (Motion).
- Showing a Mermaid diagram as an image uploaded with the case study: it would drift from its source and miss the dark theme.

## Consequences

- `mermaid` is a dependency of `apps/web` (`apps/web/AGENTS.md`, Dependencies and why) and must be upgraded deliberately; its output is inserted as SVG markup, which is safe only at the strict security level.
- A diagram appears only once the browser has drawn it; the source disclosure stands in until then.
- Every new block type needs a component, an entry in `docs/design.md` (Case study page) and browser checks in both themes, with and without reduced motion.
