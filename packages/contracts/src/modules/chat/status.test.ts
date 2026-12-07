import { describe, expect, it } from "vitest";

import {
  ChatStatusReportSchema,
  ChatStatusReportedSchema,
  ChatStreamEventSchema,
  advanceChatAttempt,
  chatAnswerLanguages,
  chatReadToolNames,
  chatReplayEvents,
  chatStatusCodes,
  chatStatusMaxPerAttempt,
  readChatStreamEvent,
  startChatAttempt,
  validateChatStream,
  type ChatAssistantMessage,
  type ChatStatus,
  type ChatStreamEvent,
} from "./index.js";

// Fictional identifiers only.
const requestId = "5f1d2a33-1c4b-4b8e-8d3f-2b9e6a7c4d21";
const messageId = "c2e4f6a8-0b1d-4c3e-9f5a-7b9d1f3e5a70";
const ids = { requestId, messageId };
const at = "2026-12-07T10:00:00.000Z";

const start = { ...ids, eventId: 0, type: "start" } as const;
const status = (eventId: number, code: ChatStatus["code"], tool?: ChatStatus["tool"]) =>
  ({
    ...ids,
    eventId,
    type: "status",
    code,
    ...(tool === undefined ? {} : { tool }),
    at,
  }) as ChatStreamEvent;
const delta = (eventId: number, text: string) =>
  ({ ...ids, eventId, type: "text_delta", text }) as const;
const complete = (eventId: number) =>
  ({ ...ids, eventId, type: "complete", outcome: "answered" }) as const;

/** Fields a status must never carry: model text, thinking, tool input or output, guard detail. */
const forbiddenFields = {
  text: "Casey led the platform team.",
  thinking: "The visitor wants the experience.",
  arguments: { slug: "harbor-logistics" },
  input: { slug: "harbor-logistics" },
  result: { title: "Platform engineer" },
  output: "Platform engineer at Harbor Logistics",
  reason: "prompt_injection",
  prompt: "You are the assistant of Casey Morrow.",
  detail: "The guard refused a claim.",
  message: "Reading the experience.",
  label: "Reading records",
};

