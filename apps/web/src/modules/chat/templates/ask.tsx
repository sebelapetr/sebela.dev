import Link from "next/link";
import { Suspense } from "react";

import { Footer, mainContentId, routes, SiteHeader } from "../../_shared";
import type { AskContent } from "../../profile";
import { ChatView } from "../components/chat-view";

/**
 * The Ask page: the site header, the chat about the person (the visitor's own conversation, which
 * the API resolves from its cookie), a note below it that an AI assistant answers from the public profile and
 * stores the messages, with a link to the privacy page,
 * and the footer. The chat lives in the browser and the server renders it empty; `siteKey` is the
 * public key of the person check a new question needs, null when the website has none, and
 * `available` says whether the website has the chat at all.
 */
export function AskTemplate({
  content,
  available,
  siteKey,
}: {
  readonly content: AskContent;
  readonly available: boolean;
  readonly siteKey: string | null;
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
        <p className="mx-auto w-full max-w-2xl text-sm text-pretty text-muted-foreground">
          An AI assistant answers from {name}&apos;s public profile; answers may be incomplete or
          wrong. Your messages are stored with your conversation and sent to an AI provider, so
          please don&apos;t enter sensitive or other people&apos;s personal data.{" "}
          <Link
            href={routes.privacy}
            prefetch={false}
            className="text-foreground underline underline-offset-4 hover:text-muted-foreground"
          >
            How the chat handles your data
          </Link>
        </p>
      </main>
      <Footer name={name} />
    </>
  );
}
