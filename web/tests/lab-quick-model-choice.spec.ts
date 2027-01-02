import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import {
  openWorkspacePage,
  openWorkspaceSettings,
  startEmptyConversation,
} from "./workspaces";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const OWN = "openai-codex/gpt-6.1-sol";
const ASTRA = "openai-codex/gpt-6-astra";
const LUNA = "openai-codex/gpt-6-luna";
const NOVA = "openai-codex/gpt-6-nova";
const OLD_SOL = "openai-codex/gpt-6-sol";
const tid = (pair: string) => pair.replace("/", "-");

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
}

async function openWorkspace(page: Page) {
  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceSettings(page);
  await expect(page.getByTestId("strip-model")).toBeVisible();
  return new URL(page.url()).pathname;
}

async function newConversation(page: Page) {
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(page.getByTestId("composer-model-picker")).toBeVisible();
  return new URL(page.url()).searchParams.get("conversation") ?? "";
}

async function expectPanelFits(page: Page) {
  const panel = page.getByTestId("quick-model-panel");
  await expect(panel).toBeVisible();
  await panel.scrollIntoViewIfNeeded();
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  await expect
    .poll(async () => {
      const box = await panel.boundingBox();
      if (!box) return false;
      return (
        box.x >= -1 &&
        box.y >= -1 &&
        box.x + box.width <= viewport.width + 1 &&
        box.y + box.height <= viewport.height + 1
      );
    })
    .toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

async function expectNoAxe(page: Page, selector: string) {
  const result = await new AxeBuilder({ page }).include(selector).analyze();
  expect(result.violations).toEqual([]);
}

async function schedule(page: Page, conversationId: string) {
  const response = await page.request.post(
    `/fixture/schedule?id=${encodeURIComponent(conversationId)}`,
    {
      data: {
        name: "Pikavalinnan ajastus",
        prompt: "Tarkista tilanne.",
        every: "daily",
        time: "06:00",
        zone: "Europe/Helsinki",
        model: ASTRA,
        thinking: "high",
      },
    },
  );
  expect(response.ok()).toBe(true);
  return (await response.json()).schedule.id as string;
}

test("@a11y @quick-model-choice the panel fits the window on every surface", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await signIn(page);
  const workspacePath = await openWorkspace(page);
  const conversationId = await newConversation(page);
  const scheduleId = await schedule(page, conversationId);
  const sizes = [
    { width: 1440, height: 900 },
    { width: 900, height: 900 },
    { width: 390, height: 844 },
    { width: 900, height: 360 },
  ];
  for (const size of sizes) {
    await page.setViewportSize(size);

    // The workspace default tile.
    await page.goto(workspacePath);
    await page.getByTestId("strip-model").click();
    await expect(page.getByTestId("workspace-model-dialog")).toBeVisible();
    await expectPanelFits(page);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("workspace-model-dialog")).toBeHidden();

    // The new conversation page.
    await page.goto(`${workspacePath}?conversation=foo`);
    const newPicker = page.getByTestId("new-conversation-model-picker");
    await newPicker.click();
    await expectPanelFits(page);
    if (size.width === 1440) await expectNoAxe(page, ".qm-panel");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("quick-model-panel")).toHaveCount(0);

    // A schedule's own model and its fallback.
    await page.goto(`/schedules?schedule=${scheduleId}`);
    await page.getByTestId("schedule-model-edit").click();
    await expect(page.getByTestId("schedule-model-setting")).toBeVisible();
    await expectPanelFits(page);
    await page.getByTestId("schedule-model-close").click();
    await page.getByTestId("schedule-fallback-edit").click();
    await expect(
      page.locator(
        '[data-testid="schedule-model-setting"][data-kind="fallback"]',
      ),
    ).toBeVisible();
    await expectPanelFits(page);
    await page.getByTestId("schedule-model-close").click();

    // The message field at the bottom of the already-open conversation.
    await page.goto(`${workspacePath}?conversation=${conversationId}`);
    await expect(page.getByTestId("composer-model-picker")).toBeVisible();
    await page.getByTestId("composer-model-picker").click();
    await expectPanelFits(page);
    if (size.width === 390) await expectNoAxe(page, ".qm-panel");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("quick-model-panel")).toHaveCount(0);
  }
});

