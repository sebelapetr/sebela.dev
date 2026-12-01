import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { analyticsEnabled } from "../../modules/analytics";
import { PrivacyTemplate } from "../../modules/privacy";
import { getPrivacy } from "../../modules/profile";

/** Content cannot be read now; `error.tsx` shows it, never a policy without its controller. */
class ContentUnavailableError extends Error {
  constructor() {
    super("Who is responsible for the privacy page could not be read from the API.");
    this.name = "ContentUnavailableError";
  }
}

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What personal data this website and its AI chat process, why, who receives it, how long it is kept and your rights.",
};

export default async function PrivacyPage() {
  // Rendered on every request from the content cache (`modules/profile`), never at build time.
  await connection();
  const result = await getPrivacy();
  if (result.status === "missing") notFound();
  if (result.status === "unavailable") throw new ContentUnavailableError();
  return <PrivacyTemplate content={result.content} analytics={analyticsEnabled()} />;
}
