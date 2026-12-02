import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { routes } from "../../_shared";
import type { SelectedWorkItem } from "../data/selected-work";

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
            <div className="flex min-w-0 flex-col gap-5">
              <h3 className="type-item">{item.name}</h3>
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
