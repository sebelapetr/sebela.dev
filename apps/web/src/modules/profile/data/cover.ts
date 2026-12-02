import type { ImageMedia } from "./image";

/**
 * A project's or exploration's cover as the site shows it: the image, and the variant the dark
 * theme shows instead, or null when the image works in both themes or its variant cannot be shown.
 */
export interface Cover {
  readonly image: ImageMedia;
  readonly imageDark: ImageMedia | null;
}

/**
 * The cover a record's `coverId` and `coverDarkId` name, from the images already read: null when
 * there is no cover or it cannot be shown. The dark variant is used only beside a usable cover and
 * carries the cover's alternative text, since it shows the same picture.
 */
export function coverFrom(
  images: ReadonlyMap<string, ImageMedia>,
  coverId: string | null,
  coverDarkId: string | null,
): Cover | null {
  const image = coverId === null ? undefined : images.get(coverId);
  if (image === undefined) return null;
  const dark = coverDarkId === null ? undefined : images.get(coverDarkId);
  return { image, imageDark: dark === undefined ? null : { ...dark, altText: image.altText } };
}
