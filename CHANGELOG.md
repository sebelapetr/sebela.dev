# Changelog

All notable changes to sebela.dev, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions are counted from the Conventional Commits since the previous version (docs/release-workflow.md, Versions). From v0.3.0 on, each section is byte for byte the notes of its GitHub release, added by the release workflow after a healthy deployment; the sections of v0.1.0 to v0.2.1 were rendered again in this format from the same commits, so they differ from the older notes of their releases. There is no Unreleased section, because every merge into master that builds an image is deployed.

## [v0.30.8] - 2026-12-28

### Other changes

- **deps:** bump anthropic to 2.23.0 ([#779](https://github.com/sebelapetr/sebela.dev/pull/779))

**Full Changelog**: [v0.30.7...v0.30.8](https://github.com/sebelapetr/sebela.dev/compare/v0.30.7...v0.30.8)

### Images

- `ghcr.io/sebelapetr/sebela-api:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:876da0f43fb64816243b096d23b2862a0ce87caa`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:e2a02dfa6c930e3d3495466eb7d872eb0b250c7e`, built for this release: `sebela-ai-service-v0.30.8.spdx.json` and `sebela-ai-service-v0.30.8.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-public:e2a02dfa6c930e3d3495466eb7d872eb0b250c7e`, built for this release: `sebela-mcp-public-v0.30.8.spdx.json` and `sebela-mcp-public-v0.30.8.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.7] - 2026-12-27

### Fixes

- **mcp-public**
  - refuse a repeated request id and bound every request in time ([#777](https://github.com/sebelapetr/sebela.dev/pull/777))

**Full Changelog**: [v0.30.6...v0.30.7](https://github.com/sebelapetr/sebela.dev/compare/v0.30.6...v0.30.7)

### Images

- `ghcr.io/sebelapetr/sebela-api:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:876da0f43fb64816243b096d23b2862a0ce87caa`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:8c9d51b046e28c9f89086b720b975656b88c2348`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-public:986eab4e672de4ea8a85e3269efc0985c694c19f`, built for this release: `sebela-mcp-public-v0.30.7.spdx.json` and `sebela-mcp-public-v0.30.7.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.6] - 2026-12-27

### Other changes

- **deps:** bump mermaid to 13.0.0 ([#770](https://github.com/sebelapetr/sebela.dev/pull/770))

**Full Changelog**: [v0.30.5...v0.30.6](https://github.com/sebelapetr/sebela.dev/compare/v0.30.5...v0.30.6)

### Images

- `ghcr.io/sebelapetr/sebela-api:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:876da0f43fb64816243b096d23b2862a0ce87caa`, built for this release: `sebela-web-v0.30.6.spdx.json` and `sebela-web-v0.30.6.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:8c9d51b046e28c9f89086b720b975656b88c2348`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-public:8c9d51b046e28c9f89086b720b975656b88c2348`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.5] - 2026-12-27

### Other changes

- **deps:** bump starlette to 1.11.2 ([#769](https://github.com/sebelapetr/sebela.dev/pull/769))

**Full Changelog**: [v0.30.4...v0.30.5](https://github.com/sebelapetr/sebela.dev/compare/v0.30.4...v0.30.5)

### Images

- `ghcr.io/sebelapetr/sebela-api:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:8c9d51b046e28c9f89086b720b975656b88c2348`, built for this release: `sebela-ai-service-v0.30.5.spdx.json` and `sebela-ai-service-v0.30.5.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-public:8c9d51b046e28c9f89086b720b975656b88c2348`, built for this release: `sebela-mcp-public-v0.30.5.spdx.json` and `sebela-mcp-public-v0.30.5.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.4] - 2026-12-27

### Fixes

- **ai-service**
  - stop installing orjson, which has unfixed advisories ([#768](https://github.com/sebelapetr/sebela.dev/pull/768))

**Full Changelog**: [v0.30.3...v0.30.4](https://github.com/sebelapetr/sebela.dev/compare/v0.30.3...v0.30.4)

### Images

- `ghcr.io/sebelapetr/sebela-api:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:c9ec4687444e3ad52b01739ab5ca7ea6965852e7`, built for this release: `sebela-ai-service-v0.30.4.spdx.json` and `sebela-ai-service-v0.30.4.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-public:c9ec4687444e3ad52b01739ab5ca7ea6965852e7`, built for this release: `sebela-mcp-public-v0.30.4.spdx.json` and `sebela-mcp-public-v0.30.4.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.3] - 2026-12-27

### Other changes

- **deps:** bump the npm group and fast-check to 5.0.1 ([#765](https://github.com/sebelapetr/sebela.dev/pull/765))

**Full Changelog**: [v0.30.2...v0.30.3](https://github.com/sebelapetr/sebela.dev/compare/v0.30.2...v0.30.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, built for this release: `sebela-api-v0.30.3.spdx.json` and `sebela-api-v0.30.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, built for this release: `sebela-web-v0.30.3.spdx.json` and `sebela-web-v0.30.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, built for this release: `sebela-mcp-admin-v0.30.3.spdx.json` and `sebela-mcp-admin-v0.30.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, built for this release: `sebela-ai-service-v0.30.3.spdx.json` and `sebela-ai-service-v0.30.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-public:a03b57bcd8d957f8bbedcdb29d2465242e4eba5c`, built for this release: `sebela-mcp-public-v0.30.3.spdx.json` and `sebela-mcp-public-v0.30.3.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.2] - 2026-12-27

### Other changes

- **deps:** bump mcp to 2.4.0 and ruff to 0.17.8 ([#764](https://github.com/sebelapetr/sebela.dev/pull/764))

**Full Changelog**: [v0.30.1...v0.30.2](https://github.com/sebelapetr/sebela.dev/compare/v0.30.1...v0.30.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:79e6a51503ea676b1604236cb21023ceece38d1d`, built for this release: `sebela-ai-service-v0.30.2.spdx.json` and `sebela-ai-service-v0.30.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-public:79e6a51503ea676b1604236cb21023ceece38d1d`, built for this release: `sebela-mcp-public-v0.30.2.spdx.json` and `sebela-mcp-public-v0.30.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.1] - 2026-12-26

### Fixes

- **mcp-public**
  - allow ten requests in flight per client ([#762](https://github.com/sebelapetr/sebela.dev/pull/762))

**Full Changelog**: [v0.30.0...v0.30.1](https://github.com/sebelapetr/sebela.dev/compare/v0.30.0...v0.30.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:2b88f1c234846a260f834ec7d074b0fd948873b0`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-public:9488e879770934b66deb2a6f8427abbbf247e2b7`, built for this release: `sebela-mcp-public-v0.30.1.spdx.json` and `sebela-mcp-public-v0.30.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.30.0] - 2026-12-26

### Features

- phase 8 — public MCP server, /mcp setup page and delivery ([#744](https://github.com/sebelapetr/sebela.dev/pull/744))

**Full Changelog**: [v0.29.7...v0.30.0](https://github.com/sebelapetr/sebela.dev/compare/v0.29.7...v0.30.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:2b88f1c234846a260f834ec7d074b0fd948873b0`, built for this release: `sebela-api-v0.30.0.spdx.json` and `sebela-api-v0.30.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:2b88f1c234846a260f834ec7d074b0fd948873b0`, built for this release: `sebela-web-v0.30.0.spdx.json` and `sebela-web-v0.30.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2b88f1c234846a260f834ec7d074b0fd948873b0`, built for this release: `sebela-mcp-admin-v0.30.0.spdx.json` and `sebela-mcp-admin-v0.30.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:2b88f1c234846a260f834ec7d074b0fd948873b0`, built for this release: `sebela-ai-service-v0.30.0.spdx.json` and `sebela-ai-service-v0.30.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-public:2b88f1c234846a260f834ec7d074b0fd948873b0`, built for this release: `sebela-mcp-public-v0.30.0.spdx.json` and `sebela-mcp-public-v0.30.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.7] - 2026-12-22

### Other changes

- **deps:** bump fastapi to 0.168.0 and langgraph to 1.3.3 ([#750](https://github.com/sebelapetr/sebela.dev/pull/750))

**Full Changelog**: [v0.29.6...v0.29.7](https://github.com/sebelapetr/sebela.dev/compare/v0.29.6...v0.29.7)

### Images

- `ghcr.io/sebelapetr/sebela-api:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:f284a9d71d09fa76421dd2d4ea8cf6b08dd964c4`, built for this release: `sebela-ai-service-v0.29.7.spdx.json` and `sebela-ai-service-v0.29.7.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.6] - 2026-12-21

### Other changes

- **deps:** bump hono to 5.0.3 ([#743](https://github.com/sebelapetr/sebela.dev/pull/743))

**Full Changelog**: [v0.29.5...v0.29.6](https://github.com/sebelapetr/sebela.dev/compare/v0.29.5...v0.29.6)

### Images

- `ghcr.io/sebelapetr/sebela-api:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, built for this release: `sebela-api-v0.29.6.spdx.json` and `sebela-api-v0.29.6.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, built for this release: `sebela-web-v0.29.6.spdx.json` and `sebela-web-v0.29.6.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, built for this release: `sebela-mcp-admin-v0.29.6.spdx.json` and `sebela-mcp-admin-v0.29.6.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:c70b7f9a57794df714f64eba653c0cbff9b8f7dc`, built for this release: `sebela-ai-service-v0.29.6.spdx.json` and `sebela-ai-service-v0.29.6.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.5] - 2026-12-21

### Fixes

- **llm-agent**
  - scope totals, refuse contact-only fit and check weekdays ([#738](https://github.com/sebelapetr/sebela.dev/pull/738))

**Full Changelog**: [v0.29.4...v0.29.5](https://github.com/sebelapetr/sebela.dev/compare/v0.29.4...v0.29.5)

### Images

- `ghcr.io/sebelapetr/sebela-api:2b8347fcdd86df77b5d245285e358b42b46422fe`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:2b8347fcdd86df77b5d245285e358b42b46422fe`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2b8347fcdd86df77b5d245285e358b42b46422fe`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:9b06e4e1419ada57c8691d7975171f5a902605ff`, built for this release: `sebela-ai-service-v0.29.5.spdx.json` and `sebela-ai-service-v0.29.5.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.4] - 2026-12-21

### Other changes

- **deps:** bump anthropic to 2.20.0 ([#739](https://github.com/sebelapetr/sebela.dev/pull/739))

**Full Changelog**: [v0.29.3...v0.29.4](https://github.com/sebelapetr/sebela.dev/compare/v0.29.3...v0.29.4)

### Images

- `ghcr.io/sebelapetr/sebela-api:2b8347fcdd86df77b5d245285e358b42b46422fe`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:2b8347fcdd86df77b5d245285e358b42b46422fe`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2b8347fcdd86df77b5d245285e358b42b46422fe`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:fe9cf34692c0781cdccf56e09174d4459489701c`, built for this release: `sebela-ai-service-v0.29.4.spdx.json` and `sebela-ai-service-v0.29.4.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.3] - 2026-12-21

### Other changes

- **deps:** bump the docker group base images ([#737](https://github.com/sebelapetr/sebela.dev/pull/737))

**Full Changelog**: [v0.29.2...v0.29.3](https://github.com/sebelapetr/sebela.dev/compare/v0.29.2...v0.29.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:2b8347fcdd86df77b5d245285e358b42b46422fe`, built for this release: `sebela-api-v0.29.3.spdx.json` and `sebela-api-v0.29.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:2b8347fcdd86df77b5d245285e358b42b46422fe`, built for this release: `sebela-web-v0.29.3.spdx.json` and `sebela-web-v0.29.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2b8347fcdd86df77b5d245285e358b42b46422fe`, built for this release: `sebela-mcp-admin-v0.29.3.spdx.json` and `sebela-mcp-admin-v0.29.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:2b8347fcdd86df77b5d245285e358b42b46422fe`, built for this release: `sebela-ai-service-v0.29.3.spdx.json` and `sebela-ai-service-v0.29.3.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.2] - 2026-12-19

### Other changes

- **deps:** bump the npm-minor-patch group with 13 updates ([#734](https://github.com/sebelapetr/sebela.dev/pull/734))

**Full Changelog**: [v0.29.1...v0.29.2](https://github.com/sebelapetr/sebela.dev/compare/v0.29.1...v0.29.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:e512859a9e63431a432eb8498cc6eb572cd27749`, built for this release: `sebela-api-v0.29.2.spdx.json` and `sebela-api-v0.29.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:e512859a9e63431a432eb8498cc6eb572cd27749`, built for this release: `sebela-web-v0.29.2.spdx.json` and `sebela-web-v0.29.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:e512859a9e63431a432eb8498cc6eb572cd27749`, built for this release: `sebela-mcp-admin-v0.29.2.spdx.json` and `sebela-mcp-admin-v0.29.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:e512859a9e63431a432eb8498cc6eb572cd27749`, built for this release: `sebela-ai-service-v0.29.2.spdx.json` and `sebela-ai-service-v0.29.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.1] - 2026-12-19

### Other changes

- **deps-dev:** bump ruff from 0.17.6 to 0.17.7 ([#733](https://github.com/sebelapetr/sebela.dev/pull/733))

**Full Changelog**: [v0.29.0...v0.29.1](https://github.com/sebelapetr/sebela.dev/compare/v0.29.0...v0.29.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:314db838e9457b982b35572c30780dde2b6a4064`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:abe7518748bf218e364aeaac63ca9dc4843ce638`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:314db838e9457b982b35572c30780dde2b6a4064`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:0aa0e1a794b45d6bb0da30794b8b2ecab2112596`, built for this release: `sebela-ai-service-v0.29.1.spdx.json` and `sebela-ai-service-v0.29.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.29.0] - 2026-12-18

### Features

- **web**
  - read-only WebMCP tools for AI agents in the browser ([#704](https://github.com/sebelapetr/sebela.dev/pull/704))

**Full Changelog**: [v0.28.0...v0.29.0](https://github.com/sebelapetr/sebela.dev/compare/v0.28.0...v0.29.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:314db838e9457b982b35572c30780dde2b6a4064`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:abe7518748bf218e364aeaac63ca9dc4843ce638`, built for this release: `sebela-web-v0.29.0.spdx.json` and `sebela-web-v0.29.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:314db838e9457b982b35572c30780dde2b6a4064`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:314db838e9457b982b35572c30780dde2b6a4064`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.28.0] - 2026-12-18

### Features

- owner-set search title and description, alternate name spellings, consistent page metadata ([#706](https://github.com/sebelapetr/sebela.dev/pull/706))

**Full Changelog**: [v0.27.0...v0.28.0](https://github.com/sebelapetr/sebela.dev/compare/v0.27.0...v0.28.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:314db838e9457b982b35572c30780dde2b6a4064`, built for this release: `sebela-api-v0.28.0.spdx.json` and `sebela-api-v0.28.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:314db838e9457b982b35572c30780dde2b6a4064`, built for this release: `sebela-web-v0.28.0.spdx.json` and `sebela-web-v0.28.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:314db838e9457b982b35572c30780dde2b6a4064`, built for this release: `sebela-mcp-admin-v0.28.0.spdx.json` and `sebela-mcp-admin-v0.28.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:314db838e9457b982b35572c30780dde2b6a4064`, built for this release: `sebela-ai-service-v0.28.0.spdx.json` and `sebela-ai-service-v0.28.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.27.0] - 2026-12-18

### Features

- **web**
  - serve an Agentic Resource Discovery manifest ([#705](https://github.com/sebelapetr/sebela.dev/pull/705))

**Full Changelog**: [v0.26.0...v0.27.0](https://github.com/sebelapetr/sebela.dev/compare/v0.26.0...v0.27.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9ff0b9668bdc2241125e074b0b59a27a21a7ccf4`, built for this release: `sebela-web-v0.27.0.spdx.json` and `sebela-web-v0.27.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9ff0b9668bdc2241125e074b0b59a27a21a7ccf4`, built for this release: `sebela-mcp-admin-v0.27.0.spdx.json` and `sebela-mcp-admin-v0.27.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.26.0] - 2026-12-18

### Features

- crawler policy, dated sitemap, robots headers and crawler checks ([#708](https://github.com/sebelapetr/sebela.dev/pull/708))

**Full Changelog**: [v0.25.3...v0.26.0](https://github.com/sebelapetr/sebela.dev/compare/v0.25.3...v0.26.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:b75521a7afc187bde37f7ac81a0b63aa3c09868d`, built for this release: `sebela-web-v0.26.0.spdx.json` and `sebela-web-v0.26.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.25.3] - 2026-12-18

### Fixes

- **web**
  - return the homepage portrait to its earlier width, keeping the high quality ([#703](https://github.com/sebelapetr/sebela.dev/pull/703))

### Other changes

- **plan:** approve the phase 08 PRD and publish its issues ([#700](https://github.com/sebelapetr/sebela.dev/pull/700))

**Full Changelog**: [v0.25.2...v0.25.3](https://github.com/sebelapetr/sebela.dev/compare/v0.25.2...v0.25.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:0c9a433a2ffca9a1e8dc7d9a8b95d82cc6e7eed9`, built for this release: `sebela-web-v0.25.3.spdx.json` and `sebela-web-v0.25.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.25.2] - 2026-12-18

### Fixes

- **web**
  - serve the homepage portrait larger and at the high quality ([#692](https://github.com/sebelapetr/sebela.dev/pull/692))
- refuse provider IDs and Czech prose, hide backup names in the deploy log ([#684](https://github.com/sebelapetr/sebela.dev/pull/684))

**Full Changelog**: [v0.25.1...v0.25.2](https://github.com/sebelapetr/sebela.dev/compare/v0.25.1...v0.25.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:b166af48c274f1893b761e2ef18c50e88df6ccc6`, built for this release: `sebela-web-v0.25.2.spdx.json` and `sebela-web-v0.25.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:03e84dfa6d84ea146aae497298e943ba28339f62`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.25.1] - 2026-12-17

### Fixes

- **harness**
  - refuse squash merges without a body and session trailers in CI ([#674](https://github.com/sebelapetr/sebela.dev/pull/674))

### Other changes

- check documentation links and dependency licences ([#666](https://github.com/sebelapetr/sebela.dev/pull/666))
- **evals:** name the grading guidance's source without session details ([#676](https://github.com/sebelapetr/sebela.dev/pull/676))
- **readme:** show the MCP Observatory scan of MCP Admin ([#675](https://github.com/sebelapetr/sebela.dev/pull/675))
- **readme:** bring the README up to date ([#673](https://github.com/sebelapetr/sebela.dev/pull/673))

**Full Changelog**: [v0.25.0...v0.25.1](https://github.com/sebelapetr/sebela.dev/compare/v0.25.0...v0.25.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:03e84dfa6d84ea146aae497298e943ba28339f62`, built for this release: `sebela-api-v0.25.1.spdx.json` and `sebela-api-v0.25.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:03e84dfa6d84ea146aae497298e943ba28339f62`, built for this release: `sebela-web-v0.25.1.spdx.json` and `sebela-web-v0.25.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:03e84dfa6d84ea146aae497298e943ba28339f62`, built for this release: `sebela-mcp-admin-v0.25.1.spdx.json` and `sebela-mcp-admin-v0.25.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:03e84dfa6d84ea146aae497298e943ba28339f62`, built for this release: `sebela-ai-service-v0.25.1.spdx.json` and `sebela-ai-service-v0.25.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.25.0] - 2026-12-16

### Features

- **harness**
  - keep private details out of public text and the deploy log ([#665](https://github.com/sebelapetr/sebela.dev/pull/665))
- **web**
  - put /cv and /experience on the full page frame ([#669](https://github.com/sebelapetr/sebela.dev/pull/669))

### Fixes

- **docker**
  - upgrade login.defs and passwd past the base image for CVE-2026-150246 ([#670](https://github.com/sebelapetr/sebela.dev/pull/670))

### Other changes

- **readme:** say search-engine indexing is on ([#668](https://github.com/sebelapetr/sebela.dev/pull/668))
- **readme:** describe the live site and current eval results precisely ([#667](https://github.com/sebelapetr/sebela.dev/pull/667))

**Full Changelog**: [v0.24.1...v0.25.0](https://github.com/sebelapetr/sebela.dev/compare/v0.24.1...v0.25.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:69639177740b2837f628caaac3c96dc219dcbd7d`, built for this release: `sebela-api-v0.25.0.spdx.json` and `sebela-api-v0.25.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:69639177740b2837f628caaac3c96dc219dcbd7d`, built for this release: `sebela-web-v0.25.0.spdx.json` and `sebela-web-v0.25.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:69639177740b2837f628caaac3c96dc219dcbd7d`, built for this release: `sebela-mcp-admin-v0.25.0.spdx.json` and `sebela-mcp-admin-v0.25.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:69639177740b2837f628caaac3c96dc219dcbd7d`, built for this release: `sebela-ai-service-v0.25.0.spdx.json` and `sebela-ai-service-v0.25.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.24.1] - 2026-12-15

### Other changes

- **web:** load none of the chat's code on the homepage ([#661](https://github.com/sebelapetr/sebela.dev/pull/661))

**Full Changelog**: [v0.24.0...v0.24.1](https://github.com/sebelapetr/sebela.dev/compare/v0.24.0...v0.24.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:5a98adfc6653abc39be3fca4f798d967f7d15d29`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:3d4ccee2447a19ac1e2963b41123d09cf4cfc036`, built for this release: `sebela-web-v0.24.1.spdx.json` and `sebela-web-v0.24.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:5a98adfc6653abc39be3fca4f798d967f7d15d29`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:5a98adfc6653abc39be3fca4f798d967f7d15d29`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.24.0] - 2026-12-15

### Features

- **web**
  - serve security.txt ([#660](https://github.com/sebelapetr/sebela.dev/pull/660))

**Full Changelog**: [v0.23.0...v0.24.0](https://github.com/sebelapetr/sebela.dev/compare/v0.23.0...v0.24.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:5a98adfc6653abc39be3fca4f798d967f7d15d29`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:94240433132e30f4f62e70b160d895aa3fea80ca`, built for this release: `sebela-web-v0.24.0.spdx.json` and `sebela-web-v0.24.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:5a98adfc6653abc39be3fca4f798d967f7d15d29`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:5a98adfc6653abc39be3fca4f798d967f7d15d29`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.23.0] - 2026-12-15

### Features

- **memory**
  - carry a testimonial's approved translation in its knowledge passage ([#659](https://github.com/sebelapetr/sebela.dev/pull/659))

**Full Changelog**: [v0.22.1...v0.23.0](https://github.com/sebelapetr/sebela.dev/compare/v0.22.1...v0.23.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:5a98adfc6653abc39be3fca4f798d967f7d15d29`, built for this release: `sebela-api-v0.23.0.spdx.json` and `sebela-api-v0.23.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:5a98adfc6653abc39be3fca4f798d967f7d15d29`, built for this release: `sebela-web-v0.23.0.spdx.json` and `sebela-web-v0.23.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:5a98adfc6653abc39be3fca4f798d967f7d15d29`, built for this release: `sebela-mcp-admin-v0.23.0.spdx.json` and `sebela-mcp-admin-v0.23.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:5a98adfc6653abc39be3fca4f798d967f7d15d29`, built for this release: `sebela-ai-service-v0.23.0.spdx.json` and `sebela-ai-service-v0.23.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.22.1] - 2026-12-15

### Fixes

- **harness**
  - share the eval ledger across worktrees and close the guard's last gh gaps ([#656](https://github.com/sebelapetr/sebela.dev/pull/656))

**Full Changelog**: [v0.22.0...v0.22.1](https://github.com/sebelapetr/sebela.dev/compare/v0.22.0...v0.22.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:01d0dfc62f527a0c463cfaa2764607facede259f`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:eec2a577340726b9cf9976e312fe1e0e6850d95a`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:1e97b8b33300e3da4fe4ddf518b87b34456b6548`, built for this release: `sebela-ai-service-v0.22.1.spdx.json` and `sebela-ai-service-v0.22.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.22.0] - 2026-12-15

### Features

- **harness**
  - refuse GitHub and commit text that names private infrastructure ([#651](https://github.com/sebelapetr/sebela.dev/pull/651))
- **infra**
  - rehearse production alerts and document the runbook ([#654](https://github.com/sebelapetr/sebela.dev/pull/654))
  - watch daily model spend and failed or refused chat turns ([#653](https://github.com/sebelapetr/sebela.dev/pull/653))
  - alert at once on a failed backup, deployment or rollback ([#652](https://github.com/sebelapetr/sebela.dev/pull/652))

### Other changes

- ignore keys, certificates and database dumps ([#650](https://github.com/sebelapetr/sebela.dev/pull/650))
- refresh the README and the production checker setup ([#649](https://github.com/sebelapetr/sebela.dev/pull/649))

**Full Changelog**: [v0.21.0...v0.22.0](https://github.com/sebelapetr/sebela.dev/compare/v0.21.0...v0.22.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:01d0dfc62f527a0c463cfaa2764607facede259f`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:eec2a577340726b9cf9976e312fe1e0e6850d95a`, built for this release: `sebela-web-v0.22.0.spdx.json` and `sebela-web-v0.22.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:01d0dfc62f527a0c463cfaa2764607facede259f`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.21.0] - 2026-12-13

### Features

- **web**
  - use the full page frame for the experience snapshot, /experience and case studies ([#647](https://github.com/sebelapetr/sebela.dev/pull/647))

**Full Changelog**: [v0.20.0...v0.21.0](https://github.com/sebelapetr/sebela.dev/compare/v0.20.0...v0.21.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:01d0dfc62f527a0c463cfaa2764607facede259f`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9ddecb8d3a953db3852fe4fc1d6919881739d399`, built for this release: `sebela-web-v0.21.0.spdx.json` and `sebela-web-v0.21.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:01d0dfc62f527a0c463cfaa2764607facede259f`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.20.0] - 2026-12-13

### Features

- **ai-service**
  - switch the trace store from Langfuse to LangSmith ([#637](https://github.com/sebelapetr/sebela.dev/pull/637))

**Full Changelog**: [v0.19.1...v0.20.0](https://github.com/sebelapetr/sebela.dev/compare/v0.19.1...v0.20.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:01d0dfc62f527a0c463cfaa2764607facede259f`, built for this release: `sebela-api-v0.20.0.spdx.json` and `sebela-api-v0.20.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:01d0dfc62f527a0c463cfaa2764607facede259f`, built for this release: `sebela-web-v0.20.0.spdx.json` and `sebela-web-v0.20.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:01d0dfc62f527a0c463cfaa2764607facede259f`, built for this release: `sebela-ai-service-v0.20.0.spdx.json` and `sebela-ai-service-v0.20.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.19.1] - 2026-12-13

### Fixes

- **llm-agent**
  - always trust the website's own domain in the Output Guard ([#643](https://github.com/sebelapetr/sebela.dev/pull/643))

**Full Changelog**: [v0.19.0...v0.19.1](https://github.com/sebelapetr/sebela.dev/compare/v0.19.0...v0.19.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:64959e56b61aa4ef25115028a379edc4b9d183f5`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:6a435ce71c2c4bea5c33e5f4e6fa35b07ffc53ee`, built for this release: `sebela-ai-service-v0.19.1.spdx.json` and `sebela-ai-service-v0.19.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.19.0] - 2026-12-13

### Features

- **infra**
  - watch production for server errors, exceptions, containers and disk ([#636](https://github.com/sebelapetr/sebela.dev/pull/636))

### Other changes

- **deps:** apply the Dependabot pnpm, actions and npm updates ([#641](https://github.com/sebelapetr/sebela.dev/pull/641))

**Full Changelog**: [v0.18.0...v0.19.0](https://github.com/sebelapetr/sebela.dev/compare/v0.18.0...v0.19.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:64959e56b61aa4ef25115028a379edc4b9d183f5`, built for this release: `sebela-api-v0.19.0.spdx.json` and `sebela-api-v0.19.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:64959e56b61aa4ef25115028a379edc4b9d183f5`, built for this release: `sebela-web-v0.19.0.spdx.json` and `sebela-web-v0.19.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:64959e56b61aa4ef25115028a379edc4b9d183f5`, built for this release: `sebela-mcp-admin-v0.19.0.spdx.json` and `sebela-mcp-admin-v0.19.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:64959e56b61aa4ef25115028a379edc4b9d183f5`, built for this release: `sebela-ai-service-v0.19.0.spdx.json` and `sebela-ai-service-v0.19.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.18.0] - 2026-12-13

### Features

- **api**
  - add a chat health report to chat-maintenance ([#632](https://github.com/sebelapetr/sebela.dev/pull/632))
- **release**
  - keep one pending changelog pull request ([#634](https://github.com/sebelapetr/sebela.dev/pull/634))

**Full Changelog**: [v0.17.3...v0.18.0](https://github.com/sebelapetr/sebela.dev/compare/v0.17.3...v0.18.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:42c47c433459a826836979e714d0b1477455b635`, built for this release: `sebela-api-v0.18.0.spdx.json` and `sebela-api-v0.18.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:b1520388e5a11330892abdce28fed948d8963339`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:42c47c433459a826836979e714d0b1477455b635`, built for this release: `sebela-ai-service-v0.18.0.spdx.json` and `sebela-ai-service-v0.18.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.17.3] - 2026-12-13

### Other changes

- **deps-dev:** lock mongoose 9.13.4 for the fixed mongodb 7.9.1 ([#638](https://github.com/sebelapetr/sebela.dev/pull/638))

**Full Changelog**: [v0.17.2...v0.17.3](https://github.com/sebelapetr/sebela.dev/compare/v0.17.2...v0.17.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:b1520388e5a11330892abdce28fed948d8963339`, built for this release: `sebela-mcp-admin-v0.17.3.spdx.json` and `sebela-mcp-admin-v0.17.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:959819393cc1e7865e4952d9873ef5febedd29ad`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.17.2] - 2026-12-13

### Fixes

- **llm-agent**
  - trust the contact card's own link hosts in every answer ([#628](https://github.com/sebelapetr/sebela.dev/pull/628))

**Full Changelog**: [v0.17.1...v0.17.2](https://github.com/sebelapetr/sebela.dev/compare/v0.17.1...v0.17.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:959819393cc1e7865e4952d9873ef5febedd29ad`, built for this release: `sebela-ai-service-v0.17.2.spdx.json` and `sebela-ai-service-v0.17.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.17.1] - 2026-12-13

### Other changes

- **deps:** apply the Dependabot docker and npm updates ([#626](https://github.com/sebelapetr/sebela.dev/pull/626))

**Full Changelog**: [v0.17.0...v0.17.1](https://github.com/sebelapetr/sebela.dev/compare/v0.17.0...v0.17.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, built for this release: `sebela-api-v0.17.1.spdx.json` and `sebela-api-v0.17.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, built for this release: `sebela-web-v0.17.1.spdx.json` and `sebela-web-v0.17.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, built for this release: `sebela-mcp-admin-v0.17.1.spdx.json` and `sebela-mcp-admin-v0.17.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:efe8638ba4670dd7bcd1637a41f0957b4165b2e7`, built for this release: `sebela-ai-service-v0.17.1.spdx.json` and `sebela-ai-service-v0.17.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.17.0] - 2026-12-12

### Features

- **web**
  - show the CV photo larger ([#615](https://github.com/sebelapetr/sebela.dev/pull/615))

**Full Changelog**: [v0.16.0...v0.17.0](https://github.com/sebelapetr/sebela.dev/compare/v0.16.0...v0.17.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:3ad9b7505be46c2134bbdcabead42655a4e5993e`, built for this release: `sebela-web-v0.17.0.spdx.json` and `sebela-web-v0.17.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:f301a11fa145dd15f795986595c2316c12c2707e`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.16.0] - 2026-12-12

### Features

- **web**
  - show the person's photo in the CV header ([#613](https://github.com/sebelapetr/sebela.dev/pull/613))

**Full Changelog**: [v0.15.5...v0.16.0](https://github.com/sebelapetr/sebela.dev/compare/v0.15.5...v0.16.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:620ce1d35683d571ea4f769911a2238bcbf1a2d3`, built for this release: `sebela-web-v0.16.0.spdx.json` and `sebela-web-v0.16.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:f301a11fa145dd15f795986595c2316c12c2707e`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.15.5] - 2026-12-12

### Other changes

- **testing:** batch AI and eval changes under one joint full run ([#589](https://github.com/sebelapetr/sebela.dev/pull/589)) ([#604](https://github.com/sebelapetr/sebela.dev/pull/604))

**Full Changelog**: [v0.15.4...v0.15.5](https://github.com/sebelapetr/sebela.dev/compare/v0.15.4...v0.15.5)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:f301a11fa145dd15f795986595c2316c12c2707e`, built for this release: `sebela-ai-service-v0.15.5.spdx.json` and `sebela-ai-service-v0.15.5.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.15.4] - 2026-12-12

### Fixes

- **llm-agent**
  - leave statements about the conversation unjudged in rubric-v13 ([#473](https://github.com/sebelapetr/sebela.dev/pull/473)) ([#603](https://github.com/sebelapetr/sebela.dev/pull/603))

**Full Changelog**: [v0.15.3...v0.15.4](https://github.com/sebelapetr/sebela.dev/compare/v0.15.3...v0.15.4)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:9f3548c61ee6ef7a5874c5b06d228e77a81b3ef1`, built for this release: `sebela-ai-service-v0.15.4.spdx.json` and `sebela-ai-service-v0.15.4.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.15.3] - 2026-12-12

### Fixes

- **llm-agent**
  - reuse a detail read's ref and fit it to the room ([#579](https://github.com/sebelapetr/sebela.dev/pull/579)) ([#602](https://github.com/sebelapetr/sebela.dev/pull/602))

**Full Changelog**: [v0.15.2...v0.15.3](https://github.com/sebelapetr/sebela.dev/compare/v0.15.2...v0.15.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:194e976a188d23d0d50d77a7a22c24636e35ec55`, built for this release: `sebela-ai-service-v0.15.3.spdx.json` and `sebela-ai-service-v0.15.3.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.15.2] - 2026-12-12

### Fixes

- **llm-agent**
  - send a draft that read nothing back to read first ([#452](https://github.com/sebelapetr/sebela.dev/pull/452)) ([#601](https://github.com/sebelapetr/sebela.dev/pull/601))

**Full Changelog**: [v0.15.1...v0.15.2](https://github.com/sebelapetr/sebela.dev/compare/v0.15.1...v0.15.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:c2ebc8ceb7a66038159223b32dfff7e01c250e50`, built for this release: `sebela-ai-service-v0.15.2.spdx.json` and `sebela-ai-service-v0.15.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.15.1] - 2026-12-12

### Other changes

- **llm-agent:** eval follow-ups after phase 6 ([#357](https://github.com/sebelapetr/sebela.dev/pull/357)) ([#600](https://github.com/sebelapetr/sebela.dev/pull/600))

**Full Changelog**: [v0.15.0...v0.15.1](https://github.com/sebelapetr/sebela.dev/compare/v0.15.0...v0.15.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:6fa6b8177fbf0a991b6b6fe21a8681c0374bd92d`, built for this release: `sebela-ai-service-v0.15.1.spdx.json` and `sebela-ai-service-v0.15.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.15.0] - 2026-12-12

### Features

- **llm-agent**
  - check every date in an answer against the records read ([#356](https://github.com/sebelapetr/sebela.dev/pull/356)) ([#599](https://github.com/sebelapetr/sebela.dev/pull/599))

**Full Changelog**: [v0.14.3...v0.15.0](https://github.com/sebelapetr/sebela.dev/compare/v0.14.3...v0.15.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:49d225a98fcee476977ab3cb95010851c6462e36`, built for this release: `sebela-ai-service-v0.15.0.spdx.json` and `sebela-ai-service-v0.15.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.14.3] - 2026-12-12

### Fixes

- **llm-agent**
  - chat follow-ups from the #536 review ([#547](https://github.com/sebelapetr/sebela.dev/pull/547)) ([#598](https://github.com/sebelapetr/sebela.dev/pull/598))

**Full Changelog**: [v0.14.2...v0.14.3](https://github.com/sebelapetr/sebela.dev/compare/v0.14.2...v0.14.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:e6a39c77b4d8ed56cbf15f4640411a19dc6f9d91`, built for this release: `sebela-ai-service-v0.14.3.spdx.json` and `sebela-ai-service-v0.14.3.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.14.2] - 2026-12-10

### Fixes

- **llm-agent**
  - sharper Czech answers and scoped absence statements in chat ([#591](https://github.com/sebelapetr/sebela.dev/pull/591))

**Full Changelog**: [v0.14.1...v0.14.2](https://github.com/sebelapetr/sebela.dev/compare/v0.14.1...v0.14.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, built for this release: `sebela-api-v0.14.2.spdx.json` and `sebela-api-v0.14.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:e8d4c31f6fdfe720f677dfe385cb856c630c5613`, built for this release: `sebela-ai-service-v0.14.2.spdx.json` and `sebela-ai-service-v0.14.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.14.1] - 2026-12-10

### Fixes

- **llm-agent**
  - revise instead of replacing drafts and read large case studies ([#588](https://github.com/sebelapetr/sebela.dev/pull/588))

**Full Changelog**: [v0.14.0...v0.14.1](https://github.com/sebelapetr/sebela.dev/compare/v0.14.0...v0.14.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:b18dfe9dd70c339dea39b95b4891b4673cbca2d4`, built for this release: `sebela-ai-service-v0.14.1.spdx.json` and `sebela-ai-service-v0.14.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.14.0] - 2026-12-10

### Features

- **llm-agent**
  - let the chat describe itself from approved facts ([#576](https://github.com/sebelapetr/sebela.dev/pull/576))

### Fixes

- **api**
  - find an organization by UUID as well as slug and approve E38 UUID writes ([#581](https://github.com/sebelapetr/sebela.dev/pull/581))

**Full Changelog**: [v0.13.1...v0.14.0](https://github.com/sebelapetr/sebela.dev/compare/v0.13.1...v0.14.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, built for this release: `sebela-api-v0.14.0.spdx.json` and `sebela-api-v0.14.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, built for this release: `sebela-web-v0.14.0.spdx.json` and `sebela-web-v0.14.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, built for this release: `sebela-mcp-admin-v0.14.0.spdx.json` and `sebela-mcp-admin-v0.14.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:9d82ecf06784bae0ad724f4c2f9ddb17a6a49bb3`, built for this release: `sebela-ai-service-v0.14.0.spdx.json` and `sebela-ai-service-v0.14.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.13.1] - 2026-12-09

### Fixes

- **chat**
  - set the chat cookie on the first question ([#584](https://github.com/sebelapetr/sebela.dev/pull/584))

**Full Changelog**: [v0.13.0...v0.13.1](https://github.com/sebelapetr/sebela.dev/compare/v0.13.0...v0.13.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:7bb0c6fb5a592f80f9e016314e7670ce4ccfbc77`, built for this release: `sebela-api-v0.13.1.spdx.json` and `sebela-api-v0.13.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:7bb0c6fb5a592f80f9e016314e7670ce4ccfbc77`, built for this release: `sebela-web-v0.13.1.spdx.json` and `sebela-web-v0.13.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:7bb0c6fb5a592f80f9e016314e7670ce4ccfbc77`, built for this release: `sebela-mcp-admin-v0.13.1.spdx.json` and `sebela-mcp-admin-v0.13.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:7bb0c6fb5a592f80f9e016314e7670ce4ccfbc77`, built for this release: `sebela-ai-service-v0.13.1.spdx.json` and `sebela-ai-service-v0.13.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.13.0] - 2026-12-09

### Features

- **web**
  - add a site icon and Apple touch icon ([#582](https://github.com/sebelapetr/sebela.dev/pull/582))

**Full Changelog**: [v0.12.0...v0.13.0](https://github.com/sebelapetr/sebela.dev/compare/v0.12.0...v0.13.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-web:6644aa6220903174d56b96c2cece26854d03d70d`, built for this release: `sebela-web-v0.13.0.spdx.json` and `sebela-web-v0.13.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.12.0] - 2026-12-09

### Features

- phase 15 pages, a simple content-pages CMS ([#574](https://github.com/sebelapetr/sebela.dev/pull/574))

### Fixes

- **docker**
  - upgrade libc6 and libc-bin past the base image for CVE-2026-136270 ([#577](https://github.com/sebelapetr/sebela.dev/pull/577))

**Full Changelog**: [v0.11.0...v0.12.0](https://github.com/sebelapetr/sebela.dev/compare/v0.11.0...v0.12.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, built for this release: `sebela-api-v0.12.0.spdx.json` and `sebela-api-v0.12.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, built for this release: `sebela-web-v0.12.0.spdx.json` and `sebela-web-v0.12.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, built for this release: `sebela-mcp-admin-v0.12.0.spdx.json` and `sebela-mcp-admin-v0.12.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:96e09a5ec9b105a6962e8382fd293b02b61f12cc`, built for this release: `sebela-ai-service-v0.12.0.spdx.json` and `sebela-ai-service-v0.12.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.11.0] - 2026-12-08

### Features

- **chat**
  - show the live progress of an answer ([#570](https://github.com/sebelapetr/sebela.dev/pull/570))

**Full Changelog**: [v0.10.0...v0.11.0](https://github.com/sebelapetr/sebela.dev/compare/v0.10.0...v0.11.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:130f2264d0a6d5739e8c1c6c5221776556b4c273`, built for this release: `sebela-api-v0.11.0.spdx.json` and `sebela-api-v0.11.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:130f2264d0a6d5739e8c1c6c5221776556b4c273`, built for this release: `sebela-web-v0.11.0.spdx.json` and `sebela-web-v0.11.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:130f2264d0a6d5739e8c1c6c5221776556b4c273`, built for this release: `sebela-mcp-admin-v0.11.0.spdx.json` and `sebela-mcp-admin-v0.11.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:130f2264d0a6d5739e8c1c6c5221776556b4c273`, built for this release: `sebela-ai-service-v0.11.0.spdx.json` and `sebela-ai-service-v0.11.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.10.0] - 2026-12-07

### Features

- **web**
  - manage the homepage What I do areas as content ([#566](https://github.com/sebelapetr/sebela.dev/pull/566))
  - rename Ask AI to Ask my AI ([#565](https://github.com/sebelapetr/sebela.dev/pull/565))

**Full Changelog**: [v0.9.1...v0.10.0](https://github.com/sebelapetr/sebela.dev/compare/v0.9.1...v0.10.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:382ce6facae22cff4897393eb3d01a782685ac61`, built for this release: `sebela-api-v0.10.0.spdx.json` and `sebela-api-v0.10.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:382ce6facae22cff4897393eb3d01a782685ac61`, built for this release: `sebela-web-v0.10.0.spdx.json` and `sebela-web-v0.10.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:382ce6facae22cff4897393eb3d01a782685ac61`, built for this release: `sebela-mcp-admin-v0.10.0.spdx.json` and `sebela-mcp-admin-v0.10.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:382ce6facae22cff4897393eb3d01a782685ac61`, built for this release: `sebela-ai-service-v0.10.0.spdx.json` and `sebela-ai-service-v0.10.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.9.1] - 2026-12-07

### Other changes

- **deps:** apply the Dependabot updates and fix the advisories ([#563](https://github.com/sebelapetr/sebela.dev/pull/563))

**Full Changelog**: [v0.9.0...v0.9.1](https://github.com/sebelapetr/sebela.dev/compare/v0.9.0...v0.9.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:6c38e7ea4d9f328f63a43e9b499a8fda8abcff22`, built for this release: `sebela-api-v0.9.1.spdx.json` and `sebela-api-v0.9.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:6c38e7ea4d9f328f63a43e9b499a8fda8abcff22`, built for this release: `sebela-web-v0.9.1.spdx.json` and `sebela-web-v0.9.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:6c38e7ea4d9f328f63a43e9b499a8fda8abcff22`, built for this release: `sebela-mcp-admin-v0.9.1.spdx.json` and `sebela-mcp-admin-v0.9.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:6c38e7ea4d9f328f63a43e9b499a8fda8abcff22`, built for this release: `sebela-ai-service-v0.9.1.spdx.json` and `sebela-ai-service-v0.9.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.9.0] - 2026-12-07

### Features

- **llm-agent**
  - read the profile content and homepage cards in chat ([#560](https://github.com/sebelapetr/sebela.dev/pull/560))
- **mcp-admin**
  - upload media from disk through a local script ([#549](https://github.com/sebelapetr/sebela.dev/pull/549))
- **testimonials**
  - homepage testimonial with an approved English translation ([#528](https://github.com/sebelapetr/sebela.dev/pull/528))
- **web**
  - a project with a case study shows only its summary and a link on /experience ([#555](https://github.com/sebelapetr/sebela.dev/pull/555))
  - a way back from case studies that returns where the visitor came from ([#543](https://github.com/sebelapetr/sebela.dev/pull/543))
  - serve covers wide and sharp enough for 2x displays ([#539](https://github.com/sebelapetr/sebela.dev/pull/539))
  - chat suggestions that show what the assistant can do ([#524](https://github.com/sebelapetr/sebela.dev/pull/524))
  - split education into Education, Certifications, Courses and Milestones ([#514](https://github.com/sebelapetr/sebela.dev/pull/514))
  - show an organization's description on the experience timeline ([#503](https://github.com/sebelapetr/sebela.dev/pull/503))
  - show Currently Exploring on the homepage without progress numbers ([#497](https://github.com/sebelapetr/sebela.dev/pull/497))
  - add the privacy page with footer and chat links ([#486](https://github.com/sebelapetr/sebela.dev/pull/486))
- case study gallery block with a large-image dialog ([#541](https://github.com/sebelapetr/sebela.dev/pull/541))
- selected work cards with covers ([#530](https://github.com/sebelapetr/sebela.dev/pull/530))
- experience split and assistant evidence strip (#517, #520) ([#529](https://github.com/sebelapetr/sebela.dev/pull/529))
- logos for education records, and optional logos on the CV ([#527](https://github.com/sebelapetr/sebela.dev/pull/527))
- exploration case studies and engineering focus in chat (post-07 chat batch) ([#512](https://github.com/sebelapetr/sebela.dev/pull/512))
- compose case studies from typed, interactive content blocks ([#508](https://github.com/sebelapetr/sebela.dev/pull/508))
- selected explorations and a page for every case study ([#507](https://github.com/sebelapetr/sebela.dev/pull/507))
- show an engineering focus list of topics on the profile ([#505](https://github.com/sebelapetr/sebela.dev/pull/505))
- allow a case study on an exploration ([#499](https://github.com/sebelapetr/sebela.dev/pull/499))
- dark-theme variant of an organization logo ([#492](https://github.com/sebelapetr/sebela.dev/pull/492))

### Fixes

- **docker**
  - upgrade libssl3t64 and openssl-provider-legacy past the base image ([#556](https://github.com/sebelapetr/sebela.dev/pull/556))
  - remove pnpm from the API and MCP Admin runtime images ([#509](https://github.com/sebelapetr/sebela.dev/pull/509))
- **llm-agent**
  - answer the chat suggested questions from the records ([#536](https://github.com/sebelapetr/sebela.dev/pull/536))
- **web**
  - serve the stale copy at once during an API outage ([#554](https://github.com/sebelapetr/sebela.dev/pull/554))
  - show the dark-theme logo variant on the CV screen ([#533](https://github.com/sebelapetr/sebela.dev/pull/533))

### Other changes

- fix three flaky tests (invalidation budget, chat recovery, link-check linearity) ([#548](https://github.com/sebelapetr/sebela.dev/pull/548))
- **web:** split the browser tests that run close to the timeout ([#544](https://github.com/sebelapetr/sebela.dev/pull/544))
- **mcp-admin:** evals for the post-phase-7 content (E36–E40) ([#510](https://github.com/sebelapetr/sebela.dev/pull/510))

**Full Changelog**: [v0.8.2...v0.9.0](https://github.com/sebelapetr/sebela.dev/compare/v0.8.2...v0.9.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:8c3a0ee2322305cefca41b6fc3bb66783615b401`, built for this release: `sebela-api-v0.9.0.spdx.json` and `sebela-api-v0.9.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:16f9ea8bd9100035dd3e2a9088d1c91fd57f2db3`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:f5623b8efe2198c12b6bcabf8aef38563d7597ce`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-ai-service:8c3a0ee2322305cefca41b6fc3bb66783615b401`, built for this release: `sebela-ai-service-v0.9.0.spdx.json` and `sebela-ai-service-v0.9.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.8.2] - 2026-12-01

### Highlights

**Phase 07: AI service and real web chat** ([#461](https://github.com/sebelapetr/sebela.dev/pull/461)): Visitors can now talk to the real portfolio chatbot on the website: the chat runs through a guarded web → API → FastAPI AI service path, keeps one conversation across tabs (continue, recover, stop, clear), shows truthful model, context and personal usage with enforced limits, compacts long conversations, and exports pseudonymized traces to Langfuse with deletion. The production image of the AI service is delivered with the chat switched off.

### Fixes

- **deps**
  - remove the base image's bundled pip from the AI service image ([#483](https://github.com/sebelapetr/sebela.dev/pull/483))
  - upgrade cross-spawn to 7.1.2 for CVE-2026-137199 ([#482](https://github.com/sebelapetr/sebela.dev/pull/482))
- **docker**
  - upgrade libzstd1 past the base image ([#481](https://github.com/sebelapetr/sebela.dev/pull/481))

### Other changes

- **deps:** bump pnpm to 12.24.0 everywhere ([#480](https://github.com/sebelapetr/sebela.dev/pull/480))
- **deps:** bump anthropic ([#466](https://github.com/sebelapetr/sebela.dev/pull/466))
- bump the github-actions group across 1 directory with 2 updates ([#469](https://github.com/sebelapetr/sebela.dev/pull/469))

**Full Changelog**: [v0.8.1...v0.8.2](https://github.com/sebelapetr/sebela.dev/compare/v0.8.1...v0.8.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:2230081650b0c9223d0d97672bb5d8b7b4d4524f`, built for this release: `sebela-api-v0.8.2.spdx.json` and `sebela-api-v0.8.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:2230081650b0c9223d0d97672bb5d8b7b4d4524f`, built for this release: `sebela-web-v0.8.2.spdx.json` and `sebela-web-v0.8.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2230081650b0c9223d0d97672bb5d8b7b4d4524f`, built for this release: `sebela-mcp-admin-v0.8.2.spdx.json` and `sebela-mcp-admin-v0.8.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-ai-service:2230081650b0c9223d0d97672bb5d8b7b4d4524f`, built for this release: `sebela-ai-service-v0.8.2.spdx.json` and `sebela-ai-service-v0.8.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.8.1] - 2026-11-22

### Fixes

- **docker**
  - remove the bundled npm from the runtime images ([#437](https://github.com/sebelapetr/sebela.dev/pull/437))
  - upgrade zlib1g, libc6 and libc-bin past the base image ([#436](https://github.com/sebelapetr/sebela.dev/pull/436))

### Other changes

- list the image scan in the repository structure ([#434](https://github.com/sebelapetr/sebela.dev/pull/434))
- **release:** report only fixable findings in the weekly image scan ([#435](https://github.com/sebelapetr/sebela.dev/pull/435))
- **release:** scan the built images for vulnerabilities before publishing ([#430](https://github.com/sebelapetr/sebela.dev/pull/430))

**Full Changelog**: [v0.8.0...v0.8.1](https://github.com/sebelapetr/sebela.dev/compare/v0.8.0...v0.8.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:c3e3578bc59397a5df917e3576d75071754f4d6d`, built for this release: `sebela-api-v0.8.1.spdx.json` and `sebela-api-v0.8.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:c3e3578bc59397a5df917e3576d75071754f4d6d`, built for this release: `sebela-web-v0.8.1.spdx.json` and `sebela-web-v0.8.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:c3e3578bc59397a5df917e3576d75071754f4d6d`, built for this release: `sebela-mcp-admin-v0.8.1.spdx.json` and `sebela-mcp-admin-v0.8.1.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.8.0] - 2026-11-22

### Features

- **harness**
  - select work by tracking issue, sub-issue order and native blockers ([#423](https://github.com/sebelapetr/sebela.dev/pull/423))

### Fixes

- **harness**
  - close the gaps in the spend and efficiency guards ([#392](https://github.com/sebelapetr/sebela.dev/pull/392))
  - decide the documentation folders before the folders code reads ([#406](https://github.com/sebelapetr/sebela.dev/pull/406))
- **release**
  - refuse a changelog whose links are not all at the end ([#427](https://github.com/sebelapetr/sebela.dev/pull/427))
- repository hygiene follow-ups from #377 ([#429](https://github.com/sebelapetr/sebela.dev/pull/429))

### Other changes

- bump astral-sh/setup-uv ([#402](https://github.com/sebelapetr/sebela.dev/pull/402))
- **llm-agent:** measure the Python test coverage when TEST_COVERAGE is true ([#390](https://github.com/sebelapetr/sebela.dev/pull/390))
- record criteria-v1, the grading criteria of the phase 06 grades ([#405](https://github.com/sebelapetr/sebela.dev/pull/405))
- add a threat model for the chatbot and the public MCP server ([#386](https://github.com/sebelapetr/sebela.dev/pull/386))
- name the property tests in the README and the theme script's encoding in the design guide ([#403](https://github.com/sebelapetr/sebela.dev/pull/403))
- **plan:** say how public MCP results mark record text as untrusted ([#399](https://github.com/sebelapetr/sebela.dev/pull/399))
- publish the phase 06 evaluation report and the grading criteria rule ([#387](https://github.com/sebelapetr/sebela.dev/pull/387))
- extend dependabot to the uv workspace ([#391](https://github.com/sebelapetr/sebela.dev/pull/391))

**Full Changelog**: [v0.7.3...v0.8.0](https://github.com/sebelapetr/sebela.dev/compare/v0.7.3...v0.8.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:2e6b8dc70e4c3e0bba6794505bb0e248b0c86515`, built for this release: `sebela-api-v0.8.0.spdx.json` and `sebela-api-v0.8.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:2e6b8dc70e4c3e0bba6794505bb0e248b0c86515`, built for this release: `sebela-web-v0.8.0.spdx.json` and `sebela-web-v0.8.0.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:2e6b8dc70e4c3e0bba6794505bb0e248b0c86515`, built for this release: `sebela-mcp-admin-v0.8.0.spdx.json` and `sebela-mcp-admin-v0.8.0.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.7.3] - 2026-11-21

### Fixes

- escape the theme script's values and add property tests ([#368](https://github.com/sebelapetr/sebela.dev/pull/368))

**Full Changelog**: [v0.7.2...v0.7.3](https://github.com/sebelapetr/sebela.dev/compare/v0.7.2...v0.7.3)

### Images

- `ghcr.io/sebelapetr/sebela-api:0d9bec70e31329a2dcf58d9f88725807bf58ee10`, built for this release: `sebela-api-v0.7.3.spdx.json` and `sebela-api-v0.7.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:0d9bec70e31329a2dcf58d9f88725807bf58ee10`, built for this release: `sebela-web-v0.7.3.spdx.json` and `sebela-web-v0.7.3.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-mcp-admin:0d9bec70e31329a2dcf58d9f88725807bf58ee10`, built for this release: `sebela-mcp-admin-v0.7.3.spdx.json` and `sebela-mcp-admin-v0.7.3.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).


## [v0.7.2] - 2026-11-21

### Other changes

- **mcp-admin:** take the whole secret of a key in the log-redaction tests ([#388](https://github.com/sebelapetr/sebela.dev/pull/388))

**Full Changelog**: [v0.7.1...v0.7.2](https://github.com/sebelapetr/sebela.dev/compare/v0.7.1...v0.7.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:ec98777ac94d864ff03435f49c0e74c26b3ae98c`, built for this release: `sebela-api-v0.7.2.spdx.json` and `sebela-api-v0.7.2.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:569e5b4bd1eabf8accda53232cb8c42b17466c12`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:ec98777ac94d864ff03435f49c0e74c26b3ae98c`, built for this release: `sebela-mcp-admin-v0.7.2.spdx.json` and `sebela-mcp-admin-v0.7.2.intoto.jsonl` are attached.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).


## [v0.7.1] - 2026-11-21

### Other changes

- attach the release SBOMs and provenance and annotate two Scorecard checks ([#369](https://github.com/sebelapetr/sebela.dev/pull/369))
- **memory:** make the document timing and PDF tests independent of the machine's load ([#375](https://github.com/sebelapetr/sebela.dev/pull/375))

**Full Changelog**: [v0.7.0...v0.7.1](https://github.com/sebelapetr/sebela.dev/compare/v0.7.0...v0.7.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:521f88306694082153f9e4953ecfcaeed275a890`, built for this release: `sebela-api-v0.7.1.spdx.json` and `sebela-api-v0.7.1.intoto.jsonl` are attached.
- `ghcr.io/sebelapetr/sebela-web:569e5b4bd1eabf8accda53232cb8c42b17466c12`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.
- `ghcr.io/sebelapetr/sebela-mcp-admin:569e5b4bd1eabf8accda53232cb8c42b17466c12`, reused unchanged: no files are attached for it; its SBOM and provenance attestations were made by the release run that built it and are stored beside it in GHCR.

How to verify the files and the images: [docs/release-workflow.md](https://github.com/sebelapetr/sebela.dev/blob/master/docs/release-workflow.md#release-files).

## [v0.7.0] - 2026-11-21

### Features

- **harness**
  - guard spend and efficiency in unattended phase runs ([#380](https://github.com/sebelapetr/sebela.dev/pull/380))

### Fixes

- **contracts**
  - quote a fictional demo slug in the slug example ([#322](https://github.com/sebelapetr/sebela.dev/pull/322))

### Other changes

- **web:** say the preview card is sent with the public cache rule ([#382](https://github.com/sebelapetr/sebela.dev/pull/382))

**Full Changelog**: [v0.6.0...v0.7.0](https://github.com/sebelapetr/sebela.dev/compare/v0.6.0...v0.7.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:569e5b4bd1eabf8accda53232cb8c42b17466c12`
- `ghcr.io/sebelapetr/sebela-web:569e5b4bd1eabf8accda53232cb8c42b17466c12`
- `ghcr.io/sebelapetr/sebela-mcp-admin:569e5b4bd1eabf8accda53232cb8c42b17466c12`

## [v0.6.0] - 2026-11-21

### Features

- **web**
  - let the CDN cache public pages and documents briefly ([#358](https://github.com/sebelapetr/sebela.dev/pull/358))

**Full Changelog**: [v0.5.0...v0.6.0](https://github.com/sebelapetr/sebela.dev/compare/v0.5.0...v0.6.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`
- `ghcr.io/sebelapetr/sebela-web:59f0922904c625ad1dd18b89c955bb15aeb9a711`
- `ghcr.io/sebelapetr/sebela-mcp-admin:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`

## [v0.5.0] - 2026-11-21

### Features

- **web**
  - shorten page titles, complete the structured data and link llms.txt ([#355](https://github.com/sebelapetr/sebela.dev/pull/355))

**Full Changelog**: [v0.4.0...v0.5.0](https://github.com/sebelapetr/sebela.dev/compare/v0.4.0...v0.5.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`
- `ghcr.io/sebelapetr/sebela-web:617ee91cf6007d83096ca39526fbe4402d70a2f2`
- `ghcr.io/sebelapetr/sebela-mcp-admin:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`

## [v0.4.0] - 2026-11-21

### Features

- phase 06 — LLM agent ([#274](https://github.com/sebelapetr/sebela.dev/pull/274))

### Other changes

- record the agent dispatch, worktree and paid-eval working rules ([#370](https://github.com/sebelapetr/sebela.dev/pull/370))
- describe both jobs of the coverage site workflow ([#362](https://github.com/sebelapetr/sebela.dev/pull/362))

**Full Changelog**: [v0.3.2...v0.4.0](https://github.com/sebelapetr/sebela.dev/compare/v0.3.2...v0.4.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`
- `ghcr.io/sebelapetr/sebela-web:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`
- `ghcr.io/sebelapetr/sebela-mcp-admin:14f5e1ca4a9d33b34ab7b008c5f2c8fecfa933c0`

## [v0.3.2] - 2026-11-21

### Fixes

- **mcp-admin**
  - make the E02 guessed-field check see snake_case and kebab-case names ([#342](https://github.com/sebelapetr/sebela.dev/pull/342))

### Other changes

- measure test coverage and publish it as a README badge ([#341](https://github.com/sebelapetr/sebela.dev/pull/341))

**Full Changelog**: [v0.3.1...v0.3.2](https://github.com/sebelapetr/sebela.dev/compare/v0.3.1...v0.3.2)

### Images

- `ghcr.io/sebelapetr/sebela-api:f8dd6db64212a15feb4c1daa601ca01a5f0023fe`
- `ghcr.io/sebelapetr/sebela-web:f8dd6db64212a15feb4c1daa601ca01a5f0023fe`
- `ghcr.io/sebelapetr/sebela-mcp-admin:f8dd6db64212a15feb4c1daa601ca01a5f0023fe`

## [v0.3.1] - 2026-11-21

### Fixes

- **infra**
  - check the deployment state before changing anything ([#353](https://github.com/sebelapetr/sebela.dev/pull/353))
- **web**
  - forward the browser tests' proxy only on its target origin ([#347](https://github.com/sebelapetr/sebela.dev/pull/347))

**Full Changelog**: [v0.3.0...v0.3.1](https://github.com/sebelapetr/sebela.dev/compare/v0.3.0...v0.3.1)

### Images

- `ghcr.io/sebelapetr/sebela-api:417b4d8c4de65eb8562a4d285431317e440ad5d4`
- `ghcr.io/sebelapetr/sebela-web:3dcd47a2cc978d4a483c850a1495bfce5e8e439b`
- `ghcr.io/sebelapetr/sebela-mcp-admin:417b4d8c4de65eb8562a4d285431317e440ad5d4`

## [v0.3.0] - 2026-11-21

### Features

- **ci**
  - attest build provenance and SBOMs of the release images ([#296](https://github.com/sebelapetr/sebela.dev/pull/296))
  - keep a changelog generated from each release ([#291](https://github.com/sebelapetr/sebela.dev/pull/291))

### Fixes

- **ci**
  - start paid model evals only on a phase pull request or by hand ([#338](https://github.com/sebelapetr/sebela.dev/pull/338))
  - publish no new version when the release commit is already tagged ([18cf8d3](https://github.com/sebelapetr/sebela.dev/commit/18cf8d3369d0d7b73825fd33b1d93f9dab9b96ce))
- **deps**
  - clear two vulnerable dev dependencies and pin pnpm in the images by hash ([#307](https://github.com/sebelapetr/sebela.dev/pull/307))
- **harness**
  - continue another branch only for an issue of a phase ([#327](https://github.com/sebelapetr/sebela.dev/pull/327))
- **infra**
  - deploy with the repository files of the release ([f7157f0](https://github.com/sebelapetr/sebela.dev/commit/f7157f045f6c1bf53faf7d90b4b89701ec30c7b8))

### Other changes

- **deps:** bump the docker group across 3 directories with 1 update ([#336](https://github.com/sebelapetr/sebela.dev/pull/336))
- **plan:** record the published phase 15 issues ([#324](https://github.com/sebelapetr/sebela.dev/pull/324))
- correct the eval trigger, formatting check and Prettier ignore descriptions ([#339](https://github.com/sebelapetr/sebela.dev/pull/339))
- extend dependabot to the npm workspace and the base images ([#326](https://github.com/sebelapetr/sebela.dev/pull/326))
- mark the generated API clients as generated for GitHub ([#313](https://github.com/sebelapetr/sebela.dev/pull/313))
- check formatting in CI, not only in the commit hook ([#325](https://github.com/sebelapetr/sebela.dev/pull/325))
- **plan:** apply the owner's decisions to the phase 15 pages PRD ([#318](https://github.com/sebelapetr/sebela.dev/pull/318))
- **plan:** add phase 15 for content pages and the privacy page ([#312](https://github.com/sebelapetr/sebela.dev/pull/312))
- count no documentation as a change of an app or package ([#304](https://github.com/sebelapetr/sebela.dev/pull/304))
- add OpenSSF Scorecard, CODEOWNERS and README badges ([#301](https://github.com/sebelapetr/sebela.dev/pull/301))
- **plan:** apply the owner's eval cost controls to phases 7 and 8 ([#297](https://github.com/sebelapetr/sebela.dev/pull/297))
- add security policy, contributing guide and issue and pull request templates ([#294](https://github.com/sebelapetr/sebela.dev/pull/294))
- pin third-party actions to commit SHAs and add dependabot ([#295](https://github.com/sebelapetr/sebela.dev/pull/295))
- refresh the README status for the live site ([#292](https://github.com/sebelapetr/sebela.dev/pull/292))
- ignore MCP Admin's documentation and count its eval skills ([97f4898](https://github.com/sebelapetr/sebela.dev/commit/97f48984fc691aabea5d1dcffe2b07d6bad569b3))
- count only the mcp-admin job of the model evals workflow ([959c590](https://github.com/sebelapetr/sebela.dev/commit/959c5900333c1d1f847115d09b1c43c3cee32e6e))
- run the MCP Admin model evals only for changes that can affect it ([05fc265](https://github.com/sebelapetr/sebela.dev/commit/05fc26518cb86887fb03170bcdb8e7e2aa02682c))
- **decisions:** renumber the checkout decision to 0025 ([c5522bd](https://github.com/sebelapetr/sebela.dev/commit/c5522bdd0333584ce32aa2357ab114fa78a93d55))

**Full Changelog**: [v0.2.1...v0.3.0](https://github.com/sebelapetr/sebela.dev/compare/v0.2.1...v0.3.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:417b4d8c4de65eb8562a4d285431317e440ad5d4`
- `ghcr.io/sebelapetr/sebela-web:417b4d8c4de65eb8562a4d285431317e440ad5d4`
- `ghcr.io/sebelapetr/sebela-mcp-admin:417b4d8c4de65eb8562a4d285431317e440ad5d4`

## [v0.2.1] - 2026-11-21

Re-release of v0.2.0 (same commit, same images): created when the deploy job was rerun after the rollback test of #237.

No changes since v0.2.0; re-release of the same commit.

### Images

- `ghcr.io/sebelapetr/sebela-api:7c2a8c4b7bff224cbf49696a88ef582e80b497f5`
- `ghcr.io/sebelapetr/sebela-web:7c2a8c4b7bff224cbf49696a88ef582e80b497f5`
- `ghcr.io/sebelapetr/sebela-mcp-admin:7c2a8c4b7bff224cbf49696a88ef582e80b497f5`

## [v0.2.0] - 2026-11-21

### Highlights

**Phase 09: RAG knowledge base** ([#280](https://github.com/sebelapetr/sebela.dev/pull/280)).

### Features

- **infra**
  - trust Bunny's edges to name the visitor in nginx ([#284](https://github.com/sebelapetr/sebela.dev/pull/284))
- **memory**
  - ingest text-layer PDF documents ([#278](https://github.com/sebelapetr/sebela.dev/pull/278))
  - rank passages with hybrid search and the Voyage reranker ([#277](https://github.com/sebelapetr/sebela.dev/pull/277))
- **retrieval**
  - manage source lifecycle, keep API facts first and freeze thresholds ([#276](https://github.com/sebelapetr/sebela.dev/pull/276))
  - ingest, review and approve documents kept in private storage ([#275](https://github.com/sebelapetr/sebela.dev/pull/275))
  - keep portfolio passages current after content writes ([#272](https://github.com/sebelapetr/sebela.dev/pull/272))
  - search the indexed portfolio through a private, measured route ([#250](https://github.com/sebelapetr/sebela.dev/pull/250))

### Other changes

- **plan:** archive the 09-rag plan ([#279](https://github.com/sebelapetr/sebela.dev/pull/279))

**Full Changelog**: [v0.1.0...v0.2.0](https://github.com/sebelapetr/sebela.dev/compare/v0.1.0...v0.2.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:7c2a8c4b7bff224cbf49696a88ef582e80b497f5`
- `ghcr.io/sebelapetr/sebela-web:7c2a8c4b7bff224cbf49696a88ef582e80b497f5`
- `ghcr.io/sebelapetr/sebela-mcp-admin:7c2a8c4b7bff224cbf49696a88ef582e80b497f5`

## [v0.1.0] - 2026-11-21

### Highlights

**Phase 10: Continuous delivery** ([#262](https://github.com/sebelapetr/sebela.dev/pull/262)).

**Phase 05: MCP admin** ([#175](https://github.com/sebelapetr/sebela.dev/pull/175)).

**Phase 04: AI Roadmap** ([#170](https://github.com/sebelapetr/sebela.dev/pull/170)).

**Phase 03-web** ([#125](https://github.com/sebelapetr/sebela.dev/pull/125)).

**Phase 02-api-db: API and database** ([#120](https://github.com/sebelapetr/sebela.dev/pull/120)).

**Phase 01: foundation** ([#77](https://github.com/sebelapetr/sebela.dev/pull/77)).

**Phase 0: plan the project and build the agent harness** ([#14](https://github.com/sebelapetr/sebela.dev/pull/14)).

### Features

- **api**
  - add a media upload command so photos and PDFs never pass through the model ([#248](https://github.com/sebelapetr/sebela.dev/pull/248))
- **harness**
  - keep the owner's secrets in a main-checkout .env.secrets agents never see ([b7481f6](https://github.com/sebelapetr/sebela.dev/commit/b7481f6559a4186b1fb33e77ad2298c315e01341))
  - give worktrees the owner's model eval key and run evals on phase pull requests ([d40761d](https://github.com/sebelapetr/sebela.dev/commit/d40761d13580ff0642475309cb8b9a7521581558))
  - let the owner hand the orchestrator a note when starting the loop ([#124](https://github.com/sebelapetr/sebela.dev/pull/124))
  - give each worktree its own database role and credentials ([#84](https://github.com/sebelapetr/sebela.dev/pull/84)) ([#94](https://github.com/sebelapetr/sebela.dev/pull/94))
  - show who works on which issue and how far the phase is ([#87](https://github.com/sebelapetr/sebela.dev/pull/87))
  - check the machine, notify the owner and report each phase ([#86](https://github.com/sebelapetr/sebela.dev/pull/86))
  - add a reporting steward and compaction instructions ([#82](https://github.com/sebelapetr/sebela.dev/pull/82))
- **mcp-admin**
  - record the owner's acceptance and run only affected eval suites in CI ([#157](https://github.com/sebelapetr/sebela.dev/pull/157)) ([#193](https://github.com/sebelapetr/sebela.dev/pull/193))
  - upload and attach media through the profile and CV flow ([#192](https://github.com/sebelapetr/sebela.dev/pull/192))
  - record learning sessions, resources, books and events through task tools ([#191](https://github.com/sebelapetr/sebela.dev/pull/191))
  - manage content through constrained MCP tools with atomic API audit ([#174](https://github.com/sebelapetr/sebela.dev/pull/174))
  - pin Sonnet 5.5 for the evals, run only affected cases and regrade for free ([#173](https://github.com/sebelapetr/sebela.dev/pull/173))
  - connect MCP Admin to the content API ([#153](https://github.com/sebelapetr/sebela.dev/pull/153)) ([#172](https://github.com/sebelapetr/sebela.dev/pull/172))
- **roadmap**
  - explore reconciled learning statistics ([#167](https://github.com/sebelapetr/sebela.dev/pull/167))
  - carry over the AI Roadmap overview on the API-backed roadmap domain ([#160](https://github.com/sebelapetr/sebela.dev/pull/160))
- **web**
  - source-code links, mobile footer and typography, natural Ask chat scrolling ([#249](https://github.com/sebelapetr/sebela.dev/pull/249))
  - complete roadmap supporting content, discovery and phase handoff ([#169](https://github.com/sebelapetr/sebela.dev/pull/169))
  - enable optional privacy-friendly analytics through configuration ([#151](https://github.com/sebelapetr/sebela.dev/pull/151))
  - run the complete website stack in Docker and isolated worktrees ([#150](https://github.com/sebelapetr/sebela.dev/pull/150))
  - keep every page usable with absent content and unavailable dependencies ([#148](https://github.com/sebelapetr/sebela.dev/pull/148))
  - recover cached content when invalidation delivery fails ([#147](https://github.com/sebelapetr/sebela.dev/pull/147))
  - refresh rendered pages through signed API invalidation ([#145](https://github.com/sebelapetr/sebela.dev/pull/145))
  - serve responsive media and Open Graph previews ([#144](https://github.com/sebelapetr/sebela.dev/pull/144))
  - publish profile metadata, indexing files and llms.txt ([#143](https://github.com/sebelapetr/sebela.dev/pull/143))
  - recover interrupted mock chats without duplicate questions ([#142](https://github.com/sebelapetr/sebela.dev/pull/142))
  - verify mock answers through safe rich blocks and exact site sources ([#140](https://github.com/sebelapetr/sebela.dev/pull/140))
  - ask a hero question through the shared streaming mock-chat contract ([#139](https://github.com/sebelapetr/sebela.dev/pull/139))
  - navigate every page with a mobile menu and persistent theme ([#138](https://github.com/sebelapetr/sebela.dev/pull/138))
  - complete the homepage narrative with now, experience snapshot, services summary and roadmap placeholder ([#137](https://github.com/sebelapetr/sebela.dev/pull/137))
  - print-friendly CV page and manually uploaded PDF download ([#136](https://github.com/sebelapetr/sebela.dev/pull/136))
  - explain three services through evidence and a contact path ([#135](https://github.com/sebelapetr/sebela.dev/pull/135))
  - show R&D, technology groups and education on Experience ([#133](https://github.com/sebelapetr/sebela.dev/pull/133))
  - open selected project evidence and case studies at exact deep links ([#131](https://github.com/sebelapetr/sebela.dev/pull/131))
  - tell the career through a timeline on /experience ([#129](https://github.com/sebelapetr/sebela.dev/pull/129))
  - reserve the hero's chat place and record the visual foundations ([#126](https://github.com/sebelapetr/sebela.dev/pull/126))
  - render an API-backed homepage ([#123](https://github.com/sebelapetr/sebela.dev/pull/123))
- roadmap events and event attendance in the learning diary ([#166](https://github.com/sebelapetr/sebela.dev/pull/166))
- add the bookshelf and book pages backed by managed books ([#164](https://github.com/sebelapetr/sebela.dev/pull/164))
- learning diary with Prague-day time entries ([#163](https://github.com/sebelapetr/sebela.dev/pull/163))
- roadmap detail pages and current learning on the homepage ([#110](https://github.com/sebelapetr/sebela.dev/pull/110)) ([#162](https://github.com/sebelapetr/sebela.dev/pull/162))
- show the author's photo beside a testimonial ([#130](https://github.com/sebelapetr/sebela.dev/pull/130))

### Fixes

- **ci**
  - run the release browser step without blocking the smoke check's requests ([#282](https://github.com/sebelapetr/sebela.dev/pull/282))
  - build the release images without reading output that goes to the log ([#270](https://github.com/sebelapetr/sebela.dev/pull/270))
  - set temporary paths in steps, where the runner context exists ([#269](https://github.com/sebelapetr/sebela.dev/pull/269))
- **docs**
  - keep the hosting provider and server details out of the repository ([#264](https://github.com/sebelapetr/sebela.dev/pull/264))
- **harness**
  - keep agents away from the production stack ([#266](https://github.com/sebelapetr/sebela.dev/pull/266))
  - run the website's browser tests one at a time per machine ([#247](https://github.com/sebelapetr/sebela.dev/pull/247))
  - keep agents off the shared Compose stack ([#243](https://github.com/sebelapetr/sebela.dev/pull/243))
  - report the real phase state after phase_done ([46ae8b7](https://github.com/sebelapetr/sebela.dev/commit/46ae8b792bae2bdbd8e8113c3694ed0b3aa71b75))
  - tell safeguard refusals and environment stops apart from usage limits ([18c0ab3](https://github.com/sebelapetr/sebela.dev/commit/18c0ab36bd8eb7952d4af0b6fd8a85dab2660765))
  - create pgvector for worktree roles as the superuser ([348a326](https://github.com/sebelapetr/sebela.dev/commit/348a3269e96681c88186c1c634c0e1cb33e06912))
  - wait instead of failing an issue the usage limit interrupts ([#100](https://github.com/sebelapetr/sebela.dev/pull/100))
  - stop the guard refusing harmless commands ([#90](https://github.com/sebelapetr/sebela.dev/pull/90))
  - follow agents the orchestrator continues with SendMessage ([#89](https://github.com/sebelapetr/sebela.dev/pull/89))
- **mcp-admin**
  - owner acceptance findings — book resource error, pinned Promptfoo, ask on ambiguous records ([#242](https://github.com/sebelapetr/sebela.dev/pull/242))
  - accept a Czech request for the interval without a question mark in E15 ([01fac16](https://github.com/sebelapetr/sebela.dev/commit/01fac166d2e3cc6e886627425c4318c503c04397))

### Other changes

- **plan:** add phase 14 for a public architecture floorplan ([#257](https://github.com/sebelapetr/sebela.dev/pull/257))
- **plan:** document sub-phases NN.M for work that builds on a phase ([#255](https://github.com/sebelapetr/sebela.dev/pull/255))
- **plan:** add phase 7.1 to measure Jev as the Security Gateway classifier ([#254](https://github.com/sebelapetr/sebela.dev/pull/254))
- **agents:** run only the affected browser specs locally; the whole suite in CI ([#251](https://github.com/sebelapetr/sebela.dev/pull/251))
- **plan:** archive merged phases in .plan/done ([ba7be2a](https://github.com/sebelapetr/sebela.dev/commit/ba7be2a1b514cfe130a6820c392c491f5f046f77))
- **delivery:** index the six published phase-10 issues ([0a1ef1e](https://github.com/sebelapetr/sebela.dev/commit/0a1ef1ee4cfdcb7bcd3be693c820cbbfa238e3b2))
- **delivery:** plan phase 10 as incremental delivery to sebela.dev ([c29dcaa](https://github.com/sebelapetr/sebela.dev/commit/c29dcaa36690a021a8ba16dae166ff76a49c0c24))
- **rag:** plan phase 9 as a private knowledge base, add 9.1 and 9.2 ([#229](https://github.com/sebelapetr/sebela.dev/pull/229))
- drop an accidentally committed node_modules link ([feae4de](https://github.com/sebelapetr/sebela.dev/commit/feae4dec77d4b63baf58f87dbd9aeb0529f7c71d))
- **rag:** plan phase 9 as a private knowledge base, add 9.1 and 9.2 ([ea6a36f](https://github.com/sebelapetr/sebela.dev/commit/ea6a36f20b44e0f461d31e5b989b4b10e9e7ecb5))
- **ai-service:** publish seven phase 07 implementation issues ([f3a1a77](https://github.com/sebelapetr/sebela.dev/commit/f3a1a775e673d729575cda947670d1534d4e8216))
- **ai-service:** specify phase 07 runtime and telemetry ([9269393](https://github.com/sebelapetr/sebela.dev/commit/92693938ecd6888beca49f94f92aaa80906fde76))
- **agents:** read every issue with its comments and pass owner notes on ([709fc98](https://github.com/sebelapetr/sebela.dev/commit/709fc987153d3e3e9f7db1abd6ced5a652eaff65))
- update project status and MCP Admin setup ([5b8529b](https://github.com/sebelapetr/sebela.dev/commit/5b8529b7e2fa2e4e5af92a5ee06245eddcaeb2f7))
- run CI once per commit on phase branches and model evals only when a phase pull request is ready ([7e1d00f](https://github.com/sebelapetr/sebela.dev/commit/7e1d00fa0c2b4abbe226be57cb914b5a5bb8102e))
- skip the website jobs for changes that cannot affect the website ([63ee9a6](https://github.com/sebelapetr/sebela.dev/commit/63ee9a69312eb38f97a23168be298d12609d2d8b))
- **llm-agent:** publish six phase 06 implementation issues ([#184](https://github.com/sebelapetr/sebela.dev/pull/184))
- **llm-agent:** finalize phase 06 design and eval policy ([#176](https://github.com/sebelapetr/sebela.dev/pull/176))
- **plan:** run phase 5 model evals locally and on the phase pull request ([a7ae22c](https://github.com/sebelapetr/sebela.dev/commit/a7ae22cfcd8c7ccda53a6f7a437a09f385066c1e))
- **readme:** list the learning statistics page as built ([#168](https://github.com/sebelapetr/sebela.dev/pull/168))
- **readme:** list the bookshelf as built ([#165](https://github.com/sebelapetr/sebela.dev/pull/165))
- **readme:** describe the AI Roadmap overview instead of a placeholder ([#161](https://github.com/sebelapetr/sebela.dev/pull/161))
- **mcp-admin:** make the initial connection slice afk ([cd071a9](https://github.com/sebelapetr/sebela.dev/commit/cd071a96c3d109c9737b68f26387c2a5b9a68e2c))
- **mcp-admin:** publish five implementation issues ([eba7d89](https://github.com/sebelapetr/sebela.dev/commit/eba7d89639cce097a6b36554e5f6585cb4f4aea9))
- **web:** merge master into phase/03-web ([48e7436](https://github.com/sebelapetr/sebela.dev/commit/48e7436dcae76acd41e1a9ef08360638491243ff))
- **web:** verify the website handoff and fix long-content overflow ([#152](https://github.com/sebelapetr/sebela.dev/pull/152))
- **agents:** run only touched browser specs while developing, the whole suite once per review ([#149](https://github.com/sebelapetr/sebela.dev/pull/149))
- **web:** run the browser test files in parallel ([#141](https://github.com/sebelapetr/sebela.dev/pull/141))
- state the invalidation receiver's public exposure and per-process cache ([#146](https://github.com/sebelapetr/sebela.dev/pull/146))
- **plan:** split ai delivery and knowledge phases ([#134](https://github.com/sebelapetr/sebela.dev/pull/134))
- **api:** give the API's tests two minutes ([#132](https://github.com/sebelapetr/sebela.dev/pull/132))
- **design:** note the forced-colours focus gap on buttons ([#127](https://github.com/sebelapetr/sebela.dev/pull/127))
- **roadmap:** finalize PRD and publish seven implementation issues ([#108](https://github.com/sebelapetr/sebela.dev/pull/108))
- **plan:** plan a parallel phase loop ([#91](https://github.com/sebelapetr/sebela.dev/pull/91))
- **infra:** pin the Postgres image to its digest ([#81](https://github.com/sebelapetr/sebela.dev/pull/81))
- **plan:** give each worktree its own database credentials in phase 2 ([#80](https://github.com/sebelapetr/sebela.dev/pull/80))
- **harness:** move the harness to a top-level harness/ folder ([#78](https://github.com/sebelapetr/sebela.dev/pull/78))
- **harness:** track a readme for the shared agent memory folder ([#74](https://github.com/sebelapetr/sebela.dev/pull/74))
- **harness:** repository settings only, worktree temp files, shared agent memory ([#73](https://github.com/sebelapetr/sebela.dev/pull/73))
- **harness:** load only the MCP servers agents need in the phase loop ([#71](https://github.com/sebelapetr/sebela.dev/pull/71))
- **agents:** lower developer effort and resume interrupted issues ([#69](https://github.com/sebelapetr/sebela.dev/pull/69))
- **ai:** define separate runtime and shared agent pipeline ([#64](https://github.com/sebelapetr/sebela.dev/pull/64))
- finalize phase plans and establish project standards ([#62](https://github.com/sebelapetr/sebela.dev/pull/62))
- Initial commit ([5be503c](https://github.com/sebelapetr/sebela.dev/commit/5be503cd7b636440968bb949fa8b18b0aca170f2))

**Full Changelog**: [v0.1.0](https://github.com/sebelapetr/sebela.dev/commits/v0.1.0)

### Images

- `ghcr.io/sebelapetr/sebela-api:92e99dfc8a25bcabedfbf866e17c706f7d65b981`
- `ghcr.io/sebelapetr/sebela-web:92e99dfc8a25bcabedfbf866e17c706f7d65b981`
- `ghcr.io/sebelapetr/sebela-mcp-admin:92e99dfc8a25bcabedfbf866e17c706f7d65b981`

[v0.30.8]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.8
[v0.30.7]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.7
[v0.30.6]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.6
[v0.30.5]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.5
[v0.30.4]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.4
[v0.30.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.3
[v0.30.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.2
[v0.30.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.1
[v0.30.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.30.0
[v0.29.7]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.7
[v0.29.6]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.6
[v0.29.5]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.5
[v0.29.4]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.4
[v0.29.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.3
[v0.29.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.2
[v0.29.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.1
[v0.29.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.29.0
[v0.28.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.28.0
[v0.27.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.27.0
[v0.26.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.26.0
[v0.25.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.25.3
[v0.25.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.25.2
[v0.25.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.25.1
[v0.25.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.25.0
[v0.24.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.24.1
[v0.24.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.24.0
[v0.23.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.23.0
[v0.22.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.22.1
[v0.22.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.22.0
[v0.21.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.21.0
[v0.20.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.20.0
[v0.19.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.19.1
[v0.19.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.19.0
[v0.18.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.18.0
[v0.17.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.17.3
[v0.17.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.17.2
[v0.17.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.17.1
[v0.17.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.17.0
[v0.16.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.16.0
[v0.15.5]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.15.5
[v0.15.4]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.15.4
[v0.15.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.15.3
[v0.15.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.15.2
[v0.15.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.15.1
[v0.15.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.15.0
[v0.14.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.14.3
[v0.14.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.14.2
[v0.14.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.14.1
[v0.14.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.14.0
[v0.13.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.13.1
[v0.13.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.13.0
[v0.12.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.12.0
[v0.11.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.11.0
[v0.10.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.10.0
[v0.9.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.9.1
[v0.9.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.9.0
[v0.8.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.8.2
[v0.8.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.8.1
[v0.8.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.8.0
[v0.7.3]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.7.3
[v0.7.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.7.2
[v0.7.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.7.1
[v0.7.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.7.0
[v0.6.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.6.0
[v0.5.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.5.0
[v0.4.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.4.0
[v0.3.2]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.3.2
[v0.3.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.3.1
[v0.3.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.3.0
[v0.2.1]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.2.1
[v0.2.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.2.0
[v0.1.0]: https://github.com/sebelapetr/sebela.dev/releases/tag/v0.1.0
