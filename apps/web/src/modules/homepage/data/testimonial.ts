import type { ImageMedia, SelectedTestimonial } from "../../profile";

import { testimonialQuote, type TestimonialQuote } from "../../_shared";

/** The testimonial the homepage shows between Experience and Services. */
export interface HomepageTestimonial {
  readonly slug: string;
  readonly quote: TestimonialQuote;
  readonly authorName: string;
  readonly authorRole: string;
  /** Null without a photo or when it cannot be shown. */
  readonly authorPhoto: ImageMedia | null;
  /** The year the collaboration started, from the testimonial's experience, for example `2021`. */
  readonly clientSince: string;
}

/** Maps the selected testimonial to what the homepage shows; null leaves the block out. */
export function toHomepageTestimonial(
  selected: SelectedTestimonial | null,
): HomepageTestimonial | null {
  if (selected === null) return null;
  const { testimonial, experienceStartedOn, authorPhoto } = selected;
  return {
    slug: testimonial.slug,
    quote: testimonialQuote(testimonial),
    authorName: testimonial.authorName,
    authorRole: testimonial.authorRole,
    authorPhoto,
    clientSince: experienceStartedOn.slice(0, 4),
  };
}
