import { CircleCheck, Info, TriangleAlert } from "lucide-react";

import type { CaseStudyBlock } from "../../../profile";
import { BlockFrame } from "./block-frame";
import { BlockMarkdown } from "./block-markdown";

type CalloutProps = Extract<CaseStudyBlock, { type: "callout" }>["props"];

const tones = {
  note: { Icon: Info, label: "Note", iconClass: "text-muted-foreground" },
  warning: { Icon: TriangleAlert, label: "Warning", iconClass: "text-warning" },
  result: { Icon: CircleCheck, label: "Result", iconClass: "text-success" },
} as const;

/**
 * A callout: an aside with a 1 px left rule, its tone named by an icon and a word (Note, Warning,
 * Result), never by colour alone, and its Markdown text.
 */
export function CalloutBlock({ props }: { readonly props: CalloutProps }) {
  const { Icon, label, iconClass } = tones[props.tone];
  return (
    <BlockFrame common={props} slot="case-study-callout">
      <aside
        data-tone={props.tone}
        aria-label={label}
        className="flex flex-col gap-3 border-l border-foreground/40 pl-4"
      >
        <p className="type-label flex items-center gap-2 text-foreground">
          <Icon aria-hidden="true" className={`size-4 shrink-0 ${iconClass}`} />
          {label}
        </p>
        <div className="flex flex-col gap-4">
          <BlockMarkdown>{props.text}</BlockMarkdown>
        </div>
      </aside>
    </BlockFrame>
  );
}
