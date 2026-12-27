import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  locale: "fi-FI",
  reducedMotion: "reduce",
});

const LONG_NAME = "Saariston lintutornien kevätmuuton havaintopäiväkirja";
const WITHOUT_SPACES =
  "Saaristonlintutornienkevatmuutonhavaintopaivakirjayksiyhteen";
const LONG_FOLDER =
  "retket/saariston-lintutornit/kevatmuutto/havaintopaivakirja-ja-vertailukartat";
const MODEL = "gpt-6.1-sol";
const LONG_MODEL = "GPT-6.1 Sol with an exceptionally long synthetic name";

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function preference(page: Page, data: object) {
  const session = await (await page.request.get("/auth/session")).json();
  const response = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data,
  });
  expect(response.ok(), await response.text()).toBe(true);
}

test("no text in the workspace bar is cut across widths and languages", async ({
  page,
}) => {
  test.setTimeout(180_000);
  let variant: "long" | "nospace" = "long";
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    const workspace = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "ordinary-dir",
    );
    if (workspace) {
      const long = variant === "long";
      workspace.name = long ? LONG_FOLDER : WITHOUT_SPACES;
      workspace.display_name = long ? LONG_NAME : WITHOUT_SPACES;
      workspace.path = `/home/demo/src/${long ? LONG_FOLDER : WITHOUT_SPACES}`;
    }
    await route.fulfill({ response, json: snapshot });
  });
  await page.route("**/api/v1/pi/models", async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    const model = {
      provider: "openai-codex",
      id: MODEL,
      name: LONG_MODEL,
      thinking_levels: ["off", "low", "medium", "high", "xhigh"],
      context_window: 400000,
      compaction_reserve_tokens: 16384,
    };
    catalog.models = [
      model,
      ...(catalog.models ?? []).filter((m: { id: string }) => m.id !== MODEL),
    ];
    catalog.default_provider = "openai-codex";
    catalog.default_model = MODEL;
    catalog.default_thinking = "high";
    await route.fulfill({ response, json: catalog });
  });
  await page.route("**/api/v1/shared", (route) =>
    route.fulfill({
      status: 200,
      json: { schema_version: 1, shares: [] },
    }),
  );
  await signIn(page);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspaceId = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).workspace_id;
  await preference(page, { experimental: { multiplayer: true } });
  await preference(page, { sound: { default: "tunnus-puu" } });
  await preference(page, {
    workspace_model: {
      [workspaceId]: {
        provider: "openai-codex",
        model: MODEL,
        thinking: "high",
      },
    },
  });
  for (const language of ["fi", "en-GB", "ja", "zh-CN", "zh-TW"]) {
    await preference(page, { language });
    for (variant of ["long", "nospace"] as const) {
      await page.goto(`/workspaces/${workspaceId}`);
      await page.waitForFunction(
        (tag) => document.documentElement.lang === tag,
        language,
      );
      await page.getByTestId("workspace-strip").waitFor();
      await page.evaluate(() => document.fonts.ready);
      for (const width of [360, 390, 760, 900, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(
            () =>
              page.evaluate(() => {
                const strip = document.querySelector<HTMLElement>(
                  '[data-testid="workspace-strip"]',
                );
                const notice = document.querySelector<HTMLElement>(
                  ".ah-workspace-multiplayer-notice",
                );
                if (!strip) return [{ strip: "missing" }];
                const selectors =
                  ".ws-name, .ws-heading-path code, .ws-label, .ws-value, .ws-value-name, .ah-button > span";
                const elements = [
                  ...strip.querySelectorAll<HTMLElement>(selectors),
                  ...(notice?.querySelectorAll<HTMLElement>(
                    ".ah-c2a-problem",
                  ) ?? []),
                ];
                return elements.flatMap((element) => {
                  const style = getComputedStyle(element);
                  if (style.display === "none" || style.visibility === "hidden")
                    return [];
                  const rect = element.getBoundingClientRect();
                  if (!rect.width || !rect.height) return [];
                  if (element.scrollWidth <= element.clientWidth + 1) return [];
                  return [
                    {
                      text: (element.textContent ?? "").trim().slice(0, 80),
                      scroll: element.scrollWidth,
                      client: element.clientWidth,
                    },
                  ];
                });
              }),
            `${language} ${variant} ${width}px`,
          )
          .toEqual([]);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          `${language} ${variant} ${width}px page width`,
        ).toBe(true);
      }
    }
  }
});

test("multiplayer without a server configuration leaves no button or notice, and other states take their own row", async ({
  page,
}) => {
  let shared:
    | { start_configured: false; shares: never[] }
    | { site_rule: "off"; shares: never[] }
    | { shares: never[] } = { start_configured: false, shares: [] };
  await page.route("**/api/v1/shared", (route) =>
    route.fulfill({
      status: 200,
      json: { schema_version: 1, ...shared },
    }),
  );
  await signIn(page);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  );
  await preference(page, { experimental: { multiplayer: true } });
  await page.goto(`/workspaces/${workspace.workspace_id}`);
  await expect(page.getByTestId("start-multiplayer")).toHaveCount(0);
  await expect(page.getByTestId("start-multiplayer-unavailable")).toHaveCount(
    0,
  );
  await expect(page.locator(".ah-workspace-multiplayer-notice")).toBeEmpty();

  shared = { site_rule: "off", shares: [] };
  await page.reload();
  const unavailable = page.getByTestId("start-multiplayer-unavailable");
  await expect(unavailable).toBeVisible();
  await expect(page.getByTestId("start-multiplayer")).toHaveCount(0);
  const notice = page.locator(".ah-workspace-multiplayer-notice");
  const following = page.locator(".ah-workspace-git");
  const noticeBox = await notice.boundingBox();
  const followingBox = await following.boundingBox();
  expect(noticeBox).toBeTruthy();
  expect(followingBox).toBeTruthy();
  if (noticeBox && followingBox) {
    expect(noticeBox.y).toBeGreaterThan(0);
    expect(noticeBox.y + noticeBox.height).toBeLessThanOrEqual(followingBox.y);
  }
  expect(await notice.evaluate((el) => getComputedStyle(el).position)).toBe(
    "static",
  );

  shared = { shares: [] };
  await page.reload();
  await expect(page.getByTestId("start-multiplayer")).toBeVisible();
  await page.route("**/api/v1/conversations", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    return route.fulfill({
      status: 409,
      json: {
        schema_version: 1,
        error: {
          code: "capability_off",
          details: { shared: true, reason: "provider" },
        },
      },
    });
  });
  await page.getByTestId("start-multiplayer").click();
  const problem = page.getByTestId("start-multiplayer-problem");
  await expect(problem).toBeVisible();
  await expect(problem).toHaveAttribute("role", "alert");
  const problemRow = await notice.boundingBox();
  const followingAfter = await following.boundingBox();
  expect(problemRow).toBeTruthy();
  expect(followingAfter).toBeTruthy();
  if (problemRow && followingAfter) {
    expect(problemRow.y + problemRow.height).toBeLessThanOrEqual(
      followingAfter.y,
    );
  }
});