describe("the status event", () => {
  it("names the stages of an answer, compaction and a retry", () => {
    expect(chatStatusCodes).toEqual([
      "received",
      "checking",
      "thinking",
      "reading",
      "verifying",
      "compacting",
      "retrying",
      "done",
    ]);
  });

  it("names exactly the agent's fixed read tools", () => {
    expect(chatReadToolNames).toEqual([
      "get_profile",
      "get_contact",
      "list_experiences",
      "list_projects",
      "get_project",
      "list_services",
      "list_explorations",
      "get_exploration",
      "list_education",
      "list_current_focus",
      "get_roadmap",
      "get_roadmap_area",
      "get_learning_diary",
      "get_learning_statistics",
      "list_books",
      "list_events",
    ]);
  });

  it.each(chatStatusCodes.filter((code) => code !== "reading"))(
    "accepts %s with only its code and time",
    (code) => {
      expect(ChatStreamEventSchema.safeParse(status(1, code)).success).toBe(true);
    },
  );

  it.each(chatReadToolNames)("accepts reading with the tool %s", (tool) => {
    expect(ChatStreamEventSchema.safeParse(status(1, "reading", tool)).success).toBe(true);
  });

  it.each([
    ["an unknown code", { ...status(1, "thinking"), code: "planning" }],
    ["reading without its tool", status(1, "reading")],
    ["a tool on another code", { ...status(1, "thinking"), tool: "get_profile" }],
    ["a tool outside the registry", { ...status(1, "reading"), tool: "run_sql" }],
    ["no time", { ...ids, eventId: 1, type: "status", code: "thinking" }],
    ["a time without its offset", { ...status(1, "thinking"), at: "2026-12-07T10:00:00" }],
  ])("rejects %s", (_, raw) => {
    expect(ChatStreamEventSchema.safeParse(raw).success).toBe(false);
  });

  it.each(Object.entries(forbiddenFields))(
    "can never carry %s: the schema is strict",
    (field, value) => {
      for (const raw of [status(1, "thinking"), status(2, "reading", "get_project")]) {
        expect(ChatStreamEventSchema.safeParse({ ...raw, [field]: value }).success).toBe(false);
      }
    },
  );

  it("names the answer's languages", () => {
    expect(chatAnswerLanguages).toEqual(["en", "cs"]);
  });

  it.each(chatStatusCodes.filter((code) => code !== "reading"))(
    "accepts %s with the answer's language",
    (code) => {
      for (const language of chatAnswerLanguages) {
        expect(ChatStreamEventSchema.parse({ ...status(1, code), language })).toEqual({
          ...status(1, code),
          language,
        });
      }
    },
  );

  it("accepts reading with its tool and the answer's language", () => {
    const raw = { ...status(1, "reading", "get_project"), language: "cs" };
    expect(ChatStreamEventSchema.parse(raw)).toEqual(raw);
  });

  it.each([
    ["another language", "de"],
    ["an upper-case code", "EN"],
    ["a locale", "cs-CZ"],
    ["an empty language", ""],
    ["a null language", null],
    ["a language name", "Czech"],
  ])("rejects %s", (_, language) => {
    expect(ChatStreamEventSchema.safeParse({ ...status(1, "thinking"), language }).success).toBe(
      false,
    );
  });

  it("keeps the language among a status's own fields when it parses", () => {
    const parsed = ChatStreamEventSchema.parse({ ...status(3, "received"), language: "en" });
    expect(Object.keys(parsed).sort()).toEqual(
      ["at", "code", "eventId", "language", "messageId", "requestId", "type"].sort(),
    );
  });

  it("keeps nothing but the identifiers, code, tool and time when it parses", () => {
    const parsed = ChatStreamEventSchema.parse(status(3, "reading", "list_experiences"));
    expect(Object.keys(parsed).sort()).toEqual(
      ["at", "code", "eventId", "messageId", "requestId", "tool", "type"].sort(),
    );
  });
});

describe("readChatStreamEvent", () => {
  it("reads a valid event", () => {
    expect(readChatStreamEvent(status(1, "checking"))).toEqual({
      status: "event",
      event: status(1, "checking"),
    });
    expect(readChatStreamEvent(delta(2, "Hi"))).toEqual({ status: "event", event: delta(2, "Hi") });
  });

  it.each([
    ["an unknown code", { ...status(1, "thinking"), code: "planning" }],
    ["a status with text", { ...status(1, "thinking"), text: forbiddenFields.text }],
    ["a status with tool arguments", { ...status(1, "reading", "get_project"), arguments: {} }],
    ["a status without its time", { ...ids, eventId: 1, type: "status", code: "done" }],
    ["a status with an unknown language", { ...status(1, "received"), language: "de" }],
  ])("drops %s rather than failing the stream", (_, raw) => {
    expect(readChatStreamEvent(raw)).toEqual({ status: "dropped" });
  });

  it.each([
    ["a malformed delta", { ...delta(2, "x"), text: 7 }],
    ["an unknown type", { ...ids, eventId: 2, type: "thought", text: "x" }],
    ["no object", "status"],
    ["null", null],
  ])("reports %s as malformed", (_, raw) => {
    expect(readChatStreamEvent(raw)).toEqual({ status: "malformed" });
  });
});

