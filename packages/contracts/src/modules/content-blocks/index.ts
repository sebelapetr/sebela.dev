// The content-block contract: an ordered list of typed blocks a long-form page is composed of.
//
// A block is `{ type, props }`; each type has its own strict props, and every type may carry an
// optional eyebrow, heading and intro. Plain-text props refuse HTML; Markdown may contain HTML,
// which the website drops and never renders, and links, which may point anywhere; code is shown,
// never run. No prop is the address of an image or another resource, and Markdown refuses images,
// so a block never loads anything from outside the site. Images are uploaded media named by
// identifier. Content is data; the website owns how a block looks and behaves. Case studies use it
// today; content pages reuse it later.
import { z } from "zod";

/** Trimmed, non-empty text of at most `max` characters. */
const text = (max: number) => z.string().trim().min(1).max(max);

// An HTML tag, comment or declaration: `<` followed by a letter, `/`, `!` or `?`, wherever it
// stands (also behind another `<`). A comparison such as `a < b` or `<=` stays plain text.
const HTML_TAG = /<[a-z/!?]/i;

/** Plain text: trimmed, non-empty, at most `max` characters and without HTML. */
const plain = (max: number, description: string) =>
  text(max)
    .refine((value) => !HTML_TAG.test(value), { message: "HTML is not allowed; write plain text." })
    .meta({ description });

const KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A lower-case hyphenated key, for example `api-gateway`. */
const key = (description: string) =>
  z
    .string()
    .min(1)
    .max(100)
    .regex(KEY_PATTERN, "Use lower-case words joined by hyphens.")
    .meta({ description });

// The start of Markdown image syntax, inline (`![alt](…)`), by reference (`![alt][ref]`) or as a
// shortcut (`![ref]`): an exclamation mark and a bracket not escaped by a backslash.
const MARKDOWN_IMAGE = /(?:^|[^\\])(?:\\\\)*!\[/;
const USE_FIGURE = "Show images with a figure block; Markdown images are not shown.";

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const CODE_SPAN = /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g;

/** The Markdown outside fenced code blocks and inline code spans, where syntax takes effect. */
function outsideCode(markdown: string): string {
  const kept: string[] = [];
  let fence: string | undefined;
  for (const line of markdown.split("\n")) {
    const marker = FENCE.exec(line)?.[1];
    if (fence === undefined) {
      if (marker === undefined) kept.push(line);
      else fence = marker;
    } else if (marker !== undefined && marker.startsWith(fence) && line.trim() === marker) {
      fence = undefined;
    }
  }
  return kept.join("\n").replace(CODE_SPAN, "");
}

/** Markdown without images, which belong in a figure block; image syntax in code is text. */
const markdownText = (max: number, description: string) =>
  text(max)
    .refine((value) => !MARKDOWN_IMAGE.test(outsideCode(value)), { message: USE_FIGURE })
    .meta({ description });

/** The optional eyebrow, heading and intro every block type may carry. */
const common = {
  eyebrow: plain(100, "A short label above the heading, for example `Step two`.").optional(),
  heading: plain(200, "The block's heading.").optional(),
  intro: plain(1000, "A sentence or two under the heading.").optional(),
};

const caption = plain(1000, "A visible caption under the block.").optional();

/** A strict props object with the common props. */
const props = <S extends z.core.$ZodLooseShape>(id: string, shape: S) =>
  z.strictObject({ ...common, ...shape }).meta({ id });

const flag = (description: string) => z.boolean().optional().meta({ description });

/** Records `message` at `path` for every repeated `id`. */
function uniqueIds(
  items: readonly { id: string }[],
  context: z.core.$RefinementCtx,
  path: PropertyKey[],
  message: string,
) {
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    context.addIssue({ code: "custom", path, message });
  }
}

const MarkdownPropsSchema = props("MarkdownBlockProps", {
  text: markdownText(
    50000,
    "Markdown (GitHub flavoured: headings, lists, tables, links, inline code). HTML is dropped, " +
      "never rendered; links may point anywhere; images are not allowed: use a figure block.",
  ),
});

/** An uploaded image shown instead in the dark theme, or `null` for one image in both themes. */
const darkImageId = z
  .uuid()
  .nullable()
  .default(null)
  .meta({
    description:
      "The identifier of an uploaded image shown instead in the dark theme, or `null` to show " +
      "the same image in both themes.",
  });

const FigurePropsSchema = props("FigureBlockProps", {
  imageId: z.uuid().meta({ description: "The identifier of the uploaded image." }),
  imageDarkId: darkImageId,
  alt: plain(500, "What the image shows, for readers who cannot see it."),
  caption: plain(1000, "The visible caption under the image."),
});

