import type { CaseStudyBlock } from "../../../profile";
import { BlockFrame, blockName } from "./block-frame";

type CodeProps = Extract<CaseStudyBlock, { type: "code" }>["props"];

/**
 * A code listing exactly as written, in Geist Mono, never run: its language as a label above, the
 * code in a focusable region that scrolls sideways instead of widening the page, and its caption.
 */
export function CodeBlock({ props }: { readonly props: CodeProps }) {
  return (
    <BlockFrame common={props} slot="case-study-code">
      <figure className="flex min-w-0 flex-col gap-2">
        <pre
          tabIndex={0}
          role="region"
          aria-label={`Code: ${blockName(props, props.caption, props.language)}`}
          className="overflow-x-auto rounded-md border border-border bg-card p-4 font-mono text-sm leading-6"
        >
          <span className="type-label mb-2 block select-none" aria-hidden="true">
            {props.language}
          </span>
          <code data-language={props.language}>{props.code}</code>
        </pre>
        {props.caption === undefined ? null : (
          <figcaption className="text-sm text-pretty text-muted-foreground">
            {props.caption}
          </figcaption>
        )}
      </figure>
    </BlockFrame>
  );
}
