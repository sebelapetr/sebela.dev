import { ArrowUpRight } from "lucide-react";

import { CoverImage, mainContentId, ProseMarkdown, SiteHeader } from "../../_shared";
import { SiteFooter } from "../../pages";
import type { CaseStudyContent } from "../../profile";
import { BackLink } from "../components/back-link";
import { ContentBlocks } from "../components/blocks/content-blocks";
import { toCaseStudyPage } from "../data/case-study-page";

/** The cover spans the page frame: 960 px from `lg`, the screen's width below it. */
const COVER_SIZES = "(min-width: 1024px) 960px, 100vw";

const TEXT_LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-sm font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

/**
 * A case study's own page: the label, the work's name, its period and, for an exploration, its
 * stored status with what it means, so the account never reads as more than that status; the
 * person's role; the work's summary as the lead; the work's cover, when it has one; the blocks it
 * is composed of; the technologies and a project's outside links; and, above the title and after the content, the
 * way back to the page the visitor came from, by default the work's place on the experience page.
 * Nothing the case study lacks is invented.
 */
export function CaseStudyTemplate({ content }: { readonly content: CaseStudyContent }) {
  const page = toCaseStudyPage(content);
  return (
    <>
      <SiteHeader name={content.name} />
      <main id={mainContentId} className="layout-page flex flex-1 flex-col py-12 sm:py-20">
        <article className="flex flex-col gap-12">
          <header className="flex flex-col gap-6">
            <div className="-mt-3 -mb-3">
              <BackLink workHref={page.backHref} variant="top" />
            </div>
            <div className="flex flex-col gap-3">
              <p className="type-label">Case study</p>
              <h1 className="type-title text-balance wrap-anywhere">{page.name}</h1>
              <p className="type-label text-balance">{page.period}</p>
            </div>
            {page.status === null ? null : (
              <p
                data-slot="case-study-status"
                className="flex flex-wrap items-center gap-x-3 gap-y-1"
              >
                <span className="type-tag rounded-sm border border-border px-1.5">
                  {page.status.label}
                </span>
                <span className="type-label text-balance">{page.status.meaning}</span>
              </p>
            )}
            <dl>
              <div className="flex flex-col gap-1">
                <dt className="type-label">My role</dt>
                <dd className="max-w-prose text-pretty">{page.role}</dd>
              </div>
            </dl>
            <div className="type-lead text-pretty [&>*+*]:mt-3">
              <ProseMarkdown>{page.lead}</ProseMarkdown>
            </div>
          </header>
          {page.cover === null ? null : (
            <CoverImage
              slot="case-study-cover"
              image={page.cover.image}
              imageDark={page.cover.imageDark}
              sizes={COVER_SIZES}
              preload
            />
          )}
          <div
            data-slot="case-study-body"
            className="flex flex-col gap-4 text-base wrap-anywhere [&>:not([data-wide])]:max-w-prose"
          >
            <ContentBlocks blocks={page.blocks} />
          </div>
          {page.technologies.length === 0 && page.links.length === 0 ? null : (
            <footer className="flex flex-col gap-8 border-t border-border pt-8">
              {page.technologies.length === 0 ? null : (
                <section aria-labelledby="case-study-technologies" className="flex flex-col gap-3">
                  <h2 id="case-study-technologies" className="type-label">
                    Technologies
                  </h2>
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {page.technologies.map((technology) => (
                      <li key={technology.slug}>{technology.name}</li>
                    ))}
                  </ul>
                </section>
              )}
              {page.links.length === 0 ? null : (
                <section aria-labelledby="case-study-links" className="flex flex-col gap-1">
                  <h2 id="case-study-links" className="type-label">
                    Links
                  </h2>
                  <ul className="flex flex-wrap gap-x-6">
                    {page.links.map((link) => (
                      <li key={link.url}>
                        <a href={link.url} rel="noopener" className={TEXT_LINK}>
                          <span className="wrap-anywhere">{link.label}</span>
                          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </footer>
          )}
          <div>
            <BackLink workHref={page.backHref} variant="bottom" />
          </div>
        </article>
      </main>
      <SiteFooter name={content.name} />
    </>
  );
}
