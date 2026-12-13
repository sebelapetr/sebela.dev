"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";

import { Button } from "@sebela/ui/components/button";

import { CoverImage, MediaImage } from "../../../_shared";
import type { CaseStudyGalleryItem } from "../../../profile";
import { useEnhanced } from "../../hooks/use-enhanced";
import { galleryColumns, galleryStep } from "./gallery-layout";

/**
 * Thumbnails are served at their rendered width (the image optimizer adds the display's density):
 * a third or a half of the page frame's 960 px content from `lg`, of the screen less its 32 px
 * gutters from `md`, the screen's width in one column on a phone, or most of it in a row.
 */
const HALF = "(min-width: 1024px) 472px, (min-width: 768px) calc((100vw - 80px) / 2)";
const THIRD = "(min-width: 1024px) 310px, (min-width: 768px) calc((100vw - 96px) / 3)";
const THUMBNAIL_SIZES = {
  2: { grid: `${HALF}, 100vw`, row: `${HALF}, 85vw` },
  3: { grid: `${THIRD}, 100vw`, row: `${THIRD}, 85vw` },
} as const;
const COLUMNS = { 2: "md:grid-cols-2", 3: "md:grid-cols-3" } as const;
const LIST = {
  grid: "grid grid-cols-1 gap-6 md:gap-4",
  row: "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:snap-none md:overflow-visible md:px-0 md:pb-0 print:mx-0 print:grid print:grid-cols-2 print:overflow-visible print:px-0",
} as const;
const ITEM = {
  grid: "min-w-0",
  row: "w-[85%] min-w-0 shrink-0 snap-start md:w-auto print:w-auto",
} as const;

/** The large image is never enlarged past its own size and never cropped. */
const LARGE =
  "absolute inset-0 m-auto h-auto max-h-full w-auto max-w-full rounded-md border border-border";
const LARGE_LIGHT = `dark:hidden ${LARGE}`;
const LARGE_DARK = `hidden dark:block ${LARGE}`;

/**
 * A gallery's thumbnails and the dialog that shows one of them large. Without JavaScript the
 * thumbnails and captions are all there is, and no dialog is drawn; with it each thumbnail is a button that opens the
 * dialog: the whole image as large as the screen allows (its large file is asked for only then),
 * its caption, its place in the gallery, previous and next (also the arrow keys, wrapping around)
 * and close (also Escape and a click outside the image), after which focus returns to the
 * thumbnail of the image last shown. Nothing moves: the dialog opens and changes images without a
 * transition. Print shows the thumbnails and captions, never the dialog.
 */
