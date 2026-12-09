import { Footer } from "../../_shared";
import { getFooterPages } from "../../profile";

/**
 * The site footer of a server-rendered page, with a row for each content page marked for the
 * footer. A page list that cannot be read gives no rows, never a broken page.
 */
export async function SiteFooter({ name }: { readonly name: string | null }) {
  const pages = await getFooterPages();
  return <Footer name={name} pages={pages} />;
}
