import type { Metadata } from "next";
import { connection } from "next/server";

import { CvPdfUnavailableTemplate } from "../../../../modules/content-states";
import { getFooterPages } from "../../../../modules/profile";

export const metadata: Metadata = {
  title: "CV PDF unavailable",
  robots: { index: false },
};

export default async function CvPdfUnavailablePage() {
  // Rendered per request, never at build time: the footer's content page rows come from the API.
  await connection();
  return <CvPdfUnavailableTemplate footerPages={await getFooterPages()} />;
}
