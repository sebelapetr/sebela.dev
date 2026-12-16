// Behaviour of the documentation link check (docs/testing.md, CI): every link inside the
// repository from README.md, CONTRIBUTING.md, SECURITY.md, docs/ and the AGENTS.md files leads
// to a tracked file or folder, and an anchor to a heading or an explicit anchor of the Markdown
// file it names. Outside links are left to the weekly external link check. The last test runs on
// the repository itself, so a broken link fails `node --test scripts/`.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import {
  checkLinks,
  documentationFiles,
  extractLinks,
  githubSlug,
  markdownAnchors,
} from "./doc-links.mjs";

const root = path.join(import.meta.dirname, "..", "..");

describe("githubSlug", () => {
  it("lower-cases, drops punctuation and joins words with hyphens", () => {
    assert.equal(githubSlug("Toolchain and workspace"), "toolchain-and-workspace");
    assert.equal(githubSlug("What CI validates?"), "what-ci-validates");
    assert.equal(githubSlug("Paid runs: ask first (USD)"), "paid-runs-ask-first-usd");
  });

  it("keeps hyphens, underscores, digits and letters outside ASCII", () => {
    assert.equal(githubSlug("node_modules and 0026-eval"), "node_modules-and-0026-eval");
    assert.equal(githubSlug("Petr Šebela"), "petr-šebela");
  });

  it("keeps consecutive hyphens where punctuation stood between spaces", () => {
    assert.equal(githubSlug("Red – green"), "red--green");
  });
});

describe("markdownAnchors", () => {
  it("collects heading slugs, numbering repeated ones, without inline formatting", () => {
    const anchors = markdownAnchors(
      [
        "# Title",
        "## The `check:config` task",
        "## [Linked](other.md) **bold** heading",
        "## <code>Tagged</code> heading",
        "## Notes",
        "### Notes",
        "Setext heading",
        "--------------",
      ].join("\n"),
    );
    for (const expected of [
      "title",
      "the-checkconfig-task",
      "linked-bold-heading",
      "tagged-heading",
      "notes",
      "notes-1",
      "setext-heading",
    ]) {
      assert.ok(anchors.has(expected), `missing ${expected}: ${[...anchors].join(", ")}`);
    }
  });

  it("collects explicit HTML anchors and ignores headings in code blocks", () => {
    const anchors = markdownAnchors(
      ['<a id="custom"></a>', '<a name="legacy"></a>', "```", "# Not a heading", "```"].join("\n"),
    );
    assert.ok(anchors.has("custom"));
    assert.ok(anchors.has("legacy"));
    assert.ok(!anchors.has("not-a-heading"));
  });
});

describe("extractLinks", () => {
  it("finds inline links, images, reference definitions and HTML links with their lines", () => {
    const links = extractLinks(
      [
        "See [the docs](docs/testing.md#ci) and ![logo](media/logo.svg 'Logo').",
        "",
        "[ref]: ../GLOSSARY.md",
        '<a href="SECURITY.md">security</a>',
        "[angle](<docs/a b.md>)",
      ].join("\n"),
    );
    assert.deepEqual(links, [
      { target: "docs/testing.md#ci", line: 1 },
      { target: "media/logo.svg", line: 1 },
      { target: "../GLOSSARY.md", line: 3 },
      { target: "SECURITY.md", line: 4 },
      { target: "docs/a b.md", line: 5 },
    ]);
  });

  it("ignores code blocks and inline code", () => {
    const links = extractLinks(
      [
        "```md",
        "[x](missing.md)",
        "```",
        "Use `[y](missing.md)` literally.",
        "~~~",
        "[z](z)",
        "~~~",
      ].join("\n"),
    );
    assert.deepEqual(links, []);
  });

  it("keeps parentheses that balance inside a target", () => {
    assert.deepEqual(extractLinks("[w](docs/a_(b).md)"), [{ target: "docs/a_(b).md", line: 1 }]);
  });
});

describe("documentationFiles", () => {
  it("selects the root documents, docs/ Markdown and every AGENTS.md", () => {
    assert.deepEqual(
      documentationFiles([
        "README.md",
        "CONTRIBUTING.md",
        "SECURITY.md",
        "CHANGELOG.md",
        "docs/testing.md",
        "docs/decisions/0001-x.md",
        "docs/image.png",
        "AGENTS.md",
        "apps/web/AGENTS.md",
        "apps/web/README.md",
        ".plan/00-overview/prd.md",
      ]),
      [
        "README.md",
        "CONTRIBUTING.md",
        "SECURITY.md",
        "docs/testing.md",
        "docs/decisions/0001-x.md",
        "AGENTS.md",
        "apps/web/AGENTS.md",
      ],
    );
  });
});

