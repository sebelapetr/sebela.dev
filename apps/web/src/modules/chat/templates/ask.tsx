import Link from "next/link";
import { Suspense } from "react";

import { Footer, type FooterPageLink, mainContentId, routes, SiteHeader } from "../../_shared";
import type { AskContent } from "../../profile";
import { ChatView } from "../components/chat-view";

/**
 * The Ask page: the site header, the chat about the person (the visitor's own conversation, which
 * the API resolves from its cookie), a note below it that an AI assistant answers from the public
 * profile and stores the messages, then 44 px links to the privacy page and the MCP page, and the
 * footer. The chat
 * lives in the browser and the server renders it empty; `siteKey` is the public key of the person
 * check a new question needs, null when the website has none, and `available` says whether the
 * website has the chat at all; `footerPages` are the footer's content page rows.
 */
export function AskTemplate({
  content,
  available,
  siteKey,
  footerPages,
}: {
  readonly content: AskContent;
  readonly available: boolean;
  readonly siteKey: string | null;
  readonly footerPages: readonly FooterPageLink[];
}) {
  const { name } = content;
  return (
    <>
      <SiteHeader name={name} />
      <main id={mainContentId} className="layout-page flex flex-1 flex-col pt-5 sm:pt-20">
        <Suspense>
          <ChatView name={name} available={available} siteKey={siteKey} />
        </Suspense>
        {/* In the page's flow below the sticky composer, so it shows once the chat is scrolled to its end. */}
        <div className="mx-auto flex w-full max-w-2xl flex-col items-start text-sm text-pretty text-muted-foreground">
          <p>
            An AI assistant answers from {name}&apos;s public profile; answers may be incomplete or
            wrong. Your messages are stored with your conversation and sent to an AI provider, so
            please don&apos;t enter sensitive or other people&apos;s personal data.
          </p>
          <Link
            href={routes.privacy}
            prefetch={false}
            className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4 hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            How the chat handles your data
          </Link>
          <Link
            href={routes.mcp}
            prefetch={false}
            className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4 hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Connect your own AI client over MCP
          </Link>
        </div>
      </main>
      <Footer name={name} pages={footerPages} />
    </>
  );
}
