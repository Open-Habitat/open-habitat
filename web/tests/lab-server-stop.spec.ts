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
const captureDir = join(
  homedir(),
  ".local/state/oh-conductor/proto/server-state-3",
);

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 900 },
});

async function start(page: Page, language: "fi" | "en-US" = "fi") {
  const state = {
    result: "stopped" as ResourceStopResult["result"],
    lost: false,
    removed: false,
    onlySurvivor: false,
    reused: false,
  };
  const writes: { target: string; operation_id: string }[] = [];
  const reads: string[] = [];
  let csrf = "";
  await page.route(/\/api\/v1\/account\/resources$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const group of body.groups) {
      const selected = group.processes.find(
        (p: { pid: number }) => p.pid === 3412,
      );
      if (!selected) continue;
      if (state.removed || state.onlySurvivor) {
        group.processes = group.processes.filter(
          (p: { pid: number }) => p.pid !== 3412,
        );
        if (state.onlySurvivor)
          group.processes.push({ ...selected, pid: 3416, program: "gs" });
        continue;
      }
      selected.stop_target = state.reused ? replacement : target;
      if (state.reused) {
        selected.program = "tiff-scan";
        selected.age_seconds = 0;
      }
      for (const [index, program] of [
        "bash",
        "convert",
        "identify",
        "gs",
      ].entries()) {
        group.processes.push({
          ...selected,
          pid: 3413 + index,
          program,
          age_seconds: 30,
          memory_bytes: 4096,
          cpu_bp: 0,
          disk_bytes_per_second: 0,
        });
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
        json: {
          schema_version: 1,
          operation_id: id,
          result: state.result,
          ...(state.result === "remaining" ? { programs: ["gs"] } : {}),
        },
      });
    },
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  ({ csrf } = await (await page.request.get("/auth/session")).json());
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": csrf,
  };
  if (language !== "fi") {
    const locale = await page.request.put("/api/v1/account/preferences", {
      headers,
      data: { language },
    });
    expect(locale.status(), await locale.text()).toBe(200);
  }
  const pref = await page.request.put("/api/v1/account/preferences", {
    headers,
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
  await expect(question.getByRole("heading")).toHaveText("Pysäytetäänkö työ?");
  await expect(question.getByTestId("own-work-stop-programs")).toHaveText(
    "Työhön kuuluu magick, bash, convert, identify ja yksi muu.",
  );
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

test("@lab @server-stop a member opens the same job and the result names what remains", async ({
  page,
}) => {
  const { state, writes } = await start(page);
  await open(page, 3414);
  await ask(page);
  await expect(page.getByTestId("own-work-stop-programs")).toContainText(
    "convert, magick",
  );
  state.result = "remaining";
  await press(page);
  await expect(result(page)).toHaveAttribute("data-result", "remaining");
  await expect(result(page)).toHaveText("Osa työstä on yhä käynnissä: gs.");
  expect(writes).toHaveLength(1);
  expect(writes[0].target).toBe(target);
  await open(page, 3412);
  await expect(page.getByTestId("own-work-process-reason")).toContainText(
    "Olet jo pyytänyt",
  );
  await expect(page.getByTestId("own-work-stop")).toHaveCount(0);
  await expect(row(page, 4120)).toBeAttached();
});

test("@lab @server-stop workers and unmanaged rows explain why there is no Stop", async ({
  page,
}) => {
  const { writes } = await start(page);
  await open(page, 4230);
  await expect(page.getByTestId("own-work-process-reason")).toContainText(
    "Pyydä workerin käynnistänyttä agenttia peruuttamaan se.",
  );
  await expect(page.getByTestId("own-work-process-worker")).toHaveAttribute(
    "href",
    /&spinoff=/,
  );
  await expect(page.getByTestId("own-work-stop")).toHaveCount(0);
  await page.getByTestId("own-work-process-back").click();
  await open(page, 5310);
  await expect(page.getByTestId("own-work-process-reason")).toHaveText(
    "Pysäytys ei ole mahdollinen, koska työn käynnistäjää ei voida varmistaa.",
  );
  await expect(page.getByTestId("own-work-stop")).toHaveCount(0);
  await page.getByTestId("own-work-process-back").click();
  await open(page, 4120);
  await expect(page.getByTestId("own-work-process-reason")).toContainText(
    "käytä keskustelun Pysäytä-painiketta",
  );
  await expect(page.getByTestId("own-work-stop")).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

for (const width of [1440, 390])
  for (const language of ["fi", "en-US"] as const)
    test(`@lab @server-stop-card Explain shows the consequence at ${width} in ${language} without stopping work`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({
        colorScheme: width === 390 ? "dark" : "light",
      });
      const { writes } = await start(page, language);
      await open(page, 3412);
      await ask(page);
      if (width === 390) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      await expect(page.getByTestId("explain-bar")).toBeVisible();
      if (width === 390) await page.getByTestId("close-navigation").click();
      const confirm = page.getByTestId("own-work-stop-confirm");
      await confirm.hover();
      const card = page.getByTestId("explain-card");
      await expect(card).toHaveAttribute("data-card", "J19");
      await expect(card).toContainText(
        language === "fi"
          ? "Pyytää koko työtä pysähtymään"
          : "Asks the whole job to stop",
      );
      if (capture) {
        await mkdir(captureDir, { recursive: true });
        await snapshot(
          page,
          join(captureDir, `${width}-${language}-explain-stop`),
          { labOrigin },
        );
      }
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
      await mkdir(captureDir, { recursive: true });
      const shot = (at: string) =>
        snapshot(page, join(captureDir, `${width}-${theme}-${at}`), {
          labOrigin,
        });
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
      for (const outcome of [
        "already_ended",
        "refused",
        "unknown",
        "remaining",
      ] as const) {
        state.removed = false;
        await overview(page);
        await open(page, 3412);
        await ask(page);
        state.result = outcome;
        state.removed = outcome === "already_ended";
        state.onlySurvivor = outcome === "remaining";
        await press(page);
        await expect(result(page)).toHaveAttribute("data-result", outcome);
        if (state.onlySurvivor) {
          await expect(row(page, 3412)).toHaveCount(0);
          await expect(row(page, 3416)).toContainText("gs");
        }
        await shot(outcome);
      }
      state.onlySurvivor = false;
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
