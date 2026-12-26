import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startProxy, type Proxy } from "./proxy";
import { freePort, origin, required, startApi, startWebsite, type Started } from "./stack";

// The MCP page (#697): the journeys to it from the homepage's chat entry and the Ask page, by
// keyboard, on the default website, which has no MCP endpoint (playwright.config.ts); then its
// copy actions on websites of the fictional e2e/fixtures/with-experience/ that give a fictional
// public endpoint or a local one; and the page with its setup while the API is down, which only
// leaves the site owner's name out, as the content pages do.

const endpoint = "https://mcp.example.test/mcp";
const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

/** Every copy button's accessible name and the text it copies, in page order. */
const snippets = [
  { label: "Copy Endpoint URL", text: endpoint },
  {
    label: "Copy Claude Code command",
    text: `claude mcp add --transport http sebela ${endpoint}`,
  },
  { label: "Copy Codex command", text: `codex mcp add sebela --url ${endpoint}` },
  { label: "Copy Codex configuration", text: `[mcp_servers.sebela]\nurl = "${endpoint}"\n` },
  {
    label: "Copy Gemini CLI command",
    text: `gemini mcp add --transport http sebela ${endpoint}`,
  },
  {
    label: "Copy Gemini CLI configuration",
    text: `${JSON.stringify({ mcpServers: { sebela: { httpUrl: endpoint } } }, null, 2)}\n`,
  },
  {
    label: "Copy Antigravity CLI command",
    text: `agy mcp add --type http sebela ${endpoint}`,
  },
  {
    label: "Copy Antigravity CLI configuration",
    text: `${JSON.stringify({ mcpServers: { sebela: { serverUrl: endpoint } } }, null, 2)}\n`,
  },
  { label: "Copy OpenCode command", text: `opencode mcp add sebela --url ${endpoint}` },
  {
    label: "Copy OpenCode configuration",
    text: `${JSON.stringify(
      {
        $schema: "https://opencode.ai/config.json",
        mcp: { servers: { sebela: { type: "remote", url: endpoint, protocol: "auto" } } },
      },
      null,
      2,
    )}\n`,
  },
] as const;

/** Waits until the page is hydrated: Next's router then marks its history entry. */
async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })),
  ).toEqual([]);
}

/** Serves the fixture's API and a website whose MCP page gives `endpointOf()`'s address. */
function serve(endpointOf: () => Promise<string>): () => string {
  let api: Started | undefined;
  let website: Started | undefined;
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    api = await startApi("with-experience");
    website = await startWebsite(api.url, { publicMcpUrl: await endpointOf() });
  });
  test.afterAll(async () => {
    await website?.stop();
    await api?.stop();
  });
  return () => {
    if (website === undefined) throw new Error("website not started");
    return website.url;
  };
}

test.describe("journeys to the MCP page", () => {
  test("the homepage's chat entry leads to it by keyboard", async ({ page }) => {
    await page.goto("/");
    await hydrated(page);
    const suggestions = page.getByRole("list", { name: "Suggested questions" }).getByRole("button");
    await suggestions.last().focus();
    await page.keyboard.press("Tab");
    const link = page
      .getByTestId("hero-chat-entry")
      .getByRole("link", { name: "Or connect your AI client over MCP" });
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/mcp$/u);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/MCP server$/u);
  });

  test("the Ask page leads to it by keyboard, after the privacy link", async ({ page }) => {
    await page.goto("/ask");
    await hydrated(page);
    await page.getByRole("link", { name: "How the chat handles your data" }).focus();
    await page.keyboard.press("Tab");
    const link = page.getByRole("link", { name: "Connect your own AI client over MCP" });
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/mcp$/u);
    await expect(page.getByRole("heading", { level: 2, name: "What it offers" })).toBeVisible();
  });

  test("without an endpoint it says the address is not published and offers no setup", async ({
    page,
  }) => {
    await page.goto("/mcp");
    await expect(page.getByText("The server's address is not published yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Copy/u })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "llms.txt" })).toHaveAttribute("href", "/llms.txt");
    await expect(page.getByRole("region", { name: "Without an MCP client" })).toContainText(
      "it lists the site's main pages",
    );
  });
});

