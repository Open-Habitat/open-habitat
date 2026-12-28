import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import type { ResourceStopResult } from "../src/app/accountResourceStop";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

const target = `${"A".repeat(26)}.${"0".repeat(64)}`;
const replacement = `${"B".repeat(26)}.${"1".repeat(64)}`;
const capture = process.env.OH_CAPTURE_SERVER_STOP === "1";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 900 },
});

async function start(page: Page) {
  const state = {
    result: "stopped" as ResourceStopResult,
    lost: false,
    removed: false,
    reused: false,
  };
  const writes: { target: string; operation_id: string }[] = [];
  const reads: string[] = [];
  let csrf = "";
  await page.route(/\/api\/v1\/account\/resources$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const group of body.groups) {
      group.processes = group.processes.filter(
        (p: { pid: number }) => p.pid !== 3412 || !state.removed,
      );
      for (const p of group.processes) {
        if (p.pid === 3412) {
          p.stop_target = state.reused ? replacement : target;
          if (state.reused) {
            p.program = "tiff-scan";
            p.age_seconds = 0;
          }
        }
      }
    }
    await route.fulfill({ response, json: body });
  });
  await page.route(
    /\/api\/v1\/account\/resources\/stop(?:\?|$)/,
    async (route) => {
      const req = route.request();
      let id: string;
      if (req.method() === "POST") {
        expect(req.headers()["x-agent-host-csrf"]).toBe(csrf);
        const q = req.postDataJSON();
        writes.push(q);
        id = q.operation_id;
        if (state.lost) return route.abort();
      } else {
        expect(req.method()).toBe("GET");
        id = new URL(req.url()).searchParams.get("operation_id") ?? "";
        reads.push(id);
      }
      return route.fulfill({
        json: { schema_version: 1, operation_id: id, result: state.result },
      });
    },
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  ({ csrf } = await (await page.request.get("/auth/session")).json());
  const pref = await page.request.put("/api/v1/account/preferences", {
    headers: { Origin: new URL(page.url()).origin, "X-Agent-Host-CSRF": csrf },
    data: { experimental: { "server-resources": true } },
  });
  expect(pref.status(), await pref.text()).toBe(200);
  expect(
    (
      await page.request.get("/fixture/account-resources?state=normal")
    ).status(),
  ).toBe(204);
  expect(
    (await page.request.get("/fixture/server-resources?state=normal")).status(),
  ).toBe(204);
  await overview(page);
  return { state, writes, reads };
}

const row = (page: Page, pid: number) =>
  page.getByTestId(`own-work-row-${pid}`);
const open = (page: Page, pid: number) =>
  row(page, pid).getByTestId("own-work-open-process").click();
const result = (page: Page) => page.getByTestId("own-work-stop-result");
const ask = (page: Page) => page.getByTestId("own-work-stop").click();
const press = (page: Page) => page.getByTestId("own-work-stop-confirm").click();
async function overview(page: Page) {
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
}

test("@lab @server-stop keeps the confirmed instance after reuse and reads back a lost reply", async ({
  page,
}) => {
  const { state, writes, reads } = await start(page);
  await open(page, 3412);
  await expect(page.getByTestId("own-work-process-detail")).toContainText(
    "Käynnissä",
  );
  await expect(page.getByTestId("own-work-process-conversation")).toBeVisible();
  await ask(page);
  const question = page.getByTestId("own-work-stop-question");
  await expect(question).toContainText("tallentamattomat muutokset");
  await expect(question.getByRole("heading")).toBeFocused();
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="own-work-process-detail"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
  await page.getByTestId("own-work-stop-cancel").click();
  await expect(page.getByTestId("own-work-stop")).toBeFocused();
  expect(writes).toHaveLength(0);
  await ask(page);
  state.reused = true;
  state.lost = true;
  const frame = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/account/resources"),
  );
  await frame;
  await expect(row(page, 3412)).toContainText("tiff-scan");
  await expect(question).toContainText("magick");
  await press(page);
  await expect(result(page)).toHaveAttribute("data-result", "stopped");
  expect(writes).toHaveLength(1);
  expect(writes[0].target).toBe(target);
  expect(reads).toEqual([writes[0].operation_id]);
  await expect(row(page, 4120)).toBeVisible();
  await expect(row(page, 3412)).toContainText("tiff-scan");
});

