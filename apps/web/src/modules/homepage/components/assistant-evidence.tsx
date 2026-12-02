import type { AssistantEvidence as Evidence } from "../../profile";
import { TextLink } from "./text-link";

/**
 * The assistant's evaluation evidence under the hero's chat entry, all of it from the content: the
 * label with the status tag (a `success` dot and the status's word), two or three numbers in one
 * row of three columns at every width, and the link to where they are explained. Nothing moves.
 */
export function AssistantEvidence({ evidence }: { readonly evidence: Evidence }) {
  return (
    <div
      role="group"
      aria-labelledby="assistant-evidence-label"
      data-testid="assistant-evidence"
      className="mt-5 flex flex-col gap-3 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p id="assistant-evidence-label" className="type-label">
          {evidence.label}
        </p>
        <p className="inline-flex items-center gap-1.5 rounded-sm border border-border px-2 py-0.5 text-xs font-medium">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-success" />
          {evidence.status}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-4">
        {evidence.items.map((item) => (
          <div key={`${item.value} ${item.label}`} className="flex min-w-0 flex-col gap-0.5">
            <dt className="order-2 text-[0.8125rem] leading-5 text-muted-foreground">
              {item.label}
            </dt>
            <dd className="order-1 text-lg leading-7 font-semibold whitespace-nowrap tabular-nums min-[420px]:text-xl">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <TextLink href={evidence.link.href}>{evidence.link.label}</TextLink>
      </div>
    </div>
  );
}
