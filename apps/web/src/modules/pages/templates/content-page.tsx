import { mainContentId, SiteHeader } from "../../_shared";
import type { ContentPage } from "../../profile";
import { PageMarkdown } from "../components/page-markdown";
import { SiteFooter } from "../components/site-footer";
import { lastUpdated } from "../data/last-updated";

/**
 * A content page at `/<slug>`: its title as the page's only h1, "Last updated" with the Prague
 * calendar day of its last change, and its Markdown body within the reading width of the site's
 * text pages. It rests on the page alone, never on a published profile, so the header and the
 * copyright line show no name.
 */
export function ContentPageTemplate({ page }: { readonly page: ContentPage }) {
  const updated = lastUpdated(page.updatedAt);
  return (
    <>
      <SiteHeader name={null} />
      <main id={mainContentId} className="layout-page flex flex-1 flex-col py-12 sm:py-20">
        <article className="flex max-w-3xl flex-col gap-12">
          <header className="flex flex-col gap-6">
            <h1 className="type-title wrap-anywhere">{page.title}</h1>
            <p className="text-sm text-muted-foreground">
              Last updated <time dateTime={updated.dateTime}>{updated.text}</time>
            </p>
          </header>
          <div className="flex max-w-prose flex-col gap-6 text-base leading-7 text-pretty text-muted-foreground">
            <PageMarkdown>{page.body}</PageMarkdown>
          </div>
        </article>
      </main>
      <SiteFooter name={null} />
    </>
  );
}
