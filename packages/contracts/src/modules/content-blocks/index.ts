// The content-block contract: an ordered list of typed blocks a long-form page is composed of.
//
// A block is `{ type, props }`; each type has its own strict props. Every text is plain text or
// Markdown rendered without HTML; no prop is an address, so a block never loads anything from
// outside the site. Images are uploaded media named by identifier. Case studies use it today;
// content pages reuse it later.
import { z } from "zod";

/** Trimmed, non-empty text of at most `max` characters. */
const text = (max: number) => z.string().trim().min(1).max(max);

/** Optional trimmed text: `null` (the default) when there is none. */
const optionalText = (max: number, description: string) =>
  text(max).nullable().default(null).meta({ description });

const KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A lower-case hyphenated key, for example `api-gateway`. */
const key = (description: string) =>
  z
    .string()
    .min(1)
    .max(100)
    .regex(KEY_PATTERN, "Use lower-case words joined by hyphens.")
    .meta({ description });

const titleField = optionalText(200, "A short heading shown above the block, or `null`.");
const captionField = optionalText(1000, "A visible caption under the block, or `null`.");

// Markdown image syntax, inline (`![alt](…)`) or by reference (`![alt][ref]`).
const MARKDOWN_IMAGE = /!\[[^\]]*\]\s*[([]/;
const USE_FIGURE = "Show images with a figure block; Markdown images are not shown.";

/** Markdown without images, which belong in a figure block. */
const markdownText = (max: number, description: string) =>
  text(max)
    .refine((value) => !MARKDOWN_IMAGE.test(value), { message: USE_FIGURE })
    .meta({ description });

const MarkdownPropsSchema = z
  .strictObject({
    text: markdownText(
      50000,
      "Markdown (GitHub flavoured: headings, lists, tables, links, inline code). HTML is shown " +
        "as text, never rendered, and images are not allowed: use a figure block.",
    ),
  })
  .meta({ id: "MarkdownBlockProps" });

const FigurePropsSchema = z
  .strictObject({
    imageId: z.uuid().meta({ description: "The identifier of the uploaded image." }),
    imageDarkId: z
      .uuid()
      .nullable()
      .default(null)
      .meta({
        description:
          "The identifier of an uploaded image shown instead in the dark theme, or `null` to show " +
          "the same image in both themes.",
      }),
    alt: text(500).meta({ description: "What the image shows, for readers who cannot see it." }),
    caption: text(1000).meta({ description: "The visible caption under the image. Plain text." }),
  })
  .meta({ id: "FigureBlockProps" });

/** The Mermaid diagram types a diagram block may draw; the first line names one. */
const MERMAID_TYPES = [
  "flowchart",
  "graph",
  "sequenceDiagram",
  "classDiagram",
  "stateDiagram",
  "stateDiagram-v2",
  "erDiagram",
  "journey",
  "gantt",
  "pie",
  "mindmap",
  "timeline",
  "quadrantChart",
  "gitGraph",
] as const;

/**
 * What a diagram source may not contain: configuration directives (`%%{…}%%`), interactions
 * (`click` lines, which carry `call` and `href`), node metadata (`@{…}`, which can embed images), addresses of any
 * scheme or protocol-relative ones, CSS `url(…)` and `@import`, and HTML tags. The website renders
 * Mermaid with its strict security level as well; this keeps stored sources plain.
 */
const MERMAID_REFUSED: readonly [RegExp, string][] = [
  [/%%\{/, "Configuration directives are not allowed."],
  [/^\s*click\s/im, "Interactions are not allowed."],
  [/@\{/, "Node metadata is not allowed."],
  [/[a-z][a-z0-9+.-]*:\/\/|(?:^|[\s"'([])\/\//i, "Addresses are not allowed."],
  [/javascript:/i, "Addresses are not allowed."],
  [/url\s*\(/i, "CSS addresses are not allowed."],
  [/@import/i, "Stylesheet imports are not allowed."],
  [/(?<!<)<[a-z/!?]/i, "HTML is not allowed."],
];

function checkMermaid(source: string, context: z.core.$RefinementCtx) {
  const first = source
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line !== "" && !line.startsWith("%%"));
  const type = first?.split(/\s/, 1)[0] ?? "";
  if (!(MERMAID_TYPES as readonly string[]).includes(type)) {
    context.addIssue({
      code: "custom",
      message: `Start with a Mermaid diagram type: ${MERMAID_TYPES.join(", ")}.`,
    });
  }
  for (const [pattern, message] of MERMAID_REFUSED) {
    if (pattern.test(source)) context.addIssue({ code: "custom", message });
  }
}

const DiagramPropsSchema = z
  .strictObject({
    source: text(10000)
      .superRefine(checkMermaid)
      .meta({
        description:
          "Mermaid source; the first line names the diagram type, for example `flowchart LR`. " +
          `Allowed types: ${MERMAID_TYPES.join(", ")}. No directives, interactions, addresses, ` +
          "node metadata or HTML.",
      }),
    description: text(2000).meta({
      description: "The text alternative: what the diagram shows, for readers who cannot see it.",
    }),
    caption: captionField,
  })
  .meta({ id: "DiagramBlockProps" });

const MetricItemSchema = z
  .strictObject({
    label: text(100).meta({ description: "What is measured, for example `Planning time`." }),
    value: text(40).meta({
      description: "The figure as shown, for example `4 min`, `−38 %` or `120`.",
    }),
    note: optionalText(200, "A short qualifier under the value, or `null`."),
  })
  .meta({ id: "MetricItem" });

const MetricsPropsSchema = z
  .strictObject({
    title: titleField,
    items: z.array(MetricItemSchema).min(1).max(8).meta({ description: "One to eight figures." }),
  })
  .meta({ id: "MetricsBlockProps" });

const PipelineStepSchema = z
  .strictObject({
    label: text(100).meta({ description: "The step's name." }),
    description: optionalText(500, "What happens in the step, or `null`."),
  })
  .meta({ id: "PipelineStep" });

const PipelinePropsSchema = z
  .strictObject({
    title: titleField,
    steps: z
      .array(PipelineStepSchema)
      .min(2)
      .max(12)
      .meta({ description: "Two to twelve steps, in their order." }),
  })
  .meta({ id: "PipelineBlockProps" });

const ArchitectureNodeSchema = z
  .strictObject({
    id: key("The node's name within the diagram, which edges refer to, for example `api`."),
    label: text(100).meta({ description: "The visible name of the component." }),
    layer: z.int().min(0).max(5).meta({
      description:
        "The tier the node is drawn in, 0 (the front, for example the client) to 5 (the back).",
    }),
    description: optionalText(300, "What the component does, or `null`."),
  })
  .meta({ id: "ArchitectureNode" });

const ArchitectureEdgeSchema = z
  .strictObject({
    from: key("The `id` of the node the connection starts at."),
    to: key("The `id` of the node the connection leads to."),
    label: optionalText(100, "What flows along the connection, for example `HTTP`, or `null`."),
  })
  .meta({ id: "ArchitectureEdge" });

const ArchitecturePropsSchema = z
  .strictObject({
    title: titleField,
    nodes: z
      .array(ArchitectureNodeSchema)
      .min(2)
      .max(30)
      .meta({ description: "Two to thirty components, each with its own `id`." }),
    edges: z
      .array(ArchitectureEdgeSchema)
      .max(60)
      .meta({ description: "Up to sixty connections between two different nodes." }),
  })
  .superRefine(({ nodes, edges }, context) => {
    const ids = new Set(nodes.map((node) => node.id));
    if (ids.size !== nodes.length) {
      context.addIssue({ code: "custom", path: ["nodes"], message: "Give each node its own id." });
    }
    edges.forEach((edge, index) => {
      for (const end of ["from", "to"] as const) {
        if (!ids.has(edge[end])) {
          context.addIssue({
            code: "custom",
            path: ["edges", index, end],
            message: "Name a node of this diagram.",
          });
        }
      }
      if (edge.from === edge.to) {
        context.addIssue({
          code: "custom",
          path: ["edges", index, "to"],
          message: "Connect two different nodes.",
        });
      }
    });
  })
  .meta({ id: "ArchitectureBlockProps" });

const ChartSeriesSchema = z
  .strictObject({
    name: text(100).meta({ description: "The series' name in the legend." }),
    values: z
      .array(z.number().nullable())
      .meta({ description: "One value per category, in their order; `null` for a gap." }),
  })
  .meta({ id: "ChartSeries" });

const ChartPropsSchema = z
  .strictObject({
    title: titleField,
    kind: z.enum(["bar", "line"]).meta({ description: "Grouped bars or lines." }),
    xAxis: z
      .strictObject({
        label: text(100).meta({ description: "The axis title." }),
        categories: z
          .array(text(50))
          .min(1)
          .max(24)
          .meta({ description: "One to twenty-four category labels, in their order." }),
      })
      .meta({ id: "ChartXAxis" }),
    yAxis: z
      .strictObject({
        label: text(100).meta({ description: "The axis title." }),
        unit: optionalText(20, "The unit of the values, for example `ms`, or `null`."),
      })
      .meta({ id: "ChartYAxis" }),
    series: z.array(ChartSeriesSchema).min(1).max(6).meta({ description: "One to six series." }),
    caption: captionField,
  })
  .superRefine(({ xAxis, series }, context) => {
    series.forEach((each, index) => {
      if (each.values.length !== xAxis.categories.length) {
        context.addIssue({
          code: "custom",
          path: ["series", index, "values"],
          message: "Give one value per category.",
        });
      }
    });
  })
  .meta({ id: "ChartBlockProps" });

const ComparisonRowSchema = z
  .strictObject({
    label: text(100).meta({ description: "What the row compares, for example `Cost`." }),
    cells: z.array(text(300)).meta({ description: "One plain-text cell per column." }),
  })
  .meta({ id: "ComparisonRow" });

const ComparisonPropsSchema = z
  .strictObject({
    title: titleField,
    columns: z
      .array(text(100))
      .min(2)
      .max(6)
      .meta({ description: "Two to six headings of the options compared." }),
    rows: z.array(ComparisonRowSchema).min(1).max(30).meta({ description: "One to thirty rows." }),
    caption: captionField,
  })
  .superRefine(({ columns, rows }, context) => {
    rows.forEach((row, index) => {
      if (row.cells.length !== columns.length) {
        context.addIssue({
          code: "custom",
          path: ["rows", index, "cells"],
          message: "Give one cell per column.",
        });
      }
    });
  })
  .meta({ id: "ComparisonBlockProps" });

const CalloutPropsSchema = z
  .strictObject({
    tone: z.enum(["note", "insight", "warning"]).meta({
      description: "`note` for context, `insight` for a lesson learned, `warning` for a pitfall.",
    }),
    title: titleField,
    text: markdownText(2000, "Markdown without images; HTML is shown as text."),
  })
  .meta({ id: "CalloutBlockProps" });

const CodePropsSchema = z
  .strictObject({
    language: key("The language for highlighting, for example `typescript`, or `null`.")
      .nullable()
      .default(null),
    code: z
      .string()
      .max(20000)
      .refine((value) => value.trim() !== "", { message: "Give the code." })
      .meta({ description: "The code exactly as written, at most 20,000 characters." }),
    caption: captionField,
  })
  .meta({ id: "CodeBlockProps" });

const block = <T extends string, P extends z.ZodType>(type: T, props: P, description: string) =>
  z
    .strictObject({ type: z.literal(type), props })
    .meta({ id: `${type[0]?.toUpperCase() ?? ""}${type.slice(1)}Block`, description });

/** One block: its `type` selects the strict shape of its `props`. */
export const ContentBlockSchema = z
  .discriminatedUnion("type", [
    block("markdown", MarkdownPropsSchema, "Prose in Markdown."),
    block("figure", FigurePropsSchema, "An uploaded image with alt text and a caption."),
    block("diagram", DiagramPropsSchema, "A Mermaid diagram with a text alternative."),
    block("metrics", MetricsPropsSchema, "A row of headline figures."),
    block("pipeline", PipelinePropsSchema, "Ordered steps of a process."),
    block("architecture", ArchitecturePropsSchema, "Components in tiers and their connections."),
    block("chart", ChartPropsSchema, "A bar or line chart of a few series."),
    block("comparison", ComparisonPropsSchema, "A table comparing options side by side."),
    block("callout", CalloutPropsSchema, "A highlighted note, insight or warning."),
    block("code", CodePropsSchema, "A code listing."),
  ])
  .meta({ id: "ContentBlock" });

export type ContentBlock = z.output<typeof ContentBlockSchema>;
export type ContentBlockType = ContentBlock["type"];

/** Every block type, in the order the documentation lists them. */
export const contentBlockTypes = ContentBlockSchema.options.map(
  (option) => option.shape.type.value,
) as readonly ContentBlockType[];

/** The most blocks one page holds. */
export const contentBlocksMaxCount = 100;

/**
 * The largest total size of a page's blocks, counted as the characters of their JSON. It keeps the
 * longest valid page, written in three-byte UTF-8 characters, within the API's documented request
 * body limit (`API_BODY_LIMIT_BYTES`), whatever mix of blocks it holds.
 */
export const contentBlocksMaxLength = 64_000;

/** The ordered blocks of a page: one to `contentBlocksMaxCount`, at most `contentBlocksMaxLength` long. */
export const ContentBlocksSchema = z
  .array(ContentBlockSchema)
  .min(1)
  .max(contentBlocksMaxCount)
  .refine((blocks) => JSON.stringify(blocks).length <= contentBlocksMaxLength, {
    message: `The blocks are too long: at most ${String(contentBlocksMaxLength)} characters as JSON.`,
  })
  .meta({
    description:
      "The page's content: one to 100 typed blocks in reading order. Each is `{ type, props }`; " +
      "unknown types and props are refused. Together the blocks are at most 64000 characters " +
      "long, counted as their JSON.",
  });

/**
 * The stored blocks of a page as they are read: up to `contentBlocksMaxCount`, and possibly none,
 * which only a page migrated from a Markdown body without visible text can hold. Writes always
 * send at least one block (`ContentBlocksSchema`).
 */
export const StoredContentBlocksSchema = z
  .array(ContentBlockSchema)
  .max(contentBlocksMaxCount)
  .meta({
    description:
      "The page's content: up to 100 typed blocks in reading order, each `{ type, props }`. " +
      "Empty only for a page migrated from a Markdown body without visible text.",
  });

/**
 * The prose of the blocks as one Markdown text: the Markdown blocks' text in their order, a blank
 * line apart; other block types contribute nothing. A page of one Markdown block yields its text
 * exactly. Search and the chat's knowledge read this text.
 */
export function contentBlocksText(blocks: readonly ContentBlock[]): string {
  return blocks.flatMap((each) => (each.type === "markdown" ? [each.props.text] : [])).join("\n\n");
}