const GalleryItemSchema = z
  .strictObject({
    imageId: z.uuid().meta({ description: "The identifier of the uploaded image." }),
    imageDarkId: darkImageId,
    alt: plain(500, "What the image shows, for readers who cannot see it."),
    caption: plain(140, "A short visible caption under the thumbnail.").optional(),
  })
  .meta({ id: "GalleryItem" });

const GalleryPropsSchema = props("GalleryBlockProps", {
  items: z
    .array(GalleryItemSchema)
    .min(2)
    .max(8)
    .meta({ description: "Two to eight images in reading order; one image is a figure block." }),
  layout: z.enum(["grid", "row"]).default("grid").meta({
    description:
      "`grid` (the default) wraps the thumbnails into rows; `row` keeps them in one row.",
  }),
});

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
];

// A class-diagram stereotype such as `<<interface>>`: words between doubled angle brackets. It is
// removed before the HTML check, so anything else that starts like a tag is still refused.
const MERMAID_STEREOTYPE = /<<[a-z][a-z0-9 _-]*>>/gi;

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
  if (HTML_TAG.test(source.replace(MERMAID_STEREOTYPE, ""))) {
    context.addIssue({ code: "custom", message: "HTML is not allowed." });
  }
}

const DiagramPropsSchema = props("DiagramBlockProps", {
  mermaid: text(10000)
    .superRefine(checkMermaid)
    .meta({
      description:
        "Mermaid source; the first line names the diagram type, for example `flowchart LR`. " +
        `Allowed types: ${MERMAID_TYPES.join(", ")}. No directives, interactions, addresses, ` +
        "node metadata or HTML. The source is also offered to readers as the text alternative.",
    }),
  caption,
});

const CalloutPropsSchema = props("CalloutBlockProps", {
  tone: z.enum(["note", "warning", "result"]).meta({
    description: "`note` for context, `warning` for a pitfall, `result` for an outcome or lesson.",
  }),
  text: markdownText(2000, "Markdown without images; HTML is dropped, never rendered."),
});

const CodePropsSchema = props("CodeBlockProps", {
  language: key("The language for highlighting, for example `typescript`."),
  code: z
    .string()
    .max(20000)
    .refine((value) => value.trim() !== "", { message: "Give the code." })
    .meta({ description: "The code exactly as written, at most 20,000 characters; never run." }),
  caption,
});

const MetricItemSchema = z
  .strictObject({
    value: plain(
      40,
      "The figure as shown, for example `4`, `−38 %` or `120/120`. A number counts up.",
    ),
    label: plain(100, "What is measured, for example `Minutes to plan`."),
    detail: plain(200, "A short qualifier, for example `down from two hours`.").optional(),
  })
  .meta({ id: "MetricItem" });

const MetricsPropsSchema = props("MetricsBlockProps", {
  items: z.array(MetricItemSchema).min(2).max(4).meta({ description: "Two to four figures." }),
});

const ComparisonSideSchema = z
  .strictObject({
    label: plain(100, "The option's name, for example `By hand`."),
    tag: plain(40, "A short tag beside the name, for example `before`.").optional(),
  })
  .meta({ id: "ComparisonSide" });

const ComparisonPropsSchema = props("ComparisonBlockProps", {
  left: ComparisonSideSchema,
  right: ComparisonSideSchema,
  rows: z
    .array(
      z
        .strictObject({
          aspect: plain(100, "What the row compares, for example `Time`."),
          left: plain(500, "The left option's side."),
          right: plain(500, "The right option's side."),
        })
        .meta({ id: "ComparisonRow" }),
    )
    .min(1)
    .max(30)
    .meta({ description: "One to thirty rows." }),
});

const VerdictSchema = z.enum(["pass", "block", "warn", "info"]).meta({
  id: "PipelineVerdict",
  description:
    "`pass`, `block` (stops the scenario), `warn` or `info`; shown with an icon and a label.",
});

const PipelineStepSchema = z
  .strictObject({
    id: key("The step's name within the pipeline, which scenarios refer to."),
    label: plain(100, "The step's visible name."),
    does: plain(500, "What the step does."),
    output: plain(300, "What the step hands on.").optional(),
  })
  .meta({ id: "PipelineStep" });

