import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";
import { openFold, startEmptyConversation, workspaceId } from "./workspaces";

const test = createHostTest(true, { BROWSER_HOST_SUBSCRIPTIONS: "1" });
test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});

const experiment = "workspace-subscriptions";
const path = "/api/v1/account/workspace-subscriptions";
const label = "Nebula Atelier";
const control = "/fixture/workspace-subscriptions?action=";

async function trace(page: Page) {
  return (await (await page.request.get(`${control}trace`)).json()) as {
    event: string;
    account: string;
  }[];
}

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function openNavigation(page: Page) {
  const button = page.getByTestId("navigation-open").filter({ visible: true });
  if (
    (await button.isVisible()) &&
    (await button.getAttribute("aria-expanded")) === "false"
  )
    await button.click();
}

async function openSettings(page: Page, section: string) {
  await openNavigation(page);
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-settings").click();
  await page.getByTestId(`settings-${section}`).click();
}

async function fixtureMode(page: Page, mode: "on" | "off" | "release-mode") {
  expect((await page.request.get(`${control}${mode}`)).status()).toBe(204);
}

async function enableForRoutingFixture(page: Page) {
  await fixtureMode(page, "on");
}

async function screen(page: Page, view: string) {
  const dir = process.env.OH_SUBSCRIPTION_SCREENSHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const settings =
      view === "settings"
        ? page.getByTestId("workspace-subscriptions")
        : undefined;
    for (const theme of ["dark", "light"] as const) {
      if (settings)
        await settings.evaluate(
          (section, inset) => {
            section.style.scrollMarginTop = inset;
            section.scrollIntoView({ block: "start" });
          },
          width === 390 ? "4.5rem" : "1.5rem",
        );
      await page.emulateMedia({ colorScheme: theme });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe(theme);
      await page.screenshot({
        path: join(dir, `${view}-${width}-${theme}.png`),
        scale: "device",
      });
      if (settings) {
        await expect
          .poll(() =>
            settings.evaluate(
              (section) => section.scrollWidth - section.clientWidth,
            ),
          )
          .toBeLessThan(2);
        await settings.locator(".workspace-subscription-settings").screenshot({
          path: join(dir, `settings-cards-${width}-${theme}.png`),
          scale: "device",
        });
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

async function send(page: Page, words: string) {
  await page.getByTestId("message-input").fill(words);
  await page.getByTestId("send").click();
}

for (const width of [1280, 390]) {
  test(`@lab @subscription-trial pauses an assigned workspace and recovers it while withheld at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const capture = async (
      step: string,
      target?: ReturnType<Page["getByTestId"]>,
    ) => {
      const dir = process.env.OH_SUBSCRIPTION_TRIAL_SCREENSHOTS;
      if (!dir) return;
      mkdirSync(dir, { recursive: true });
      await target?.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(dir, `${width}-${step}.png`),
        scale: "css",
      });
    };
    await signIn(page);
    await page.request.get("/fixture/taskfleet?status=empty");
    const settings = page.getByTestId("workspace-subscriptions");
    const card = page.getByTestId(`experimental-${experiment}`);
    const closeSettings = () => page.getByTestId("settings-close").click();
    const openWorkspace = async () => {
      const workspaces = page.getByRole("region", { name: "Kaikki työtilat" });
      if (new URL(page.url()).pathname !== "/workspaces") {
        await openNavigation(page);
        await page
          .getByTestId("place-spaces")
          .filter({ visible: true })
          .click();
      }
      await openFold(page, "spaces");
      await workspaces.getByRole("link", { name: /^aurinkokello\b/ }).click();
    };
    const newConversation = () =>
      page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const add = settings.getByRole("button", {
      name: "Lisää ChatGPT-kirjautuminen",
    });
    const chip = page.getByTestId("workspace-subscription-chip");
    const assigned = settings.getByTestId("workspace-subscription-added");

    await openSettings(page, "kokeelliset");
    await expect(card).toHaveCount(0);
    await closeSettings();
    await openSettings(page, "tekoaly");
    await expect(settings).toHaveCount(0);
    expect((await page.request.get(path)).status()).toBe(404);
    await enableForRoutingFixture(page);
    await settings.getByRole("textbox", { name: "Tilauksen nimi" }).fill(label);
    await capture("03-add-sign-in", add);
    await add.click();
    // Cold device sign-in starts Pi and verifies the saved and personal accounts before showing the card.
    await expect(assigned.getByRole("heading", { name: label })).toBeVisible({
      timeout: 20_000,
    });
    await settings.getByRole("button", { name: "Siirrä työtila…" }).click();
    await settings.getByTestId("workspace-subscription-move-workspace").click();
    await page
      .getByRole("menuitemradio", { name: "aurinkokello", exact: true })
      .click();
    await settings.getByTestId("workspace-subscription-move-sign-in").click();
    await page.getByRole("menuitemradio", { name: label, exact: true }).click();
    await expect(
      assigned.getByText("aurinkokello", { exact: true }),
    ).toBeVisible();
    await capture("04-assigned", assigned);

    await closeSettings();
    await openWorkspace();
    await newConversation();
    await expect(chip).toHaveText(label);
    await send(page, "Check the sundial alignment");
    // Match the live-turn lab's first-answer budget: this starts the real Pi cold under load.
    await expect(
      page.getByText("Reply from fixture-atelier", { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await capture("05-assigned-conversation", chip);
    const oldConversation = page.url();

    // Turning it off while a workspace is still assigned is not a move.
    await fixtureMode(page, "off");
    await expect(page).toHaveURL(oldConversation);
    await expect(
      page.getByText("Reply from fixture-atelier", { exact: true }),
    ).toBeVisible();
    const paused = page.getByText(
      /Työtila käyttää yhä erillistä kirjautumista/,
    );
    await expect(paused).toBeVisible();
    const draft = page.getByTestId("message-input");
    await draft.fill("Keep this draft on the atelier sign-in");
    await expect(page.getByTestId("send")).toBeDisabled();
    await capture("06-assigned-paused", paused);
    expect(await trace(page)).toEqual([
      { event: "turn", account: "fixture-atelier" },
    ]);

    await fixtureMode(page, "on");
    await expect(paused).toHaveCount(0);
    await expect(draft).toHaveValue("Keep this draft on the atelier sign-in");
    await fixtureMode(page, "release-mode");
    await expect(
      page.getByText(/Tämä versio ei tarjoa työtilojen tilauksia/),
    ).toBeVisible();
    await expect(page.getByTestId("send")).toBeDisabled();
    await expect(draft).toHaveValue("Keep this draft on the atelier sign-in");
    await draft.fill("");
    const conversationMenu = page.getByTestId("conversation-menu");
    if (await conversationMenu.isVisible()) {
      await conversationMenu.click();
      await page.getByRole("menuitem", { name: "Arkistoi" }).click();
    } else await page.getByTestId("header-archive").click();
    await expect(page.getByTestId("archive-notice")).toContainText(
      "Arkistoitu",
    );
    await openWorkspace();
    await newConversation();
    await expect(
      page.getByText(/Tämä versio ei tarjoa työtilojen tilauksia/),
    ).toBeVisible();
    const newDraft = page.getByTestId("message-input");
    await newDraft.fill("Do not send on the paused sign-in");
    await expect(page.getByTestId("send")).toBeDisabled();
    await newDraft.fill("");
    await openSettings(page, "tekoaly");
    await expect(assigned).toBeVisible();
    await expect(add).toHaveCount(0);
    await expect(
      assigned.getByRole("button", { name: "Yhdistä uudelleen" }),
    ).toHaveCount(0);
    await capture("07-recovery-only", assigned);
    await assigned
      .getByRole("button", { name: "Valitse kirjautuminen: aurinkokello" })
      .click();
    await page
      .getByRole("menuitemradio", { name: "Oma kirjautuminen", exact: true })
      .click();
    await expect(settings).toHaveCount(0);
    expect((await page.request.get(path)).status()).toBe(404);
    await closeSettings();
    await expect(
      page.getByText(/Tämä versio ei tarjoa työtilojen tilauksia/),
    ).toHaveCount(0);
    await send(page, "Check the personal notebook");
    await expect
      .poll(() => trace(page))
      .toEqual([
        { event: "turn", account: "fixture-atelier" },
        { event: "turn", account: "fixture-personal" },
      ]);
    await expect(
      page.getByText("Reply from fixture-personal", { exact: true }),
    ).toBeVisible();
    await expect(chip).toHaveCount(0);
    await capture("09-personal-conversation");
  });
}

test("@lab routes three browser turns to personal, assigned, personal", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page);
  await enableForRoutingFixture(page);
  expect((await page.request.get("/fixture/worktrees?beside=1")).status()).toBe(
    204,
  );
  const personal = await workspaceId(page, "kotisivu");
  const assigned = await workspaceId(page, "aurinkokello");
  await page.goto(`/workspaces/${personal}`);
  const a = await startEmptyConversation(page);
  await send(page, "Personal telescope alignment");
  await expect(
    page.getByText("Reply from fixture-personal", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("workspace-subscription-chip")).toHaveCount(0);

  await page.goto("/settings/ai");
  const settings = page.getByTestId("workspace-subscriptions");
  await expect(settings).toBeVisible();
  await settings.getByRole("textbox", { name: "Tilauksen nimi" }).fill(label);
  await settings
    .getByRole("button", { name: "Lisää ChatGPT-kirjautuminen" })
    .click();
  await expect(settings.getByRole("heading", { name: label })).toBeVisible();
  const state = await (await page.request.get(path)).json();
  expect(state.subscriptions).toHaveLength(1);
  await expect(
    settings.getByRole("heading", { name: "Tilaukset", exact: true }),
  ).toHaveCount(1);
  await expect(settings.getByText(/^\d+ työtilaa$/)).toBeVisible();
  await expect(settings.getByText("aurinkokello", { exact: true })).toHaveCount(
    0,
  );
  await expect(settings.locator("select")).toHaveCount(0);
  await settings.getByRole("button", { name: "Siirrä työtila…" }).click();
  await settings.getByTestId("workspace-subscription-move-workspace").click();
  await page
    .getByRole("menuitemradio", { name: "aurinkokello", exact: true })
    .click();
  const move = async () => {
    await settings.getByTestId("workspace-subscription-move-sign-in").click();
    await page.getByRole("menuitemradio", { name: label, exact: true }).click();
  };
  await move();
  await expect(settings.getByRole("alert")).toHaveText(/Pysäytä työtilan/);
  expect(
    (await page.request.get("/fixture/taskfleet?status=empty")).status(),
  ).toBe(204);
  await move();
  await expect
    .poll(async () => {
      const result = await (await page.request.get(path)).json();
      return result.workspaces.find(
        (w: { workspace_id: string }) => w.workspace_id === assigned,
      )?.revision;
    })
    .toBe(1);
  await expect(
    settings
      .getByTestId("workspace-subscription-added")
      .getByText("aurinkokello", { exact: true }),
  ).toBeVisible();
  await expect(
    settings.getByTestId("workspace-subscription-move-workspace"),
  ).toHaveCount(0);
  await screen(page, "settings");

  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const linked = snapshot.workspaces
    .find((w: { workspace_id: string }) => w.workspace_id === assigned)
    .worktrees.find(
      (p: { name: string }) => p.name === "aurinkokello__feature",
    ).worktree_id;
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    "X-Agent-Host-CSRF": session.csrf,
    Origin: new URL(page.url()).origin,
  };
  const opening = await page.request.post("/api/v1/conversations", {
    headers,
    data: { workspace_id: linked, expected_assignment_revision: 1 },
  });
  expect(opening.ok()).toBe(true);
  const b = (await opening.json()).agent_id;
  await page.goto(`/workspaces/${assigned}?conversation=${b}`);
  const chip = page.getByTestId("workspace-subscription-chip");
  await expect(chip).toHaveText(label);
  await chip.click();
  await screen(page, "composer");
  await chip.click();
  const second = await page.context().newPage();
  await second.goto(`/workspaces/${personal}?conversation=${a}`);
  expect((await page.request.get(`${control}expire-personal`)).status()).toBe(
    204,
  );
  await send(second, "Personal telescope follow-up");
  await expect
    .poll(async () => (await trace(page)).at(-1))
    .toEqual({ event: "refresh", account: "fixture-personal" });
  await send(page, "Atelier spectrometer alignment");
  await expect(
    page.getByText("Reply from fixture-atelier", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Reply from fixture-personal", { exact: true }),
  ).toHaveCount(0);

  expect((await page.request.get(`${control}release`)).status()).toBe(204);
  await expect(
    second.getByText("Reply from fixture-personal", { exact: true }),
  ).toHaveCount(2);
  await expect(second.getByTestId("workspace-subscription-chip")).toHaveCount(
    0,
  );
  await second.close();
  expect(await trace(page)).toEqual([
    { event: "turn", account: "fixture-personal" },
    { event: "refresh", account: "fixture-personal" },
    { event: "turn", account: "fixture-atelier" },
    { event: "turn", account: "fixture-personal" },
  ]);

  // A fresh Pi process loads the expired auth file; writing the fixture file
  // is not a request to reload the running Pi's in-memory credentials.
  const conversation = `/api/v1/conversations/${b.replace(/^pi:/, "")}`;
  expect(
    (await page.request.post(`${conversation}/stop`, { headers })).ok(),
  ).toBe(true);
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`${conversation}/status`)).json()).state,
    )
    .toBe("stopped");
  expect((await page.request.get(`${control}expire-assigned`)).status()).toBe(
    204,
  );
  await page.reload();
  // Wait for the reopened conversation, not just its initial editable shell.
  await expect(
    page.getByText("Reply from fixture-atelier", { exact: true }),
  ).toBeVisible();
  const input = page.getByTestId("message-input");
  await expect(input).toHaveValue("");
  const draft = "Keep this atelier draft after expiry";
  await input.fill(draft);
  await expect(input).toHaveValue(draft);
  await page.getByTestId("send").click();
  await expect
    .poll(async () => (await trace(page)).at(-1))
    .toEqual({
      event: "refresh-refused",
      account: "fixture-atelier",
    });
  await expect(input).toHaveValue(draft);
  expect(
    (await trace(page)).filter((call) => call.event === "turn"),
  ).toHaveLength(3);
  expect(a).not.toBe(b);
});

test("@lab another workspace sign-in does not replace the saved one or add usage rings", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page);
  await enableForRoutingFixture(page);
  const now = Date.now();
  await page.route("/api/v1/account/subscription-usage", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        subscriptions: [
          {
            provider: "codex",
            state: "fresh",
            measured_at: new Date(now).toISOString(),
            meters: [
              {
                kind: "session",
                percent: 18,
                starts_at: new Date(now - 3_600_000).toISOString(),
                resets_at: new Date(now + 3_600_000).toISOString(),
              },
            ],
          },
        ],
      },
    }),
  );
  const usageRow = async () => {
    await page.goto("/workspaces");
    await page.getByTestId("account-menu-trigger").click();
    const usage = page.getByTestId("menu-usage");
    await expect(usage.locator(".usage-ring")).toHaveCount(1);
    await expect(usage.locator(".usage-ring")).toHaveAttribute(
      "data-provider",
      "codex",
    );
    const box = await usage.boundingBox();
    await page.keyboard.press("Escape");
    return box;
  };
  const personalUsage = await usageRow();
  await page.goto("/settings/ai");
  const settings = page.getByTestId("workspace-subscriptions");
  await settings.getByRole("textbox", { name: "Tilauksen nimi" }).fill(label);
  await settings
    .getByRole("button", { name: "Lisää ChatGPT-kirjautuminen" })
    .click();
  await expect(settings.getByRole("heading", { name: label })).toBeVisible();
  const before = await (await page.request.get(path)).json();
  await settings.getByRole("button", { name: "Yhdistä uudelleen" }).click();
  await expect(settings.getByRole("alert")).toHaveText(
    /Kirjauduit eri ChatGPT-tilille/,
  );
  const after = await (await page.request.get(path)).json();
  expect(after).toEqual(before);
  expect((await trace(page)) ?? []).toHaveLength(0);
  expect(await usageRow()).toEqual(personalUsage);
});