describe("statuses in an attempt", () => {
  const advance = (events: readonly ChatStreamEvent[]) => {
    let attempt = startChatAttempt(requestId);
    const steps = [];
    for (const event of events) {
      const step = advanceChatAttempt(attempt, event);
      steps.push(step);
      if (step.status === "accepted") attempt = step.attempt;
    }
    return { attempt, steps };
  };

  it("accepts the stages between the start and the answer, a read per tool call", () => {
    const { steps, attempt } = advance([
      start,
      status(1, "received"),
      status(2, "checking"),
      status(3, "thinking"),
      status(4, "reading", "list_experiences"),
      status(5, "reading", "list_experiences"),
      status(6, "retrying"),
      status(7, "thinking"),
      status(8, "verifying"),
      status(9, "done"),
      delta(10, "Hi"),
      complete(11),
    ]);
    expect(steps.every((step) => step.status === "accepted")).toBe(true);
    expect(attempt.terminal).toEqual({ type: "complete", outcome: "answered" });
  });

  it.each<[string, readonly ChatStreamEvent[]]>([
    ["before the start", [status(0, "received")]],
    ["after a delta", [start, delta(1, "Hi"), status(2, "verifying")]],
    [
      "after a block",
      [
        start,
        {
          ...ids,
          eventId: 1,
          type: "block",
          block: { type: "ServiceCard", title: "Audit", summary: "A review.", href: "/services" },
        },
        status(2, "verifying"),
      ],
    ],
    [
      "after the sources",
      [
        start,
        {
          ...ids,
          eventId: 1,
          type: "sources",
          sources: [
            {
              record: { kind: "experience", id: "harbor-logistics" },
              title: "Platform engineer at Harbor Logistics",
              href: "/experience#experience-harbor-logistics",
            },
          ],
        },
        status(2, "verifying"),
      ],
    ],
    [
      "after the related links",
      [
        start,
        { ...ids, eventId: 1, type: "related", links: [{ label: "CV", href: "/cv" }] },
        status(2, "verifying"),
      ],
    ],
    ["after done", [start, status(1, "done"), status(2, "thinking")]],
    ["after the completion", [start, complete(1), status(2, "done")]],
    [
      "after an error",
      [
        start,
        { ...ids, eventId: 1, type: "error", code: "cancelled", retryable: true },
        status(2, "thinking"),
      ],
    ],
  ])("ignores a status %s", (_, events) => {
    const before = advance(events.slice(0, -1)).attempt;
    const { steps, attempt } = advance(events);
    expect(steps.at(-1)).toEqual({ status: "ignored" });
    expect(attempt).toEqual(before);
  });

  it("ignores a status whose identifier was already passed as a duplicate", () => {
    const { steps } = advance([start, status(1, "checking"), status(1, "thinking")]);
    expect(steps.at(-1)).toEqual({ status: "duplicate" });
  });

  it("still fails an attempt whose content arrives after its terminal event", () => {
    const { steps } = advance([start, status(1, "done"), complete(2), delta(3, "late")]);
    expect(steps.at(-1)).toEqual({ status: "invalid", reason: "after_terminal" });
  });
});

describe("statuses in a validated stream", () => {
  it("keeps the accepted statuses in order", () => {
    const events = [start, status(1, "checking"), status(2, "done"), delta(3, "Hi"), complete(4)];
    expect(validateChatStream(requestId, events)).toEqual({
      status: "complete",
      events,
      terminal: { type: "complete", outcome: "answered" },
    });
  });

  it("drops an unknown or overloaded status and a misplaced one, and stays complete", () => {
    const result = validateChatStream(requestId, [
      start,
      { ...status(1, "thinking"), code: "planning" },
      { ...status(2, "thinking"), text: forbiddenFields.text },
      status(3, "thinking"),
      delta(4, "Hi"),
      status(5, "verifying"),
      complete(6),
      status(7, "done"),
    ]);
    expect(result).toEqual({
      status: "complete",
      events: [start, status(3, "thinking"), delta(4, "Hi"), complete(6)],
      terminal: { type: "complete", outcome: "answered" },
    });
  });

  it("still reports a malformed event of another type", () => {
    expect(
      validateChatStream(requestId, [start, status(1, "thinking"), { ...delta(2, "x"), text: 7 }]),
    ).toEqual({ status: "invalid", index: 2, reason: "malformed_event" });
  });
});

