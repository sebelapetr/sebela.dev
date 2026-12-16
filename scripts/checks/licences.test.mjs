// Behaviour of the dependency licence check (docs/testing.md, CI): every installed npm and Python
// dependency, transitive and development ones included, has a licence that the allow-list of
// scripts/checks/licences-policy.json admits, or an exception with a reason for exactly the
// licence it declares. Metadata without a usable licence needs a resolution with a reason. The
// check itself runs on the installed workspace in the quality job; these tests use fixtures.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import {
  admits,
  evaluate,
  markdownReport,
  normalise,
  npmPackages,
  pythonLicence,
} from "./licences.mjs";

const policyFile = path.join(import.meta.dirname, "licences-policy.json");

const aliases = {
  "Apache License, Version 2.0": "Apache-2.0",
  "OSI Approved :: MIT License": "MIT",
  "OSI Approved :: BSD License": null,
};

describe("normalise", () => {
  it("keeps an SPDX expression and replaces a known alias", () => {
    assert.equal(normalise("MIT", aliases), "MIT");
    assert.equal(normalise("(MIT OR Apache-2.0)", aliases), "(MIT OR Apache-2.0)");
    assert.equal(normalise("Apache License, Version 2.0", aliases), "Apache-2.0");
  });

  it("answers at once on a long, unclosed group of classifiers", { timeout: 2000 }, () => {
    const value = `(a) AND (${"a) AND (".repeat(40)}`;
    assert.equal(normalise(value, aliases), null);
  });

  it("gives null for missing, unknown, ambiguous and pointer licences", () => {
    for (const raw of [
      undefined,
      "",
      "Unknown",
      "UNLICENSED",
      "SEE LICENSE IN LICENSE",
      "OSI Approved :: BSD License",
      "Some custom licence text",
    ]) {
      assert.equal(normalise(raw, aliases), null, String(raw));
    }
  });
});

describe("admits", () => {
  const allowed = ["MIT", "Apache-2.0", "BSD-3-Clause"];

  it("admits a single allowed identifier and rejects another", () => {
    assert.equal(admits("MIT", allowed), true);
    assert.equal(admits("MPL-2.0", allowed), false);
  });

  it("needs one allowed side of OR and both sides of AND", () => {
    assert.equal(admits("(MPL-2.0 OR Apache-2.0)", allowed), true);
    assert.equal(admits("EPL-2.0 OR GPL-3.0-or-later", allowed), false);
    assert.equal(admits("MIT AND BSD-3-Clause", allowed), true);
    assert.equal(admits("MPL-2.0 AND (Apache-2.0 OR MIT)", allowed), false);
  });

  it("treats an identifier with an exception clause as its own licence", () => {
    assert.equal(admits("Apache-2.0 WITH LLVM-exception", allowed), false);
    assert.equal(
      admits("Apache-2.0 WITH LLVM-exception", [...allowed, "Apache-2.0 WITH LLVM-exception"]),
      true,
    );
  });

  it("rejects an expression it cannot parse", () => {
    assert.equal(admits("MIT OR", allowed), false);
    assert.equal(admits("(MIT", allowed), false);
  });
});

describe("pythonLicence", () => {
  const metadata = (headers) => `Metadata-Version: 2.4\nName: x\n${headers}\n\nLicense: in body\n`;

  it("prefers License-Expression, then a one-line License, then the licence classifiers", () => {
    assert.equal(pythonLicence(metadata("License-Expression: MIT\nLicense: Apache-2.0")), "MIT");
    assert.equal(pythonLicence(metadata("License: BSD-3-Clause")), "BSD-3-Clause");
    assert.equal(
      pythonLicence(metadata("Classifier: License :: OSI Approved :: MIT License")),
      "OSI Approved :: MIT License",
    );
  });

  it("joins several classifiers with AND, the conservative reading", () => {
    assert.equal(
      pythonLicence(
        metadata(
          [
            "Classifier: License :: OSI Approved :: MIT License",
            "Classifier: License :: OSI Approved :: Apache Software License",
          ].join("\n"),
        ),
      ),
      "(OSI Approved :: MIT License) AND (OSI Approved :: Apache Software License)",
    );
  });

  it("skips a License field that holds the whole licence text", () => {
    assert.equal(
      pythonLicence(
        metadata("License: Copyright (c) someone\n        Permission is hereby granted"),
      ),
      null,
    );
  });

  it("reads only the headers, not the description", () => {
    assert.equal(
      pythonLicence("Metadata-Version: 2.4\nName: x\n\nLicense-Expression: MIT\n"),
      null,
    );
  });
});

