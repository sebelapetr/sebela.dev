import { TestimonialFigure } from "../../_shared";
import type { HomepageTestimonial } from "../data/testimonial";

/**
 * The selected testimonial between Experience and Services: no heading, only the figure, so the
 * section is named for assistive technology by `aria-label`.
 */
export function Testimonial({ testimonial }: { readonly testimonial: HomepageTestimonial }) {
  return (
    <section aria-label="Testimonial">
      <TestimonialFigure
        variant="feature"
        testimonial={testimonial}
        clientSince={testimonial.clientSince}
      />
    </section>
  );
}
