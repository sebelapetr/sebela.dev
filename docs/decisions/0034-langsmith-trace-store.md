# 0034 — LangSmith is the trace store, fed by the hand-built metadata-only export

Status: accepted
Date: 2026-12-13

## Decision

By the owner's decision of 2026-12-13 on [#617](https://github.com/sebelapetr/sebela.dev/issues/617), LangSmith replaces Langfuse as the external store of the AI service's traces. This supersedes the Langfuse part of [0011](0011-python-llm-agent-service.md) and of [0012](0012-ai-runtime-and-shared-agent-package.md) ("Retain Promptfoo and Langfuse"); Promptfoo and the rest of both records stand.

- **The export stays hand-built and metadata only.** `llm_agent.otlp_trace` still builds the OTLP/JSON request from the pseudonymized, allow-listed trace; no tracing SDK is loaded. Only the attribute names and the destination change. LangChain's automatic LangSmith tracing (`LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING`, `LANGCHAIN_TRACING_V2`) stays off: the AI service refuses to start when any of them is switched on, because it would send visitor text, model text and tool data ([threat 15](../threat-model.md)). The service also refuses to start while the `langsmith` SDK reports its own tracing as enabled (`langsmith.utils.tracing_is_enabled()`), however it was switched on.
- **The destination.** The AI service posts to `<API URL>/otel/v1/traces` with the API key in `x-api-key` and the tracing project in `Langsmith-Project`. The API URL, key, project and environment label come from `AI_SERVICE_LANGSMITH_*`; with any of the first three unset or empty nothing is exported. Both `AI_SERVICE_LANGSMITH_API_URL` and `API_LANGSMITH_API_URL` must be `https` URLs, because the key travels in a header; the tests' fake servers use `https` addresses too.
- **The EU region.** By the owner's decision of 2026-12-13, LangSmith runs in its EU region: both API URLs are `https://eu.api.smith.langchain.com`, as `.env.example` and the production example say; the URL settings stay empty in the examples, so nothing is exported until the owner sets all three.
- **A workspace-scoped key.** The API key must be scoped to the workspace that holds the tracing project (a personal access token or a service key of that workspace). No tenant setting is sent: export and deletion both rely on the key selecting the workspace.
- **The transfer basis.** LangChain, Inc. (Delaware, USA) processes the trace metadata as a processor under its Standard Terms of Service, whose section 2.1(C) incorporates its Standard Data Processing Addendum. That addendum, section 7.1(a), concludes the EU standard contractual clauses (Module 2, controller to processor) for transfers out of the EEA. Whether LangChain, Inc. is certified under the EU–U.S. Data Privacy Framework was not verified (the framework's list renders only in a browser), so the privacy page claims the standard contractual clauses only.
- **The attributes.** The spans use what LangSmith reads from OpenTelemetry:

  | Langfuse                                                       | LangSmith                                                                                             |
  | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
  | `langfuse.trace.name`                                          | `langsmith.trace.name`                                                                                |
  | `langfuse.observation.type` (generation, tool, chain, span)    | `langsmith.span.kind` (`llm`, `tool`, `chain`)                                                        |
  | `langfuse.observation.type` (guardrail, agent)                 | `langsmith.span.kind` `chain` with `langsmith.span.tags` `guardrail`/`agent`                          |
  | `langfuse.observation.level`                                   | `langsmith.metadata.level`                                                                            |
  | `langfuse.observation.status_message`                          | the OTLP span status message                                                                          |
  | `langfuse.trace.metadata.*`, `langfuse.observation.metadata.*` | `langsmith.metadata.*`                                                                                |
  | `langfuse.observation.model.name`                              | `gen_ai.request.model` and `langsmith.metadata.ls_model_name`, with `gen_ai.system` `anthropic`       |
  | `langfuse.observation.usage_details`                           | `gen_ai.usage.*`                                                                                      |
  | `langfuse.observation.cost_details`                            | none: LangSmith computes the cost itself; `langsmith.metadata.cost_usd` on the root is plain metadata |
  | `langfuse.environment`, `langfuse.version`                     | `langsmith.metadata.environment`, `langsmith.metadata.version`                                        |

  The trace and span identifiers are also given as `langsmith.trace.id`, `langsmith.span.id`, `langsmith.span.parent_id`, `langsmith.span.dotted_order` and `langsmith.is_root`, so the root run's ID is the trace ID the API registered. The trace ID is a UUIDv7, because LangSmith's run IDs are time-ordered UUIDs.

  LangSmith's cost tracking prices a run from its token counts, its provider (`ls_provider`, mapped from `gen_ai.system`) and its model name (`ls_model_name`), using its own model price table; the OpenTelemetry mapping documents no cost attribute. The service's own `cost_usd` is therefore sent as plain root metadata, not as LangSmith's cost.

- **Deletion.** The API's `chat-maintenance delete-telemetry` looks up the tracing project's ID by its exact name (`GET /api/v2/sessions?name=`) and sends `POST /api/v1/runs/delete` with at most 1,000 trace IDs and that project's ID, under `x-api-key`, from `API_LANGSMITH_*`. An accepted request completes the batch; LangSmith deletes asynchronously. A 429 waits as `Retry-After` says, any other failure backs the batch off, as before.

## Why

- The owner chose LangSmith as the trace store.
- The hand-built export already decides, field by field, what leaves the service. Changing only names and the destination keeps every pseudonymization and allow-list guarantee and its tests; an SDK or LangChain's own tracing would send whatever the runs hold.
- The deletion contract stays the API's: the registration, the 30-day expiry and the visitor's clear are unchanged, only the remote call changes.

## Rejected

- LangChain's automatic LangSmith tracing, or the `langsmith` SDK as the exporter: both send inputs and outputs.
- Addressing the trace by `Langsmith-Agent-Id` and `Langsmith-Agent-Environment`, which the documentation now recommends: they cannot be combined with `Langsmith-Project`, and the deletion API needs a tracing project. The legacy project header keeps export and deletion on one named project.
- Deleting with a run query instead of trace IDs: the API registered the trace IDs and deletes exactly those.

## Consequences

- `AI_SERVICE_LANGFUSE_*` and `API_LANGFUSE_*` are gone; the owner sets `AI_SERVICE_LANGSMITH_*` and `API_LANGSMITH_*` with the EU API URL and a workspace-scoped key.
- The privacy page names LangChain, Inc. as a recipient, LangSmith's EU region as the storage and the standard contractual clauses as the transfer basis.
- Not verified against the hosted service in the tests, which use fake servers: that OTLP/JSON is accepted with these identifiers, that LangSmith's price table knows the model IDs the service sends and shows a cost for them, and how long the asynchronous deletion takes. The owner verifies one production trace after the switch.

## Sources

- Trace with OpenTelemetry: https://docs.langchain.com/langsmith/trace-with-opentelemetry
- Run data format: https://docs.langchain.com/langsmith/run-data-format
- Cost tracking: https://docs.langchain.com/langsmith/cost-tracking
- LangChain Standard Terms of Service (section 2.1(C)): https://www.langchain.com/standard-terms-of-service
- LangChain Standard Data Processing Addendum (section 7.1(a)): https://www.langchain.com/standard-dpa
- Collector proxy: https://docs.langchain.com/langsmith/collector-proxy
- Data purging for compliance: https://docs.langchain.com/langsmith/data-purging-compliance
- Delete runs: https://docs.langchain.com/langsmith/smith-api/run/delete-runs
- List tracing projects: https://docs.langchain.com/langsmith/smith-api/sessions/list-tracing-projects
- Feedback on OTel-ingested traces: https://support.langchain.com/articles/9658171933-attaching-feedback-to-otel-ingested-traces-with-the-langsmith-sdk
