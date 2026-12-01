import type { Topic } from "@sebela/api-client";

/**
 * The engineering focus section: the engineering problems the person works on, as the topics
 * marked for it in their stored order, in plain text like the AI engineering focus group. The
 * caller leaves the section out when no topic is marked.
 */
export function EngineeringFocus({ topics }: { readonly topics: readonly Topic[] }) {
  return (
    <section aria-labelledby="engineering-focus-heading" className="flex max-w-3xl flex-col gap-10">
      <div className="flex flex-col gap-3">
        <h2 id="engineering-focus-heading" className="type-heading">
          Engineering focus
        </h2>
        <p className="max-w-prose text-pretty text-muted-foreground">
          The engineering problems behind the work, whatever the tools of the day.
        </p>
      </div>
      <ul aria-label="Engineering focus topics" className="flex flex-wrap gap-x-4 gap-y-1">
        {topics.map((topic) => (
          <li key={topic.slug} className="font-medium">
            {topic.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