test("@quick-model-choice composer and new conversation send the chosen model and level", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signIn(page);
  const workspacePath = await openWorkspace(page);
  await newConversation(page);
  const trigger = page.getByTestId("composer-model-picker");
  await trigger.click();
  let panel = page.getByTestId("quick-model-panel");
  await panel.getByTestId(`quick-pick-${tid(ASTRA)}`).click();
  await expect(panel).toHaveCount(0);
  await trigger.click();
  panel = page.getByTestId("quick-model-panel");
  const level = panel.getByTestId(`quick-level-${tid(ASTRA)}`);
  for (const thinking of ["high", "low", "high"]) {
    const segment = level.getByTestId(`segment-${thinking}`);
    await segment.click();
    await expect(segment).toHaveAttribute("aria-pressed", "true");
    await expect(trigger).toHaveAttribute("data-thinking", thinking);
  }
  await expect(trigger).toHaveAttribute("data-model", ASTRA);
  await page.getByTestId("message-input").fill("Valittu malli ja taso");
  const sent = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname.endsWith("/send"),
  );
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  expect((await sent).postDataJSON()).toMatchObject({
    first_choice: {
      provider: "openai-codex",
      model: "gpt-6-astra",
      thinking: "high",
    },
  });

  // The new conversation page carries the same choice into creation.
  await page.goto(`${workspacePath}?conversation=foo`);
  const newPicker = page.getByTestId("new-conversation-model-picker");
  await newPicker.click();
  panel = page.getByTestId("quick-model-panel");
  await panel.getByTestId(`quick-pick-${tid(LUNA)}`).click();
  await newPicker.click();
  panel = page.getByTestId("quick-model-panel");
  const low = panel
    .getByTestId(`quick-level-${tid(LUNA)}`)
    .getByTestId("segment-low");
  await low.click();
  await expect(low).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(newPicker).toHaveAttribute("data-thinking", "low");
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/v1/conversations",
  );
  await page.getByTestId("new-conversation").click();
  const createdResponse = await created;
  expect(createdResponse.request().postDataJSON()).toMatchObject({
    provider: "openai-codex",
    model: "gpt-6-luna",
    thinking: "low",
  });
  expect(await createdResponse.json()).toMatchObject({
    startup_choice: {
      provider: "openai-codex",
      model: "gpt-6-luna",
      thinking: "low",
    },
  });
});

