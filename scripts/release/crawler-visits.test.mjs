// Behaviour of the crawler visit report infra/scripts/crawler-visits.sh (infra/README.md, "Crawler
// visits"): visits counted by crawler class, crawler and route from nginx access logs in
// the `combined` format, plain or rotated and compressed, classified by infra/crawlers.tsv, and no
// visitor's address in the output.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { after, before, describe, it } from "node:test";

const SCRIPT = path.join(import.meta.dirname, "..", "..", "infra", "scripts", "crawler-visits.sh");

const AGENTS = {
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  bingbot: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  gptbot:
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
  claudeUser:
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  oddBot: "SomeNewCrawler/0.1 (+https://crawler.example.test/bot)",
  browser:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
};

// Documentation addresses (RFC 5737), never a real visitor's.
function line(address, time, request, status, agent) {
  return `${address} - - [${time}] "${request}" ${status} 512 "-" "${agent}"`;
}

let folder;
let plain;
let rotated;

before(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "crawler-visits-"));
  plain = path.join(folder, "access.log");
  rotated = path.join(folder, "access.log.2.gz");
  fs.writeFileSync(
    rotated,
    zlib.gzipSync(
      `${[
        line("192.0.2.10", "17/Dec/2026:23:59:01 +0000", "GET /cv HTTP/2.0", 200, AGENTS.googlebot),
        line(
          "192.0.2.11",
          "17/Dec/2026:23:59:02 +0000",
          "GET /?utm_source=x HTTP/2.0",
          200,
          AGENTS.gptbot,
        ),
      ].join("\n")}\n`,
    ),
  );
  fs.writeFileSync(
    plain,
    `${[
      line("192.0.2.10", "18/Dec/2026:08:00:00 +0000", "GET / HTTP/2.0", 200, AGENTS.googlebot),
      line(
        "192.0.2.10",
        "18/Dec/2026:08:00:01 +0000",
        "GET /experience HTTP/2.0",
        200,
        AGENTS.googlebot,
      ),
      line(
        "192.0.2.12",
        "18/Dec/2026:08:00:02 +0000",
        "HEAD /cv/pdf HTTP/1.1",
        303,
        AGENTS.bingbot,
      ),
      line(
        "198.51.100.7",
        "18/Dec/2026:08:00:03 +0000",
        "GET /missing HTTP/2.0",
        404,
        AGENTS.gptbot,
      ),
      line(
        "203.0.113.9",
        "18/Dec/2026:08:00:04 +0000",
        "GET /colophon HTTP/2.0",
        200,
        AGENTS.claudeUser,
      ),
      line(
        "203.0.113.9",
        "18/Dec/2026:08:00:05 +0000",
        "GET /robots.txt HTTP/2.0",
        200,
        AGENTS.oddBot,
      ),
      line("203.0.113.50", "18/Dec/2026:08:00:06 +0000", "GET / HTTP/2.0", 200, AGENTS.browser),
      line("203.0.113.50", "18/Dec/2026:08:00:07 +0000", "-", 400, "-"),
    ].join("\n")}\n`,
  );
});

after(() => fs.rmSync(folder, { recursive: true, force: true }));

function report(...files) {
  const result = spawnSync("bash", [SCRIPT, ...files], { encoding: "utf8" });
  return result;
}

describe("crawler-visits.sh", () => {
  it("counts visits by class and crawler, with their statuses, over plain and compressed logs", () => {
    const { status, stdout, stderr } = report(rotated, plain);
    assert.equal(status, 0, stderr);
    assert.match(stdout, /^From 17\/Dec\/2026:23:59:01 \+0000 to 18\/Dec\/2026:08:00:07 \+0000$/m);
    assert.match(stdout, /^search\s+Googlebot\s+3\s+3\s+0\s+0\s+0$/m);
    assert.match(stdout, /^search\s+bingbot\s+1\s+0\s+1\s+0\s+0$/m);
    assert.match(stdout, /^training\s+GPTBot\s+2\s+1\s+0\s+1\s+0$/m);
    assert.match(stdout, /^agent\s+Claude-User\s+1\s+1\s+0\s+0\s+0$/m);
    assert.match(stdout, /^other-bot\s+unlisted\s+1\s+1\s+0\s+0\s+0$/m);
    assert.match(stdout, /^Requests not from a crawler: 2$/m);
  });

  it("counts each class's visits by route, without the query string", () => {
    const { stdout } = report(rotated, plain);
    assert.match(stdout, /^search\s+\/\s+1$/m);
    assert.match(stdout, /^search\s+\/cv\s+1$/m);
    assert.match(stdout, /^search\s+\/cv\/pdf\s+1$/m);
    assert.match(stdout, /^training\s+\/\s+1$/m);
    assert.match(stdout, /^training\s+\/missing\s+1$/m);
    assert.match(stdout, /^agent\s+\/colophon\s+1$/m);
    assert.doesNotMatch(stdout, /utm_source/);
  });

  it("never prints a visitor's address or user agent", () => {
    const { stdout } = report(rotated, plain);
    for (const address of ["192.0.2.", "198.51.100.", "203.0.113."]) {
      assert.ok(!stdout.includes(address), address);
    }
    assert.ok(!stdout.includes("Chrome/131"));
    assert.ok(!stdout.includes("SomeNewCrawler"));
  });

  it("takes the time span only from a bracketed timestamp, never from an odd line", () => {
    const odd = [
      "192.0.2.99 - - ",
      `192.0.2.98 - - [not a time] "GET / HTTP/2.0" 200 1 "-" "${AGENTS.googlebot}"`,
      "192.0.2.97 [18/Dec/2026:09:00:00 +0000 truncated",
      line("192.0.2.96", "18/Dec/2026:09:00:01 +0000", "GET /cv HTTP/2.0", 200, AGENTS.googlebot),
      "192.0.2.95 - -",
    ].join("\n");
    const { status, stdout, stderr } = spawnSync("bash", [SCRIPT], {
      input: `${odd}\n`,
      encoding: "utf8",
    });
    assert.equal(status, 0, stderr);
    assert.match(stdout, /^From 18\/Dec\/2026:09:00:01 \+0000 to 18\/Dec\/2026:09:00:01 \+0000$/m);
    assert.ok(!stdout.includes("192.0.2."), stdout);
  });

  it("says so when no line has a timestamp, and prints no address", () => {
    const { status, stdout } = spawnSync("bash", [SCRIPT], {
      input: "192.0.2.99 - - \n",
      encoding: "utf8",
    });
    assert.equal(status, 0);
    assert.ok(!stdout.includes("192.0.2."), stdout);
  });

  it("reads standard input without a file, and refuses a missing file", () => {
    const piped = spawnSync("bash", [SCRIPT], { input: fs.readFileSync(plain), encoding: "utf8" });
    assert.equal(piped.status, 0, piped.stderr);
    assert.match(piped.stdout, /^search\s+Googlebot\s+2\s+2\s+0\s+0\s+0$/m);
    const missing = report(path.join(folder, "nope.log"));
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /cannot read/);
  });
});