const PipelineScenarioSchema = z
  .strictObject({
    id: key("The scenario's name within the pipeline."),
    label: plain(100, "The scenario's visible name, for example `An injection attempt`."),
    input: plain(1000, "What enters the pipeline."),
    steps: z
      .array(
        z
          .strictObject({
            stage: key("The `id` of the step this is."),
            verdict: VerdictSchema,
            text: plain(500, "What happened at the step."),
          })
          .meta({ id: "PipelineScenarioStep" }),
      )
      .min(1)
      .max(12)
      .meta({
        description:
          "The steps the scenario reaches, in pipeline order. It may stop early; steps it does " +
          "not reach are shown as not reached.",
      }),
    outcome: z
      .strictObject({ verdict: VerdictSchema, text: plain(500, "How the scenario ends.") })
      .meta({ id: "PipelineOutcome" }),
  })
  .meta({ id: "PipelineScenario" });

const PipelinePropsSchema = props("PipelineBlockProps", {
  steps: z
    .array(PipelineStepSchema)
    .min(2)
    .max(12)
    .meta({ description: "Two to twelve steps, in their order; each with its own `id`." }),
  example: z
    .strictObject({
      label: plain(100, "The example's name, for example `Example`."),
      input: plain(1000, "A sample input."),
    })
    .optional()
    .meta({ id: "PipelineExample" }),
  scenarios: z
    .array(PipelineScenarioSchema)
    .min(1)
    .max(8)
    .optional()
    .meta({ description: "One to eight scenarios a visitor can play step by step." }),
  note: plain(
    500,
    "A visible note, required with scenarios: say that they are illustrative, not a live trace.",
  ).optional(),
}).superRefine(({ steps, scenarios, note }, context) => {
  uniqueIds(steps, context, ["steps"], "Give each step its own id.");
  if (scenarios === undefined) return;
  uniqueIds(scenarios, context, ["scenarios"], "Give each scenario its own id.");
  if (note === undefined) {
    context.addIssue({
      code: "custom",
      path: ["note"],
      message: "Add a note that says the scenarios are illustrative.",
    });
  }
  const order = new Map(steps.map((step, index) => [step.id, index]));
  scenarios.forEach((scenario, index) => {
    let last = -1;
    scenario.steps.forEach((step, at) => {
      const position = order.get(step.stage);
      const path = ["scenarios", index, "steps", at, "stage"];
      if (position === undefined) {
        context.addIssue({ code: "custom", path, message: "Name a step of this pipeline." });
      } else if (position <= last) {
        context.addIssue({
          code: "custom",
          path,
          message: "Follow the pipeline's order and name each step once.",
        });
      } else {
        last = position;
      }
    });
  });
});

const coordinate = (description: string) => z.number().min(0).max(1000).meta({ description });

const ArchitectureNodeSchema = z
  .strictObject({
    id: key("The node's name within the diagram, which edges and paths refer to, e.g. `api`."),
    label: plain(100, "The visible name of the component."),
    sub: plain(100, "A short line under the name, for example the technology.").optional(),
    eyebrow: plain(100, "A short label above the name.").optional(),
    kind: z
      .enum(["surface", "boundary", "service", "store"])
      .optional()
      .meta({ description: "What the component is; sets its style." }),
    x: coordinate("The left edge on a 1000-px-wide canvas, 0 to 1000."),
    y: coordinate("The top edge, 0 to 1000."),
    w: z.number().min(40).max(1000).optional().meta({ description: "The width, 40 to 1000 px." }),
    planned: flag("`true` for a component that is planned, not built; drawn dashed."),
    details: plain(1000, "What the component does; shown when the node is selected.").optional(),
  })
  .meta({ id: "ArchitectureNode" });

const ArchitectureEdgeSchema = z
  .strictObject({
    from: key("The `id` of the node the connection starts at."),
    to: key("The `id` of the node the connection leads to."),
    label: plain(100, "What flows along the connection, for example `HTTP`.").optional(),
    planned: flag("`true` for a planned connection; drawn dashed."),
    both: flag("`true` when it flows both ways."),
  })
  .meta({ id: "ArchitectureEdge" });

const ArchitecturePathSchema = z
  .strictObject({
    id: key("The path's name within the diagram."),
    label: plain(100, "The chip's text after `Follow:`, for example `A page view`."),
    nodes: z.array(key("The `id` of a node.")).min(1).max(30),
    edges: z
      // Two-item lists, not tuples: a tuple publishes `items: false`, which the Python client
      // generator refuses.
      .array(z.array(key("A node `id`.")).length(2).meta({ description: "`[from, to]`." }))
      .max(60)
      .meta({ description: "The connections it follows as `[from, to]`, either direction." }),
    caption: plain(1000, "What the path shows; shown while it is selected."),
  })
  .meta({ id: "ArchitecturePath" });

