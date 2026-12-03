import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { CoverImage, routes, selectedWorkAnchor } from "../../_shared";
import type { SelectedWorkItem } from "../data/selected-work";

const TEXT_LINK =
  "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline focus-visible:underline";

/** The cover's width beside the text from `md`, and the column's full width below it. */
const COVER_SIZES = "(min-width: 768px) 520px, 100vw";

/**
 * The homepage's most prominent block: the selected projects and explorations as one kind of card
 * in their shared order. From `md` a card with a cover puts it beside the text, alternating sides
 * row by row; on a phone the cover sits above the text; a card without a cover is text alone. The
 * text reads the category and whether the work is Active or Archived, the name with its status
 * and period, the teaser, the tags, the facts, and the links: to the case study (else the work's
 * place on the experience page) and, when the card has one, to the live work. The caller leaves
 * the block out when nothing is selected.
 */
export function SelectedWork({ items }: { readonly items: readonly SelectedWorkItem[] }) {
  return (
    <section
      id={selectedWorkAnchor.id}
      aria-labelledby="selected-work-heading"
      className="anchor-target flex flex-col gap-10"
    >
      <h2 id="selected-work-heading" className="type-heading">
        Selected work
      </h2>
      <ol className="flex flex-col gap-16">
        {items.map((item, index) => (
          <li
            key={`${item.kind}-${item.slug}`}
            data-slot="selected-work-item"
            className={
              item.cover === null
                ? "grid"
                : "grid gap-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:items-center md:gap-12"
            }
          >
            {item.cover === null ? null : (
              <div className={index % 2 === 1 ? "md:order-2" : undefined}>
                <CoverImage
                  slot="selected-work-cover"
                  image={item.cover.image}
                  imageDark={item.cover.imageDark}
                  sizes={COVER_SIZES}
                  preload={index === 0}
                  frame={<BrowserBar address={item.frameAddress} />}
                />
              </div>
            )}
            <CardText item={item} />
          </li>
        ))}
      </ol>
      <p>
        <Link href={routes.experience} prefetch={false} className={TEXT_LINK}>
          View full experience
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </p>
    </section>
  );
}

function CardText({ item }: { readonly item: SelectedWorkItem }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        {item.category === null ? null : (
          <p className="type-label wrap-anywhere">{item.category}</p>
        )}
        <ActivityBadge activity={item.activity} />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="type-item text-balance wrap-anywhere">{item.name}</h3>
        <p className="type-label wrap-anywhere">{item.statusLine}</p>
      </div>
      <p className="max-w-[65ch] text-pretty wrap-anywhere text-muted-foreground">{item.teaser}</p>
      {item.tags.length === 0 ? null : (
        <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <li
              key={tag}
              className="type-tag rounded-sm border border-border px-2 py-1 wrap-anywhere"
            >
              {tag}
            </li>
          ))}
        </ul>
      )}
      {item.facts.length === 0 ? null : (
        <dl className="grid gap-3 sm:grid-cols-3">
          {item.facts.map((fact) => (
            <div key={fact.label} className="flex min-w-0 flex-col gap-1 wrap-anywhere">
              <dt className="font-mono text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="text-sm font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="flex flex-wrap gap-x-6">
        <Link
          href={item.href}
          prefetch={false}
          aria-label={`${item.linkLabel}: ${item.name}`}
          className={TEXT_LINK}
        >
          {item.linkLabel}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
        {item.externalLink === null ? null : (
          <a
            href={item.externalLink.url}
            rel="noopener"
            className={`${TEXT_LINK} text-muted-foreground`}
          >
            {item.externalLink.label}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        )}
      </p>
    </div>
  );
}

/** Whether the work still goes on; the word always comes with the dot's colour. */
function ActivityBadge({ activity }: { readonly activity: SelectedWorkItem["activity"] }) {
  const active = activity === "active";
  return (
    <span
      data-slot="selected-work-activity"
      className={`type-tag ml-auto inline-flex items-center gap-1.5 rounded-sm border border-border px-1.5 py-1 whitespace-nowrap ${
        active ? "" : "text-muted-foreground"
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${active ? "bg-success" : "border border-muted-foreground"}`}
      />
      {active ? "Active" : "Archived"}
    </span>
  );
}

/** A thin browser bar above a cover: three dots and, when known, the work's address. */
function BrowserBar({ address }: { readonly address: string | null }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-7 items-center gap-1.5 border-b border-border bg-background px-3"
    >
      <span className="size-2 rounded-full bg-muted" />
      <span className="size-2 rounded-full bg-muted" />
      <span className="size-2 rounded-full bg-muted" />
      {address === null ? null : (
        <span className="ml-2 truncate font-mono text-xs text-muted-foreground">{address}</span>
      )}
    </div>
  );
}
