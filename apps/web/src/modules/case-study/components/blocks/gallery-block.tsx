import type { CaseStudyGalleryBlock } from "../../../profile";
import { BlockFrame, blockName } from "./block-frame";
import { GalleryViewer } from "./gallery-viewer";

/**
 * A gallery: two to eight screenshots as a compact grid of 16:10 thumbnails across the article's
 * width, each opening large in a dialog. Its name (the heading, else "Gallery") names the dialog.
 */
export function GalleryBlock({ props }: { readonly props: CaseStudyGalleryBlock["props"] }) {
  return (
    <BlockFrame common={props} wide slot="case-study-gallery-block">
      <GalleryViewer
        items={props.items}
        layout={props.layout}
        name={blockName(props, undefined, "Gallery")}
      />
    </BlockFrame>
  );
}
