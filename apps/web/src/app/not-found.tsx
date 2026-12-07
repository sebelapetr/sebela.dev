import { connection } from "next/server";

import { NotFoundTemplate } from "../modules/content-states";
import { getFooterPages } from "../modules/profile";

export default async function NotFound() {
  // Rendered per request, never at build time: the footer's content page rows come from the API,
  // and a page list that cannot be read gives none.
  await connection();
  return <NotFoundTemplate footerPages={await getFooterPages()} />;
}