export function GalleryViewer({
  items,
  layout,
  name,
}: {
  readonly items: readonly CaseStudyGalleryItem[];
  readonly layout: "grid" | "row";
  /** The gallery's name, which the dialog goes by. */
  readonly name: string;
}) {
  const enhanced = useEnhanced();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const thumbnailRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const shownRef = useRef<number | null>(null);
  const columns = galleryColumns(items.length);
  const sizes = THUMBNAIL_SIZES[columns][layout];

  function show(index: number): void {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    shownRef.current = index;
    setShown(index);
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();
  }

  function close(): void {
    const dialog = dialogRef.current;
    if (dialog?.open === true) dialog.close();
    const last = shownRef.current;
    shownRef.current = null;
    setShown(null);
    if (last !== null) thumbnailRefs.current[last]?.focus();
  }

  function step(delta: -1 | 1): void {
    const current = shownRef.current;
    if (current === null) return;
    const next = galleryStep(current, delta, items.length);
    shownRef.current = next;
    setShown(next);
  }

  // Escape closes the dialog natively, and the browser may close it without a cancel event; keep
  // the state and focus in step either way. The dialog exists only once the page is interactive.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      close();
    };
    const onClose = () => {
      if (shownRef.current !== null) close();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onClose);
    };
  }, [enhanced]);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  }

  // A click on the dialog's backdrop or on the stage around the image closes it; the controls and
  // the space between them do not.
  function onClick(event: MouseEvent<HTMLDialogElement>): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const outside = target === event.currentTarget || target.hasAttribute("data-gallery-outside");
    if (outside) close();
  }

  const current = shown === null ? undefined : items[shown];

  return (
    <>
      <ul
        data-slot="case-study-gallery"
        data-layout={layout}
        aria-label={`${name}: images`}
        className={`${LIST[layout]} ${COLUMNS[columns]}`}
        {...(layout === "row" && !enhanced ? { tabIndex: 0 } : {})}
      >
        {items.map((item, index) => {
          const thumbnail = (
            <CoverImage
              image={{ ...item.image, altText: item.alt }}
              imageDark={item.imageDark === null ? null : { ...item.imageDark, altText: item.alt }}
              sizes={sizes}
            />
          );
          return (
            // Items have no identity of their own and never move, so their place is their key.
            <li key={index} className={ITEM[layout]}>
              <figure className="flex flex-col gap-2">
                {enhanced ? (
                  <button
                    ref={(element) => {
                      thumbnailRefs.current[index] = element;
                    }}
                    type="button"
                    aria-haspopup="dialog"
                    data-slot="case-study-gallery-thumbnail"
                    className="relative block cursor-zoom-in rounded-xl text-left print:outline-none"
                    onClick={() => {
                      show(index);
                    }}
                  >
                    <span className="sr-only">Enlarge: </span>
                    {thumbnail}
                  </button>
                ) : (
                  thumbnail
                )}
                {item.caption === undefined ? null : (
                  <figcaption className="text-sm text-pretty text-muted-foreground">
                    {item.caption}
                  </figcaption>
                )}
              </figure>
            </li>
          );
        })}
      </ul>
      {enhanced ? (
        <dialog
          ref={dialogRef}
          aria-label={name}
          data-slot="case-study-gallery-dialog"
          className="m-0 size-full max-h-none max-w-none bg-background/95 p-4 text-foreground backdrop:bg-background/80 open:flex open:flex-col open:gap-3 sm:p-6 print:open:hidden"
          onKeyDown={onKeyDown}
          onClick={onClick}
        >
          <div className="flex items-center justify-between gap-4">
            <p className="type-label tabular-nums" aria-live="polite">
              {shown === null ? "" : `Image ${String(shown + 1)} of ${String(items.length)}`}
            </p>
            <Button
              ref={closeRef}
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close"
              onClick={close}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          <figure className="flex min-h-0 flex-1 flex-col items-center gap-3">
            <div data-gallery-outside className="relative min-h-0 w-full flex-1">
              {current === undefined ? null : <LargeImage key={shown} item={current} />}
            </div>
            {current?.caption === undefined ? null : (
              <figcaption className="max-w-prose text-center text-sm text-pretty text-muted-foreground">
                {current.caption}
              </figcaption>
            )}
          </figure>
          {items.length < 2 ? null : (
            <div className="flex justify-center gap-3 self-center">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Previous image"
                onClick={() => {
                  step(-1);
                }}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Next image"
                onClick={() => {
                  step(1);
                }}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </dialog>
      ) : null}
    </>
  );
}

/** One image of the gallery at full size, its dark variant in the dark theme. */
function LargeImage({ item }: { readonly item: CaseStudyGalleryItem }) {
  const image = { ...item.image, altText: item.alt };
  const imageDark = item.imageDark === null ? null : { ...item.imageDark, altText: item.alt };
  return imageDark === null ? (
    <MediaImage
      image={image}
      sizes="100vw"
      quality="high"
      slot="case-study-gallery-large"
      className={LARGE}
    />
  ) : (
    <>
      <MediaImage
        image={image}
        sizes="100vw"
        quality="high"
        slot="case-study-gallery-large"
        className={LARGE_LIGHT}
      />
      <MediaImage
        image={imageDark}
        sizes="100vw"
        quality="high"
        slot="case-study-gallery-large-dark"
        className={LARGE_DARK}
        fallback={
          <MediaImage
            image={image}
            sizes="100vw"
            quality="high"
            slot="case-study-gallery-large-dark"
            className={LARGE_DARK}
          />
        }
      />
    </>
  );
}
