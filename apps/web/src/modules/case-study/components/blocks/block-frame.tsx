import { useId } from "react";

/** The parts every block may open with. */
export interface BlockCommon {
  readonly eyebrow?: string;
  readonly heading?: string;
  readonly intro?: string;
}

/**
 * A block with its optional opening: the eyebrow in `type-label`, the heading as an `h2`
 * (`type-item`, the level of a Markdown section) and the intro in muted text. With a heading the
 * block is a section named by it. A wide block takes the article's width; any other keeps the
 * reading measure. A framed block stands 16 px clear of its neighbours on top of the body's gap; a
 * `flow` block (Markdown, a figure) without an opening is not framed and reads on as prose.
 */
export function BlockFrame({
  common,
  wide = false,
  flow = false,
  slot,
  children,
}: {
  readonly common: BlockCommon;
  readonly wide?: boolean;
  readonly flow?: boolean;
  readonly slot: string;
  readonly children: React.ReactNode;
}) {
  const headingId = useId();
  const { eyebrow, heading, intro } = common;
  const opening =
    eyebrow === undefined && heading === undefined && intro === undefined ? null : (
      <div className="flex flex-col gap-3">
        {eyebrow === undefined ? null : <p className="type-label">{eyebrow}</p>}
        {heading === undefined ? null : (
          <h2 id={headingId} className="type-item text-balance">
            {heading}
          </h2>
        )}
        {intro === undefined ? null : (
          <p className="max-w-prose text-pretty text-muted-foreground">{intro}</p>
        )}
      </div>
    );
  if (opening === null && flow) return children;
  const className = "flex min-w-0 flex-col gap-6 py-4";
  return heading === undefined ? (
    <div data-slot={slot} data-wide={wide ? "" : undefined} className={className}>
      {opening}
      {children}
    </div>
  ) : (
    <section
      data-slot={slot}
      data-wide={wide ? "" : undefined}
      aria-labelledby={headingId}
      className={className}
    >
      {opening}
      {children}
    </section>
  );
}

/** The name a block's figure or region goes by: its heading, else its caption, else `fallback`. */
export function blockName(common: BlockCommon, caption: string | undefined, fallback: string) {
  return common.heading ?? caption ?? fallback;
}
