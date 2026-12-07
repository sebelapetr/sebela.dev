import { ArrowUpRight } from "lucide-react";

import { GitHubMark, repositoryUrl } from "../../_shared";
import type { FocusArea } from "../../profile";

import { textLinkClass } from "./text-link";

/**
 * The columns from `sm`: one per area up to three, four as two by two, five and six in rows of
 * three (docs/design.md, Homepage). Literal classes, so Tailwind finds them.
 */
function columnsOf(count: number): string {
  if (count === 1) return "";
  if (count === 2 || count === 4) return "sm:grid-cols-2";
  return "sm:grid-cols-3";
}

/**
 * Short columns that say what kinds of work the person does, a title and one sentence each, in the
 * content's order. Below them one line says the website itself is open source, with a link to its
 * repository. The homepage leaves the whole section out when the content has no areas.
 */
export function WhatIDo({ areas }: { readonly areas: readonly FocusArea[] }) {
  return (
    <section aria-labelledby="what-i-do-heading" className="flex flex-col gap-8">
      <h2 id="what-i-do-heading" className="type-heading">
        What I do
      </h2>
      <ul className={`grid gap-8 sm:gap-6 lg:gap-8 ${columnsOf(areas.length)}`}>
        {areas.map((area, index) => (
          <li key={index} className="flex flex-col gap-2">
            <h3 className="type-item">{area.title}</h3>
            <p className="text-pretty text-muted-foreground">{area.sentence}</p>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-pretty text-muted-foreground">
        <span>This website is open source and built with an agentic engineering workflow.</span>
        <a href={repositoryUrl} className={`${textLinkClass} text-foreground`}>
          <GitHubMark className="size-4" />
          Source code on GitHub
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </a>
      </p>
    </section>
  );
}