describe("npmPackages", () => {
  it("lists one package per name and version from `pnpm licenses list --json`", () => {
    assert.deepEqual(
      npmPackages({
        MIT: [{ name: "a", versions: ["1.0.0", "2.0.0"], license: "MIT" }],
        "(MIT OR CC0-1.0)": [{ name: "b", versions: ["3.0.0"], license: "(MIT OR CC0-1.0)" }],
        Unknown: [{ name: "c", versions: ["0.1.0"], license: "Unknown" }],
      }),
      [
        { ecosystem: "npm", name: "a", version: "1.0.0", declared: "MIT" },
        { ecosystem: "npm", name: "a", version: "2.0.0", declared: "MIT" },
        { ecosystem: "npm", name: "b", version: "3.0.0", declared: "(MIT OR CC0-1.0)" },
        { ecosystem: "npm", name: "c", version: "0.1.0", declared: "Unknown" },
      ],
    );
  });
});

describe("evaluate", () => {
  const policy = {
    allowed: ["MIT", "Apache-2.0"],
    aliases: { "Apache License, Version 2.0": "Apache-2.0" },
    resolutions: [
      {
        ecosystem: "npm",
        name: "unknown-but-mit",
        licence: "MIT",
        reason: "The package ships an MIT licence file but declares none.",
      },
    ],
    exceptions: [
      {
        ecosystem: "npm",
        name: "native-binary-*",
        licence: "MPL-2.0",
        reason: "Build tool only, used unmodified.",
      },
      {
        ecosystem: "python",
        name: "certifi",
        licence: "MPL-2.0",
        reason: "Certificate data, unmodified.",
      },
      {
        ecosystem: "npm",
        name: "gone",
        licence: "MPL-2.0",
        reason: "No longer installed.",
      },
    ],
  };
  const pkg = (ecosystem, name, declared) => ({ ecosystem, name, version: "1.0.0", declared });

  it("allows, resolves and excepts, and names unused policy entries", () => {
    const result = evaluate(
      [
        pkg("npm", "a", "MIT"),
        pkg("python", "b", "Apache License, Version 2.0"),
        pkg("npm", "unknown-but-mit", "Unknown"),
        pkg("npm", "native-binary-linux-x64", "MPL-2.0"),
        pkg("python", "certifi", "MPL-2.0"),
      ],
      policy,
    );
    assert.deepEqual(result.problems, []);
    assert.deepEqual(
      result.packages.map(({ name, licence, status }) => [name, licence, status]),
      [
        ["a", "MIT", "allowed"],
        ["b", "Apache-2.0", "allowed"],
        ["unknown-but-mit", "MIT", "allowed"],
        ["native-binary-linux-x64", "MPL-2.0", "exception"],
        ["certifi", "MPL-2.0", "exception"],
      ],
    );
    assert.deepEqual(result.unused, ["exception npm gone (MPL-2.0)"]);
  });

  it("refuses a licence outside the allow-list and an unknown licence", () => {
    const result = evaluate(
      [pkg("npm", "copyleft", "GPL-3.0-only"), pkg("python", "mystery", undefined)],
      policy,
    );
    assert.deepEqual(result.problems, [
      "npm copyleft@1.0.0: GPL-3.0-only is outside the allow-list and has no exception",
      "python mystery@1.0.0: no licence in its metadata (declared: none); add a resolution with a reason",
    ]);
  });

  it("refuses an exception whose package now declares another licence", () => {
    const result = evaluate([pkg("python", "certifi", "MPL-2.0 OR GPL-2.0-only")], policy);
    assert.deepEqual(result.problems, [
      "python certifi@1.0.0: MPL-2.0 OR GPL-2.0-only is outside the allow-list and has no exception",
    ]);
  });

  it("refuses a policy entry without a reason", () => {
    const result = evaluate([pkg("npm", "a", "MIT")], {
      ...policy,
      exceptions: [{ ecosystem: "npm", name: "a", licence: "MPL-2.0", reason: " " }],
    });
    assert.deepEqual(result.problems, ["exception npm a (MPL-2.0) has no reason"]);
  });
});

