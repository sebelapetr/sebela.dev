import { MediaImage } from "../../../_shared";
import type { CaseStudyFigureBlock } from "../../../profile";
import { BlockFrame } from "./block-frame";

/**
 * The figure is wide: its image is shown at its own size up to the page frame's 960 px and narrows
 * with the screen; it is never enlarged, so a small image does not blur. It is served at the high
 * quality, like a cover. The caption keeps the reading measure.
 */
const SIZES = "(min-width: 1024px) 960px, 100vw";
const IMAGE_BOX = "h-auto max-w-full self-start rounded-md border border-border";
const IN_LIGHT_THEME = `dark:hidden print:block ${IMAGE_BOX}`;
const IN_DARK_THEME = `hidden dark:block print:hidden ${IMAGE_BOX}`;

/**
 * A figure: its image with the figure's own alternative text (the media's is not used), a dark
 * variant shown instead in the dark theme (and the light image in its place when the variant
 * cannot load), and the visible caption. Print always shows the light image.
 */
export function FigureBlock({ props }: { readonly props: CaseStudyFigureBlock["props"] }) {
  const image = { ...props.image, altText: props.alt };
  const imageDark = props.imageDark === null ? null : { ...props.imageDark, altText: props.alt };
  return (
    <BlockFrame common={props} wide flow slot="case-study-figure-block">
      <figure data-wide="" className="flex flex-col gap-2">
        {imageDark === null ? (
          <MediaImage
            image={image}
            sizes={SIZES}
            quality="high"
            slot="case-study-figure"
            className={IMAGE_BOX}
          />
        ) : (
          <>
            <MediaImage
              image={image}
              sizes={SIZES}
              quality="high"
              slot="case-study-figure"
              className={IN_LIGHT_THEME}
            />
            <MediaImage
              image={imageDark}
              sizes={SIZES}
              quality="high"
              slot="case-study-figure-dark"
              className={IN_DARK_THEME}
              fallback={
                <MediaImage
                  image={image}
                  sizes={SIZES}
                  quality="high"
                  slot="case-study-figure-dark"
                  className={IN_DARK_THEME}
                />
              }
            />
          </>
        )}
        <figcaption className="max-w-prose text-sm text-pretty text-muted-foreground">
          {props.caption}
        </figcaption>
      </figure>
    </BlockFrame>
  );
}
