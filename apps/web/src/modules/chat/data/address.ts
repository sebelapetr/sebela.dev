// Reading back the Ask page's address of a question the hero hands off: `/ask?c=<id>`, where the
// identifier is random, names only the question left in this tab, and never names or opens a
// conversation (the API resolves the visitor's conversation from its cookie). The question is never
// part of it. The hero builds the address with `handOffHref` (`stores/hand-off.ts`), which needs no
// schema library, so the homepage does not load one.
import { z } from "zod";

const HandOffIdSchema = z.uuid();

/** The hand-off an address's `c` parameter names; null when it names none. */
export function handOffIdFromParam(param: string | null): string | null {
  if (param === null) return null;
  const id = param.toLowerCase();
  return HandOffIdSchema.safeParse(id).success ? id : null;
}