test("@quick-model-choice the pen opens Models page, back keeps the draft; edit, reorder, undo and a11y", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 800 });
  await signIn(page);
  await openWorkspace(page);
  await newConversation(page);
  const draft = "Luonnos säilyy mallisivun ympäri.";
  await page.getByTestId("message-input").fill(draft);
  await page.getByTestId("composer-model-picker").click();
  await page.getByTestId("quick-edit").click();
  await expect(page).toHaveURL(/\/settings\/ai\?from=view#models$/);
  await expect(page.getByTestId("quick-models-page")).toBeVisible();
  // The model editor is its own view, not a row landing inside AI settings.
  await expect(page.getByTestId("quick-models-open")).toHaveCount(0);
  await expect(page.getByTestId("settings-navigation")).toHaveCount(0);
  await expect(page.getByTestId("quick-models-back")).toBeInViewport();
  await expect(
    page.getByTestId("quick-models-page").getByRole("heading").first(),
  ).toBeInViewport();
  await expectNoAxe(page, '[data-testid="quick-models-page"]');
  await page.getByTestId("quick-models-back").click();
  await expect(page).not.toHaveURL(/\/settings\/ai/);
  await expect(page.getByTestId("message-input")).toHaveValue(draft);

  // Edit the own list: add, reorder with the keyboard, change a level, remove, undo.
  await page.goto("/settings/ai#models");
  const modelsPage = page.getByTestId("quick-models-page");
  await expect(modelsPage).toBeVisible();
  const puts: {
    entries: { provider: string; model: string; thinking: string }[];
  }[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "PUT" &&
      request.url().endsWith("/api/v1/pi/model-list")
    )
      puts.push(request.postDataJSON());
  });
  await modelsPage.getByTestId(`quick-add-${tid(NOVA)}`).click();
  await expect(modelsPage.getByTestId(`quick-open-${tid(NOVA)}`)).toBeVisible();
  await expect
    .poll(() => puts.at(-1)?.entries.map((e) => e.model))
    .toEqual(["gpt-6-astra", "gpt-6.1-sol", "gpt-6-luna", "gpt-6-nova"]);

  const handle = modelsPage.getByTestId(`quick-handle-${tid(OWN)}`);
  await handle.focus();
  await page.keyboard.press("ArrowDown");
  await expect
    .poll(() => puts.at(-1)?.entries.map((e) => e.model))
    .toEqual(["gpt-6-astra", "gpt-6-luna", "gpt-6.1-sol", "gpt-6-nova"]);

  await modelsPage.getByTestId(`quick-open-${tid(ASTRA)}`).click();
  const level = modelsPage.getByTestId(`quick-level-${tid(ASTRA)}`);
  await level.getByTestId("segment-high").click();
  await expect
    .poll(
      () =>
        puts.at(-1)?.entries.find((e) => e.model === "gpt-6-astra")?.thinking,
    )
    .toBe("high");

  await modelsPage.getByTestId(`quick-drop-${tid(LUNA)}`).click();
  await expect(modelsPage.getByTestId(`quick-open-${tid(LUNA)}`)).toHaveCount(
    0,
  );
  await expect
    .poll(() => puts.at(-1)?.entries.map((e) => e.model))
    .toEqual(["gpt-6-astra", "gpt-6.1-sol", "gpt-6-nova"]);
  await modelsPage.getByTestId("quick-undo").click();
  await expect(modelsPage.getByTestId(`quick-open-${tid(LUNA)}`)).toBeVisible();
  await expect
    .poll(() => puts.at(-1)?.entries.map((e) => e.model))
    .toContain("gpt-6-luna");

  // Settings search previews AI without taking the field away, then opens
  // Models only when the person chooses the result.
  await page.getByTestId("quick-models-back").click();
  await expect(page.getByTestId("quick-models-open")).toBeVisible();
  const search = page.getByTestId("settings-search");
  await search.fill("oma lista");
  const result = page.getByTestId("settings-result-row-models");
  await expect(result).toHaveAttribute("aria-selected", "true");
  await expect(search).toBeFocused();
  await expect(modelsPage).toHaveCount(0);
  await search.press("Enter");
  await expect(modelsPage.getByRole("heading", { level: 1 })).toBeFocused();
});

