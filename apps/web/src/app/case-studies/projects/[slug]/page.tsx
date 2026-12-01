import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { caseStudyPageFacts, CaseStudyTemplate } from "../../../../modules/case-study";
import { getCaseStudy } from "../../../../modules/profile";
import { CaseStudyStructuredData, caseStudyPageMetadata } from "../../../../modules/seo";

/** Content cannot be read now; `error.tsx` shows it, never a page without its case study. */
class ContentUnavailableError extends Error {
  constructor() {
    super("The case study could not be read from the API.");
    this.name = "ContentUnavailableError";
  }
}

interface ProjectCaseStudyPageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

/** A project's case study; one that does not exist, or has no case study, is not found. */
async function readContent(params: ProjectCaseStudyPageProps["params"]) {
  // Rendered on every request (`modules/profile`), never at build time.
  await connection();
  const { slug } = await params;
  const result = await getCaseStudy("project", slug);
  if (result.status === "missing") notFound();
  if (result.status === "unavailable") throw new ContentUnavailableError();
  return result.content;
}

export async function generateMetadata({ params }: ProjectCaseStudyPageProps): Promise<Metadata> {
  return caseStudyPageMetadata(caseStudyPageFacts(await readContent(params)));
}

export default async function ProjectCaseStudyPage({ params }: ProjectCaseStudyPageProps) {
  const content = await readContent(params);
  return (
    <>
      <CaseStudyStructuredData facts={caseStudyPageFacts(content)} />
      <CaseStudyTemplate content={content} />
    </>
  );
}
