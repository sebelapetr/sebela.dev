// The crawler access check (infra/README.md, "Crawler access"): asks a site for a sample of its
// public addresses with the user agent of every crawler in infra/crawlers.tsv and of a browser, and
// reports any crawler the site treats worse than the browser — another status, a refusal, a rate
// limit or a challenge page — and any address robots.txt blocks or a page meant for search that
// says noindex in its header. It sends nothing but GET (readOnlyFetch refuses any other method), one
// request at a time with a pause between them, so it reads a production site as a crawler would.
// Plain Node without dependencies; tested in crawler-access.test.mjs. Run by the owner at any time:
//
//   node scripts/release/crawler-access.mjs https://sebela.dev [--delay-ms 250]
//
// It exits non-zero when any crawler is blocked. Its output names only addresses of the site,
// statuses and crawler names.

import fs from "node:fs";
import path from "node:path";

/** The tracked crawler list, shared with the visit report (infra/scripts/crawler-visits.sh). */
export const CRAWLERS_FILE = path.join(import.meta.dirname, "..", "..", "infra", "crawlers.tsv");

/** The browser every crawler is compared with. */
export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const CLASSES = new Set(["search", "training", "agent"]);

/** The addresses every run asks for; the pages among them are meant for search. */
const FIXED_PATHS = [
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
  "/",
  "/experience",
  "/services",
  "/cv",
  "/ai-roadmap",
  "/og/home",
  "/cv/pdf",
];
const NOT_PAGES = new Set(["/robots.txt", "/sitemap.xml", "/llms.txt", "/og/home", "/cv/pdf"]);

/** Statuses that refuse a crawler however the browser is answered. */
const REFUSALS = new Set([401, 403, 429, 503]);

/** What a challenge or bot-check page says instead of the content. */
const CHALLENGE = /captcha|just a moment|challenge-platform|verify (?:that )?you are (?:a )?human/i;

/** The crawlers of infra/crawlers.tsv: `{ crawlerClass, token, userAgent }`, userAgent null for `-`. */
export function readCrawlers(text) {
  const crawlers = [];
  text.split("\n").forEach((line, index) => {
    if (line.trim() === "" || line.startsWith("#")) return;
    const fields = line.split("\t");
    if (fields.length !== 3 || fields.some((field) => field.trim() === "")) {
      throw new Error(`crawlers: line ${index + 1} needs class, token and user agent`);
    }
    const [crawlerClass, token, userAgent] = fields.map((field) => field.trim());
    if (!CLASSES.has(crawlerClass)) {
      throw new Error(`crawlers: line ${index + 1} has an unknown class ${crawlerClass}`);
    }
    crawlers.push({ crawlerClass, token, userAgent: userAgent === "-" ? null : userAgent });
  });
  return crawlers;
}

/** robots.txt as groups of user agents with their rules (RFC 9309). */
function robotsGroups(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (match === null) continue;
    const field = match[1].toLowerCase();
    const value = match[2].trim();
    if (field === "user-agent") {
      if (!lastWasAgent || current === null) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (current === null || (field !== "allow" && field !== "disallow")) continue;
    if (value === "") continue;
    current.rules.push({ allow: field === "allow", pattern: value });
  }
  return groups;
}

function ruleMatches(pattern, target) {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const source = body
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(target);
}

/**
 * Whether robots.txt lets the crawler with product token `token` read `target` (a path with its
 * query): the crawler's own groups, else the `*` groups; the longest matching rule decides, an
 * allow winning a tie; no matching rule allows.
 */
export function robotsAllows(text, token, target) {
  const groups = robotsGroups(text);
  const name = token.toLowerCase();
  let rules = groups.filter((group) => group.agents.includes(name)).flatMap((group) => group.rules);
  if (rules.length === 0 && !groups.some((group) => group.agents.includes(name))) {
    rules = groups.filter((group) => group.agents.includes("*")).flatMap((group) => group.rules);
  }
  let best = null;
  for (const rule of rules) {
    if (!ruleMatches(rule.pattern, target)) continue;
    const longer = best === null || rule.pattern.length > best.pattern.length;
    const tieAllow = best !== null && rule.pattern.length === best.pattern.length && rule.allow;
    if (longer || tieAllow) best = rule;
  }
  return best === null || best.allow;
}

