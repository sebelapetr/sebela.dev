/** A logo and its variant for the dark theme, as an organization or an education record has them. */
export interface ThemeLogos<Image> {
  /** The logo; null without one or when it cannot be shown. */
  readonly logo: Image | null;
  /**
   * The logo's variant for the dark theme; null when there is no logo, no variant, or the variant
   * cannot be shown, so the one logo shows in both themes.
   */
  readonly logoDark: Image | null;
}

/**
 * A record's logo and its dark-theme variant from the images that can be shown, by media id. The
 * variant belongs to the logo: without a logo that can be shown there is no variant either, and
 * nothing is shown in either theme. The variant is announced with the logo's own alt text, so the
 * record is named the same in both themes.
 */
export function themeLogos<Image extends { readonly altText: string }>(
  ids: { readonly logoId: string | null; readonly logoDarkId: string | null },
  images: ReadonlyMap<string, Image>,
): ThemeLogos<Image> {
  const logo = ids.logoId === null ? null : (images.get(ids.logoId) ?? null);
  const variant = logo === null || ids.logoDarkId === null ? undefined : images.get(ids.logoDarkId);
  const logoDark =
    logo === null || variant === undefined ? null : { ...variant, altText: logo.altText };
  return { logo, logoDark };
}
