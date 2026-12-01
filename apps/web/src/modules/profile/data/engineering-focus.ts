import type { Topic } from "@sebela/api-client";

/**
 * The topics marked for the engineering focus, in the API's order (by position, then slug). The
 * other topics stay on the records that name them and on the roadmap.
 */
export function engineeringFocusOf(topics: readonly Topic[]): readonly Topic[] {
  return topics.filter((topic) => topic.group === "engineering_focus");
}
