/**
 * How many columns a gallery's grid has from `md`: three for 3 or for 6 and more thumbnails, which
 * then fill their rows best; two otherwise.
 */
export function galleryColumns(count: number): 2 | 3 {
  return count === 3 || count >= 6 ? 3 : 2;
}

/** The image `delta` steps from `index` among `count`, wrapping around at both ends. */
export function galleryStep(index: number, delta: -1 | 1, count: number): number {
  return (index + delta + count) % count;
}