/**
 * The addresses to ask for: the fixed ones, then the sitemap's first case study and its first dated
 * page (a content page) on `origin`.
 */
export function samplePaths(sitemapXml, origin) {
  const paths = [...FIXED_PATHS];
  const entries = [...sitemapXml.matchAll(/<url>\s*<loc>([^<]*)<\/loc>\s*(<lastmod>)?/g)]
    .filter((match) => match[1].startsWith(`${origin}/`))
    .map((match) => ({ path: match[1].slice(origin.length), dated: match[2] !== undefined }));
  const caseStudy = entries.find((entry) => entry.path.startsWith("/case-studies/"));
  const dated = entries.find((entry) => entry.dated);
  for (const entry of [caseStudy, dated]) {
    if (entry !== undefined && !paths.includes(entry.path)) paths.push(entry.path);
  }
  return paths;
}

/** `fetcher` that refuses, before sending, any method but GET and HEAD. */
export function readOnlyFetch(fetcher = fetch) {
  return async (url, init = {}) => {
    const method = (init.method ?? "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      throw new Error(`crawler access: only GET or HEAD may be sent, not ${method}`);
    }
    return fetcher(url, { ...init, method });
  };
}

const pause = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : null);

/** One GET as `userAgent`: its status, headers and, for text, the start of its body. */
async function ask(fetcher, origin, pathname, userAgent, timeoutMs) {
  try {
    const response = await fetcher(new URL(pathname, origin), {
      method: "GET",
      headers: { "user-agent": userAgent, accept: "*/*" },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const type = response.headers.get("content-type") ?? "";
    let text = "";
    if (/^(text\/|application\/(xml|json))/.test(type))
      text = (await response.text()).slice(0, 20_000);
    else await response.body?.cancel();
    return {
      status: response.status,
      location: response.headers.get("location"),
      robotsTag: response.headers.get("x-robots-tag") ?? "",
      challenge: response.headers.has("cf-mitigated") || CHALLENGE.test(text),
    };
  } catch (error) {
    return { status: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

/** What is wrong with a crawler's answer compared with the browser's, or null. */
function judge(answer, baseline, pathname, origin) {
  if (answer.status === 0) return `no answer (${answer.error})`;
  if (answer.challenge) return `challenge page (status ${answer.status})`;
  if (REFUSALS.has(answer.status)) return `refused with ${answer.status}`;
  if (baseline !== undefined && answer.status !== baseline.status) {
    return `answered ${answer.status}, a browser ${baseline.status}`;
  }
  if (answer.location !== null && answer.location !== undefined) {
    const target = new URL(answer.location, origin);
    if (target.origin !== origin) return `redirected off the site (status ${answer.status})`;
  }
  if (!NOT_PAGES.has(pathname) && /noindex/i.test(answer.robotsTag)) {
    return `X-Robots-Tag ${answer.robotsTag} on a page meant for search`;
  }
  return null;
}

/**
 * Asks `origin` for robots.txt, the sitemap and the sampled addresses, first as a browser, then as
 * each crawler with a user agent, one request at a time `delayMs` apart. Returns one row per
 * crawler and address ({ crawlerClass, token, path, robots, status, problem }) and the problems,
 * each starting with the crawler's token (or `browser`) and the address.
 */
export async function checkAccess({
  origin,
  crawlers,
  delayMs = 250,
  timeoutMs = 15_000,
  fetcher = fetch,
}) {
  const site = new URL(origin).origin;
  const send = readOnlyFetch(fetcher);
  const problems = [];
  const rows = [];

  const read = async (pathname) => {
    const response = await send(new URL(pathname, site), {
      headers: { "user-agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    if (response.status !== 200) problems.push(`browser ${pathname}: answered ${response.status}`);
    return response.status === 200 ? text : "";
  };
  const robots = await read("/robots.txt");
  await pause(delayMs);
  const paths = samplePaths(await read("/sitemap.xml"), site);

  const baseline = new Map();
  for (const pathname of paths) {
    await pause(delayMs);
    const answer = await ask(send, site, pathname, BROWSER_USER_AGENT, timeoutMs);
    baseline.set(pathname, answer);
    const problem = judge(answer, undefined, pathname, site);
    if (problem !== null) problems.push(`browser ${pathname}: ${problem}`);
  }

  for (const crawler of crawlers) {
    for (const pathname of paths) {
      const allowed = robotsAllows(robots, crawler.token, pathname);
      const row = {
        crawlerClass: crawler.crawlerClass,
        token: crawler.token,
        path: pathname,
        robots: allowed ? "allowed" : "blocked",
        status: null,
        problem: null,
      };
      if (!allowed) row.problem = "robots.txt disallows it";
      if (crawler.userAgent !== null) {
        await pause(delayMs);
        const answer = await ask(send, site, pathname, crawler.userAgent, timeoutMs);
        row.status = answer.status;
        row.problem ??= judge(answer, baseline.get(pathname), pathname, site);
      }
      if (row.problem !== null) problems.push(`${crawler.token} ${pathname}: ${row.problem}`);
      rows.push(row);
    }
  }
  return { paths, rows, problems };
}

/** The matrix as text: one line per crawler with its robots.txt verdict and its statuses. */
export function formatMatrix(rows) {
  const lines = [];
  const byCrawler = new Map();
  for (const row of rows) {
    const key = `${row.crawlerClass}\t${row.token}`;
    if (!byCrawler.has(key)) byCrawler.set(key, []);
    byCrawler.get(key).push(row);
  }
  for (const [key, list] of byCrawler) {
    const [crawlerClass, token] = key.split("\t");
    const blocked = list.filter((row) => row.robots === "blocked").length;
    const counts = new Map();
    for (const row of list) {
      if (row.status === null) continue;
      counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
    }
    const statuses =
      counts.size === 0
        ? "robots.txt only"
        : [...counts].map(([status, count]) => `${status}×${count}`).join(" ");
    const verdict = list.some((row) => row.problem !== null) ? "FAIL" : "ok";
    lines.push(
      `${verdict.padEnd(5)}${crawlerClass.padEnd(10)}${token.padEnd(20)}robots.txt ${
        blocked === 0 ? "allows all" : `blocks ${blocked}`
      }   ${statuses}`,
    );
  }
  return lines.join("\n");
}

const USAGE = "usage: crawler-access.mjs <origin> [--delay-ms <ms>]";

/**
 * The command line: an http(s) origin and an optional `--delay-ms <ms>` (250 by default), in either
 * order. The delay's value is taken before the origin, so it is never read as one.
 */
export function parseArgs(args) {
  let delayMs = 250;
  const rest = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--delay-ms") {
      const value = args[index + 1];
      delayMs = value !== undefined && /^\d+$/.test(value) ? Number(value) : Number.NaN;
      if (!Number.isInteger(delayMs)) throw new Error("--delay-ms needs a whole number");
      index += 1;
    } else {
      rest.push(args[index]);
    }
  }
  const [origin, ...extra] = rest;
  if (origin === undefined || extra.length > 0 || !/^https?:\/\//.test(origin)) {
    throw new Error(USAGE);
  }
  return { origin, delayMs };
}

async function main(args) {
  const { origin, delayMs } = parseArgs(args);
  const crawlers = readCrawlers(fs.readFileSync(CRAWLERS_FILE, "utf8"));
  const { paths, rows, problems } = await checkAccess({ origin, crawlers, delayMs });
  process.stdout.write(`Addresses: ${paths.join(" ")}\n\n${formatMatrix(rows)}\n`);
  if (problems.length > 0) {
    process.stdout.write(`\nProblems:\n${problems.map((problem) => `  ${problem}`).join("\n")}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(
      `crawler access: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
}
