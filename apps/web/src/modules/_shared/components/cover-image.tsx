import type { ReactNode } from "react";

import { MediaImage, type MediaImageSource } from "./media-image";

const LIGHT = "absolute inset-0 size-full object-cover dark:hidden print:block";
const DARK = "absolute inset-0 hidden size-full object-cover dark:block print:hidden";

/**
 * A project's or exploration's cover: a 16:10 picture cropped to fill, in a rounded, bordered box
 * on the `card` colour while it loads. The dark theme shows `imageDark` when there is one (print
 * keeps the light image), and the light image when the dark one cannot be loaded. `frame`, when
 * given, is drawn above the picture inside the box, for example a browser's bar. Covers are served
 * at the high quality, so the small text of a screenshot stays sharp.
 */
export function CoverImage({
  image,
  imageDark,
  sizes,
  preload = false,
  frame = null,
  slot,
}: {
  readonly image: MediaImageSource;
  readonly imageDark: MediaImageSource | null;
  readonly sizes: string;
  readonly preload?: boolean;
  readonly frame?: ReactNode;
  readonly slot?: string;
}) {
  return (
    <div data-slot={slot} className="overflow-hidden rounded-xl border border-border bg-card">
      {frame}
      <div className="relative aspect-[16/10]">
        {imageDark === null ? (
          <MediaImage
            image={image}
            sizes={sizes}
            quality="high"
            preload={preload}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <>
            <MediaImage
              image={image}
              sizes={sizes}
              quality="high"
              preload={preload}
              className={LIGHT}
            />
            <MediaImage
              image={imageDark}
              sizes={sizes}
              quality="high"
              className={DARK}
              fallback={<MediaImage image={image} sizes={sizes} quality="high" className={DARK} />}
            />
          </>
        )}
      </div>
    </div>
  );
}
