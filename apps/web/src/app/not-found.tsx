import { NotFoundTemplate } from "../modules/content-states";
import { getFooterPages } from "../modules/profile";

export default async function NotFound() {
  // The footer's content page rows; a page list that cannot be read gives none.
  return <NotFoundTemplate footerPages={await getFooterPages()} />;
}