test.describe("with a public endpoint", () => {
  const url = serve(() => Promise.resolve(endpoint));

  test.beforeEach(async ({ context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  });

  test("copies every snippet by keyboard and announces it", async ({ page }) => {
    await page.goto(`${url()}/mcp`);
    await hydrated(page);
    const buttons = page.getByRole("button", { name: /^Copy/u });
    await expect(buttons).toHaveCount(snippets.length);
    for (const [index, snippet] of snippets.entries()) {
      const button = page.getByRole("button", { name: snippet.label, exact: true });
      await expect(buttons.nth(index)).toHaveAccessibleName(snippet.label);
      await button.focus();
      await page.keyboard.press(index % 2 === 0 ? "Enter" : "Space");
      const figure = page.getByRole("figure").filter({ has: button });
      await expect(figure.getByRole("status")).toHaveText("Copied");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(snippet.text);
    }
  });

  test("moves from each copy button to the text it copies, then to the next", async ({ page }) => {
    await page.goto(`${url()}/mcp`);
    await hydrated(page);
    await page.getByRole("button", { name: "Copy Endpoint URL" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("region", { name: "Endpoint URL" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Copy Claude Code command" })).toBeFocused();
  });

  test("the status clears again after a while", async ({ page }) => {
    await page.clock.install();
    await page.goto(`${url()}/mcp`);
    await hydrated(page);
    const button = page.getByRole("button", { name: "Copy Endpoint URL" });
    await button.focus();
    await page.keyboard.press("Enter");
    const status = page.getByRole("figure").filter({ has: button }).getByRole("status");
    await expect(status).toHaveText("Copied");
    await page.clock.runFor(3_500);
    await expect(status).toHaveText("");
  });

  test("shows the steps for Claude's apps on a public https endpoint", async ({ page }) => {
    await page.goto(`${url()}/mcp`);
    const app = page.getByRole("region", { name: "Claude apps" });
    await expect(app.getByRole("listitem")).toHaveText([
      "In Claude, open Customize, then Connectors.",
      "Choose Add, then Add custom connector.",
      "Paste the endpoint as the server URL and choose Continue.",
      "Check the name Claude filled in.",
      "Under Sign-in method, choose No sign-in.",
      "Choose Add.",
    ]);
    await expect(app.getByRole("link", { name: /Custom connector guide/u })).toHaveAttribute(
      "target",
      "_blank",
    );
  });

  test("says who can still use Gemini CLI and links Google's notice", async ({ page }) => {
    await page.goto(`${url()}/mcp`);
    const gemini = page.getByRole("region", { name: "Gemini CLI", exact: true });
    await expect(gemini).toContainText(
      "Since June 18, 2026, Gemini CLI serves only Gemini Code Assist Standard and Enterprise licences and paid Gemini API keys",
    );
    await expect(
      gemini.getByRole("link", { name: /Google's notice on the move to Antigravity CLI/u }),
    ).toHaveAttribute(
      "href",
      "https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli",
    );
    await expect(page.getByRole("region", { name: "Antigravity CLI", exact: true })).toBeVisible();
  });

  test("lays out without horizontal scroll and passes axe at every width in both themes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    for (const scheme of schemes) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${url()}/mcp`);
        await expectNoHorizontalScroll(page);
        const heights = await page
          .locator("main button")
          .evaluateAll((elements) =>
            elements.map((element) => element.getBoundingClientRect().height),
          );
        for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
        await expectAccessible(page);
      }
    }
  });
});

test.describe("with a local endpoint", () => {
  const url = serve(async () => {
    const host = required("WEB_HOST");
    return `${origin(host, await freePort(host))}/mcp`;
  });

  test("says Claude's apps cannot reach it and points to Claude Code", async ({ page }) => {
    await page.goto(`${url()}/mcp`);
    const app = page.getByRole("region", { name: "Claude apps" });
    await expect(app).toContainText("cannot reach this endpoint");
    await expect(app.getByRole("listitem")).toHaveCount(0);
  });
});

test.describe("while the API is down", () => {
  test.describe.configure({ mode: "serial" });

  let api: Started;
  let proxy: Proxy;
  let website: Started;

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    api = await startApi("with-experience");
    proxy = await startProxy(api.url);
    // Down before the website starts, so no read of the person is cached before the test.
    proxy.mode = "down";
    website = await startWebsite(proxy.url, { publicMcpUrl: endpoint });
  });

  test.afterAll(async () => {
    await website.stop();
    await proxy.close();
    await api.stop();
  });

  test("still shows the setup without the name, and the name once the API answers", async ({
    page,
  }) => {
    const response = await page.goto(`${website.url}/mcp`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("MCP server");
    await expect(page.getByRole("banner").getByRole("link", { name: "Home" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Copy/u })).toHaveCount(snippets.length);
    await expect(page.getByRole("region", { name: "Endpoint URL" })).toHaveText(endpoint);
    await expectAccessible(page);

    proxy.mode = "up";
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /^Casey Morrow\s*MCP server$/u,
    );
    await expect(page.getByRole("button", { name: /^Copy/u })).toHaveCount(snippets.length);
  });
});
