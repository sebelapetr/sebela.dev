// Behaviour of the crawler access check (infra/README.md, "Crawler access"): the crawler list,
// robots.txt matching, the sampled addresses, what counts as a block, and that it never sends
// anything but GET or HEAD. A local HTTP server plays the site.

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";

import {
  BROWSER_USER_AGENT,
  checkAccess,
  CRAWLERS_FILE,
  readCrawlers,
  readOnlyFetch,
  robotsAllows,
  samplePaths,
} from "./crawler-access.mjs";

describe("readCrawlers", () => {
  it("reads every class, token and user agent, skipping comments and blank lines", () => {
    const crawlers = readCrawlers(
      "# comment\n\nsearch\tGooglebot\tMozilla/5.0 (compatible; Googlebot/2.1)\ntraining\tGoogle-Extended\t-\n",
    );
    assert.deepEqual(crawlers, [
      {
        crawlerClass: "search",
        token: "Googlebot",
        userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)",
      },
      { crawlerClass: "training", token: "Google-Extended", userAgent: null },
    ]);
  });

  it("refuses an unknown class or a malformed line", () => {
    assert.throws(() => readCrawlers("robots\tX\tX/1.0\n"), /class/);
    assert.throws(() => readCrawlers("search Googlebot\n"), /line 1/);
  });

  it("names the crawlers of all three classes in the tracked list, each user agent with its token", () => {
    const crawlers = readCrawlers(fs.readFileSync(CRAWLERS_FILE, "utf8"));
    const tokens = (crawlerClass) =>
      crawlers.filter((crawler) => crawler.crawlerClass === crawlerClass).map(({ token }) => token);
    for (const token of ["Googlebot", "bingbot", "OAI-SearchBot", "PerplexityBot"]) {
      assert.ok(tokens("search").includes(token), token);
    }
    for (const token of ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended"]) {
      assert.ok(tokens("training").includes(token), token);
    }
    for (const token of ["ChatGPT-User", "Claude-User", "Perplexity-User"]) {
      assert.ok(tokens("agent").includes(token), token);
    }
    for (const { token, userAgent } of crawlers) {
      if (userAgent !== null) assert.ok(userAgent.toLowerCase().includes(token.toLowerCase()));
    }
  });
});

describe("robotsAllows", () => {
  const open =
    "User-agent: *\nContent-Signal: search=yes\nAllow: /\n\nSitemap: https://x/sitemap.xml\n";

  it("allows every path to every crawler under an open group", () => {
    assert.equal(robotsAllows(open, "GPTBot", "/"), true);
    assert.equal(robotsAllows(open, "Googlebot", "/cv"), true);
  });

  it("applies a crawler's own group instead of the wildcard group", () => {
    const text = "User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n";
    assert.equal(robotsAllows(text, "gptbot", "/experience"), false);
    assert.equal(robotsAllows(text, "ClaudeBot", "/experience"), true);
  });

  it("takes the longest matching rule, an allow winning a tie, with wildcards and an end anchor", () => {
    const text = [
      "User-agent: *",
      "Disallow: /ai-roadmap",
      "Allow: /ai-roadmap/diary",
      "Disallow: /*.pdf$",
      "",
    ].join("\n");
    assert.equal(robotsAllows(text, "Googlebot", "/ai-roadmap/events"), false);
    assert.equal(robotsAllows(text, "Googlebot", "/ai-roadmap/diary/2026-11-02"), true);
    assert.equal(robotsAllows(text, "Googlebot", "/files/cv.pdf"), false);
    assert.equal(robotsAllows(text, "Googlebot", "/files/cv.pdf?x"), true);
    assert.equal(robotsAllows(text, "Googlebot", "/experience"), true);
  });

  it("shares rules among the user agents of one group and ignores an empty disallow", () => {
    const text =
      "User-agent: GPTBot\nUser-agent: CCBot\nDisallow: /cv\n\nUser-agent: *\nDisallow:\n";
    assert.equal(robotsAllows(text, "CCBot", "/cv"), false);
    assert.equal(robotsAllows(text, "Googlebot", "/cv"), true);
  });
});

describe("samplePaths", () => {
  it("takes the fixed addresses, then the first case study and the first dated page of the sitemap", () => {
    const xml = [
      "<urlset>",
      "<url><loc>https://site.example.test/</loc></url>",
      "<url><loc>https://site.example.test/case-studies/projects/a</loc></url>",
      "<url><loc>https://site.example.test/case-studies/projects/b</loc></url>",
      "<url><loc>https://site.example.test/colophon</loc><lastmod>2026-11-02T09:30:00.000Z</lastmod></url>",
      "<url><loc>https://elsewhere.example.test/x</loc><lastmod>2026-11-02T09:30:00.000Z</lastmod></url>",
      "</urlset>",
    ].join("\n");
    const paths = samplePaths(xml, "https://site.example.test");
    assert.ok(paths.includes("/"));
    assert.ok(paths.includes("/robots.txt"));
    assert.ok(paths.includes("/cv/pdf"));
    assert.ok(paths.includes("/case-studies/projects/a"));
    assert.ok(!paths.includes("/case-studies/projects/b"));
    assert.ok(paths.includes("/colophon"));
    assert.ok(!paths.includes("/x"));
    assert.equal(new Set(paths).size, paths.length);
  });
});

