// A `uv sync --locked` in an image build checks uv.lock against the whole workspace, so it refuses
// a build context that lacks any member's pyproject.toml, even a member the image does not install.
// These tests keep every Python image's build context in step with the workspace members in the
// root pyproject.toml.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.join(import.meta.dirname, "..", "..");
const read = (...segments) => readFileSync(path.join(root, ...segments), "utf8");

/** The workspace members named in the root pyproject.toml. */
function workspaceMembers() {
  const block = /^\[tool\.uv\.workspace\]\s*\nmembers = \[([^\]]*)\]/m.exec(read("pyproject.toml"));
  assert.ok(block, "the root pyproject.toml has no [tool.uv.workspace] members list");
  return [...block[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
}

/** The Dockerfiles of the apps that run `uv sync --locked`, by path. */
function lockedUvDockerfiles() {
  const found = new Map();
  for (const app of readdirSync(path.join(root, "apps"))) {
    const file = path.join("apps", app, "Dockerfile");
    let text;
    try {
      text = read(file);
    } catch {
      continue;
    }
    if (/uv sync[^\n]*--locked/.test(text)) found.set(file, text);
  }
  return found;
}

describe("the Python image builds", () => {
  it("are found", () => {
    assert.ok(lockedUvDockerfiles().size > 0, "no Dockerfile runs uv sync --locked");
  });

  it("copy every workspace member's pyproject.toml before uv sync --locked", () => {
    const members = workspaceMembers();
    for (const [file, text] of lockedUvDockerfiles()) {
      const beforeSync = text.slice(0, text.search(/uv sync[^\n]*--locked/));
      const sources = [...beforeSync.matchAll(/^COPY (?!--from)(.+)$/gm)].flatMap((match) =>
        match[1].trim().split(/\s+/).slice(0, -1),
      );
      for (const member of members) {
        assert.ok(
          sources.includes(member) || sources.includes(`${member}/pyproject.toml`),
          `${file} must copy ${member} or ${member}/pyproject.toml before uv sync --locked`,
        );
      }
    }
  });
});
