import Link from "next/link";
import type { ReactNode } from "react";

import { mainContentId, routes, SiteHeader } from "../../_shared";
import { SiteFooter } from "../../pages";
import { CopyButton } from "../components/copy-button";
import { connectorReachable, setupSnippets } from "../data/setup";

/** A link inside running text: always underlined, in the foreground colour. */
const TEXT_LINK =
  "text-foreground underline underline-offset-4 hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

/** Each client's own documentation of its MCP setup, checked on 2026-12-18. */
const CLIENT_DOCS = {
  claudeCode: "https://code.claude.com/docs/en/mcp",
  claudeConnectors:
    "https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp",
  codex: "https://developers.openai.com/codex/mcp",
  gemini: "https://geminicli.com/docs/tools/mcp-server/",
  geminiNotice:
    "https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli",
  antigravity: "https://antigravity.google/docs/cli/mcp",
  opencode: "https://opencode.ai/docs/mcp-servers/",
} as const;

function Section({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="type-heading text-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Client({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="type-item text-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function ExternalLink({ href, children }: { readonly href: string; readonly children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/**
 * Text to copy: what it is in `type-label` beside its copy button, then the text exactly as
 * written in Geist Mono, in a focusable region that scrolls sideways instead of widening the page.
 */
function Snippet({
  caption,
  name,
  text,
}: {
  readonly caption: string;
  readonly name: string;
  readonly text: string;
}) {
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card">
      <figcaption className="flex min-h-11 items-center justify-between gap-2 border-b border-border pl-4">
        <span className="type-label min-w-0 truncate">{caption}</span>
        <CopyButton text={text} label={name} />
      </figcaption>
      <pre
        tabIndex={0}
        role="region"
        aria-label={name}
        className="overflow-x-auto p-4 font-mono text-sm leading-6 text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
      >
        <code>{text.trimEnd()}</code>
      </pre>
    </figure>
  );
}

function Setup({ endpoint }: { readonly endpoint: string }) {
  const snippets = setupSnippets(endpoint);
  return (
    <>
      <Section id="mcp-endpoint" title="Endpoint">
        <p>Every client below connects to this address. It needs no sign-in and no key.</p>
        <Snippet caption="URL" name="Endpoint URL" text={endpoint} />
      </Section>

      <Section id="mcp-clients" title="Connect your client">
        <p>
          Each client registers the server under the name <code className="font-mono">sebela</code>.
          Add it with the command, or with the configuration entry where your client reads one.
        </p>

        <Client id="mcp-claude-code" title="Claude Code">
          <Snippet
            caption="Terminal"
            name="Claude Code command"
            text={snippets.claudeCode.command}
          />
          <p>
            This adds the server to the current project for you only; add{" "}
            <code className="font-mono">--scope user</code> to use it in every project.{" "}
            <ExternalLink href={CLIENT_DOCS.claudeCode}>Claude Code documentation</ExternalLink>
          </p>
        </Client>

        <Client id="mcp-claude-app" title="Claude apps">
          {connectorReachable(endpoint) ? (
            <>
              <ol className="flex list-decimal flex-col gap-2 pl-5">
                <li>In Claude, open Customize, then Connectors.</li>
                <li>Choose Add, then Add custom connector.</li>
                <li>Paste the endpoint as the server URL and choose Continue.</li>
                <li>Check the name Claude filled in.</li>
                <li>Under Sign-in method, choose No sign-in.</li>
                <li>Choose Add.</li>
              </ol>
              <p>
                The connector then works in Claude on the web and in Claude Desktop. On Team and
                Enterprise plans, an Owner adds it under Organization settings, Connectors.{" "}
                <ExternalLink href={CLIENT_DOCS.claudeConnectors}>
                  Custom connector guide
                </ExternalLink>
              </p>
            </>
          ) : (
            <p>
              Claude&apos;s apps connect from the cloud and need a public https address on the
              standard port, so they cannot reach this endpoint. Use Claude Code instead.{" "}
              <ExternalLink href={CLIENT_DOCS.claudeConnectors}>
                Custom connector guide
              </ExternalLink>
            </p>
          )}
        </Client>

        <Client id="mcp-codex" title="Codex">
          <Snippet caption="Terminal" name="Codex command" text={snippets.codex.command} />
          <p>Or add this table to ~/.codex/config.toml:</p>
          <Snippet caption="config.toml" name="Codex configuration" text={snippets.codex.config} />
          <p>
            <ExternalLink href={CLIENT_DOCS.codex}>Codex documentation</ExternalLink>
          </p>
        </Client>

        <Client id="mcp-gemini" title="Gemini CLI">
          <p>
            Since June 18, 2026, Gemini CLI serves only Gemini Code Assist Standard and Enterprise
            licences and paid Gemini API keys; everyone else uses Antigravity CLI, below.{" "}
            <ExternalLink href={CLIENT_DOCS.geminiNotice}>
              Google&apos;s notice on the move to Antigravity CLI
            </ExternalLink>
          </p>
          <Snippet caption="Terminal" name="Gemini CLI command" text={snippets.gemini.command} />
          <p>
            This adds the server to the current project; add{" "}
            <code className="font-mono">-s user</code> to use it in every project. Or add this to
            .gemini/settings.json in the project, or to ~/.gemini/settings.json:
          </p>
          <Snippet
            caption="settings.json"
            name="Gemini CLI configuration"
            text={snippets.gemini.config}
          />
          <p>
            <ExternalLink href={CLIENT_DOCS.gemini}>Gemini CLI documentation</ExternalLink>
          </p>
        </Client>

        <Client id="mcp-antigravity" title="Antigravity CLI">
          <Snippet
            caption="Terminal"
            name="Antigravity CLI command"
            text={snippets.antigravity.command}
          />
          <p>
            This adds the server to ~/.gemini/config/mcp_config.json, for every project. Or add this
            to .agents/mcp_config.json to use it in the current project only:
          </p>
          <Snippet
            caption="mcp_config.json"
            name="Antigravity CLI configuration"
            text={snippets.antigravity.config}
          />
          <p>
            <ExternalLink href={CLIENT_DOCS.antigravity}>
              Antigravity CLI documentation
            </ExternalLink>
          </p>
        </Client>

        <Client id="mcp-opencode" title="OpenCode">
          <Snippet caption="Terminal" name="OpenCode command" text={snippets.opencode.command} />
          <p>
            This adds the server to the current project; add{" "}
            <code className="font-mono">--global</code> to use it in every project. Or add this to
            opencode.jsonc:
          </p>
          <Snippet
            caption="opencode.jsonc"
            name="OpenCode configuration"
            text={snippets.opencode.config}
          />
          <p>
            <ExternalLink href={CLIENT_DOCS.opencode}>OpenCode documentation</ExternalLink>
          </p>
        </Client>
      </Section>
    </>
  );
}

/**
 * The MCP page: what the public MCP server offers and what it does not, its endpoint and each
 * supported client's setup to copy (Claude Code, Claude's apps while the endpoint is public https on
 * the standard port, Codex, Gemini CLI, Antigravity CLI and OpenCode), and the way for a client that reads only
 * text. Without an `endpoint` (`WEB_PUBLIC_MCP_URL` unset) it says the address is not published
 * yet and shows no setup. Without a `name` (the API cannot be read now) the header, the heading
 * and the copyright line show no name, as on a content page; everything else stays.
 */
export function McpTemplate({
  name,
  endpoint,
}: {
  readonly name: string | null;
  readonly endpoint: string | null;
}) {
  return (
    <>
      <SiteHeader name={name} />
      <main id={mainContentId} className="layout-page flex flex-1 flex-col py-12 sm:py-20">
        <article className="flex max-w-3xl flex-col gap-12">
          <header className="flex flex-col gap-6">
            <h1 className="flex flex-col gap-3">
              {name === null ? null : <span className="type-label">{name}</span>}
              <span className="type-title">MCP server</span>
            </h1>
            <p className="type-lead max-w-prose text-muted-foreground">
              Connect your AI client to this site&apos;s public MCP server, so it can read{" "}
              {name === null ? "the" : `${name}'s`} published profile as structured records.
            </p>
          </header>

          <div className="flex min-w-0 flex-col gap-12 text-base leading-7 text-pretty text-muted-foreground [&_p]:max-w-prose">
            <Section id="mcp-offers" title="What it offers">
              <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5">
                <li>Public and read-only: no sign-in, no key, and nothing it can change.</li>
                <li>
                  Its tools return the records this site publishes as structured data, each with a
                  source identifier and its address on this site, so an answer can cite it.
                </li>
                <li>
                  It does not search, chat or write text of its own; your client&apos;s model reads
                  the records.
                </li>
                <li>
                  One endpoint over Streamable HTTP, for MCP revision 2026-07-28 and the earlier
                  2025-11-25 and 2025-06-18.
                </li>
                <li>
                  Requests are rate limited per client; a client that asks too often is told when to
                  try again.
                </li>
              </ul>
            </Section>

            {endpoint === null ? (
              <Section id="mcp-endpoint" title="Endpoint">
                <p>The server&apos;s address is not published yet.</p>
              </Section>
            ) : (
              <Setup endpoint={endpoint} />
            )}

            <Section id="mcp-text-only" title="Without an MCP client">
              <p>
                A client that reads only text can start at{" "}
                <a href={routes.llmsTxt} className={TEXT_LINK}>
                  llms.txt
                </a>
                : it lists the site's main pages with a short description. The pages hold the same
                records, starting from the{" "}
                <Link href={routes.home} className={TEXT_LINK}>
                  homepage
                </Link>
                .
              </p>
            </Section>
          </div>
        </article>
      </main>
      <SiteFooter name={name} />
    </>
  );
}
