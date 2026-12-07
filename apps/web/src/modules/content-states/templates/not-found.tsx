import Link from "next/link";

import { buttonVariants } from "@sebela/ui/components/button";
import { cn } from "@sebela/ui/lib/utils";

import { routes, type FooterPageLink } from "../../_shared";
import { StatePage } from "../components/state-page";

/** Shown for an address without a page, and when no profile is published yet. */
export function NotFoundTemplate({
  footerPages = [],
}: {
  /** The footer's content page rows; none when they could not be read. */
  readonly footerPages?: readonly FooterPageLink[];
}) {
  return (
    <StatePage
      footerPages={footerPages}
      label="404"
      heading="This page does not exist yet."
      action={
        <Link href={routes.home} className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
          Back to the homepage
        </Link>
      }
    />
  );
}
