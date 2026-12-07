import type { Metadata } from "next";

import { CvPdfUnavailableTemplate } from "../../../../modules/content-states";
import { getFooterPages } from "../../../../modules/profile";

export const metadata: Metadata = {
  title: "CV PDF unavailable",
  robots: { index: false },
};

export default async function CvPdfUnavailablePage() {
  return <CvPdfUnavailableTemplate footerPages={await getFooterPages()} />;
}
