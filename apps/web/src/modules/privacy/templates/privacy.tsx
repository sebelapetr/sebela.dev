import Link from "next/link";
import type { ReactNode } from "react";

import { formatDate, mainContentId, routes, SiteHeader } from "../../_shared";
import { SiteFooter } from "../../pages";
import type { PrivacyContent } from "../../profile";

// The policy's text is written here, in one place, so a change asked for by the owner or a legal
// review is one edit. The controller's name and email always come from the published profile.

/** The day the text below last changed; update it with every change of the text. */
const LAST_UPDATED = "2026-12-18";

const UOOU_URL = "https://uoou.gov.cz";
const TURNSTILE_PRIVACY_URL = "https://www.cloudflare.com/turnstile-privacy-policy/";

/** A link inside running text: always underlined, in the foreground colour. */
const TEXT_LINK =
  "text-foreground underline underline-offset-4 hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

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

function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="type-item text-foreground">{title}</h3>
      {children}
    </div>
  );
}

function List({ children }: { readonly children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;
}

function ExternalLink({ href, children }: { readonly href: string; readonly children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** How to reach the controller: the published email, or the contact section without one. */
function ContactWay({ email }: { readonly email: PrivacyContent["email"] }) {
  if (email === null) {
    return (
      <Link href={routes.contact} className={TEXT_LINK}>
        the contact details on the homepage
      </Link>
    );
  }
  return (
    <a href={email.href} className={`${TEXT_LINK} wrap-anywhere`}>
      {email.address}
    </a>
  );
}

/**
 * The privacy page: who is responsible for the personal data the website processes and how to
 * reach them (the published name and email), what is processed and why — visiting the site,
 * email, the analytics only while the website loads them (`analytics`), the AI chat, monitoring
 * and backups —,
 * the right to object on its own, the recipients, transfers outside the EU, retention, cookies,
 * the visitor's rights with the complaint to the Czech authority, automated decisions and the date
 * of the last change.
 */
export function PrivacyTemplate({
  content,
  analytics,
}: {
  readonly content: PrivacyContent;
  readonly analytics: boolean;
}) {
  const { name, email } = content;
  const contact = <ContactWay email={email} />;
  return (
    <>
      <SiteHeader name={name} />
      <main id={mainContentId} className="layout-page flex flex-1 flex-col py-12 sm:py-20">
        <article className="flex max-w-3xl flex-col gap-12">
          <header className="flex flex-col gap-6">
            <h1 className="flex flex-col gap-3">
              <span className="type-label">{name}</span>
              <span className="type-title">Privacy</span>
            </h1>
            <p className="type-lead max-w-prose text-muted-foreground">
              What personal data this website processes, why, who else receives it, how long it is
              kept and what you can do about it.
            </p>
            <p className="text-sm text-muted-foreground">
              Last updated <time dateTime={LAST_UPDATED}>{formatDate(LAST_UPDATED)}</time>
            </p>
          </header>

          <div className="flex max-w-prose flex-col gap-12 text-base leading-7 text-pretty text-muted-foreground">
            <Section id="privacy-controller" title="Who is responsible">
              <p>
                {name} runs this website and is responsible for the personal data it processes. For
                any question about your data, or to use your rights, write to {contact}.
              </p>
            </Section>

            <Section id="privacy-processing" title="What is processed and why">
              <Part title="Visiting the website">
                <p>
                  The website runs on a server of a hosting provider in the EU, behind a content
                  delivery network (CDN). Like any web server, they record each request in access
                  logs: your IP address, the time, the page requested, the browser&apos;s user agent
                  and the referring page. The logs are used to deliver the pages, keep the site
                  secure and find errors, and are kept for a short period for security and
                  troubleshooting, then deleted. From the same logs, {name} counts how often search
                  engines&apos; and AI services&apos; crawlers visit each page; the counts hold no
                  IP address and nothing about you is kept for them. Legal basis: legitimate
                  interest in running a secure website (Art. 6(1)(f) GDPR).
                </p>
              </Part>
              <Part title="Writing an email">
                <p>
                  If you write an email, your address, name and message are used to reply to you,
                  and kept as long as the conversation needs. Legal basis: steps you ask for before
                  a possible contract (Art. 6(1)(b) GDPR), otherwise legitimate interest in
                  answering you (Art. 6(1)(f)).
                </p>
              </Part>
              {analytics ? (
                <Part title="Website statistics">
                  <p>
                    The website counts page views with Umami Cloud, run by Umami Software, Inc. in
                    the USA. It sets no cookies and does not store your IP address, but it processes
                    the address briefly to derive your country and a visit identifier, along with
                    the page, the referring page, your browser, device type, screen size and
                    language. It does not follow you across other websites, and the statistics are
                    only seen in aggregate. Legal basis: legitimate interest in knowing which pages
                    are read (Art. 6(1)(f) GDPR).
                  </p>
                </Part>
              ) : null}
              <Part title="The AI chat">
                <p>
                  The{" "}
                  <Link href={routes.ask} prefetch={false} className={TEXT_LINK}>
                    chat
                  </Link>{" "}
                  answers questions about {name}&apos;s professional work with an AI assistant. It
                  may be switched off or unavailable; while it is off, none of the following
                  happens.
                </p>
                <List>
                  <li>
                    It has no account. Your browser is recognised by a random identifier in the
                    first-party cookie <code className="font-mono text-sm">sebela_chat</code>, not
                    by your name. The cookie is set only when you first ask a question (or compact
                    or clear the conversation), not when you open the chat.
                  </li>
                  <li>
                    Your questions and the answers are stored with your conversation, so you can
                    come back to it, until you clear it in the chat or two years after your last
                    visit.
                  </li>
                  <li>
                    To answer, the text needed is sent to Anthropic (Claude API, USA), the AI model
                    provider. Your cookie and IP address are not sent to it.
                  </li>
                  <li>
                    Cloudflare Turnstile checks that a question comes from a person, not a bot.
                  </li>
                  <li>
                    To limit how many questions can be asked, the chat keeps short-lived keyed
                    fingerprints derived from your IP address, never the address itself.
                  </li>
                  <li>
                    If enabled, LangSmith (EU region) receives technical metadata about each answer,
                    such as timings, token counts and outcome, but no question or answer text.
                  </li>
                </List>
                <p>
                  Please don&apos;t enter sensitive information (health, beliefs, passwords,
                  financial details) or other people&apos;s personal data. Legal basis: legitimate
                  interest in offering the chat you ask for and protecting it against abuse (Art.
                  6(1)(f) GDPR).
                </p>
              </Part>
              <Part title="Monitoring">
                <p>
                  Better Stack checks from outside that the website answers, and alerts {name} when
                  something on the server fails. The server sends it only fixed condition codes and
                  counts, such as the number of server errors in five minutes: never a log line, an
                  IP address, a question to the chat or any other personal data of visitors.
                </p>
              </Part>
              <Part title="Backups">
                <p>
                  The database, including chat conversations, is backed up in encrypted form to
                  recover from failures (Art. 6(1)(f) GDPR).
                </p>
              </Part>
            </Section>

            <Section id="privacy-objection" title="Your right to object">
              <p>
                Where processing rests on legitimate interest, you can object to it at any time for
                reasons arising from your situation. Write to {contact}, and the processing stops
                unless there are compelling legitimate grounds to continue.
              </p>
            </Section>

            <Section id="privacy-recipients" title="Who else receives data">
              <List>
                <li>A hosting provider in the EU, which runs the server.</li>
                <li>
                  Bunny (BunnyWay d.o.o., Slovenia): the CDN in front of the site, which sees your
                  IP address and requests, and storage for media and encrypted database backups.
                </li>
                <li>Anthropic, PBC (USA): the chat&apos;s AI model provider.</li>
                <li>
                  Cloudflare, Inc. (USA): Turnstile on the chat page. For improving its bot
                  detection, Cloudflare acts as an independent controller; see its{" "}
                  <ExternalLink href={TURNSTILE_PRIVACY_URL}>
                    Turnstile privacy addendum
                  </ExternalLink>
                  .
                </li>
                <li>
                  LangChain, Inc. (USA): LangSmith in its EU region, if enabled: the chat&apos;s
                  technical metadata.
                </li>
                <li>
                  Better Stack: uptime checks and alerts about failures, with operational counts and
                  condition codes only, no personal data.
                </li>
                {analytics ? <li>Umami Software, Inc. (USA): page-view statistics.</li> : null}
              </List>
              <p>Data is not sold and not used for advertising.</p>
            </Section>

            <Section id="privacy-transfers" title="Transfers outside the EU">
              <p>
                Some providers are in the USA. Transfers to Anthropic
                {analytics ? ", LangChain and Umami" : " and LangChain"} rely on the EU standard
                contractual clauses in their data processing terms; Cloudflare is certified under
                the EU-U.S. Data Privacy Framework, with standard contractual clauses as well.
                LangSmith stores the chat&apos;s technical metadata in its EU region. Write to{" "}
                {contact} for a copy of the safeguards.
              </p>
            </Section>

            <Section id="privacy-retention" title="How long data is kept">
              <List>
                <li>Access logs: a short period for security and troubleshooting.</li>
                <li>Emails: as long as the conversation needs.</li>
                <li>
                  Chat conversations and the <code className="font-mono text-sm">sebela_chat</code>{" "}
                  cookie: until you clear the conversation, or two years after your last visit.
                </li>
                <li>
                  Encrypted backups: up to about three months, so a cleared conversation can remain
                  in them until they expire.
                </li>
                <li>Anthropic: deleted within 30 days, longer only if flagged for abuse.</li>
                <li>LangSmith metadata: 30 days.</li>
                <li>Fingerprints for usage limits: at most a day.</li>
              </List>
            </Section>

            <Section id="privacy-cookies" title="Cookies">
              <p>
                The only cookie this website sets is{" "}
                <code className="font-mono text-sm">sebela_chat</code>, set by the chat when you
                first ask it a question and needed for it to work. Cloudflare Turnstile, loaded only
                on the chat page, may read browser signals and set its own security cookies to tell
                people from bots.
                {analytics ? " The statistics set no cookies." : ""} No advertising or tracking
                cookies are used.
              </p>
            </Section>

            <Section id="privacy-rights" title="Your rights">
              <p>
                You can ask for access to your data, its correction or deletion, or a restriction of
                its processing, and object to it. Write to {contact}; you get an answer without
                undue delay, within one month at the latest. The chat has no account, so a
                conversation can be found only through the browser that holds its cookie: you can
                read and clear it yourself in the chat.
              </p>
              <p>
                You can also complain to the Czech data protection authority, Úřad pro ochranu
                osobních údajů (<ExternalLink href={UOOU_URL}>uoou.gov.cz</ExternalLink>), or the
                authority where you live in the EU.
              </p>
            </Section>

            <Section id="privacy-automated" title="Automated decisions">
              <p>
                Answers in the chat are generated by an AI model and may be wrong; confirm anything
                important by email. Automated checks may decline a question or limit how many you
                can ask, but no decision with legal or similarly significant effects is made
                automatically. Providing any personal data is voluntary; the website works without
                the chat.
              </p>
            </Section>

            <Section id="privacy-changes" title="Changes">
              <p>
                When the website starts processing data differently, this page is updated first and
                its date changes.
              </p>
            </Section>
          </div>
        </article>
      </main>
      <SiteFooter name={name} />
    </>
  );
}