describe("statuses in a replay", () => {
  const statuses: ChatStatus[] = [
    { code: "received", at },
    { code: "reading", tool: "get_contact", at },
    { code: "done", at },
  ];
  const pending: ChatAssistantMessage = {
    id: messageId,
    role: "assistant",
    requestId,
    status: "pending",
    outcome: null,
    error: null,
    text: null,
    blocks: [],
    sources: [],
    related: [],
    model: null,
    effort: null,
    createdAt: at,
  };
  const answered: ChatAssistantMessage = {
    ...pending,
    status: "completed",
    text: "Hi",
    outcome: "answered",
  };

  it("places the stored statuses after the start, before any content", () => {
    expect(chatReplayEvents(requestId, pending, statuses)).toEqual([
      start,
      status(1, "received"),
      status(2, "reading", "get_contact"),
      status(3, "done"),
    ]);
  });

  it("numbers the answer after the statuses, so a resumed stream loses nothing", () => {
    const whilePending = chatReplayEvents(requestId, pending, statuses);
    const finished = chatReplayEvents(requestId, answered, statuses);
    expect(finished.slice(0, whilePending.length)).toEqual(whilePending);
    expect(finished.slice(whilePending.length)).toEqual([delta(4, "Hi"), complete(5)]);
    expect(validateChatStream(requestId, finished)).toMatchObject({ status: "complete" });
  });

  it("replays a stored status's language with it", () => {
    const named: ChatStatus[] = [
      { code: "received", language: "cs", at },
      { code: "done", at },
    ];
    expect(chatReplayEvents(requestId, pending, named)).toEqual([
      start,
      { ...status(1, "received"), language: "cs" },
      status(2, "done"),
    ]);
  });

  it("replays as before without statuses", () => {
    expect(chatReplayEvents(requestId, answered)).toEqual([start, delta(1, "Hi"), complete(2)]);
  });
});

describe("the status report", () => {
  const grant = "fictional-grant";

  it("carries the grant, the code and, for a read, the tool", () => {
    expect(ChatStatusReportSchema.parse({ grant, code: "thinking" })).toEqual({
      grant,
      code: "thinking",
    });
    expect(ChatStatusReportSchema.parse({ grant, code: "reading", tool: "list_projects" })).toEqual(
      { grant, code: "reading", tool: "list_projects" },
    );
  });

  it("may carry the answer's language on any stage", () => {
    for (const code of chatStatusCodes.filter((stage) => stage !== "reading")) {
      for (const language of chatAnswerLanguages) {
        expect(ChatStatusReportSchema.parse({ grant, code, language })).toEqual({
          grant,
          code,
          language,
        });
      }
    }
    const reading = { grant, code: "reading", tool: "get_contact", language: "en" };
    expect(ChatStatusReportSchema.parse(reading)).toEqual(reading);
  });

  it.each([
    ["no grant", { code: "thinking" }],
    ["an unknown code", { grant, code: "planning" }],
    ["reading without its tool", { grant, code: "reading" }],
    ["a tool on another code", { grant, code: "done", tool: "get_profile" }],
    ["a tool outside the registry", { grant, code: "reading", tool: "run_sql" }],
    ["a time of its own: the API stamps it", { grant, code: "thinking", at }],
    ["another language", { grant, code: "received", language: "de" }],
    ["an upper-case language", { grant, code: "received", language: "CS" }],
    ["a null language", { grant, code: "received", language: null }],
    ["a language as free text", { grant, code: "received", language: "the visitor's language" }],
    ...Object.entries(forbiddenFields).map(
      ([field, value]) =>
        [`a field ${field}`, { grant, code: "reading", tool: "get_project", [field]: value }] as [
          string,
          unknown,
        ],
    ),
  ])("rejects %s", (_, raw) => {
    expect(ChatStatusReportSchema.safeParse(raw).success).toBe(false);
  });

  it("answers only whether the status was recorded", () => {
    expect(ChatStatusReportedSchema.parse({ recorded: true })).toEqual({ recorded: true });
    expect(ChatStatusReportedSchema.safeParse({ recorded: true, eventId: 3 }).success).toBe(false);
  });

  it("bounds the statuses of one attempt", () => {
    expect(chatStatusMaxPerAttempt).toBe(64);
  });
});
