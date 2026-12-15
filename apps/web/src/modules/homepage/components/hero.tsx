import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@sebela/ui/components/button";
import { cn } from "@sebela/ui/lib/utils";

import { chatQuestionMaxLength } from "@sebela/contracts";

import { HeroChatEntry } from "../../chat-entry";
import type { HomepageProfile } from "../../profile";
import { routes } from "../../_shared";
import { AssistantEvidence } from "./assistant-evidence";
import { InlineMarkdown } from "./markdown";
import { Portrait } from "./portrait";

/**
 * The opening of the homepage: who the person is (name, headline and short bio from the API), the
 * photo, the chat entry (a question goes to the Ask page) with the assistant's evaluation evidence
 * under it when the content has some, and the two calls to action — clients to services,
 * employers to experience.
 */
export function Hero({ profile }: { readonly profile: HomepageProfile }) {
  return (
    <section
      aria-labelledby="hero-heading"
      className="grid gap-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-12 lg:gap-16"
    >
      <div className="md:order-last">
        <Portrait photo={profile.photo} name={profile.name} />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <h1 id="hero-heading" className="flex flex-col gap-3 break-words">
          <span className="type-label">{profile.name}</span>
          <span className="type-display">{profile.headline}</span>
        </h1>
        <div className="type-lead [&_p+p]:mt-4">
          <InlineMarkdown>{profile.shortBio}</InlineMarkdown>
        </div>
        {/* The evidence sits under the chat entry, within its width, 20 px below the suggestions. */}
        <div className="flex flex-col">
          <HeroChatEntry name={profile.name} maxLength={chatQuestionMaxLength} />
          {profile.assistantEvidence === null ? null : (
            <AssistantEvidence evidence={profile.assistantEvidence} />
          )}
        </div>
        {/* The pages are rendered on request; prefetching them on every homepage view would read
            all their content at once (see TextLink). */}
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-6">
          <Link
            href={routes.services}
            prefetch={false}
            className={cn(buttonVariants({ size: "lg" }))}
          >
            Work with me
          </Link>
          <Link
            href={routes.experience}
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline focus-visible:underline"
          >
            View my experience
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
