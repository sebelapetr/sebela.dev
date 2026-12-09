import type { ReactNode } from "react";

import { Footer, type FooterPageLink, mainContentId, SiteHeader } from "../../_shared";

/**
 * The frame of a page that has no content to show: a short label, a heading, optional text, one
 * action, and the footer without a name (the profile could not be read) with the content pages
 * marked for it, when the caller could read them.
 */
export function StatePage({
  label,
  heading,
  children,
  action,
  footerPages = [],
}: {
  readonly label: string;
  readonly heading: string;
  readonly children?: ReactNode;
  readonly action: ReactNode;
  readonly footerPages?: readonly FooterPageLink[];
}) {
  return (
    <>
      <SiteHeader name={null} />
      <main
        id={mainContentId}
        className="layout-page flex flex-1 flex-col items-start justify-center gap-6 py-20"
      >
        <p className="type-label">{label}</p>
        <h1 className="type-title">{heading}</h1>
        {children}
        {action}
      </main>
      <Footer name={null} pages={footerPages} />
    </>
  );
}
