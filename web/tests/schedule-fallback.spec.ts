import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Request, Route } from "@playwright/test";
import type { Schedule } from "../src/app/schedules";
import { hostOrigin } from "../test-ports.mjs";
import { capturePane, paneWidths } from "./narrow-panes";
import { expect, type Locator, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// A schedule's fallback model: choosing it from a failed run (Valinta), the
// schedule's Model and Fallback rows and list row (Ajastus), and a morning
// where one run used the fallback and another could use neither (Aamulla).
// The synthetic Pi's schedule prompts refuse the own model's first empty turn
// with provider evidence and then either answer on the fallback or refuse it
// too, as the real provider does.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const OWN = "openai-codex/gpt-6-astra";
const SAME_PLAN = "openai-codex/gpt-6-luna";
const METERED = "anthropic/claude-sonnet-5-5";

const names = {
  fi: {
    morning: "Aamukatsaus",
    deps: "Riippuvuudet",
    monthly: "Kuukausikooste",
    morningPrompt:
      "Kokoa yön aikana tulleet tukipyynnöt. synthetic-schedule-fallback-done",
    depsPrompt:
      "Tarkista riippuvuuksien uudet versiot. synthetic-schedule-fallback-fail",
    monthlyPrompt: "Tee edellisen kuun tukipyynnöistä kooste.",
  },
  "en-GB": {
    morning: "Morning review",
    deps: "Dependency check",
    monthly: "Monthly report",
    morningPrompt:
      "Summarize overnight requests. synthetic-schedule-fallback-done",
    depsPrompt: "Check dependency updates. synthetic-schedule-fallback-fail",
    monthlyPrompt: "Write a report of last month's requests.",
  },
} as const;

const base = {
  every: "daily",
  time: "06:00",
  zone: "Europe/Helsinki",
  model: OWN,
};

async function withCatalog(page: Page) {
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    const extra = [
      {
        provider: "anthropic",
        id: "claude-sonnet-5-5",
        name: "Claude Sonnet 5.5",
        thinking_levels: ["off", "high"],
        context_window: 1000000,
        compaction_reserve_tokens: 16384,
      },
      {
        provider: "kimi-coding",
        id: "k3",
        name: "Kimi K3",
        thinking_levels: ["off", "high"],
        context_window: 256000,
        compaction_reserve_tokens: 16384,
      },
    ];
    for (const model of extra)
      if (
        !body.models.some(
          (m: { provider?: string; id: string }) =>
            (m.provider ?? "openai-codex") === model.provider &&
            m.id === model.id,
        )
      )
        body.models.push(model);
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/v1/pi/model-list", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({
      json: {
        schema_version: 1,
        chosen: false,
        revision: "0".repeat(64),
        entries: [
          ["openai-codex", "gpt-6-astra", "medium"],
          ["openai-codex", "gpt-6-luna", "medium"],
          ["anthropic", "claude-sonnet-5-5", "high"],
          ["kimi-coding", "k3", "high"],
        ].map(([provider, model, thinking]) => ({
          provider,
          model,
          thinking,
          used_by: { schedules: [], workspaces: [] },
        })),
        kept_old: [],
        has_unrepresented_patterns: false,
      },
    });
  });
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({ json: { schema_version: 1, state: "completed" } }),
  );
}

async function signIn(page: Page, language: string) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto(`${hostOrigin}/workspaces`);
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  const saved = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { language },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  await page.reload();
}

type ScheduleInput = typeof base & {
  name: string;
  prompt: string;
  fallback_model?: string;
};

async function agentMakesSchedules(page: Page, inputs: ScheduleInput[]) {
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await page.getByTestId("message-input").fill("Set up recurring work");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("user-content")).toBeVisible();
  await expect(page.getByTestId("stage-reply").last()).toBeVisible();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 15000,
  });
  const made: string[] = [];
  for (const input of inputs) {
    let scheduleId = "";
    await expect
      .poll(
        async () => {
          const reply = await page.request.post(
            `/fixture/schedule?id=${encodeURIComponent(id)}`,
            { data: input },
          );
          if (reply.ok()) {
            const result = await reply.json();
            scheduleId = result.schedule.id;
          }
          return reply.status();
        },
        { timeout: 15000 },
      )
      .toBe(200);
    made.push(scheduleId);
  }
  return made;
}

