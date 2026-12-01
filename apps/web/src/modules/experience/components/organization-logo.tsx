import { MediaImage } from "../../_shared";
import type { ImageMedia } from "../../profile";

/** The logo's box: its own height on mobile and from `sm`, its width capped, left aligned. */
const BOX = "h-6 w-auto max-w-32 object-contain object-left sm:h-8 sm:max-w-40";

/**
 * An organization's logo at its own aspect ratio: 24 px tall on mobile and 32 px from `sm`, at
 * most 128 / 160 px wide, aligned to the start of the line. Callers render it only when there is
 * a logo; without one, or when its file cannot be loaded, nothing takes its place.
 *
 * With a dark-theme variant, both are rendered and CSS shows the one for the theme in effect (the
 * system preference, or the visitor's explicit `data-theme` choice, set before the first paint), so
 * the wrong variant never flashes. Print always shows the logo itself. The hidden one is
 * `display: none`: it is neither announced nor fetched (both load lazily). The variant fills the
 * logo's own box (its aspect ratio, contained), so switching the theme moves nothing; when its file
 * cannot be loaded the logo shows in the dark theme too.
 */
export function OrganizationLogo({
  logo,
  logoDark = null,
}: {
  readonly logo: ImageMedia;
  readonly logoDark?: ImageMedia | null;
}) {
  // The width it renders at, from its own aspect ratio, so no wider source is fetched than needed.
  const width = (height: number, max: number) =>
    Math.min(max, Math.ceil((height * logo.width) / logo.height));
  const sizes = `(min-width: 640px) ${String(width(32, 160))}px, ${String(width(24, 128))}px`;
  if (logoDark === null) {
    return <MediaImage image={logo} sizes={sizes} slot="organization-logo" className={BOX} />;
  }
  const inDarkTheme = `hidden dark:block print:hidden ${BOX}`;
  return (
    <>
      <MediaImage
        image={logo}
        sizes={sizes}
        slot="organization-logo"
        className={`dark:hidden print:block ${BOX}`}
      />
      <MediaImage
        image={logoDark}
        sizes={sizes}
        slot="organization-logo-dark"
        className={inDarkTheme}
        style={{ aspectRatio: `${String(logo.width)} / ${String(logo.height)}` }}
        fallback={
          <MediaImage
            image={logo}
            sizes={sizes}
            slot="organization-logo-dark"
            className={inDarkTheme}
          />
        }
      />
    </>
  );
}
