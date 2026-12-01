import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { ProseMarkdown, routes } from "../../_shared";
import type {
  SelectedExplorationItem,
  SelectedProjectItem,
  SelectedWorkItem,
} from "../data/selected-work";

/**
 * The homepage's most prominent block: the selected projects and explorations as numbered editorial
 * rows in their shared order. A project shows its period, problem, the person's role (only with a
 * case study), result and technologies; an exploration its period, its stored status as a bordered
 * tag marked as independent R&D, its summary and topics, so it never reads as delivered work. Each
 * row links to its case study's page, else to its place on the experience page. The caller leaves
 * the block out when nothing is selected.
 */
export function SelectedWork({ items }: { readonly items: readonly SelectedWorkItem[] }) {
  return (
    <section aria-labelledby="selected-work-heading" className="flex flex-col gap-10">
      <h2 id="selected-work-heading" className="type-heading">
        Selected work
      </h2>
      <ol className="flex flex-col gap-12">
        {items.map((item) => (
          <li
            key={`${item.kind}-${item.slug}`}
            className="grid gap-4 border-t border-border pt-6 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-8"
          >
            <span aria-hidden="true" className="type-label text-foreground">
              {item.number}
            </span>
            <div className="flex min-w-0 flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h3 className="type-item">{item.name}</h3>
                <p className="type-label text-balance">{item.period}</p>
                {item.kind === "exploration" ? (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                    <span className="type-tag rounded-sm border border-border px-1.5">
                      {item.statusLabel}
                    </span>
                    <span className="type-label text-balance">
                      Independent R&amp;D · {item.statusMeaning}
                    </span>
                  </p>
                ) : null}
              </div>
              {item.kind === "project" ? (
                <ProjectParts item={item} />
              ) : (
                <ExplorationParts item={item} />
              )}
              <p>
                <Link
                  href={item.href}
                  prefetch={false}
                  aria-label={`${item.linkLabel}: ${item.name}`}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline focus-visible:underline"
                >
                  {item.linkLabel}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p>
        <Link
          href={routes.experience}
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline focus-visible:underline"
        >
          View full experience
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </p>
    </section>
  );
}

function Part({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="type-label">{label}</dt>
      <dd className="[&>*+*]:mt-3">{children}</dd>
    </div>
  );
}

/** A project's problem, the person's role (only with a case study), result and technologies. */
function ProjectParts({ item }: { readonly item: SelectedProjectItem }) {
  return (
    <>
      <dl className="grid max-w-prose gap-4 text-pretty">
        <Part label="Problem">
          <ProseMarkdown>{item.problem}</ProseMarkdown>
        </Part>
        {item.role === null ? null : (
          <Part label="My role">
            <p>{item.role}</p>
          </Part>
        )}
        <Part label="Result">
          <ProseMarkdown>{item.result}</ProseMarkdown>
        </Part>
      </dl>
      <Labels label={`${item.name} technologies`} items={item.technologies} />
    </>
  );
}

/** An exploration's one-sentence summary and its topics; its status sits under its name. */
function ExplorationParts({ item }: { readonly item: SelectedExplorationItem }) {
  return (
    <>
      <div className="max-w-prose text-pretty [&>*+*]:mt-3">
        <ProseMarkdown>{item.summary}</ProseMarkdown>
      </div>
      <Labels label={`${item.name} topics`} items={item.topics} />
    </>
  );
}

function Labels({
  label,
  items,
}: {
  readonly label: string;
  readonly items: readonly { readonly slug: string; readonly name: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} className="type-label flex flex-wrap gap-x-3 gap-y-1">
      {items.map((item) => (
        <li key={item.slug}>{item.name}</li>
      ))}
    </ul>
  );
}
