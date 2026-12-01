import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * The teaser's link to a case study's own page, "Read the case study →", named with the work it
 * explains ("Read the case study: <name>") so a list of such links stays distinguishable. A plain
 * link: it works without JavaScript.
 */
export function CaseStudyLink({ href, name }: { readonly href: string; readonly name: string }) {
  return (
    <p>
      <Link
        href={href}
        prefetch={false}
        aria-label={`Read the case study: ${name}`}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline focus-visible:underline"
      >
        Read the case study
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </p>
  );
}
