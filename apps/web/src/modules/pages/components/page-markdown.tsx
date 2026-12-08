import Markdown, { type Components } from "react-markdown";

import { proseComponents } from "../../_shared";

// A content page's body is Markdown on a page whose h1 is the page's title. It builds on the site's
// prose renderer (`proseComponents`) with a safe subset: headings, paragraphs, emphasis, lists,
// links, blockquotes, inline code and rules. Anything else (images, tables, a code block's frame) is
// unwrapped to its text, so an image is never shown; raw HTML is dropped to its text: the tags go,
// the words between them stay, and a script's or style's content and a comment go entirely.
const allowedElements = [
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
  "blockquote",
  "hr",
];

/** The smallest piece of the Markdown tree the heading and HTML mappings need. */
interface MarkdownNode {
  type: string;
  depth?: number;
  value?: string;
  children?: MarkdownNode[];
}

function headings(node: MarkdownNode): MarkdownNode[] {
  if (node.type === "heading") return [node];
  return (node.children ?? []).flatMap(headings);
}

/**
 * The page's own heading mapping: the body's shallowest heading becomes h2, below the page's h1,
 * and deeper headings keep their steps from it, but never more than one level below the heading
 * before them and never past h6. The outline stays valid however the body starts or skips levels.
 */
function remarkPageHeadings() {
  return (tree: MarkdownNode) => {
    const found = headings(tree);
    const shallowest = Math.min(...found.map((heading) => heading.depth ?? 1));
    let previous = 1;
    for (const heading of found) {
      const shifted = (heading.depth ?? 1) - shallowest + 2;
      heading.depth = Math.min(shifted, previous + 1, 6);
      previous = heading.depth;
    }
  };
}

/** The text of raw HTML: without script and style content, comments and every tag. */
function htmlText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, "")
    .replace(/<!--[\s\S]*?(-->|$)/g, "")
    .replace(/<[^>]*>?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Raw HTML dropped to text: an HTML block becomes a paragraph of its text (or nothing when it has
 * none), and an inline tag becomes its text, which is none, so the words around it stay as they were.
 * React escapes the text, so nothing of it is ever rendered as HTML.
 */
function remarkHtmlToText() {
  const visit = (node: MarkdownNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child): MarkdownNode[] => {
      if (child.type !== "html") {
        visit(child);
        return [child];
      }
      const text = htmlText(child.value ?? "");
      if (node.type !== "root" && node.type !== "blockquote" && node.type !== "listItem") {
        return text ? [{ type: "text", value: text }] : [];
      }
      return text ? [{ type: "paragraph", children: [{ type: "text", value: text }] }] : [];
    });
  };
  return visit;
}

/**
 * Whether a link target starts on this site: `/path` or `#part`, never `//host` or `/\host`, also
 * when the second slash or backslash is percent-encoded (the Markdown parser encodes a backslash).
 */
function isSiteRelative(url: string): boolean {
  return url.startsWith("#") || (url.startsWith("/") && !/^\/(?:[/\\]|%2f|%5c)/i.test(url));
}

/**
 * Keeps only `http`, `https`, `mailto` and site-relative link targets; any other target (another
 * protocol, a protocol-relative or a relative path) is dropped, so its link renders as its text.
 */
function pageLinkTarget(url: string): string | null {
  const trimmed = url.trim();
  if (isSiteRelative(trimmed)) return trimmed;
  return /^(https?|mailto):/i.test(trimmed) ? trimmed : null;
}

function Heading({
  level,
  children,
}: {
  readonly level: 2 | 3;
  readonly children?: React.ReactNode;
}) {
  return level === 2 ? (
    <h2 className="type-heading pt-4 text-foreground">{children}</h2>
  ) : (
    <h3 className="type-item pt-2 text-foreground">{children}</h3>
  );
}

const components = {
  ...proseComponents,
  // A link whose target was dropped is inert: its text only, never an anchor without an address.
  a: ({ href, children }) => (href ? proseComponents.a({ href, children }) : <>{children}</>),
  h2: ({ children }) => <Heading level={2}>{children}</Heading>,
  h3: ({ children }) => <Heading level={3}>{children}</Heading>,
  h4: ({ children }) => <h4 className="type-label pt-2 text-foreground">{children}</h4>,
  h5: ({ children }) => <h5 className="type-label pt-2 text-foreground">{children}</h5>,
  h6: ({ children }) => <h6 className="type-label pt-2 text-foreground">{children}</h6>,
  blockquote: ({ children }) => (
    <blockquote className="flex flex-col gap-4 border-l-2 border-border pl-4 italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border" />,
} satisfies Components;

/** A content page's body: the safe Markdown subset, never HTML, an image or an embed. */
export function PageMarkdown({ children }: { readonly children: string }) {
  return (
    <Markdown
      allowedElements={allowedElements}
      unwrapDisallowed
      skipHtml
      remarkPlugins={[remarkHtmlToText, remarkPageHeadings]}
      urlTransform={pageLinkTarget}
      components={components}
    >
      {children}
    </Markdown>
  );
}
