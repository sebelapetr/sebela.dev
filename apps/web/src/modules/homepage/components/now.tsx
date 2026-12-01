import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { ProseMarkdown } from "../../_shared";
import type { NowContent, WorkingOnItem } from "../data/now";
import { TextLink, textLinkClass } from "./text-link";

/**
 * The homepage's Now: what is being built (Working on) beside what is being learned (Currently
 * Exploring), each column left out when empty, then the link to the independent R&D. Currently
 * Exploring is the AI Roadmap's areas in progress, each linking to its own page with one plain line
 * of description, framed as ongoing research and ending with the link to the roadmap. It shows no
 * progress numbers, so learning reads neither as delivered work nor as missing knowledge. Without
 * it, the AI Roadmap link sits beside the independent R&D instead.
 */
export function Now({ now }: { readonly now: NowContent }) {
  const exploring = now.exploring.length > 0;
  const links = now.independentRdHref !== null || !exploring;
  return (
    <section aria-labelledby="now-heading" className="flex flex-col gap-10">
      <h2 id="now-heading" className="type-heading">
        Now
      </h2>
      <div className="grid gap-12 md:grid-cols-2 md:gap-8 lg:gap-16">
        {now.workingOn.length === 0 ? null : (
          <div className="flex min-w-0 flex-col gap-6">
            <h3 className="type-label text-foreground">Working on</h3>
            <ul className="flex flex-col gap-8">
              {now.workingOn.map((item) => (
                <WorkingOn key={item.slug} item={item} />
              ))}
            </ul>
          </div>
        )}
        {exploring ? <CurrentlyExploring now={now} /> : null}
      </div>
      {links ? (
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-6">
          {now.independentRdHref === null ? null : (
            <TextLink href={now.independentRdHref}>Independent R&amp;D</TextLink>
          )}
          {exploring ? null : <TextLink href={now.roadmapHref}>AI Roadmap</TextLink>}
        </div>
      ) : null}
    </section>
  );
}

function CurrentlyExploring({ now }: { readonly now: NowContent }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h3 className="type-label text-foreground">Currently Exploring</h3>
        <p className="max-w-prose text-pretty text-muted-foreground">
          My ongoing research and practical experiments in AI engineering.
        </p>
      </div>
      <ul aria-label="Roadmap areas in progress" className="flex flex-col">
        {now.exploring.map((item) => (
          <li
            key={item.slug}
            className="flex flex-col gap-1 border-t border-border py-3 last:border-b"
          >
            <Link
              href={item.href}
              prefetch={false}
              className="type-item inline-flex min-h-11 items-center self-start underline-offset-4 hover:underline focus-visible:underline"
            >
              {item.name}
            </Link>
            {item.summary === null ? null : (
              <p className="max-w-prose text-sm text-pretty text-muted-foreground">
                {item.summary}
              </p>
            )}
          </li>
        ))}
      </ul>
      <div>
        <TextLink href={now.roadmapHref}>Explore my AI Engineering Roadmap</TextLink>
      </div>
    </div>
  );
}

function WorkingOn({ item }: { readonly item: WorkingOnItem }) {
  return (
    <li className="flex flex-col gap-3 border-l border-border pl-4">
      <h4 className="type-item">{item.title}</h4>
      <div className="max-w-prose text-pretty text-muted-foreground [&>*+*]:mt-3">
        <ProseMarkdown>{item.description}</ProseMarkdown>
      </div>
      {item.topics.length === 0 ? null : (
        <ul
          aria-label={`${item.title} topics`}
          className="type-label flex flex-wrap gap-x-3 gap-y-1"
        >
          {item.topics.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
      )}
      {item.link === null ? null : item.link.external ? (
        <p>
          <a
            href={item.link.href}
            rel="noopener"
            aria-label={`${item.link.label}: ${item.title}`}
            className={textLinkClass}
          >
            {item.link.label}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        </p>
      ) : (
        <p>
          <Link
            href={item.link.href}
            prefetch={false}
            aria-label={`${item.link.label}: ${item.title}`}
            className={textLinkClass}
          >
            {item.link.label}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </p>
      )}
    </li>
  );
}
