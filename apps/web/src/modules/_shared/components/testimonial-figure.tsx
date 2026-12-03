"use client";

import { useId, useState } from "react";

import type { TestimonialQuote } from "../testimonial-quote";
import { MediaImage, type MediaImageSource } from "./media-image";

/** What a testimonial figure shows, as the homepage and the experience page map it. */
export interface TestimonialFigureContent {
  readonly quote: TestimonialQuote;
  readonly authorName: string;
  readonly authorRole: string;
  /** Null without a photo or when it cannot be shown: nothing takes its place. */
  readonly authorPhoto: MediaImageSource | null;
}

/** A separator that stays with the word before it, so no line starts with "·". */
const SEPARATOR = " · ";

/**
 * A testimonial as a figure: the quote in a blockquote, marked with its language, and a caption
 * with the author. A translated quote shows its approved English translation, says so in the
 * caption ("Translated from Czech") and offers its original, in its own language, one click away:
 * "Show original" reveals it below the caption and becomes "Hide original" (`aria-expanded`).
 *
 * `feature` is the homepage's block: a large quote beside a 1 px rule, the author's 48 px photo,
 * name and role in the caption, and the year the collaboration began ("Client since 2021").
 * `entry` is a testimonial inside an experience on `/experience`: the quote in italics with the
 * author's photo beside it and a `text-sm` caption.
 */
export function TestimonialFigure(
  props:
    | {
        readonly variant: "feature";
        readonly testimonial: TestimonialFigureContent;
        /** The year the collaboration began, for example `2021`. */
        readonly clientSince: string;
      }
    | { readonly variant: "entry"; readonly testimonial: TestimonialFigureContent },
) {
  const { testimonial } = props;
  const { quote } = testimonial;
  const [open, setOpen] = useState(false);
  const originalId = useId();

  const translatedFrom =
    quote.original === null ? null : (
      <>
        Translated from {quote.original.languageName}
        {SEPARATOR}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={originalId}
          onClick={() => {
            setOpen((value) => !value);
          }}
          className="-my-3 inline-flex min-h-11 cursor-pointer items-center font-medium text-foreground underline underline-offset-4"
        >
          {open ? "Hide original" : "Show original"}
        </button>
      </>
    );

  // Hidden while closed (`hidden`, so it takes no gap in the figure's column).
  const original = (inset: string) =>
    quote.original === null ? null : (
      <div
        id={originalId}
        lang={quote.original.lang}
        hidden={!open}
        className={`max-w-[65ch] text-[15px] leading-6 text-muted-foreground ${inset}`}
      >
        <p>{quote.original.text}</p>
      </div>
    );

  if (props.variant === "feature") {
    return (
      <figure className="flex flex-col gap-6">
        <blockquote
          lang={quote.lang}
          className="max-w-[44rem] border-l border-foreground pl-6 text-xl leading-8 text-pretty text-foreground sm:text-2xl sm:leading-9"
        >
          <p>{quote.text}</p>
        </blockquote>
        <figcaption className="flex items-center gap-4 pl-[calc(--spacing(6)+1px)]">
          {testimonial.authorPhoto === null ? null : (
            <MediaImage
              image={testimonial.authorPhoto}
              sizes="48px"
              slot="author-photo"
              className="size-12 shrink-0 rounded-full bg-muted object-cover"
            />
          )}
          <div className="flex min-w-0 flex-col gap-0.5 text-sm">
            <p>
              <span className="font-medium text-foreground">{testimonial.authorName}</span>
              <span className="text-muted-foreground"> — {testimonial.authorRole}</span>
            </p>
            <p className="text-muted-foreground">
              Client since {props.clientSince}
              {translatedFrom === null ? null : SEPARATOR}
              {translatedFrom}
            </p>
          </div>
        </figcaption>
        {original("pl-[calc(--spacing(6)+1px)]")}
      </figure>
    );
  }

  return (
    <figure className="flex flex-col gap-2 border-l-2 border-foreground pl-4">
      <div className="flex items-start gap-4">
        <blockquote lang={quote.lang} className="min-w-0 flex-1 text-foreground italic">
          <p>“{quote.text}”</p>
        </blockquote>
        {testimonial.authorPhoto === null ? null : (
          <MediaImage
            image={testimonial.authorPhoto}
            sizes="(min-width: 640px) 48px, 40px"
            slot="author-photo"
            className="size-10 shrink-0 rounded-full bg-muted object-cover sm:size-12"
          />
        )}
      </div>
      <figcaption className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>
          {testimonial.authorName}, {testimonial.authorRole}
        </span>
        {translatedFrom === null ? null : <span>{translatedFrom}</span>}
      </figcaption>
      {original("")}
    </figure>
  );
}
