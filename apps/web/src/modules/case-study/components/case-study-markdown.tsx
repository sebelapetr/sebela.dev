import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { MediaImage, proseComponents } from "../../_shared";
import type { ImageMedia } from "../../profile";

// The body of a case study is Markdown with its own sections (for example `## Context`,
// `## Approach`, `## Outcome`) on a page whose h1 is the record's name, so `#` and `##` become h2
// and deeper headings h3. Prose renders as elsewhere. GFM tables render in a region that scrolls
// on narrow screens. Images come only from the case study's own figures: a line of its own that is
// `![](figure:<key>)` becomes a figure with the figure's alt text and caption; an unknown key, an
// image inside a sentence and any other image (another host, a site path, `data:`) render nothing.
// Raw HTML is dropped and unsafe link protocols are removed, as in `ProseMarkdown`. Other GFM
// constructs (strikethrough, task lists, footnotes) are unwrapped to their text.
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
  "figure",
  "figcaption",
  "img",
];

/** A figure of the case study, its images already read as the site's own media. */
export interface CaseStudyFigure {
  /** What the body names it by: `![](figure:<key>)`. */
  readonly key: string;
  readonly image: ImageMedia;
  /** The variant shown in the dark theme, or null when the image works in both. */
  readonly imageDark: ImageMedia | null;
  /** The figure's own alternative text; the media's alt text is not used. */
  readonly alt: string;
  readonly caption: string;
}

const FIGURE_PREFIX = "figure:";

/** The figure's image fills the measure of the text, up to the page's 768 px column. */
const SIZES = "(min-width: 768px) 768px, 100vw";
const IMAGE_BOX = "h-auto w-full rounded-md border border-border";
const IN_LIGHT_THEME = `dark:hidden print:block ${IMAGE_BOX}`;
const IN_DARK_THEME = `hidden dark:block print:hidden ${IMAGE_BOX}`;

/** The data attributes a figure's dark image carries, so it can give way to the image itself. */
const LIGHT_SRC = "data-light-src";
const LIGHT_WIDTH = "data-light-width";
const LIGHT_HEIGHT = "data-light-height";

// A minimal view of the HTML syntax tree (hast) react-markdown hands its rehype plugins.
interface HastText {
  readonly type: "text";
  readonly value: string;
}
interface HastElement {
  readonly type: "element";
  readonly tagName: string;
  properties: Record<string, unknown>;
  children: HastNode[];
}
interface HastParent {
  children?: HastNode[];
}
type HastNode = HastText | HastElement | (HastParent & { readonly type: string });

function isElement(node: HastNode): node is HastElement {
  return node.type === "element";
}

function element(
  tagName: string,
  properties: Record<string, unknown>,
  children: HastNode[] = [],
): HastElement {
  return { type: "element", tagName, properties, children };
}

/** The figure's key when the node is an image that names a figure, else null. */
function figureKey(node: HastNode): string | null {
  if (!isElement(node) || node.tagName !== "img") return null;
  const { src } = node.properties;
  return typeof src === "string" && src.startsWith(FIGURE_PREFIX)
    ? src.slice(FIGURE_PREFIX.length)
    : null;
}

/** The `<figure>` for a figure: the image (and its dark variant) and the caption. */
function figureElement(figure: CaseStudyFigure): HastElement {
  const image = (media: ImageMedia, className: string, extra: Record<string, unknown> = {}) =>
    element("img", {
      src: media.url,
      alt: figure.alt,
      width: media.width,
      height: media.height,
      className,
      ...extra,
    });
  const images =
    figure.imageDark === null
      ? [image(figure.image, IMAGE_BOX)]
      : [
          image(figure.image, IN_LIGHT_THEME),
          image(figure.imageDark, IN_DARK_THEME, {
            [LIGHT_SRC]: figure.image.url,
            [LIGHT_WIDTH]: figure.image.width,
            [LIGHT_HEIGHT]: figure.image.height,
          }),
        ];
  return element("figure", { className: "flex flex-col gap-2" }, [
    ...images,
    element("figcaption", { className: "text-sm text-muted-foreground text-pretty" }, [
      { type: "text", value: figure.caption },
    ]),
  ]);
}

/**
 * A rehype plugin: a paragraph that holds only an image naming a known figure becomes that
 * figure; a paragraph that holds only an unknown one is dropped; every other image is removed, so
 * only the case study's own figures ever reach the page.
 */
function rehypeFigures(options: { readonly figures: readonly CaseStudyFigure[] }) {
  const byKey = new Map(options.figures.map((figure) => [figure.key, figure]));
  const rewrite = (parent: HastParent) => {
    if (parent.children === undefined) return;
    parent.children = parent.children.flatMap((child): HastNode[] => {
      if (!isElement(child)) return [child];
      if (child.tagName === "p") {
        const meaningful = child.children.filter(
          (node) => !(node.type === "text" && (node as HastText).value.trim() === ""),
        );
        const [only] = meaningful;
        const key = meaningful.length === 1 && only !== undefined ? figureKey(only) : null;
        if (key !== null) {
          const figure = byKey.get(key);
          return figure === undefined ? [] : [figureElement(figure)];
        }
      }
      if (child.tagName === "img") return [];
      rewrite(child);
      return [child];
    });
  };
  return (tree: HastParent) => {
    rewrite(tree);
  };
}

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
  img: (props) => {
    const { src, alt, width, height, className } = props;
    if (typeof src !== "string") return null;
    const image = { url: src, altText: alt ?? "", width: Number(width), height: Number(height) };
    const light = (props as Record<string, unknown>)[LIGHT_SRC];
    const fallback =
      typeof light === "string" ? (
        <MediaImage
          image={{
            url: light,
            altText: alt ?? "",
            width: Number((props as Record<string, unknown>)[LIGHT_WIDTH]),
            height: Number((props as Record<string, unknown>)[LIGHT_HEIGHT]),
          }}
          sizes={SIZES}
          slot="case-study-figure-dark"
          className={IN_DARK_THEME}
        />
      ) : null;
    return (
      <MediaImage
        image={image}
        sizes={SIZES}
        slot={typeof light === "string" ? "case-study-figure-dark" : "case-study-figure"}
        className={className ?? IMAGE_BOX}
        fallback={fallback}
      />
    );
  },
} satisfies Components;

/**
 * A case study's Markdown body with its figures. Only the figures given here can show an image;
 * the body itself never brings in an image from anywhere else.
 */
export function CaseStudyMarkdown({
  figures,
  children,
}: {
  readonly figures: readonly CaseStudyFigure[];
  readonly children: string;
}) {
  return (
    <Markdown
      allowedElements={allowedElements}
      unwrapDisallowed
      skipHtml
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[[rehypeFigures, { figures }]]}
      components={components}
    >
      {children}
    </Markdown>
  );
}
