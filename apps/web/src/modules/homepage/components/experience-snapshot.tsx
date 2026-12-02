import type { ReactNode } from "react";

import { CvActions, routes } from "../../_shared";
import type { HomepageProfile } from "../../profile";
import type { ExperienceColumn, ExperienceSnapshot as Snapshot } from "../data/experience-snapshot";
import { TextLink } from "./text-link";

/**
 * The compact Experience block: the career's years and the summary sentence as its lead, then two
 * columns from `md` — Software engineering and AI engineering — each with its focus topics as tags
 * and its stack as one monospaced line, then the link to the full experience and the CV's actions.
 * A row, a column or the lead without content is left out; the heading and the links stay.
 */
export function ExperienceSnapshot({
  snapshot,
  cvPdf,
}: {
  readonly snapshot: Snapshot;
  readonly cvPdf: HomepageProfile["cvPdf"];
}) {
  return (
    <section
      aria-labelledby="experience-snapshot-heading"
      className="flex max-w-3xl flex-col gap-6"
    >
      <h2 id="experience-snapshot-heading" className="type-heading">
        Experience
      </h2>
      {snapshot.years === null && snapshot.summary === null ? null : (
        <div className="flex flex-col gap-2">
          {snapshot.years === null ? null : (
            <p className="text-xl font-semibold tracking-tight text-pretty">
              {String(snapshot.years)} years of professional software development.
            </p>
          )}
          {snapshot.summary === null ? null : <p className="type-lead">{snapshot.summary}</p>}
        </div>
      )}
      {snapshot.columns.length === 0 ? null : (
        <div className="grid gap-10 md:grid-cols-2 md:gap-12">
          {snapshot.columns.map((column) => (
            <Column key={column.key} column={column} />
          ))}
        </div>
      )}
      <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-start sm:gap-x-6">
        <TextLink href={routes.experience}>View full experience</TextLink>
        <CvActions pdf={cvPdf} />
      </div>
    </section>
  );
}

/** One discipline: its heading, then the Focus row (tags) and the Stack row (one line). */
function Column({ column }: { readonly column: ExperienceColumn }) {
  const headingId = `experience-snapshot-${column.key}`;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 border-t border-border pt-5"
    >
      <h3 id={headingId} className="type-item">
        {column.heading}
      </h3>
      <dl className="flex flex-col gap-4">
        {column.focus.length === 0 ? null : (
          <Row label="Focus">
            <ul aria-label={`${column.heading} focus`} className="flex flex-wrap gap-1.5">
              {column.focus.map((name) => (
                <li
                  key={name}
                  className="rounded-sm border border-border px-2 py-1 text-[0.8125rem] leading-5 font-medium"
                >
                  {name}
                </li>
              ))}
            </ul>
          </Row>
        )}
        {column.stack.length === 0 ? null : (
          <Row label="Stack">
            <p className="font-mono text-sm leading-[1.375rem] text-foreground">
              <DotSeparated names={column.stack} />
            </p>
          </Row>
        )}
      </dl>
    </section>
  );
}

/** A labelled row: the label above its content on phones, in a 4.5 rem column of its own from `sm`. */
function Row({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:grid sm:grid-cols-[4.5rem_1fr] sm:items-baseline sm:gap-4">
      <dt className="type-label">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/**
 * Names separated by ` · `. A name's last word never breaks from its separator, so no line starts
 * with a dot; a name longer than the line still wraps between its other words.
 */
function DotSeparated({ names }: { readonly names: readonly string[] }) {
  return names.map((name, index) => {
    const split = name.lastIndexOf(" ") + 1;
    return (
      <span key={name}>
        {index === 0 ? null : " "}
        {name.slice(0, split)}
        <span className="whitespace-nowrap">
          {name.slice(split)}
          {index === names.length - 1 ? null : " ·"}
        </span>
      </span>
    );
  });
}
