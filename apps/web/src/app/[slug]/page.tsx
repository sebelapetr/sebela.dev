import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ContentPageTemplate } from "../../modules/pages";
import { getContentPage } from "../../modules/profile";
import { contentPageMetadata } from "../../modules/seo";

/** Content cannot be read now; `error.tsx` shows it, never an empty page. */
class ContentUnavailableError extends Error {
  constructor() {
    super("The content page could not be read from the API.");
    this.name = "ContentUnavailableError";
  }
}

interface ContentPageProps {
  readonly params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ContentPageProps): Promise<Metadata> {
  const result = await getContentPage((await params).slug);
  // A missing or unreadable page gets the not-found or unavailable state's own metadata.
  return result.status === "ready" ? contentPageMetadata(result.page) : {};
}

// The website's own routes are static segments and keep precedence over this one.
export default async function ContentPage({ params }: ContentPageProps) {
  // Rendered on every request from the content cache (`modules/profile`), never at build time.
  await connection();
  const result = await getContentPage((await params).slug);
  if (result.status === "missing") notFound();
  if (result.status === "unavailable") throw new ContentUnavailableError();
  return <ContentPageTemplate page={result.page} />;
}