test("@quick-model-choice edits paint before a four-second save", async ({
  page,
}) => {
  await signIn(page);
  const path = "/api/v1/pi/model-list";
  const session = await (await page.request.get("/auth/session")).json();
  const list = await (await page.request.get(path)).json();
  const pairs = [ASTRA, OWN, LUNA, NOVA, OLD_SOL, "openai-codex/gpt-5.5"];
  const seed = await page.request.put(path, {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: {
      revision: list.revision,
      entries: pairs.map((pair) => {
        const [provider, model] = pair.split("/");
        return { provider, model, thinking: "medium" };
      }),
    },
  });
  expect(seed.ok()).toBe(true);
  let puts = 0;
  let saving = 0;
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    puts++;
    saving++;
    try {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      await route.fulfill({ response: await route.fetch() });
    } finally {
      saving--;
    }
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/settings/ai#models");
  const models = page.getByTestId("quick-models-page");
  const measure = async (order: string[], segment?: string) => {
    await page.evaluate(
      ({ order, segment }) => {
        performance.clearMeasures("model-edit");
        document.addEventListener(
          "pointerup",
          () => {
            const n = performance.now();
            const frame = () => {
              const elapsed = performance.now() - n;
              const items = [
                ...document.querySelectorAll<HTMLElement>(
                  ".qm-rows [data-item]",
                ),
              ];
              const visible =
                items.map((item) => item.dataset.item).join() ===
                  order.join() &&
                (!segment ||
                  document.querySelector(
                    `[data-testid="${segment}"][aria-pressed="true"]`,
                  ));
              if (visible || elapsed > 6500) {
                performance.measure("model-edit", {
                  start: n,
                  duration: elapsed,
                });
              } else requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
          },
          { capture: true, once: true },
        );
      },
      { order, segment },
    );
  };
  const painted = async (label: string) => {
    const handle = await page.waitForFunction(
      () => performance.getEntriesByName("model-edit")[0]?.duration,
    );
    const elapsed = await handle.jsonValue();
    await handle.dispose();
    console.log(`model editor ${label}: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(100);
  };
  const order = pairs.slice();
  for (const pair of [LUNA, NOVA, OLD_SOL]) {
    const id = `quick-drop-${tid(pair)}`;
    await expect(models.getByTestId(id)).toBeEnabled();
    order.splice(order.indexOf(pair), 1);
    await measure(order);
    await models.getByTestId(id).click();
    await painted(`remove ${pair}`);
  }
  const handle = models.getByTestId(`quick-handle-${tid(OWN)}`);
  const target = models.getByTestId(`quick-handle-${tid(ASTRA)}`);
  await expect(handle).toBeEnabled();
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("model handles not visible");
  order.splice(order.indexOf(OWN), 1);
  order.unshift(OWN);
  await measure(order);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 - 4, {
    steps: 4,
  });
  await page.mouse.up();
  await painted("move");
  await models.getByTestId(`quick-open-${tid(OWN)}`).click();
  const level = models.getByTestId(`quick-level-${tid(OWN)}`);
  for (const value of ["high", "low", "high"]) {
    const id = `segment-${value}`;
    await expect(level.getByTestId(id)).toBeEnabled();
    await measure(order, id);
    await level.getByTestId(id).click();
    await painted(`level ${value}`);
  }
  expect(puts).toBe(1);
  expect(saving).toBe(1);
  const warning = page.waitForEvent("dialog", { timeout: 2500 });
  await page.close({ runBeforeUnload: true });
  const dialog = await warning;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await models.getByTestId("quick-models-back").click();
  await expect(models).toHaveCount(0);
  await expect
    .poll(
      async () => {
        const stored = await (await page.request.get(path)).json();
        return stored.entries.map(
          (entry: { provider: string; model: string; thinking: string }) => [
            `${entry.provider}/${entry.model}`,
            entry.thinking,
          ],
        );
      },
      { timeout: 15_000 },
    )
    .toEqual(order.map((pair) => [pair, pair === OWN ? "high" : "medium"]));
  expect(puts).toBe(2);
});

test("@quick-model-choice keyboard and touch reorders work during a save", async ({
  page,
  context,
}) => {
  await signIn(page);
  const path = "/api/v1/pi/model-list";
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let puts = 0;
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    if (++puts === 1) await blocked;
    await route.fulfill({ response: await route.fetch() });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  try {
    await page.goto("/settings/ai#models");
    const models = page.getByTestId("quick-models-page");
    const order = () =>
      models
        .locator(".qm-rows [data-item]")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("data-item")),
        );
    const keyboard = models.getByTestId(`quick-handle-${tid(LUNA)}`);
    await keyboard.press("Home");
    await expect.poll(order).toEqual([LUNA, ASTRA, OWN]);
    await expect(keyboard).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect.poll(order).toEqual([ASTRA, LUNA, OWN]);
    const handle = models.getByTestId(`quick-handle-${tid(OWN)}`);
    await expect(handle).toBeEnabled();
    const from = await handle.boundingBox();
    const to = await models
      .getByTestId(`quick-handle-${tid(ASTRA)}`)
      .boundingBox();
    if (!from || !to) throw new Error("model handles not visible");
    const x = from.x + from.width / 2;
    const y = from.y + from.height / 2;
    const delta = to.y + to.height / 2 - y - 4;
    const drag = models.locator(`[data-item="${OWN}"]`);
    const translation = () =>
      drag.evaluate(
        (row) => new DOMMatrixReadOnly(getComputedStyle(row).transform).m42,
      );
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - 14 }],
    });
    await expect.poll(translation).toBeCloseTo(-14, 0);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + delta }],
    });
    await expect.poll(translation).toBeCloseTo(delta, 0);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(order).toEqual([OWN, ASTRA, LUNA]);
    expect(puts).toBe(1);
    release();
    await expect
      .poll(async () => {
        const stored = await (await page.request.get(path)).json();
        return stored.entries.map(
          (entry: { provider: string; model: string }) =>
            `${entry.provider}/${entry.model}`,
        );
      })
      .toEqual([OWN, ASTRA, LUNA]);
    expect(puts).toBe(2);
  } finally {
    release();
    await cdp.detach();
  }
});

test("@quick-model-choice a failed middle save can be retried after leaving Models", async ({
  page,
}) => {
  await signIn(page);
  const path = "/api/v1/pi/model-list";
  let puts = 0;
  let releaseFirst = () => {};
  let releaseSecond = () => {};
  let releaseRetry = () => {};
  const first = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const second = new Promise<void>((resolve) => {
    releaseSecond = resolve;
  });
  const retrying = new Promise<void>((resolve) => {
    releaseRetry = resolve;
  });
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    puts++;
    if (puts === 1) await first;
    if (puts === 2) {
      await second;
      return route.fulfill({
        status: 503,
        json: { error: { code: "native_unavailable" } },
      });
    }
    if (puts === 3) await retrying;
    await route.fulfill({ response: await route.fetch() });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/settings/ai#models");
  const models = page.getByTestId("quick-models-page");
  try {
    await models.getByTestId(`quick-drop-${tid(LUNA)}`).click();
    await models.getByTestId(`quick-open-${tid(OWN)}`).click();
    const level = models.getByTestId(`quick-level-${tid(OWN)}`);
    await level.getByTestId("segment-high").click();
    releaseFirst();
    await expect.poll(() => puts).toBe(2);
    await level.getByTestId("segment-low").click();
    await expect(level.getByTestId("segment-low")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await models.getByTestId("quick-models-back").click();
    await expect(models).toHaveCount(0);
    releaseSecond();
    const warning = page.getByTestId("model-list-save-failed");
    await expect(warning).toBeVisible();
    await expect(warning).toHaveAttribute("data-state", "save");
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoAxe(page, '[data-testid="model-list-save-failed"]');
    await warning.getByTestId("model-list-retry").click();
    await expect(warning).toHaveAttribute("data-state", "retrying");
    releaseRetry();
    await expect
      .poll(async () => {
        const stored = await (await page.request.get(path)).json();
        return stored.entries.map(
          (entry: { model: string; thinking: string }) => [
            entry.model,
            entry.thinking,
          ],
        );
      })
      .toEqual([
        ["gpt-6-astra", "medium"],
        ["gpt-6.1-sol", "low"],
      ]);
    await expect(warning).toHaveCount(0);
    expect(puts).toBe(3);
  } finally {
    releaseFirst();
    releaseSecond();
    releaseRetry();
  }
});

test("@quick-model-choice two tabs preserve each other's edits after a stale write", async ({
  page,
  context,
}) => {
  await signIn(page);
  const path = "/api/v1/pi/model-list";
  const second = await context.newPage();
  let release = () => {};
  const changedElsewhere = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = 0;
  const statuses: number[] = [];
  try {
    for (const tab of [page, second]) {
      await tab.setViewportSize({ width: 1440, height: 900 });
      await tab.goto("/settings/ai#models");
      await expect(tab.getByTestId(`quick-drop-${tid(LUNA)}`)).toBeVisible();
    }
    await page.route(`**${path}`, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      if (++started === 1) await changedElsewhere;
      const response = await route.fetch();
      statuses.push(response.status());
      await route.fulfill({ response });
    });
    await page.getByTestId(`quick-drop-${tid(LUNA)}`).click();
    await expect.poll(() => started).toBe(1);
    await page.getByTestId(`quick-open-${tid(OWN)}`).click();
    await page
      .getByTestId(`quick-level-${tid(OWN)}`)
      .getByTestId("segment-high")
      .click();
    await second.getByTestId(`quick-drop-${tid(ASTRA)}`).click();
    await expect
      .poll(async () => {
        const value = await (await second.request.get(path)).json();
        return value.entries.map((entry: { model: string }) => entry.model);
      })
      .toEqual(["gpt-6.1-sol", "gpt-6-luna"]);
    release();
    await expect
      .poll(async () => {
        const value = await (await page.request.get(path)).json();
        return value.entries.map(
          (entry: { model: string; thinking: string }) => [
            entry.model,
            entry.thinking,
          ],
        );
      })
      .toEqual([["gpt-6.1-sol", "high"]]);
    expect(statuses).toEqual([409, 200]);
    await expect(page.getByTestId(`quick-open-${tid(ASTRA)}`)).toHaveCount(0);
    await expect(page.getByTestId(`quick-open-${tid(LUNA)}`)).toHaveCount(0);
    await expect(page.getByTestId("model-list-save-failed")).toHaveCount(0);
  } finally {
    release();
    await second.close();
  }
});

test("@quick-model-choice a new version swaps in place with undo, and keeping old persists", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signIn(page);
  const session = await (await page.request.get("/auth/session")).json();
  const currentList = await (
    await page.request.get("/api/v1/pi/model-list")
  ).json();
  const seed = await page.request.put("/api/v1/pi/model-list", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: {
      revision: currentList.revision,
      entries: [
        { provider: "openai-codex", model: "gpt-6-sol", thinking: "high" },
      ],
    },
  });
  expect(seed.ok()).toBe(true);
  await page.goto("/settings/ai#models");
  const modelsPage = page.getByTestId("quick-models-page");
  await expect(modelsPage).toBeVisible();
  const swap = modelsPage.getByTestId(`quick-news-swap-${tid(OLD_SOL)}`);
  await expect(swap).toBeVisible();
  await swap.click();
  await expect(modelsPage.getByTestId(`quick-open-${tid(OWN)}`)).toBeVisible();
  await expect(modelsPage.getByTestId("quick-undo")).toBeVisible();
  await modelsPage.getByTestId("quick-undo").click();
  await expect(
    modelsPage.getByTestId(`quick-open-${tid(OLD_SOL)}`),
  ).toBeVisible();
  const keep = modelsPage.getByTestId(`quick-news-keep-${tid(OLD_SOL)}`);
  await expect(keep).toBeVisible();
  await keep.click();
  await expect(
    modelsPage.getByTestId(`quick-news-keep-${tid(OLD_SOL)}`),
  ).toHaveCount(0);
  await expect
    .poll(async () => {
      const list = await (
        await page.request.get("/api/v1/pi/model-list")
      ).json();
      return list.kept_old;
    })
    .toContain(OLD_SOL);
});

test("@quick-model-choice a schedule keeps its own and fallback level", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signIn(page);
  const workspacePath = await openWorkspace(page);
  const conversationId = await newConversation(page);
  const scheduleId = await schedule(page, conversationId);
  await page.goto(`/schedules?schedule=${scheduleId}`);
  const readSchedule = async () => {
    const response = await page.request.get("/api/v1/schedules", {
      headers: { "X-Open-Habitat-Schedule-Thinking": "1" },
    });
    return (await response.json()).schedules.find(
      (s: { id: string }) => s.id === scheduleId,
    );
  };
  await page.getByTestId("schedule-model-edit").click();
  let panel = page.getByTestId("quick-model-panel");
  await panel.getByTestId(`quick-pick-${tid(OWN)}`).click();
  await expect.poll(async () => (await readSchedule()).model).toBe(OWN);
  await expect(page.getByTestId("schedule-model-setting")).toHaveCount(0);
  await page.getByTestId("schedule-model-edit").click();
  panel = page
    .getByTestId("schedule-model-setting")
    .getByTestId("quick-model-panel");
  await panel
    .getByTestId(`quick-level-${tid(OWN)}`)
    .getByTestId("segment-low")
    .click();
  await expect.poll(async () => (await readSchedule()).thinking).toBe("low");
  await expect(page.getByTestId("schedule-model-setting")).toHaveCount(0);

  await page.getByTestId("schedule-fallback-edit").click();
  panel = page
    .getByTestId("schedule-model-setting")
    .getByTestId("quick-model-panel");
  await panel.getByTestId(`quick-pick-${tid(LUNA)}`).click();
  await expect
    .poll(async () => (await readSchedule()).fallback_model)
    .toBe(LUNA);
  await expect(page.getByTestId("schedule-model-setting")).toHaveCount(0);
  await page.getByTestId("schedule-fallback-edit").click();
  panel = page
    .getByTestId("schedule-model-setting")
    .getByTestId("quick-model-panel");
  await panel
    .getByTestId(`quick-level-${tid(LUNA)}`)
    .getByTestId("segment-high")
    .click();
  await expect
    .poll(async () => (await readSchedule()).fallback_thinking)
    .toBe("high");

  // Changing the model's level on the Models page does not change the schedule.
  await page.goto("/settings/ai#models");
  const modelsPage = page.getByTestId("quick-models-page");
  await modelsPage.getByTestId(`quick-open-${tid(OWN)}`).click();
  await modelsPage
    .getByTestId(`quick-level-${tid(OWN)}`)
    .getByTestId("segment-medium")
    .click();
  await page.goto(workspacePath);
  await page.goto(`/schedules?schedule=${scheduleId}`);
  await expect(page.getByTestId("schedule-model-thinking")).toHaveText(/Low/i);
  expect((await readSchedule()).thinking).toBe("low");
});

test("@quick-model-choice recaps and recovery use the quick picker", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signIn(page);
  await page.goto("/settings/ai");
  const defaultTrigger = page.getByTestId("default-model-trigger");
  await defaultTrigger.click();
  const defaultMenu = page.getByTestId("default-model-menu");
  await expect(defaultMenu.getByTestId("quick-model-panel")).toBeVisible();
  await defaultMenu.getByTestId(`quick-pick-${tid(ASTRA)}`).click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/v1/pi/models")).json())
          .default_model,
    )
    .toBe("gpt-6-astra");
  await page.goto("/settings/recap");
  const trigger = page
    .getByRole("button")
    .and(page.getByTestId("recap-model-trigger"));
  await trigger.click();
  const menu = page
    .getByRole("dialog")
    .and(page.getByTestId("recap-model-menu"));
  await expect(menu.getByTestId("quick-model-panel")).toBeVisible();
  await expectNoAxe(page, '[data-testid="quick-model-panel"]');
  await menu.getByTestId(`quick-pick-${tid(ASTRA)}`).click();
  await expect(menu).toBeHidden();
  const saved = await page.request.get("/api/v1/pi/recap-settings");
  expect((await saved.json()).settings.model).toBe(ASTRA);

  // Recovery: an unsupported model's picker is the same panel.
  await page.goto("/workspaces");
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
  const workspacePath = await openWorkspace(page);
  await page.goto(workspacePath);
  await newConversation(page);
  await page.request.get("/fixture/scenario?value=pi-model-unsupported");
  try {
    await page.getByTestId("message-input").fill("kokeilu");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page.getByTestId("model-unavailable")).toBeVisible();
    await page.getByTestId("model-unavailable").getByRole("button").click();
    const selector = page.locator(
      ".ah-actionable-notices .ah-pi-model-selector",
    );
    await expect(selector).toBeVisible();
    const panel = selector.getByTestId("quick-model-panel");
    await expect(panel).toBeVisible();
    await panel.getByTestId(`quick-pick-${tid(ASTRA)}`).click();
    await selector.getByTestId("model-commit").click();
    await expect
      .poll(
        async () =>
          (await (await page.request.get("/api/v1/pi/models")).json())
            .default_model,
      )
      .toBe("gpt-6-astra");
  } finally {
    await page.request.get("/fixture/scenario?value=ready");
  }
});

const firstList = (models: [string, string][]) => ({
  schema_version: 1,
  chosen: false,
  revision: "0".repeat(64),
  entries: models.map(([provider, model]) => ({
    provider,
    model,
    thinking: "medium",
    used_by: { schedules: [], workspaces: [] },
  })),
  kept_old: [],
  has_unrepresented_patterns: false,
});

async function readScheduleModel(page: Page, id: string) {
  const response = await page.request.get("/api/v1/schedules", {
    headers: { "X-Open-Habitat-Schedule-Thinking": "1" },
  });
  return (await response.json()).schedules.find(
    (s: { id: string }) => s.id === id,
  );
}

test("@quick-model-choice first visit with nothing saved works with one provider in every surface", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.route("**/api/v1/pi/model-list", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({
      json: firstList([
        ["openai-codex", "gpt-6-astra"],
        ["openai-codex", "gpt-6.1-sol"],
        ["openai-codex", "gpt-6-luna"],
      ]),
    });
  });
  await signIn(page);
  const workspacePath = await openWorkspace(page);
  const conversationId = await newConversation(page);
  const trigger = page.getByTestId("composer-model-picker");
  await trigger.click();
  let panel = page.getByTestId("quick-model-panel");
  await expect(panel.getByTestId(`quick-pick-${tid(ASTRA)}`)).toBeEnabled();
  await panel.getByTestId(`quick-pick-${tid(ASTRA)}`).click();
  await expect(trigger).toHaveAttribute("data-model", ASTRA);

  const scheduleId = await schedule(page, conversationId);
  await page.goto(`/schedules?schedule=${scheduleId}`);
  await page.getByTestId("schedule-model-edit").click();
  panel = page
    .getByTestId("schedule-model-setting")
    .getByTestId("quick-model-panel");
  await expect(panel.getByTestId(`quick-pick-${tid(OWN)}`)).toBeEnabled();
  await panel.getByTestId(`quick-pick-${tid(OWN)}`).click();
  await expect
    .poll(async () => (await readScheduleModel(page, scheduleId)).model)
    .toBe(OWN);

  await page.goto(workspacePath);
  await page.getByTestId("strip-model").click();
  panel = page
    .getByTestId("workspace-model-dialog")
    .getByTestId("quick-model-panel");
  await expect(panel.getByTestId(`quick-pick-${tid(LUNA)}`)).toBeEnabled();
  await panel.getByTestId(`quick-pick-${tid(LUNA)}`).click();
  await expect(page.getByTestId("strip-model")).toHaveAttribute("data-own", "");
  await expect
    .poll(async () => {
      const reply = await (
        await page.request.get("/api/v1/account/preferences")
      ).json();
      return Object.values(reply.workspace_models ?? {}).some(
        (choice) =>
          (choice as { provider: string; model: string }).provider ===
            "openai-codex" &&
          (choice as { provider: string; model: string }).model ===
            "gpt-6-luna",
      );
    })
    .toBe(true);
});

test("@quick-model-choice first visit with nothing saved lists several providers in a schedule and a workspace default", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const METERED = "anthropic/claude-sonnet-5-5";
  await page.route("**/api/v1/pi/model-list", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({
      json: firstList([
        ["openai-codex", "gpt-6-astra"],
        ["openai-codex", "gpt-6.1-sol"],
        ["anthropic", "claude-sonnet-5-5"],
        ["deepseek", "deepseek-chat"],
      ]),
    });
  });
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    body.models.push(
      {
        provider: "anthropic",
        id: "claude-sonnet-5-5",
        name: "Claude Sonnet 5.5",
        thinking_levels: ["off", "high"],
        context_window: 1000000,
        compaction_reserve_tokens: 16384,
      },
      {
        provider: "deepseek",
        id: "deepseek-chat",
        name: "DeepSeek Chat",
        thinking_levels: ["off", "high"],
        context_window: 1000000,
        compaction_reserve_tokens: 16384,
      },
    );
    await route.fulfill({ response, json: body });
  });
  await signIn(page);
  const workspacePath = await openWorkspace(page);
  const conversationId = await newConversation(page);

  const scheduleId = await schedule(page, conversationId);
  await page.goto(`/schedules?schedule=${scheduleId}`);
  await page.getByTestId("schedule-model-edit").click();
  let panel = page
    .getByTestId("schedule-model-setting")
    .getByTestId("quick-model-panel");
  await expect(panel.getByTestId(`quick-pick-${tid(OWN)}`)).toBeEnabled();
  await expect(
    panel.getByTestId("quick-pick-anthropic-claude-sonnet-5-5"),
  ).toBeEnabled();
  await expect(
    panel.getByTestId("quick-pick-deepseek-deepseek-chat"),
  ).toBeEnabled();
  await panel.getByTestId("quick-pick-anthropic-claude-sonnet-5-5").click();
  await expect
    .poll(async () => (await readScheduleModel(page, scheduleId)).model)
    .toBe(METERED);

  await page.goto(workspacePath);
  await page.getByTestId("strip-model").click();
  panel = page
    .getByTestId("workspace-model-dialog")
    .getByTestId("quick-model-panel");
  await expect(
    panel.getByTestId("quick-pick-anthropic-claude-sonnet-5-5"),
  ).toBeEnabled();
  await expect(
    panel.getByTestId("quick-pick-deepseek-deepseek-chat"),
  ).toBeEnabled();
  await panel.getByTestId("quick-pick-deepseek-deepseek-chat").click();
  await expect
    .poll(async () => {
      const reply = await (
        await page.request.get("/api/v1/account/preferences")
      ).json();
      return Object.values(reply.workspace_models ?? {}).some(
        (choice) =>
          (choice as { provider: string; model: string }).provider ===
            "deepseek" &&
          (choice as { provider: string; model: string }).model ===
            "deepseek-chat",
      );
    })
    .toBe(true);

  await newConversation(page);
  await page.getByTestId("composer-model-picker").click();
  panel = page.getByTestId("quick-model-panel");
  await expect(
    page.getByTestId("quick-pick-anthropic-claude-sonnet-5-5"),
  ).toBeEnabled();
});