describe("markdownReport", () => {
  it("counts packages per ecosystem and licence and lists the exceptions", () => {
    const report = markdownReport(
      evaluate(
        [
          { ecosystem: "npm", name: "a", version: "1.0.0", declared: "MIT" },
          { ecosystem: "npm", name: "b", version: "1.0.0", declared: "MIT" },
          { ecosystem: "python", name: "certifi", version: "2026.1.1", declared: "MPL-2.0" },
        ],
        {
          allowed: ["MIT"],
          aliases: {},
          resolutions: [],
          exceptions: [
            { ecosystem: "python", name: "certifi", licence: "MPL-2.0", reason: "Data only." },
          ],
        },
      ),
    );
    assert.match(report, /\| npm +\| MIT +\| 2 +\|/);
    assert.match(report, /\| python +\| MPL-2\.0 +\| 1 +\|/);
    assert.match(report, /certifi@2026\.1\.1.*MPL-2\.0.*Data only\./);
    assert.match(report, /3 packages: 2 npm, 1 Python/);
  });
});

describe("the repository's policy", () => {
  const policy = JSON.parse(fs.readFileSync(policyFile, "utf8"));

  it("allows only permissive, OSI-approved licences", () => {
    const permissive = new Set([
      "0BSD",
      "Apache-2.0",
      "BlueOak-1.0.0",
      "BSD-2-Clause",
      "BSD-3-Clause",
      "ISC",
      "MIT",
      "MIT-0",
      "Python-2.0",
      "Unlicense",
      "Zlib",
    ]);
    for (const licence of policy.allowed) assert.ok(permissive.has(licence), licence);
  });

  it("gives every resolution and exception a reason", () => {
    const result = evaluate([], policy);
    assert.deepEqual(result.problems, []);
  });
});

describe("review of #666", () => {
  const policy = {
    allowed: ["MIT", "Apache-2.0"],
    aliases: { "OSI Approved :: MIT License": "MIT" },
    resolutions: [],
    exceptions: [
      {
        ecosystem: "python",
        name: "typing-extensions",
        licence: "PSF-2.0",
        reason: "Permissive.",
      },
    ],
  };
  const pkg = (ecosystem, name, declared) => ({ ecosystem, name, version: "1.0.0", declared });

  it("keeps the grouping of a parenthesised AND, so a disallowed part is refused", () => {
    assert.equal(
      normalise("(MIT OR Apache-2.0) AND (GPL-2.0-only)", {}),
      "(MIT OR Apache-2.0) AND (GPL-2.0-only)",
    );
    const result = evaluate(
      [pkg("npm", "mixed", "(MIT OR Apache-2.0) AND (GPL-2.0-only)")],
      policy,
    );
    assert.deepEqual(result.problems, [
      "npm mixed@1.0.0: (MIT OR Apache-2.0) AND (GPL-2.0-only) is outside the allow-list and has no exception",
    ]);
  });

  it("keeps the grouping of classifier aliases joined with AND", () => {
    assert.equal(
      normalise("(OSI Approved :: MIT License) AND (OSI Approved :: MIT License)", policy.aliases),
      "(MIT) AND (MIT)",
    );
  });

  it("matches Python names the PyPI way: case, dots, hyphens and underscores alike", () => {
    for (const name of ["typing_extensions", "Typing.Extensions", "typing--extensions"]) {
      const result = evaluate([pkg("python", name, "PSF-2.0")], policy);
      assert.deepEqual(result.problems, [], name);
      assert.equal(result.packages[0].status, "exception");
    }
    const npm = evaluate([pkg("npm", "typing_extensions", "PSF-2.0")], {
      ...policy,
      exceptions: [{ ...policy.exceptions[0], ecosystem: "npm" }],
    });
    assert.equal(npm.packages[0].status, "refused", "npm names are compared exactly");
  });
});

describe("the repository's policy, after review", () => {
  const policy = JSON.parse(fs.readFileSync(policyFile, "utf8"));

  it("names lightningcss's platform packages exactly, not by a pattern", () => {
    const names = policy.exceptions
      .map((entry) => entry.name)
      .filter((name) => name.startsWith("lightningcss"));
    assert.ok(names.includes("lightningcss-linux-x64-gnu"));
    assert.ok(names.includes("lightningcss-linux-arm64-gnu"));
    for (const name of names) assert.ok(!name.includes("*"), name);
  });

  it("says the allow-list awaits the owner's approval", () => {
    assert.match(policy.$comment, /proposed; owner approval pending in #411/);
  });
});