describe("readOnlyFetch", () => {
  it("refuses every method but GET and HEAD before sending anything", async () => {
    let sent = 0;
    const fetcher = readOnlyFetch(async () => {
      sent += 1;
      return new Response("");
    });
    for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
      await assert.rejects(() => fetcher("https://x.example.test/", { method }), /GET or HEAD/);
    }
    await fetcher("https://x.example.test/", { method: "GET" });
    await fetcher("https://x.example.test/", { method: "HEAD" });
    await fetcher("https://x.example.test/", {});
    assert.equal(sent, 3);
  });
});

describe("checkAccess", () => {
  let server;
  let origin;
  let behaviour;
  const requests = [];
  const crawlers = [
    {
      crawlerClass: "search",
      token: "Googlebot",
      userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)",
    },
    {
      crawlerClass: "training",
      token: "GPTBot",
      userAgent: "Mozilla/5.0 (compatible; GPTBot/1.2)",
    },
    { crawlerClass: "training", token: "Google-Extended", userAgent: null },
    {
      crawlerClass: "agent",
      token: "Claude-User",
      userAgent: "Mozilla/5.0 (compatible; Claude-User/1.0)",
    },
  ];

  const site = {
    robots: () => "User-agent: *\nAllow: /\n\nSitemap: https://site/sitemap.xml\n",
    page: () => [
      200,
      { "content-type": "text/html; charset=utf-8" },
      "<!doctype html><title>x</title>",
    ],
  };

  before(async () => {
    server = http.createServer((request, response) => {
      const userAgent = request.headers["user-agent"] ?? "";
      requests.push({ method: request.method, url: request.url, userAgent });
      const pathname = new URL(request.url ?? "/", "http://site").pathname;
      let answer;
      if (pathname === "/robots.txt") {
        answer = [200, { "content-type": "text/plain" }, behaviour.robots()];
      } else if (pathname === "/sitemap.xml") {
        answer = [
          200,
          { "content-type": "application/xml" },
          `<urlset><url><loc>${origin}/</loc></url></urlset>`,
        ];
      } else if (pathname === "/cv/pdf") {
        answer = [303, { location: `${origin}/cv` }, ""];
      } else {
        answer = behaviour.page(userAgent, pathname);
      }
      const [status, headers, body] = answer;
      response.writeHead(status, headers);
      response.end(request.method === "HEAD" ? undefined : body);
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const address = server.address();
    // The test server listens on every interface, so its own address reaches it.
    const url = new URL(
      `http://${address.family === "IPv6" ? `[${address.address}]` : address.address}`,
    );
    url.port = String(address.port);
    origin = url.origin;
  });

  after(() => new Promise((resolve) => server.close(resolve)));

  beforeEach(() => {
    behaviour = { ...site };
    requests.length = 0;
  });

  it("passes an open site and sends only GET or HEAD, with each crawler's user agent", async () => {
    const result = await checkAccess({ origin, crawlers, delayMs: 0 });
    assert.deepEqual(result.problems, []);
    assert.ok(requests.every(({ method }) => method === "GET" || method === "HEAD"));
    const agents = new Set(requests.map(({ userAgent }) => userAgent));
    assert.ok(agents.has(BROWSER_USER_AGENT));
    for (const crawler of crawlers) {
      if (crawler.userAgent !== null) assert.ok(agents.has(crawler.userAgent), crawler.token);
    }
    // A robots-only token is judged by robots.txt alone.
    assert.ok(
      result.rows.some((row) => row.token === "Google-Extended" && row.robots === "allowed"),
    );
  });

  it("reports a crawler the site refuses by user agent", async () => {
    behaviour.page = (userAgent) =>
      userAgent.includes("GPTBot")
        ? [403, { "content-type": "text/html" }, "Forbidden"]
        : site.page();
    const { problems } = await checkAccess({ origin, crawlers, delayMs: 0 });
    assert.ok(problems.length > 0);
    assert.ok(
      problems.every((problem) => problem.startsWith("GPTBot ")),
      problems.join("\n"),
    );
    assert.ok(problems.some((problem) => /403/.test(problem)));
  });

  it("reports a challenge page and a rate limit", async () => {
    behaviour.page = (userAgent, pathname) => {
      if (userAgent.includes("Claude-User")) {
        return [200, { "content-type": "text/html" }, "<title>Just a moment...</title> captcha"];
      }
      if (userAgent.includes("Googlebot") && pathname === "/experience") {
        return [429, { "content-type": "text/plain" }, "slow down"];
      }
      return site.page();
    };
    const { problems } = await checkAccess({ origin, crawlers, delayMs: 0 });
    assert.ok(
      problems.some((problem) => /^Claude-User .*challenge/.test(problem)),
      problems.join("\n"),
    );
    assert.ok(problems.some((problem) => /^Googlebot \/experience.*429/.test(problem)));
  });

  it("reports a crawler robots.txt blocks, robots-only tokens included", async () => {
    behaviour.robots = () =>
      "User-agent: Google-Extended\nDisallow: /\n\nUser-agent: *\nAllow: /\n";
    const { problems } = await checkAccess({ origin, crawlers, delayMs: 0 });
    assert.ok(problems.some((problem) => /^Google-Extended .*robots\.txt/.test(problem)));
  });

  it("reports a noindex header on a page meant for search", async () => {
    behaviour.page = () => [
      200,
      { "content-type": "text/html", "x-robots-tag": "noindex, nofollow" },
      "<!doctype html>",
    ];
    const { problems } = await checkAccess({ origin, crawlers, delayMs: 0 });
    assert.ok(
      problems.some((problem) => /^Googlebot \/: .*noindex/.test(problem)),
      problems.join("\n"),
    );
  });
});
