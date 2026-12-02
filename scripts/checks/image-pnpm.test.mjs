// The container images install pnpm with `npm ci` from infra/pnpm, whose npm lockfile pins pnpm and
// its platform executables by integrity hash (infra/README.md, pnpm in the images). These tests keep
// that installation at the version of `packageManager` in package.json, fully hashed, and the only
// way an image gets pnpm: an `npm install` in a Dockerfile is pinned by version only.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.join(import.meta.dirname, "..", "..");
const readJson = (...segments) => JSON.parse(readFileSync(path.join(root, ...segments), "utf8"));

const packageManager = readJson("package.json").packageManager;
const pnpmVersion = /^pnpm@(\d+\.\d+\.\d+)$/.exec(packageManager)?.[1];
const manifest = readJson("infra", "pnpm", "package.json");
const lockfile = readJson("infra", "pnpm", "package-lock.json");

const dockerfiles = readdirSync(path.join(root, "apps"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => path.join("apps", entry.name, "Dockerfile"))
  .filter((file) => existsSync(path.join(root, file)));

describe("pnpm in the images", () => {
  it("is the exact version of packageManager", () => {
    assert.ok(pnpmVersion, `packageManager is not an exact pnpm version: ${packageManager}`);
    assert.deepEqual(
      manifest.dependencies,
      { pnpm: pnpmVersion },
      "infra/pnpm and packageManager in package.json must name the same pnpm; move both together",
    );
    assert.equal(lockfile.packages[""].dependencies.pnpm, pnpmVersion);
    assert.equal(lockfile.packages["node_modules/pnpm"].version, pnpmVersion);
  });

  it("is locked with an integrity hash for every package", () => {
    const packages = Object.entries(lockfile.packages).filter(([name]) => name !== "");
    assert.ok(packages.length > 0);
    for (const [name, entry] of packages) {
      assert.match(entry.integrity ?? "", /^sha512-/, `${name} has no sha512 integrity`);
    }
  });

  it("is installed by npm ci in every image, never by npm install", () => {
    assert.ok(dockerfiles.length > 0);
    for (const file of dockerfiles) {
      const text = readFileSync(path.join(root, file), "utf8");
      assert.doesNotMatch(text, /\bnpm\s+(install|i|update|install-test)\b/, file);
      if (/\bpnpm\b/.test(text.replaceAll(/^#.*$/gm, ""))) {
        assert.match(text, /^RUN npm ci --prefix \/opt\/pnpm /m, file);
      }
    }
  });
});

describe("npm in the runtime stage", () => {
  // npm only installs pnpm, in the stage that builds; the running image does not ship it, so the
  // npm the Node.js base image bundles (and every package inside it) is no part of what runs and is
  // scanned (docs/release-workflow.md, Image scan).
  it("is removed in every Node.js image's runtime stage", () => {
    for (const file of dockerfiles) {
      const text = readFileSync(path.join(root, file), "utf8");
      // A Python image (the AI service) has no Node.js base and so no bundled npm to remove.
      if (!/^FROM node:\S+ AS base$/m.test(text)) continue;
      const runtime = text.split(/^FROM .* AS runtime$/m)[1];
      assert.ok(runtime, `${file} has no runtime stage`);
      assert.match(
        runtime,
        /^RUN rm -rf \/usr\/local\/lib\/node_modules\/npm \/usr\/local\/bin\/npm \/usr\/local\/bin\/npx$/m,
        `${file}: the runtime stage must remove the bundled npm`,
      );
    }
  });
});

describe("pnpm in the runtime stage", () => {
  // pnpm installs the production dependencies and is not needed to run: the commands are `node`.
  // pnpm bundles its own dependencies (such as `tar`) under /opt/pnpm, so a runtime stage that
  // inherits it from the base stage removes it right after its last pnpm command, in the same
  // layer, and it is no part of what runs and is scanned (docs/release-workflow.md, Image scan).
  it("is removed after the production install in every runtime stage that has it", () => {
    const removal = /&& rm -rf \/opt\/pnpm \/usr\/local\/bin\/pnpm$/m;
    let checked = 0;
    for (const file of dockerfiles) {
      const text = readFileSync(path.join(root, file), "utf8");
      const runtime = text.split(/^FROM .* AS runtime$/m)[1];
      assert.ok(runtime, `${file} has no runtime stage`);
      const runtimeFrom = /^FROM (\S+) AS runtime$/m.exec(text)[1];
      const baseStage = text.split(/^FROM .* AS base$/m)[1]?.split(/^FROM /m)[0] ?? "";
      const inheritsPnpm =
        runtimeFrom === "base" && /^RUN npm ci --prefix \/opt\/pnpm /m.test(baseStage);
      const code = runtime.replaceAll(/^#.*$/gm, "");
      if (!inheritsPnpm) {
        assert.doesNotMatch(code, /\bpnpm\s/, `${file}: the runtime stage has no pnpm to run`);
        continue;
      }
      checked += 1;
      const match = removal.exec(code);
      assert.ok(match, `${file}: the runtime stage must remove pnpm after its production install`);
      const after = code.slice(match.index + match[0].length);
      assert.doesNotMatch(after, /\bpnpm\s/, `${file}: nothing may run pnpm after its removal`);
      const removingRun = code.slice(code.lastIndexOf("\nRUN ", match.index), match.index);
      assert.match(
        removingRun,
        /pnpm install --frozen-lockfile --ignore-scripts --prod /,
        `${file}: pnpm must be removed in the layer of the production install`,
      );
    }
    assert.ok(checked > 0, "no runtime stage inherits pnpm");
  });
});

describe("pip in the runtime stage", () => {
  // uv builds the virtual environment of a Python image and nothing runs pip, so the pip the Python
  // base image bundles (and the packages it vendors) is no part of what runs and is scanned
  // (docs/release-workflow.md, Image scan).
  it("is removed in every Python image's runtime stage", () => {
    const pythonImages = dockerfiles.filter((file) =>
      /^FROM python:\S+ AS base$/m.test(readFileSync(path.join(root, file), "utf8")),
    );
    assert.ok(pythonImages.length > 0, "no Python image found");
    for (const file of pythonImages) {
      const runtime = readFileSync(path.join(root, file), "utf8").split(/^FROM .* AS runtime$/m)[1];
      assert.ok(runtime, `${file} has no runtime stage`);
      assert.match(
        runtime,
        /^RUN rm -rf \/usr\/local\/bin\/pip \/usr\/local\/bin\/pip3 \/usr\/local\/bin\/pip3\.\* \/usr\/local\/lib\/python3\.\*\/site-packages\/pip \/usr\/local\/lib\/python3\.\*\/site-packages\/pip-\*\.dist-info && ! python -c "import pip" 2>\/dev\/null$/m,
        `${file}: the runtime stage must remove the bundled pip`,
      );
    }
  });
});
