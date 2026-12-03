import { MediaImage, type MediaImageSource } from "./media-image";

/**
 * The logo's box per place: its height (from `sm` too, where it grows), its width cap, contained
 * and aligned to the start of the line. `fits` gives the rendered width's limits for `sizes`.
 */
const SIZES = {
  /** An organization on the timeline: 24 px tall on mobile, 32 px from `sm`. */
  organization: {
    box: "h-6 w-auto max-w-32 object-contain object-left sm:h-8 sm:max-w-40",
    mobile: { height: 24, maxWidth: 128 },
    fromSm: { height: 32, maxWidth: 160 },
    loading: "lazy",
  },
  /** An education record on `/experience`: 20 px tall on mobile, 24 px from `sm`. */
  education: {
    box: "h-5 w-auto max-w-28 object-contain object-left sm:h-6 sm:max-w-32",
    mobile: { height: 20, maxWidth: 112 },
    fromSm: { height: 24, maxWidth: 128 },
    loading: "lazy",
  },
  /** A row of the CV, on screen and in print: 16 px tall at every width, loaded eagerly. */
  cv: {
    box: "h-4 w-auto max-w-20 object-contain object-right",
    mobile: { height: 16, maxWidth: 80 },
    fromSm: { height: 16, maxWidth: 80 },
    loading: "eager",
  },
} as const;

export type EntityLogoSize = keyof typeof SIZES;

/**
 * The one logo of an organization or an education record, at its own aspect ratio in the box of
 * its place (`size`). Callers render it only when there is a logo; without one, or when its file
 * cannot be loaded, nothing takes its place. `slot` names it for tests (`<slot>` and
 * `<slot>-dark`). A `decorative` logo stands next to the name it shows and is not announced
 * (`alt=""`); otherwise it is announced with the media's alt text.
 *
 * With a dark-theme variant, both are rendered and CSS shows the one for the theme in effect (the
 * system preference, or the visitor's explicit `data-theme` choice, set before the first paint), so
 * the wrong variant never flashes. Print always shows the logo itself. The hidden one is
 * `display: none`: it is neither announced nor fetched while lazy. The variant fills the logo's own
 * box (its aspect ratio, contained), so switching the theme moves nothing; when its file cannot be
 * loaded the logo shows in the dark theme too. Timeline and education logos load lazily; CV logos
 * load eagerly, so a print of the CV never misses one below the fold.
 */
export function EntityLogo({
  logo: given,
  logoDark: givenDark = null,
  size,
  slot,
  decorative = false,
}: {
  readonly logo: MediaImageSource;
  readonly logoDark?: MediaImageSource | null;
  readonly size: EntityLogoSize;
  readonly slot: string;
  readonly decorative?: boolean;
}) {
  const logo = decorative ? { ...given, altText: "" } : given;
  const logoDark = givenDark === null ? null : { ...givenDark, altText: logo.altText };
  const { box, mobile, fromSm, loading } = SIZES[size];
  // The width it renders at, from its own aspect ratio, so no wider source is fetched than needed.
  const width = ({ height, maxWidth }: { height: number; maxWidth: number }) =>
    String(Math.min(maxWidth, Math.ceil((height * logo.width) / logo.height)));
  const sizes =
    mobile === fromSm
      ? `${width(mobile)}px`
      : `(min-width: 640px) ${width(fromSm)}px, ${width(mobile)}px`;
  if (logoDark === null) {
    return <MediaImage image={logo} sizes={sizes} loading={loading} slot={slot} className={box} />;
  }
  const darkSlot = `${slot}-dark`;
  const inDarkTheme = `hidden dark:block print:hidden ${box}`;
  return (
    <>
      <MediaImage
        image={logo}
        sizes={sizes}
        loading={loading}
        slot={slot}
        className={`dark:hidden print:block ${box}`}
      />
      <MediaImage
        image={logoDark}
        sizes={sizes}
        loading={loading}
        slot={darkSlot}
        className={inDarkTheme}
        style={{ aspectRatio: `${String(logo.width)} / ${String(logo.height)}` }}
        fallback={
          <MediaImage
            image={logo}
            sizes={sizes}
            loading={loading}
            slot={darkSlot}
            className={inDarkTheme}
          />
        }
      />
    </>
  );
}
