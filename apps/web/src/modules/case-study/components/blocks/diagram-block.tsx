import type { CaseStudyBlock } from "../../../profile";
import { BlockFrame, blockName } from "./block-frame";
import { MermaidDiagram } from "./mermaid-diagram";

type DiagramProps = Extract<CaseStudyBlock, { type: "diagram" }>["props"];

/**
 * A Mermaid diagram: drawn in the browser in the theme shown, named by its heading, else its
 * caption, else "Diagram", with its visible caption. The source is never executed as anything but
 * Mermaid at its strict security level, and it is always on the page as text under "Diagram
 * source": the text alternative, and all a reader without JavaScript gets.
 */
export function DiagramBlock({ props }: { readonly props: DiagramProps }) {
  const name = blockName(props, props.caption, "Diagram");
  return (
    <BlockFrame common={props} wide slot="case-study-diagram-block">
      <figure className="flex flex-col gap-2">
        <MermaidDiagram source={props.mermaid} name={name} />
        {props.caption === undefined ? null : (
          <figcaption className="text-sm text-pretty text-muted-foreground">
            {props.caption}
          </figcaption>
        )}
      </figure>
      <details data-slot="case-study-diagram-source" className="text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-md font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          Diagram source
        </summary>
        <pre
          tabIndex={0}
          className="mt-2 max-w-full overflow-x-auto rounded-md border border-border bg-card p-4 font-mono text-sm"
        >
          <code>{props.mermaid}</code>
        </pre>
      </details>
    </BlockFrame>
  );
}