test("@narrow-panes schedule model and fallback stay readable with either rail width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withCatalog(page);
  await signIn(page, "fi");
  const [id] = await agentMakesSchedules(page, [
    {
      ...base,
      name: "Morning report",
      prompt: "Summarize yesterday's test reports.",
      fallback_model: METERED,
    },
  ]);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/schedules");
  const place = page.getByTestId("schedules-page");
  const detail = page.getByTestId("schedule-detail");
  const list = page.getByTestId("schedule-list");
  const rail = page.getByTestId("workspace-navigation");
  const row = list.getByTestId(`schedule-open-${id}`);
  await expect(detail).toHaveCount(0);
  await row.click();
  await expect(detail).toHaveAttribute("data-schedule", id);
  await detail.getByTestId("schedule-back").click();
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByTestId("schedule-fallback-value")).toContainText(
    "Sonnet 5.5",
  );
  await expect(page.getByTestId("schedule-fallback-value")).toHaveAttribute(
    "data-metered",
    "",
  );
  await page.evaluate(() => document.fonts.ready);
  for (const folded of [false, true]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (folded) await rail.getByTestId("close-navigation").click();
    for (const width of paneWidths) {
      await page.setViewportSize({ width, height: 900 });
      const compact = await place.evaluate((el) => el.clientWidth <= 800);
      await expect(list).toBeVisible({ visible: !compact });
      await expect(detail).toBeVisible();
      const modelRows = detail.locator(".sc-model-row");
      await expect(modelRows).toHaveCount(2);
      const sizes = await modelRows.evaluateAll((rows) =>
        rows.map((row) => {
          const value = row.querySelector(".sc-model-value");
          if (!value) throw new Error("Missing model value");
          const walker = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          let wholeWords = true;
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (const token of (node.textContent ?? "").matchAll(
              /[\\p{L}\\p{N}]+/gu,
            )) {
              range.setStart(node, token.index);
              range.setEnd(node, token.index + token[0].length);
              wholeWords &&= range.getClientRects().length === 1;
            }
          }
          return {
            height: row.getBoundingClientRect().height,
            valueWidth: value.getBoundingClientRect().width,
            wholeWords,
          };
        }),
      );
      for (const size of sizes) {
        const at = `${width}px, rail ${folded ? "folded" : "open"}`;
        expect(size.height, at).toBeLessThan(160);
        expect(size.valueWidth, at).toBeGreaterThanOrEqual(120);
        expect(size.wholeWords, at).toBe(true);
      }
      if (process.env.OH_PANE_WIDTH_CAPTURE && [820, 900].includes(width)) {
        await modelRows.first().scrollIntoViewIfNeeded();
        await capturePane(
          page,
          `schedule-${folded ? "folded" : "open"}`,
          width,
        );
      }
    }
  }
});

async function scheduleHeaders(page: Page) {
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

function scheduleReader(page: Page, id: string) {
  return async (): Promise<Schedule> => {
    const response = await page.request.get("/api/v1/schedules", {
      // Match the current browser. Old pages deliberately receive a
      // projection without fallback or thinking fields.
      headers: {
        "X-Open-Habitat-Schedule-Attention": "1",
        "X-Open-Habitat-Schedule-Thinking": "1",
      },
    });
    expect(response.ok()).toBe(true);
    const body = await response.json();
    const found = body.schedules.find((s: Schedule) => s.id === id);
    expect(found).toBeDefined();
    return found;
  };
}

async function runNow(page: Page, id: string) {
  const headers = await scheduleHeaders(page);
  const read = scheduleReader(page, id);
  const before = (await read()).run_count;
  const response = await page.request.post(`/api/v1/schedules/${id}`, {
    headers,
    data: { action: "run_now" },
  });
  expect(response.ok(), await response.text()).toBe(true);
  await expect
    .poll(
      async () => {
        const schedule = await read();
        const run = schedule.runs?.find((r) => r.n === before + 1);
        return run?.state;
      },
      { timeout: 45000 },
    )
    .toMatch(/^(done|failed)$/);
  return read();
}

async function capture(
  page: Page,
  width: number,
  theme: string,
  language: string,
  moment: string,
) {
  const dir = process.env.OH_FALLBACK_CAPTURES;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: join(
      dir,
      `${moment}-${width}-${theme}-${language === "fi" ? "fi" : "en"}.png`,
    ),
  });
}

