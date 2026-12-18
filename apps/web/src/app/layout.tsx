import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { fontMono, fontSans } from "@sebela/ui/fonts";
import "@sebela/ui/globals.css";

import { themeScript } from "../modules/_shared";
import { Analytics } from "../modules/analytics";
import { ardHeadLinks } from "../modules/ard";
import { indexingPageMetadata } from "../modules/indexing";
import { LlmsTxtLink, siteIconLinks } from "../modules/seo";
import { WebMcpOriginTrial, WebMcpTools } from "../modules/webmcp";

// Page titles and descriptions come from the API on each page; this is only the fallback. While
// `WEB_INDEXING` is not on, every page also asks not to be indexed (read per request). Every page
// names the site icon and the web app manifest; its head also links llms.txt and the ARD manifest.
export function generateMetadata(): Metadata {
  return {
    title: "sebela.dev",
    icons: siteIconLinks,
    manifest: "/manifest.webmanifest",
    ...indexingPageMetadata(),
  };
}

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    // The theme script marks <html> with a stored choice before the first paint, so React must not
    // treat that attribute as a mismatch (docs/design.md, Themes).
    <html
      lang="en"
      className={`${fontSans.variable} ${fontMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <LlmsTxtLink />
        {ardHeadLinks.map((link) => (
          <link key={link.rel} {...link} />
        ))}
      </head>
      <body className="flex min-h-dvh flex-col">
        {children}
        {/* Optional analytics, read per request and streamed after the page: never in its way. */}
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
        {/* Read-only tools for an AI agent, only in a browser with WebMCP, and the optional
            origin-trial token that enables WebMCP in Chrome (hoisted into the head by React). */}
        <Suspense fallback={null}>
          <WebMcpOriginTrial />
        </Suspense>
        <WebMcpTools />
      </body>
    </html>
  );
}