test("@lab @server-stop Taskfleet and unmanaged rows explain why there is no Stop", async ({
  page,
}) => {
  const { writes } = await start(page);
  await open(page, 4230);
  await expect(page.getByTestId("own-work-process-reason")).toContainText(
    "Taskfleetissä",
  );
  await expect(page.getByTestId("own-work-process-worker")).toHaveAttribute(
    "href",
    /&spinoff=/,
  );
  await expect(page.getByTestId("own-work-stop")).toHaveCount(0);
  await page.getByTestId("own-work-process-back").click();
  await open(page, 5310);
  await expect(page.getByTestId("own-work-process-reason")).toBeVisible();
  await expect(page.getByTestId("own-work-stop")).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("@lab @server-stop Explain shows the consequence but does not stop work", async ({
  page,
}) => {
  const { writes } = await start(page);
  await open(page, 3412);
  await ask(page);
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-explain").click();
  await expect(page.getByTestId("explain-bar")).toBeVisible();
  const confirm = page.getByTestId("own-work-stop-confirm");
  await confirm.hover();
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "J19",
  );
  await confirm.click();
  await expect(page.getByTestId("own-work-stop-question")).toBeVisible();
  expect(writes).toHaveLength(0);
});

for (const outcome of ["already_ended", "refused", "unknown"] as const) {
  test(`@lab @server-stop shows ${outcome} without repeating the write`, async ({
    page,
  }) => {
    const { state, writes } = await start(page);
    await open(page, 3412);
    await ask(page);
    state.result = outcome;
    state.removed = outcome === "already_ended";
    await press(page);
    await expect(result(page)).toHaveAttribute("data-result", outcome);
    expect(writes).toHaveLength(1);
    if (outcome === "already_ended")
      await expect(row(page, 3412)).toHaveCount(0);
    await expect(row(page, 4120)).toBeVisible();
  });
}

for (const width of [1280, 390])
  for (const theme of ["light", "dark"] as const) {
    test(`@lab @server-stop-visual ${width} ${theme} records a Stop visit`, async ({
      page,
    }) => {
      test.skip(!capture, "opt-in device-scale-2 evidence");
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.emulateMedia({ colorScheme: theme });
      const { state } = await start(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const out = join(
        homedir(),
        ".local/state/oh-conductor/proto/server-state-3",
      );
      await mkdir(out, { recursive: true });
      const shot = (at: string) =>
        snapshot(page, join(out, `${width}-${theme}-${at}`), { labOrigin });
      await open(page, 3412);
      await shot("opened");
      await ask(page);
      await shot("question");
      state.result = "pending";
      await press(page);
      await expect(result(page)).toHaveAttribute("data-result", "pending");
      await shot("pending");
      state.result = "stopped";
      state.removed = true;
      await expect(result(page)).toHaveAttribute("data-result", "stopped");
      await expect(row(page, 3412)).toHaveCount(0);
      await expect(row(page, 4120)).toBeVisible();
      await shot("stopped");
      for (const outcome of ["already_ended", "refused", "unknown"] as const) {
        state.removed = false;
        await overview(page);
        await open(page, 3412);
        await ask(page);
        state.result = outcome;
        state.removed = outcome === "already_ended";
        await press(page);
        await expect(result(page)).toHaveAttribute("data-result", outcome);
        await shot(outcome);
      }
      await overview(page);
      await open(page, 4230);
      await shot("read-only");
      await page.getByTestId("own-work-process-back").click();
      await page.getByTestId("own-work-grouping").selectOption("conversations");
      await expect(row(page, 3412).locator(".srv-conversation")).toHaveText(
        "↳",
      );
      const group = page.getByTestId(
        "own-work-group-c:pi:a1a1a1a1-0000-4000-8000-000000000001",
      );
      await expect(group.locator(".srv-conversation")).toBeVisible();
      await expect(group.locator(".srv-identity")).toHaveCount(0);
      await shot("grouped");
    });
  }