const ArchitecturePropsSchema = props("ArchitectureBlockProps", {
  nodes: z
    .array(ArchitectureNodeSchema)
    .min(2)
    .max(30)
    .meta({ description: "Two to thirty components, each with its own `id`." }),
  edges: z
    .array(ArchitectureEdgeSchema)
    .max(60)
    .meta({ description: "Up to sixty connections between two different nodes." }),
  paths: z
    .array(ArchitecturePathSchema)
    .min(1)
    .max(8)
    .optional()
    .meta({ description: "One to eight paths a visitor can follow through the diagram." }),
}).superRefine(({ nodes, edges, paths }, context) => {
  uniqueIds(nodes, context, ["nodes"], "Give each node its own id.");
  const ids = new Set(nodes.map((node) => node.id));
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
  if (paths === undefined) return;
  uniqueIds(paths, context, ["paths"], "Give each path its own id.");
  const declared = new Set(edges.flatMap(({ from, to }) => [`${from} ${to}`, `${to} ${from}`]));
  paths.forEach((path, index) => {
    path.nodes.forEach((node, at) => {
      if (!ids.has(node)) {
        context.addIssue({
          code: "custom",
          path: ["paths", index, "nodes", at],
          message: "Name a node of this diagram.",
        });
      }
    });
    path.edges.forEach((edge, at) => {
      if (!declared.has(edge.join(" "))) {
        context.addIssue({
          code: "custom",
          path: ["paths", index, "edges", at],
          message: "Follow a connection of this diagram.",
        });
      }
    });
  });
});

const ChartPropsSchema = props("ChartBlockProps", {
  kind: z.literal("bar").meta({ description: "Bars; the chart always has a table view too." }),
  unit: plain(20, "The unit of the values, for example `%` or `cases`.").optional(),
  max: z.number().positive().max(1e9).meta({ description: "The top of the scale." }),
  series: z
    .array(
      z
        .strictObject({
          label: plain(100, "The bar's name, for example `Run 3`."),
          value: z.number().min(0).meta({ description: "The value, 0 to `max`." }),
          accepted: flag("`true` for the run that was accepted."),
        })
        .meta({ id: "ChartBar" }),
    )
    .min(1)
    .max(24)
    .meta({ description: "One to twenty-four bars, in their order." }),
  threshold: z
    .strictObject({
      value: z.number().min(0).meta({ description: "Where the line is drawn, 0 to `max`." }),
      label: plain(100, "The line's name, for example `Pass mark`."),
    })
    .optional()
    .meta({ id: "ChartThreshold" }),
  gates: z
    .array(
      z
        .strictObject({
          label: plain(100, "What is checked."),
          threshold: plain(60, "What passing means, for example `all pass`."),
          met: z.boolean().meta({ description: "Whether the gate is met." }),
        })
        .meta({ id: "ChartGate" }),
    )
    .min(1)
    .max(12)
    .optional()
    .meta({ description: "One to twelve gates, shown as a checklist." }),
  note: plain(500, "A visible note under the chart.").optional(),
}).superRefine(({ max, series, threshold }, context) => {
  series.forEach((bar, index) => {
    if (bar.value > max) {
      context.addIssue({
        code: "custom",
        path: ["series", index, "value"],
        message: "Keep the value at most `max`.",
      });
    }
  });
  if (threshold !== undefined && threshold.value > max) {
    context.addIssue({
      code: "custom",
      path: ["threshold", "value"],
      message: "Keep the threshold at most `max`.",
    });
  }
});

const block = <T extends string, P extends z.ZodType>(type: T, props: P, description: string) =>
  z
    .strictObject({ type: z.literal(type), props })
    .meta({ id: `${type[0]?.toUpperCase() ?? ""}${type.slice(1)}Block`, description });

