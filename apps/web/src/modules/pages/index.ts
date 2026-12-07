// The pages module: the content pages at `/<slug>` (the title as the only h1, the Prague calendar
// day of the last change and the body's safe Markdown subset) and the site footer of the
// server-rendered pages with a row per content page marked for the footer. The pages are read
// through the profile module from the API's public routes. Server-only.
import "server-only";

export { SiteFooter } from "./components/site-footer";
export { ContentPageTemplate } from "./templates/content-page";
