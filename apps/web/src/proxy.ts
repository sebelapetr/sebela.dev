import { NextResponse, type NextRequest } from "next/server";

import { indexingResponseHeaders } from "./modules/indexing";

/**
 * Runs before every page, route and asset the website answers (except Next's built files) and adds
 * the indexing decision's response headers: `X-Robots-Tag` on everything unless `WEB_INDEXING` is on,
 * and then on the addresses not meant for search. The request itself passes through unchanged.
 */
export function proxy(request: NextRequest): NextResponse {
  const response = NextResponse.next();
  for (const [name, value] of Object.entries(indexingResponseHeaders(request.nextUrl.pathname))) {
    response.headers.set(name, value);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