async function expectNoOverflow(locator: Locator) {
  const size = await locator.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(size.scrollWidth).toBeLessThanOrEqual(size.clientWidth + 1);
}

const matrix = [
  { width: 1440, theme: "light", language: "fi" },
  { width: 1440, theme: "dark", language: "fi" },
  { width: 1440, theme: "light", language: "en-GB" },
  { width: 390, theme: "light", language: "fi" },
  { width: 390, theme: "light", language: "en-GB" },
] as const;

for (const { width, theme, language } of matrix) {
  test(`@schedule-fallback three moments ${width} ${theme} ${language}`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await withCatalog(page);
    await signIn(page, language);
    const text = names[language === "fi" ? "fi" : "en-GB"];
    const [morning, deps] = await agentMakesSchedules(page, [
      {
        ...base,
        name: text.morning,
        prompt: text.morningPrompt,
      },
      {
        ...base,
        name: text.deps,
        prompt: text.depsPrompt,
        fallback_model: SAME_PLAN,
      },
      {
        ...base,
        name: text.monthly,
        prompt: text.monthlyPrompt,
        fallback_model: METERED,
      },
    ]);
    const readMorning = scheduleReader(page, morning);

    // 1. Valinta: the own model failed; choose the schedule's fallback.
    await runNow(page, morning);
    expect((await readMorning()).attention_run?.state).toBe("failed");
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${hostOrigin}/schedules?schedule=${morning}`);
    const detail = page.getByTestId("schedule-detail");
    await expect(detail).toHaveAttribute("data-schedule", morning);
    await expect(page.getByTestId("schedule-run-failed")).toBeVisible();
    await capture(page, width, theme, language, "moment1");

    const chooser = page.locator(
      '[data-testid="schedule-model-setting"][data-kind="fallback"]',
    );
    await page.getByTestId("schedule-fallback-edit").click();
    await expect(chooser).toBeVisible();
    await expect(
      chooser.getByTestId("quick-pick-anthropic-claude-sonnet-5-5"),
    ).toBeVisible();
    const ownRow = chooser.getByTestId("quick-pick-openai-codex-gpt-6-astra");
    await expect(ownRow).toBeDisabled();
    const chatOnly = chooser.getByTestId("quick-pick-kimi-coding-k3");
    await expect(chatOnly).toBeDisabled();
    await expect(chatOnly.getByTestId("ai-interactive-only")).toBeVisible();
    // Choosing a metered model saves at once and says so on the row; the
    // list shows the same fact before another choice, and choosing another
    // model of the same subscription warns that the same quota may be gone.
    await chooser.getByTestId("quick-pick-anthropic-claude-sonnet-5-5").click();
    await expect(chooser).toHaveCount(0);
    await expect
      .poll(async () => (await readMorning()).fallback_model)
      .toBe(METERED);
    await expect(page.getByTestId("schedule-fallback-value")).toHaveAttribute(
      "data-metered",
      "",
    );
    await page.getByTestId("schedule-fallback-edit").click();
    await expect(chooser.getByTestId("schedule-model-metered")).toBeVisible();
    await chooser.getByTestId("quick-pick-openai-codex-gpt-6-luna").click();
    await expect(chooser).toHaveCount(0);
    await expect
      .poll(async () => (await readMorning()).fallback_model)
      .toBe(SAME_PLAN);
    await expect(
      page.getByTestId("schedule-fallback-value"),
    ).not.toHaveAttribute("data-metered", "");
    await expect(page.getByTestId("schedule-fallback-same-plan")).toBeVisible();
    await page.getByTestId("schedule-fallback-edit").click();
    await expect(chooser.getByTestId("schedule-model-same-plan")).toBeVisible();
    await chooser.getByTestId("quick-pick-anthropic-claude-sonnet-5-5").click();
    await expect(chooser).toHaveCount(0);
    await expect
      .poll(async () => (await readMorning()).fallback_model)
      .toBe(METERED);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="schedule-models"]')
          .analyze()
      ).violations,
    ).toEqual([]);

    // 2. Ajastus: the list row names the fallback and the page has Model and
    // Fallback rows, with billing where a metered model is shown.
    await page.getByTestId("schedule-acknowledge").click();
    await expect(page.getByTestId("schedule-run-failed")).toHaveCount(0);
    await expect(page.getByTestId("schedule-fallback-value")).toHaveAttribute(
      "data-metered",
      "",
    );
    if (width < 800) {
      await page.goto(`${hostOrigin}/schedules`);
      const listRow = page.getByTestId(`schedule-open-${morning}`);
      await expect(listRow.getByTestId("schedule-fallback")).toHaveAttribute(
        "title",
        METERED,
      );
      await expect(listRow.getByTestId("schedule-fallback")).toHaveAttribute(
        "data-metered",
        "",
      );
      await expectNoOverflow(listRow);
    } else {
      const listRow = page.getByTestId(`schedule-open-${morning}`);
      await expect(listRow.getByTestId("schedule-fallback")).toHaveAttribute(
        "title",
        METERED,
      );
      await expect(listRow.getByTestId("schedule-fallback")).toHaveAttribute(
        "data-metered",
        "",
      );
      await expectNoOverflow(listRow);
    }
    await page.goto(`${hostOrigin}/schedules?schedule=${morning}`);
    await expect(page.getByTestId("schedule-detail")).toHaveAttribute(
      "data-schedule",
      morning,
    );
    await expect(page.getByTestId("schedule-fallback-value")).toContainText(
      language === "fi" ? "maksu käytön mukaan" : "pay per use",
    );
    await expect(page.getByTestId("schedule-model-value")).toContainText(
      "ChatGPT",
    );
    await expectNoOverflow(page.getByTestId("schedule-models"));
    await capture(page, width, theme, language, "moment2");

    // 3. Aamulla: a run done with the fallback says so and why on the page,
    // on the run list and on the list row; one where neither worked names both.
    await runNow(page, morning);
    const morningAfter = await readMorning();
    const doneRun = morningAfter.runs?.find((r) => r.state === "done");
    expect(doneRun?.fallback_model).toBe(METERED);
    expect(doneRun?.fallback_reason).toBe("provider_usage_limit");
    await runNow(page, deps);
    const depsAfter = await scheduleReader(page, deps)();
    const failedRun = depsAfter.runs?.find((r) => r.state === "failed");
    expect(failedRun?.fallback_model).toBe(SAME_PLAN);
    expect(failedRun?.fallback_reason).toBe("provider_usage_limit");
    await page.goto(`${hostOrigin}/schedules?schedule=${morning}&pane=runs`);
    const used = page.getByTestId("schedule-fallback-used");
    await expect(used).toBeVisible();
    await expect(used).toContainText("Sonnet 5.5");
    await expect(used).toContainText(
      language === "fi" ? "maksu käytön mukaan" : "pay per use",
    );
    await expect(used).toContainText("GPT-6 Astra");
    await expect(page.getByTestId("schedule-run-fallback")).toBeVisible();
    await expect(
      page.getByTestId("schedule-run-fallback-reason"),
    ).toContainText("GPT-6 Astra");
    const describedBy = await page
      .getByTestId(`schedule-run-${doneRun?.n}`)
      .getAttribute("aria-describedby");
    expect(describedBy).toBe(`sc-run-what-${morning}-${doneRun?.n}`);
    await expect(page.locator(`[id="${describedBy}"]`)).toContainText(
      "Sonnet 5.5",
    );
    if (width >= 800)
      await expect(
        page
          .getByTestId(`schedule-open-${morning}`)
          .getByTestId("schedule-row-fallback-used"),
      ).toContainText("Sonnet 5.5");
    await capture(page, width, theme, language, "moment3");

    await page.goto(`${hostOrigin}/schedules?schedule=${deps}&pane=runs`);
    const notice = page.getByTestId("schedule-run-failed");
    await expect(notice).toBeVisible();
    const both = page.getByTestId("schedule-failure-both");
    await expect(both.locator("li")).toHaveCount(2);
    await expect(both).toContainText("GPT-6 Astra");
    await expect(both).toContainText("GPT-6 Luna");
    await expect(page.getByTestId("schedule-run-neither")).toBeVisible();
    await expect(page.getByTestId("schedule-run-fallback-both")).toBeVisible();
    await capture(page, width, theme, language, "moment3-both");
  });
}

test("@schedule-fallback the fallback can be cleared and a fallback cannot be the own model", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await withCatalog(page);
  await signIn(page, "fi");
  const [id] = await agentMakesSchedules(page, [
    {
      ...base,
      name: "Siivous",
      prompt: "Siivoa työtila.",
      fallback_model: SAME_PLAN,
    },
  ]);
  const read = scheduleReader(page, id);
  await page.goto(`${hostOrigin}/schedules?schedule=${id}`);
  await page.getByTestId("schedule-model-edit").click();
  const primary = page.locator(
    '[data-testid="schedule-model-setting"][data-kind="model"]',
  );
  await expect(primary).toBeVisible();
  const fallbackRow = primary.getByTestId("quick-pick-openai-codex-gpt-6-luna");
  await expect(fallbackRow).toBeDisabled();
  await primary.getByTestId("schedule-model-close").click();
  await expect(primary).toHaveCount(0);

  await page.getByTestId("schedule-fallback-edit").click();
  const fallback = page.locator(
    '[data-testid="schedule-model-setting"][data-kind="fallback"]',
  );
  await expect(fallback).toBeVisible();
  await fallback.getByTestId("schedule-fallback-none").click();
  await expect(fallback).toHaveCount(0);
  await expect.poll(async () => (await read()).fallback_model).toBeUndefined();
  await expect(page.getByTestId("schedule-fallback-value")).not.toHaveAttribute(
    "data-metered",
    "",
  );
});

for (const { width, language } of [
  { width: 1440, language: "fi" },
  { width: 1440, language: "en-GB" },
  { width: 390, language: "fi" },
  { width: 390, language: "en-GB" },
] as const) {
  test.describe(`@schedule-fallback choosing saves at once ${width} ${language}`, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: width === 390 });

    test("keyboard, outside click and failed save", async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width: 1440, height: 900 });
      await withCatalog(page);
      await signIn(page, language);
      const text = names[language === "fi" ? "fi" : "en-GB"];
      const [id] = await agentMakesSchedules(page, [
        {
          ...base,
          name: text.morning,
          prompt: text.morningPrompt,
        },
      ]);
      const read = scheduleReader(page, id);
      const press = (locator: Locator) =>
        width === 390 ? locator.tap() : locator.click();
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${hostOrigin}/schedules?schedule=${id}`);
      const chooser = (kind: "model" | "fallback") =>
        page.locator(
          `[data-testid="schedule-model-setting"][data-kind="${kind}"]`,
        );
      const fallbackEdit = page.getByTestId("schedule-fallback-edit");
      const modelEdit = page.getByTestId("schedule-model-edit");

      // A press outside or Escape closes the list without changing anything.
      await fallbackEdit.click();
      await expect(chooser("fallback")).toBeVisible();
      await press(page.getByTestId("schedule-when"));
      await expect(chooser("fallback")).toHaveCount(0);
      expect((await read()).fallback_model).toBeUndefined();
      await fallbackEdit.click();
      await expect(chooser("fallback")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(chooser("fallback")).toHaveCount(0);
      expect((await read()).fallback_model).toBeUndefined();

      // A click or tap chooses and saves at once; the row keeps the warning.
      await fallbackEdit.click();
      await press(
        chooser("fallback").getByTestId("quick-pick-openai-codex-gpt-6-luna"),
      );
      await expect(chooser("fallback")).toHaveCount(0);
      await expect
        .poll(async () => (await read()).fallback_model)
        .toBe(SAME_PLAN);
      await expect(
        page.getByTestId("schedule-fallback-value"),
      ).not.toHaveAttribute("data-metered", "");
      await expect(
        page.getByTestId("schedule-fallback-same-plan"),
      ).toBeVisible();

      // The list shows the warning before the next choice; focusing and
      // arrowing do not save, and Space chooses the focused model.
      await fallbackEdit.click();
      const openFallback = chooser("fallback");
      await expect(
        openFallback.getByTestId("schedule-model-same-plan"),
      ).toBeVisible();
      const writes: string[] = [];
      const onRequest = (request: Request) => {
        if (
          request.method() === "POST" &&
          request.url().endsWith(`/api/v1/schedules/${id}`)
        )
          writes.push(request.postData() ?? "");
      };
      page.on("request", onRequest);
      try {
        await openFallback
          .getByTestId("quick-pick-openai-codex-gpt-6-luna")
          .focus();
        await page.keyboard.press("ArrowDown");
        await expect(openFallback).toBeVisible();
        expect(writes).toEqual([]);
        const metered = openFallback.getByTestId(
          "quick-pick-anthropic-claude-sonnet-5-5",
        );
        await metered.focus();
        await page.keyboard.press("Space");
        await expect(openFallback).toHaveCount(0);
        await expect
          .poll(async () => (await read()).fallback_model)
          .toBe(METERED);
        expect(writes).toHaveLength(1);
      } finally {
        page.off("request", onRequest);
      }
      await expect(page.getByTestId("schedule-fallback-value")).toHaveAttribute(
        "data-metered",
        "",
      );
      await expect(page.getByTestId("schedule-fallback-same-plan")).toHaveCount(
        0,
      );

      // A failed save keeps the list with the reason and the row stays true.
      let failNext = true;
      const failure = async (route: Route) => {
        if (
          route.request().method() !== "POST" ||
          !route.request().url().endsWith(`/api/v1/schedules/${id}`) ||
          !failNext
        )
          return route.continue();
        failNext = false;
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: { code: "fallback_model_conflict" } }),
        });
      };
      await page.route("**/api/v1/schedules/*", failure);
      try {
        await fallbackEdit.click();
        const failed = chooser("fallback");
        await expect(
          failed.getByTestId("schedule-model-metered"),
        ).toBeVisible();
        await press(failed.getByTestId("quick-pick-openai-codex-gpt-6-luna"));
        await expect(failed).toBeVisible();
        const error = failed.getByTestId("schedule-model-error");
        await expect(error).toBeVisible();
        expect((await error.textContent())?.trim()).not.toBe("");
        await expect(
          failed.getByTestId("quick-pick-anthropic-claude-sonnet-5-5"),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(
          page.getByTestId("schedule-fallback-value"),
        ).toHaveAttribute("data-metered", "");
        expect((await read()).fallback_model).toBe(METERED);
        await page.getByTestId("schedule-model-close").click();
        await expect(failed).toHaveCount(0);
      } finally {
        await page.unroute("**/api/v1/schedules/*", failure);
      }

      // Enter chooses the schedule's own model by keyboard too.
      await modelEdit.click();
      const modelChooser = chooser("model");
      await modelChooser
        .getByTestId("quick-pick-openai-codex-gpt-6-luna")
        .focus();
      await page.keyboard.press("Enter");
      await expect(modelChooser).toHaveCount(0);
      await expect.poll(async () => (await read()).model).toBe(SAME_PLAN);
      await expect(
        page.getByTestId("schedule-model-value").locator("strong"),
      ).toHaveAttribute("title", SAME_PLAN);
    });
  });
}

