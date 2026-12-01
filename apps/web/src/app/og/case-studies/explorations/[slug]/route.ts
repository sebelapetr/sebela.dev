import { connection } from "next/server";

import { caseStudyPageFacts } from "../../../../../modules/case-study";
import { getCaseStudy } from "../../../../../modules/profile";
import { caseStudyOpenGraphImageResponse, notFoundResponse } from "../../../../../modules/seo";

/**
 * An exploration's case-study preview image; read on every request, never at build time. A case study
 * that does not exist has no image; one that cannot be read now gets the site's case-study card.
 */
export async function GET(
  _request: Request,
  { params }: { readonly params: Promise<{ readonly slug: string }> },
): Promise<Response> {
  await connection();
  const { slug } = await params;
  const result = await getCaseStudy("exploration", slug);
  if (result.status === "missing") return notFoundResponse();
  return caseStudyOpenGraphImageResponse(
    result.status === "ready" ? caseStudyPageFacts(result.content) : null,
  );
}