describe("checkLinks", () => {
  const tracked = [
    "README.md",
    "docs/testing.md",
    "docs/decisions/0001-x.md",
    "apps/web/AGENTS.md",
    "apps/web/src/index.ts",
    "LICENSE",
  ];
  const contents = {
    "README.md": [
      "[ok](docs/testing.md#ci)",
      "[folder](apps/web/)",
      "[folder without slash](apps/web)",
      "[licence](LICENSE)",
      "[outside](https://example.org/missing)",
      "[mail](mailto:someone@example.org)",
      "[here](#readme-title)",
      "[root-relative](/docs/testing.md)",
      "[line anchor](apps/web/src/index.ts#L10)",
      "[encoded](docs/testing.md#ci%2Dsection)",
      "# README title",
    ].join("\n"),
    "docs/testing.md": [
      "# Testing",
      "## CI",
      "## CI section",
      "[up](../README.md)",
      "[decision](decisions/0001-x.md)",
    ].join("\n"),
    "docs/decisions/0001-x.md": "# X\n",
    "apps/web/AGENTS.md": "[source](src/index.ts)\n",
  };
  const read = (file) => contents[file];

  it("accepts links to tracked files, folders and existing anchors", () => {
    assert.deepEqual(checkLinks({ files: Object.keys(contents), tracked, read }), []);
  });

  it("reports a missing file, an untracked file, a missing anchor and a path outside", () => {
    const broken = {
      "docs/testing.md": [
        "# Testing",
        "[gone](removed.md)",
        "[secret](../.env.local)",
        "[anchor](../README.md#no-such-heading)",
        "[self](#nowhere)",
        "[outside](../../elsewhere.md)",
      ].join("\n"),
      "README.md": "# Readme\n",
    };
    const problems = checkLinks({
      files: ["docs/testing.md"],
      tracked: ["README.md", "docs/testing.md"],
      read: (file) => broken[file],
    });
    assert.deepEqual(
      problems.map(({ file, line, target, reason }) => [file, line, target, reason]),
      [
        ["docs/testing.md", 2, "removed.md", "no tracked file or folder docs/removed.md"],
        ["docs/testing.md", 3, "../.env.local", "no tracked file or folder .env.local"],
        [
          "docs/testing.md",
          4,
          "../README.md#no-such-heading",
          "README.md has no anchor #no-such-heading",
        ],
        ["docs/testing.md", 5, "#nowhere", "docs/testing.md has no anchor #nowhere"],
        ["docs/testing.md", 6, "../../elsewhere.md", "leads outside the repository"],
      ],
    );
  });
});

describe("this repository", () => {
  it("has no broken link inside the repository in its documentation", () => {
    const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
      .split("\0")
      .filter(Boolean);
    const problems = checkLinks({
      files: documentationFiles(tracked),
      tracked,
      read: (file) => fs.readFileSync(path.join(root, file), "utf8"),
    });
    assert.deepEqual(
      problems.map(({ file, line, target, reason }) => `${file}:${line} ${target}: ${reason}`),
      [],
    );
  });
});

describe("review of #666", () => {
  it("reduces headings as GitHub renders them: reference links, emphasis, strike-through, entities", () => {
    const anchors = markdownAnchors(
      [
        "## [Referenced][ref] heading",
        "## [Collapsed][] and [shortcut] links",
        "## _Emphasis_ and __strong__ and ~~struck~~ text",
        "## snake_case_name stays",
        "## Fish &amp; chips &#39;n&#x27; peas",
      ].join("\n"),
    );
    for (const expected of [
      "referenced-heading",
      "collapsed-and-shortcut-links",
      "emphasis-and-strong-and-struck-text",
      "snake_case_name-stays",
      "fish--chips-n-peas",
    ]) {
      assert.ok(anchors.has(expected), `missing ${expected}: ${[...anchors].join(", ")}`);
    }
  });

  it("sees a fence indented inside a list item as code", () => {
    const markdown = [
      "- Item:",
      "",
      "    ```md",
      "    [x](missing.md)",
      "    ```",
      "",
      "[y](y.md)",
    ].join("\n");
    assert.deepEqual(extractLinks(markdown), [{ target: "y.md", line: 7 }]);
    assert.ok(
      !markdownAnchors(["  ```", "  # Not a heading", "  ```"].join("\n")).has("not-a-heading"),
    );
  });

  it("recognises single-quoted and unquoted HTML attributes", () => {
    assert.deepEqual(
      extractLinks(`<a href='one.md'>1</a> <a href=two.md>2</a> <img src="three.png">`),
      [
        { target: "one.md", line: 1 },
        { target: "two.md", line: 1 },
        { target: "three.png", line: 1 },
      ],
    );
    assert.ok(markdownAnchors("<a id='single'></a>").has("single"));
  });

  it("does not check a line anchor or the anchor of a link with a query", () => {
    const contents = {
      "README.md": ["[plain](docs/a.md?plain=1#L5)", "[lines](docs/a.md#L5-L9)"].join("\n"),
      "docs/a.md": "# A\n",
    };
    assert.deepEqual(
      checkLinks({
        files: ["README.md"],
        tracked: Object.keys(contents),
        read: (file) => contents[file],
      }),
      [],
    );
  });

  it("extracts links in time linear in the length of a line", () => {
    const line = (count) => "[a](b ](".repeat(count) + "`x ".repeat(count) + "<a ".repeat(count);
    const cpu = (count) => {
      let best = Infinity;
      for (let run = 0; run < 3; run += 1) {
        const text = line(count);
        const start = process.cpuUsage();
        extractLinks(text);
        markdownAnchors(`# ${text}`);
        const used = process.cpuUsage(start);
        best = Math.min(best, used.user + used.system);
      }
      return best;
    };
    const quarter = Math.max(cpu(1500), 1000);
    const whole = cpu(6000);
    // Linear work stays near four times the quarter; quadratic work reaches sixteen.
    assert.ok(whole < quarter * 8, `quarter ${quarter} µs, whole ${whole} µs`);
  });
});