/** One block: its `type` selects the strict shape of its `props`. */
export const ContentBlockSchema = z
  .discriminatedUnion("type", [
    block("markdown", MarkdownPropsSchema, "Prose in Markdown."),
    block("figure", FigurePropsSchema, "An uploaded image with alt text and a caption."),
    block(
      "gallery",
      GalleryPropsSchema,
      "Two to eight uploaded images as compact thumbnails, each opening large.",
    ),
    block("diagram", DiagramPropsSchema, "A Mermaid diagram, drawn in both themes."),
    block("callout", CalloutPropsSchema, "A highlighted note, warning or result."),
    block("code", CodePropsSchema, "A code listing, shown and never run."),
    block("metrics", MetricsPropsSchema, "Two to four headline figures; numbers count up."),
    block(
      "comparison",
      ComparisonPropsSchema,
      "Two options side by side, row by row; the visitor can highlight either side.",
    ),
    block(
      "pipeline",
      PipelinePropsSchema,
      "Ordered steps a visitor plays, with optional scenarios that may stop early.",
    ),
    block(
      "architecture",
      ArchitecturePropsSchema,
      "Components on a canvas with connections, details and paths to follow.",
    ),
    block("chart", ChartPropsSchema, "A bar chart with a table view, threshold and gates."),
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

const number = (value: number) => String(value);
const withUnit = (value: number, unit: string | undefined) =>
  unit === undefined ? number(value) : `${number(value)} ${unit}`;
const suffix = (value: string | undefined, before: string, after = "") =>
  value === undefined ? "" : `${before}${value}${after}`;
const planned = (value: boolean | undefined) => (value === true ? " (planned)" : "");

/** The lines of a block's own text, after its common props. */
function ownText(block: ContentBlock): string[] {
  switch (block.type) {
    case "markdown":
    case "callout":
      return [block.props.text];
    case "figure":
      return [block.props.alt, block.props.caption];
    case "gallery":
      return block.props.items.flatMap((item) =>
        item.caption === undefined ? [item.alt] : [item.alt, item.caption],
      );
    case "diagram":
    case "code": {
      const source = block.type === "diagram" ? block.props.mermaid : block.props.code;
      return block.props.caption === undefined ? [source] : [block.props.caption, source];
    }
    case "metrics":
      return block.props.items.map(
        (item) => `${item.value} ${item.label}${suffix(item.detail, " (", ")")}`,
      );
    case "comparison": {
      const { left, right, rows } = block.props;
      const side = (each: typeof left) => `${each.label}${suffix(each.tag, " (", ")")}`;
      return [
        `${side(left)} vs ${side(right)}`,
        ...rows.map(
          (row) => `${row.aspect}: ${left.label}: ${row.left}; ${right.label}: ${row.right}`,
        ),
      ];
    }
    case "pipeline": {
      const { steps, example, scenarios = [], note } = block.props;
      const labels = new Map(steps.map((step) => [step.id, step.label]));
      return [
        ...steps.map((step) => `${step.label}: ${step.does}${suffix(step.output, " → ")}`),
        ...(example === undefined ? [] : [`${example.label}: ${example.input}`]),
        ...scenarios.flatMap((scenario) => [
          `${scenario.label}: ${scenario.input}`,
          ...scenario.steps.map(
            (step) => `${labels.get(step.stage) ?? step.stage}: ${step.verdict}. ${step.text}`,
          ),
          `Outcome: ${scenario.outcome.verdict}. ${scenario.outcome.text}`,
        ]),
        ...(note === undefined ? [] : [note]),
      ];
    }
    case "architecture": {
      const { nodes, edges, paths = [] } = block.props;
      const labels = new Map(nodes.map((node) => [node.id, node.label]));
      const label = (id: string) => labels.get(id) ?? id;
      return [
        ...nodes.map(
          (node) =>
            `${node.label}${suffix(node.sub, " (", ")")}${planned(node.planned)}` +
            `${suffix(node.eyebrow, ": ")}${suffix(node.details, ": ")}`,
        ),
        ...edges.map(
          (edge) =>
            `${label(edge.from)} ${edge.both === true ? "↔" : "→"} ${label(edge.to)}` +
            `${planned(edge.planned)}${suffix(edge.label, ": ")}`,
        ),
        ...paths.map((path) => `${path.label}: ${path.caption}`),
      ];
    }
    case "chart": {
      const { unit, series, threshold, gates = [], note } = block.props;
      return [
        ...series.map(
          (bar) =>
            `${bar.label}: ${withUnit(bar.value, unit)}${bar.accepted === true ? " (accepted)" : ""}`,
        ),
        ...(threshold === undefined
          ? []
          : [`${threshold.label}: ${withUnit(threshold.value, unit)}`]),
        ...gates.map((gate) => `${gate.label}: ${gate.threshold}, ${gate.met ? "met" : "not met"}`),
        ...(note === undefined ? [] : [note]),
      ];
    }
  }
}

/**
 * The text of the blocks, which search and the chat's knowledge read: per block its eyebrow,
 * heading and intro, then the text of its props (captions, labels, details, scenarios, values),
 * one per line; blocks a blank line apart. A page of Markdown blocks without common props yields
 * its Markdown exactly. The agent library reads a case study the same way; the shared cases in
 * `text-cases.json` hold both to it.
 */
export function contentBlocksText(blocks: readonly ContentBlock[]): string {
  return blocks
    .map((block) => {
      const { eyebrow, heading, intro } = block.props;
      return [eyebrow, heading, intro]
        .filter((line) => line !== undefined)
        .concat(ownText(block))
        .join("\n");
    })
    .join("\n\n");
}
