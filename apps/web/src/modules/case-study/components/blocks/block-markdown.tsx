import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { proseComponents } from "../../../_shared";

// The Markdown of a block (a markdown block's text, a callout's text) sits on a page whose h1 is
// the record's name, so `#` and `##` become h2 and deeper headings h3. Prose renders as elsewhere.
// GFM tables render in a region that scrolls on narrow screens. Images are never shown: a figure
// block shows them. Raw HTML is dropped and unsafe link protocols are removed, as in
// `ProseMarkdown`. Other GFM constructs (strikethrough, task lists, footnotes) are unwrapped to
// their text.
const allowedElements = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "ul",
  "ol",
  "li",
  "strong",
  "em",
  "code",
  "a",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
];

function SectionHeading({ children }: { readonly children?: React.ReactNode }) {
  return <h2 className="type-item pt-4">{children}</h2>;
}

function Subheading({ children }: { readonly children?: React.ReactNode }) {
  return <h3 className="type-label pt-2 text-foreground">{children}</h3>;
}

const components = {
  ...proseComponents,
  h1: SectionHeading,
  h2: SectionHeading,
  h3: Subheading,
  h4: Subheading,
  h5: Subheading,
  h6: Subheading,
  table: ({ children }) => (
    // A wide table scrolls inside its own region instead of widening the page; the region takes
    // focus so a keyboard can scroll it too.
    <div role="region" aria-label="Table" tabIndex={0} className="max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children, style }) => (
    <th
      style={style}
      className="border-b border-border px-3 py-2 align-bottom font-semibold text-foreground"
    >
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="border-b border-border px-3 py-2 align-top">
      {children}
    </td>
  ),
} satisfies Components;

/** A block's Markdown: prose, sections, lists, links and tables, never HTML or an image. */
export function BlockMarkdown({ children }: { readonly children: string }) {
  return (
    <Markdown
      allowedElements={allowedElements}
      unwrapDisallowed
      skipHtml
      remarkPlugins={[remarkGfm]}
      components={components}
    >
      {children}
    </Markdown>
  );
}