test("@schedule-fallback a run that stopped after output fails as before", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await withCatalog(page);
  await signIn(page, "fi");
  const [id] = await agentMakesSchedules(page, [
    {
      ...base,
      name: "Keskeytyvä",
      prompt: "Aloita työ. synthetic-schedule-mid-output",
      fallback_model: SAME_PLAN,
    },
  ]);
  const schedule = await runNow(page, id);
  const run = schedule.runs?.find((r) => r.state === "failed");
  expect(run?.reason).toBe("turn_error");
  expect(run?.fallback_model).toBeUndefined();
  expect(run?.fallback_reason).toBeUndefined();
  await page.goto(`${hostOrigin}/schedules?schedule=${id}&pane=runs`);
  await expect(page.getByTestId("schedule-run-failed")).toBeVisible();
  await expect(page.getByTestId("schedule-fallback-used")).toHaveCount(0);
  await expect(page.getByTestId("schedule-run-fallback")).toHaveCount(0);
  await expect(page.getByTestId("schedule-run-neither")).toHaveCount(0);
  await expect(page.getByTestId("schedule-run-1")).toContainText(
    "Mallipalvelun käyttökiintiö on käytetty loppuun",
  );
});

test("@schedule-fallback an unknown failure after the fallback took over is not neither-model failure", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await withCatalog(page);
  await signIn(page, "fi");
  const [unknown, switchFail] = await agentMakesSchedules(page, [
    {
      ...base,
      name: "Tuntematon virhe",
      prompt: "Aloita työ. synthetic-schedule-fallback-unknown",
      fallback_model: SAME_PLAN,
    },
    {
      ...base,
      name: "Vaihto ei onnistu",
      prompt: "Aloita työ. synthetic-schedule-fallback-switch-fail",
      fallback_model: SAME_PLAN,
    },
  ]);
  const unknownRun = (await runNow(page, unknown)).runs?.find(
    (r) => r.state === "failed",
  );
  expect(unknownRun?.fallback_model).toBe(SAME_PLAN);
  expect(unknownRun?.reason).toBe("turn_error");
  expect(unknownRun?.failure_evidence).toBeUndefined();
  await page.goto(`${hostOrigin}/schedules?schedule=${unknown}&pane=runs`);
  await expect(page.getByTestId("schedule-run-failed")).toBeVisible();
  await expect(page.getByTestId("schedule-failure-both")).toHaveCount(0);
  await expect(page.getByTestId("schedule-run-neither")).toHaveCount(0);
  await expect(page.getByTestId("schedule-failure-fallback-did")).toContainText(
    "GPT-6 Luna",
  );
  await expect(
    page.getByTestId("schedule-run-failed").getByRole("heading"),
  ).toContainText("Epäonnistumisen syy ei ole tiedossa");
  await expect(
    page
      .getByTestId(`schedule-run-${unknownRun?.n}`)
      .getByTestId("schedule-run-fallback-did"),
  ).toContainText("GPT-6 Luna");

  const switchRun = (await runNow(page, switchFail)).runs?.find(
    (r) => r.state === "failed",
  );
  expect(switchRun?.fallback_model).toBe(SAME_PLAN);
  expect(switchRun?.failure_evidence?.model).toBe(OWN);
  await page.goto(`${hostOrigin}/schedules?schedule=${switchFail}&pane=runs`);
  const both = page.getByTestId("schedule-failure-both");
  await expect(both.locator("li")).toHaveCount(2);
  await expect(both.locator("li").nth(1)).toContainText(
    "mallia ei voitu käyttää",
  );
  await expect(both.locator("li").nth(1)).not.toContainText("kiintiö");
  await expect(page.locator('li[data-event="reset"] span')).toContainText(
    "GPT-6 Astra",
  );
});
