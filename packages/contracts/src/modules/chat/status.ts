/**
 * Live status of an answer (#465): the AI service reports each stage of a claimed answer under the
 * operation's grant, and the API stores it, stamps its time and passes it to the visitor's stream
 * as a `status` event (`stream.ts`).
 *
 * - A report carries the grant, an enumerated code, for `reading` only a read tool's name from the
 *   agent's fixed registry, and optionally on any code the answer's language (`en` or `cs`) once
 *   the agent has selected it; the first status that names one decides it. It is strict: no text,
 *   thinking, tool arguments or results, classifier reasons, prompt or guard details can be
 *   added, and the API sets the time itself.
 * - The API records a status only while the answer runs, before `done`, and at most
 *   `chatStatusMaxPerAttempt` of them; `recorded: false` tells the AI service to carry on without
 *   it. A status never changes the answer, its deadline or its cost.
 */
import { z } from "zod";

import { chatGrantMaxLength } from "./conversation.js";
import { chatStatusFields, chatStatusToolFits } from "./stream.js";

/** The AI service's report of one stage of a claimed answer. */
export const ChatStatusReportSchema = z
  .strictObject({ grant: z.string().min(1).max(chatGrantMaxLength), ...chatStatusFields })
  .refine(chatStatusToolFits, "A `reading` status names its tool; no other status names one.")
  .meta({ id: "ChatStatusReport" });

export type ChatStatusReport = z.infer<typeof ChatStatusReportSchema>;

/** Whether the API recorded the status; a status it did not record is simply not shown. */
export const ChatStatusReportedSchema = z
  .strictObject({ recorded: z.boolean() })
  .meta({ id: "ChatStatusReported" });

export type ChatStatusReported = z.infer<typeof ChatStatusReportedSchema>;
