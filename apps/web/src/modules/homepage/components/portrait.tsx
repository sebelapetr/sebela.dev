import { MediaImage } from "../../_shared";
import type { HomepagePhoto } from "../../profile";

/** Up to two initials of a name, for the placeholder shown without a photo. */
function initials(name: string): string {
  return name
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase())
    .join("");
}

/**
 * The person's photo at its own aspect ratio and a fixed width per breakpoint; without a photo, or
 * when its file cannot be loaded, a neutral placeholder of the same shape with the person's
 * initials, hidden from assistive technology because the name is next to it. The photo is the
 * page's largest image, so it is served at the high quality: at the standard one a face shows
 * visible blocking.
 */
export function Portrait({
  photo,
  name,
}: {
  readonly photo: HomepagePhoto | null;
  readonly name: string;
}) {
  const frame = "w-44 sm:w-56 md:w-64 lg:w-96";
  const fallback = (
    <div
      aria-hidden="true"
      data-testid="portrait-fallback"
      className={`${frame} flex aspect-[4/5] items-center justify-center rounded-xl bg-muted font-mono text-3xl text-muted-foreground`}
    >
      {initials(name)}
    </div>
  );
  if (photo === null) return fallback;
  return (
    <MediaImage
      image={photo}
      preload
      sizes="(min-width: 1024px) 24rem, (min-width: 768px) 16rem, (min-width: 640px) 14rem, 11rem"
      quality="high"
      className={`${frame} h-auto rounded-xl bg-muted object-cover`}
      fallback={fallback}
    />
  );
}
