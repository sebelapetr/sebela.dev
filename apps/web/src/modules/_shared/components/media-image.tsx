"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";

import { IMAGE_QUALITY, type ImageQuality } from "../../../media-source";

/** An image from the API's media, as the profile module reads it. */
export interface MediaImageSource {
  readonly url: string;
  readonly altText: string;
  readonly width: number;
  readonly height: number;
}

/**
 * An image from the API's media through Next's image optimizer: responsive WebP sources for the
 * widths `sizes` describes at the `quality` asked for, the media's own dimensions (so the layout does not shift) and its alt
 * text. When the file cannot be loaded (the original is gone, the optimizer refuses or fails) the
 * image gives way to `fallback`, or to nothing, so a broken image is never shown. Next replays an
 * error that happened before hydration, so a file that is already missing falls back too.
 */
export function MediaImage({
  image,
  sizes,
  className,
  style,
  preload = false,
  loading,
  slot,
  quality = "standard",
  fallback = null,
}: {
  readonly image: MediaImageSource;
  readonly sizes: string;
  readonly className: string;
  /** Inline style, for example an aspect ratio that keeps another image's box. */
  readonly style?: CSSProperties;
  readonly preload?: boolean;
  /**
   * `eager` for an image a print of the page must never miss. Left out, Next decides: lazy, or
   * eager when the image preloads (Next refuses `preload` together with `lazy`).
   */
  readonly loading?: "lazy" | "eager";
  readonly slot?: string;
  /** `high` for covers and figures, whose screenshots carry small text; `standard` otherwise. */
  readonly quality?: ImageQuality;
  readonly fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return fallback;
  return (
    <Image
      src={image.url}
      alt={image.altText}
      width={image.width}
      height={image.height}
      sizes={sizes}
      quality={IMAGE_QUALITY[quality]}
      preload={preload}
      {...(loading === undefined ? {} : { loading })}
      data-slot={slot}
      className={className}
      {...(style === undefined ? {} : { style })}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}
