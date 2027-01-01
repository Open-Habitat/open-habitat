import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Schedule } from "../src/app/schedules";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// Scheduled agent runs: an agent makes a schedule (here the fixture, as the
// conversation's Pi running open-habitat agent schedule create would), the
// Ajastukset place counts it as new until the person opens it, and the
// person pauses, resumes, runs it now and deletes it. A run is a new
// conversation that opens with Habitat's line and the prompt as the
// Ajastin's message; the conversation that made the schedule shows
// Habitat's line under the agent's reply.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

const schedule = {
  name: "README-tarkistus",
  prompt:
    "Tarkista, vastaavatko README ja kuvat sovellusta. Vertaa edelliseen ajoon.",
  every: "weekly",
  on: ["mon"],
  time: "06:00",
  zone: "Europe/Helsinki",
  model: "openai-codex/schedule-fixture",
};

async function signIn(page: Page, language = "fi") {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto(`${hostOrigin}/workspaces`);
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  for (const data of [{ language }]) {
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers: {
            Origin: new URL(page.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data,
        })
      ).ok(),
    ).toBe(true);
  }
  await page.reload();
}

/** Starts a conversation and has its agent make the schedule. */
async function agentMakes(
  page: Page,
  input: Omit<typeof schedule, "model"> & { model?: string } = schedule,
): Promise<string> {
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await page.getByTestId("message-input").fill("Set up recurring work");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("user-content")).toBeVisible();
  await expect(page.getByTestId("stage-reply").last()).toBeVisible();
  // The fixture invokes the route outside a tool call. Let its synthetic
  // reply settle first rather than race that writer with the bridge append.
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 15000,
  });
  let made = "";
  let recorded: unknown;
  await expect
    .poll(
      async () => {
        const reply = await page.request.post(
          `/fixture/schedule?id=${encodeURIComponent(id)}`,
          { data: input },
        );
        if (reply.ok()) {
          const result = await reply.json();
          recorded = result.history_recorded;
          made = result.schedule.id;
        }
        return reply.status();
      },
      { timeout: 15000 },
    )
    .toBe(200);
  expect(recorded).toBe(true);
  return made;
}

test("@scheduled-runs the place counts a new schedule, and the person pauses, resumes, runs now and deletes it", async ({
  page,
}) => {
  await signIn(page);
  const id = await agentMakes(page);
  await page.reload();
  const place = page.getByTestId("place-schedules");
  await expect(place).toHaveAccessibleName(/Ajastukset, 1 vaatii huomiota/, {
    timeout: 15000,
  });
  await place.click();
  await expect(page).toHaveURL(/\/schedules/);
  const detail = page.getByTestId("schedule-detail");
  await expect(detail).toHaveAttribute("data-schedule", id);
  // A schedule from a server without the new fields still shows the empty
  // fallback row and its own model row.
  await expect(page.getByTestId("schedule-fallback-row")).toBeVisible();
  await expect(page.getByTestId("schedule-fallback-edit")).toBeVisible();
  await expect(page.getByTestId("schedule-model-edit")).toBeVisible();
  // The model by the pickers' name; its id is only the element's title.
  const chosen = page
    .getByTestId(`schedule-open-${id}`)
    .getByTestId("schedule-model");
  await expect(chosen).toHaveAttribute("title", schedule.model);
  await expect(chosen).not.toContainText("/");
  // The cadence in words and the prompt as the Ajastin's message.
  await expect(page.getByTestId("schedule-when")).toContainText(
    "Joka maanantai klo 6.00",
  );
  await expect(page.getByTestId("schedule-when")).toContainText("Seuraava ajo");
  const prompt = page.getByTestId("schedule-prompt");
  await expect(prompt).toContainText("Ajastin");
  await expect(prompt).toContainText("Vertaa edelliseen ajoon");
  await expect(prompt).not.toContainText("Sinä");
  // Opening it is enough to have seen it: Uusi and the count go.
  await expect(page.getByTestId("schedule-new")).toHaveCount(0, {
    timeout: 15000,
  });
  await expect(place).not.toHaveAccessibleName(/vaatii huomiota/);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="schedules-page"]')
        .analyze()
    ).violations,
  ).toEqual([]);

  // Pause and resume.
  await page.getByTestId("schedule-pause").click();
  await expect(page.getByTestId("schedules-said")).toContainText(
    "README-tarkistus keskeytetty",
  );
  await expect(detail.getByTestId("schedule-state")).toHaveAttribute(
    "data-state",
    "paused",
  );
  await expect(page.getByTestId("schedule-when")).toContainText(
    "Ei ajoja: keskeytit",
  );
  await page.getByTestId("schedule-resume").click();
  await expect(page.getByTestId("schedule-pause")).toBeVisible();
  await expect(detail.getByTestId("schedule-state")).toHaveAttribute(
    "data-state",
    "ok",
  );

  // Run now: a new conversation; its row opens it.
  await page.getByTestId("schedule-run-now").click();
  await expect(page.getByTestId("schedules-said")).toContainText(
    "Ajo aloitettu",
    { timeout: 30000 },
  );
  await page.getByTestId("schedule-pane-runs").locator("summary").click();
  const run = page.getByTestId("schedule-run-1");
  await expect(run).toBeVisible();
  await expect(run.getByTestId("schedule-run-model")).toHaveCount(0);
  await expect(page.getByTestId("schedule-pane-runs")).toContainText("1 ajo");
  await run.click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)|\/agents\/pi:/);
  const line = page.getByTestId("schedule-run-line");
  await expect(line).toBeVisible({ timeout: 30000 });
  await expect(line).toContainText(
    "Open Habitat aloitti ajastetun ajon README-tarkistus (1. ajo)",
  );
  await expect(line).toContainText("kun pyysit Aja nyt");
  await expect(line).toContainText("Tämä on ensimmäinen ajo.");
  const message = page.locator('[data-kind="user"]').filter({
    hasText: "Vertaa edelliseen ajoon",
  });
  await expect(message).toContainText("Ajastin");
  await expect(message).not.toContainText("<scheduled-run");
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="schedule-run-line"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  // Avaa ajastus returns to the schedule's runs.
  await line.getByTestId("schedule-run-line-open").click();
  await expect(page).toHaveURL(
    /\/schedules\?schedule=sch_[0-9a-f]{16}&pane=runs/,
  );
  await expect(page.getByTestId("schedule-run-1")).toBeVisible();

  // Delete asks once and leaves the runs as conversations.
  await page.getByTestId("schedule-more").click();
  await page.getByRole("menuitem", { name: "Poista…" }).click();
  const dialog = page.getByTestId("schedule-delete-dialog");
  await expect(dialog).toContainText("Poistetaanko README-tarkistus?");
  await expect(dialog).toContainText("jäävät tavallisiksi keskusteluiksi");
  await page.getByTestId("schedule-delete-confirm").click();
  await expect(page.getByTestId("schedules-empty")).toBeVisible();
  await expect(page.getByTestId("schedules-said")).toContainText(
    "README-tarkistus poistettu",
  );
});

/** Signs in, creates a schedule whose inherited workspace default is
 * chat-only, and turns Explain mode on for its model controls. */
async function chatOnlySchedule(page: Page) {
  await signIn(page);
  const { model: _model, ...inherited } = schedule;
  const id = await agentMakes(page, inherited);
  const session = await (await page.request.get("/auth/session")).json();
  const { schedules } = await (
    await page.request.get("/api/v1/schedules")
  ).json();
  const workspace = schedules[0].workspace_id;
  const original = {
    provider: "kimi-coding",
    model: "chat-fixture",
    thinking: "off",
  };
  const saved = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { workspace_model: { [workspace]: original } },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  const explainPrefs = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { experimental: { "explain-mode": true } },
  });
  expect(explainPrefs.ok(), await explainPrefs.text()).toBe(true);
  return { id, workspace, original, session };
}

test("@scheduled-runs a chat-only default pauses a run and a schedule-only model repairs it", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { id, workspace, original } = await chatOnlySchedule(page);
  // Use the host's provider registry, as Settings and new conversation do.
  // The synthetic catalog doesn't repeat route metadata.
  await page.goto(`/schedules?schedule=${id}`);
  const sentence =
    "kimi-coding/chat-fixture käy vain keskusteluihin; valitse malli, joka tukee ajastettuja ajoja.";
  await page.getByTestId("schedule-run-now").click();
  await expect(page.getByTestId("schedules-said")).toHaveText(sentence);
  const row = page.getByTestId(`schedule-open-${id}`);
  await expect(row).toContainText("Odottaa mallia");
  await expect(row).toContainText(sentence);
  const refusal = page.getByTestId("schedule-model-refusal");
  await expect(refusal).toHaveAttribute("data-service-status", "waiting");
  await expect(refusal).toContainText(sentence);
  expect(
    await refusal.evaluate((el) => {
      const parent = el.parentElement;
      return (
        !!parent &&
        Math.abs(
          el.getBoundingClientRect().width -
            parent.getBoundingClientRect().width,
        ) <= 1
      );
    }),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("evidence/ajastus-mallikielto-1440.png"),
  });
  await page.getByTestId("schedule-pane-runs").locator("summary").click();
  const attempt = page.getByTestId("schedule-run-1");
  await expect(attempt).toContainText("Ei aloitettu · Aja nyt");
  await expect(attempt).toContainText(sentence);
  const attempted = attempt.getByTestId("schedule-run-model");
  await expect(attempted).toHaveAttribute("title", "kimi-coding/chat-fixture");
  await expect(attempted).not.toContainText("/");
  await expect(attempt.getByRole("button")).toHaveCount(0);
  await page.getByTestId("schedule-resume").click();
  await expect(page.getByTestId("schedule-model-setting")).toBeVisible();
  const picker = page.getByTestId("schedule-model-choice");
  const useDefault = picker.getByTestId("schedule-model-default");
  const astra = picker.getByTestId("quick-pick-openai-codex-gpt-6-astra");
  await expect(useDefault).toHaveAttribute("aria-pressed", "true");
  await expect(useDefault).toBeDisabled();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="schedule-model-setting"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByTestId("account-menu-trigger").click();
  await expect(picker).toHaveCount(0); // A press outside closes the open list.
  await page.getByTestId("menu-explain").click();
  const card = page.getByTestId("explain-card");
  const edit = page.getByTestId("schedule-model-edit");
  const close = page.getByTestId("schedule-model-close");
  await expect(edit).not.toHaveAttribute("data-explicit", "");
  await edit.click();
  await expect(picker).toBeVisible();
  await edit.hover();
  await expect(card).toHaveAttribute("data-card", "SR13");
  await astra.hover();
  await expect(card).toHaveAttribute("data-card", "SR15");
  await expect(card).toContainText("Valinta tallentuu heti");
  await astra.click();
  await expect(picker).toBeVisible(); // Choosing saves at once: Explain mode waits.
  await expect(astra).not.toHaveAttribute("aria-pressed", "true");
  await astra.press("Enter");
  await expect(picker).toBeVisible();
  await expect(astra).not.toHaveAttribute("aria-pressed", "true");
  await page.screenshot({
    path: testInfo.outputPath("evidence/schedule-model-explain-1440-fi.png"),
  });
  await page.getByTestId("explain-stop").click();
  let releaseList!: () => void;
  const heldList = new Promise<void>((resolve) => {
    releaseList = resolve;
  });
  await page.route("**/api/v1/schedules", async (route) => {
    await heldList;
    await route.continue();
  });
  try {
    await edit.click();
    await astra.click();
    await expect(picker).toHaveCount(0);
    await edit.click();
    await expect(astra).toHaveAttribute("aria-pressed", "true");
    await close.click();
  } finally {
    releaseList();
  }
  await expect(row.getByTestId("schedule-model")).toHaveAttribute(
    "title",
    "openai-codex/gpt-6-astra",
  );
  // The row now records an explicit choice for future runs.
  await expect(edit).toHaveAttribute("data-explicit", "");
  await page.reload();
  await edit.click();
  await expect(astra).toHaveAttribute("aria-pressed", "true");
  await close.click();
  await expect(row).toContainText("Odottaa mallia");
  await page.getByTestId("schedule-resume").click();
  await expect(row).toContainText("Seuraava ajo");
  await expect(row).not.toContainText("Odottaa mallia");
  const prefs = await (
    await page.request.get("/api/v1/account/preferences")
  ).json();
  expect(prefs.workspace_models[workspace]).toMatchObject(original);
});

test("@scheduled-runs a schedule-only choice runs and a later inherited default repairs too", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { id, workspace, session } = await chatOnlySchedule(page);
  const headers = await scheduleWriteHeaders(page);
  const set = await page.request.post(`/api/v1/schedules/${id}`, {
    headers,
    data: { action: "set_model", model: "openai-codex/gpt-6-astra" },
  });
  expect(set.ok(), await set.text()).toBe(true);
  const read = scheduleReader(page, id);
  const scheduleState = await read();
  if (scheduleState.state !== "active") {
    const resumed = await page.request.post(`/api/v1/schedules/${id}`, {
      headers,
      data: { action: "resume" },
    });
    expect(resumed.ok(), await resumed.text()).toBe(true);
  }
  await page.goto(`/schedules?schedule=${id}`);
  const picker = page.getByTestId("schedule-model-choice");
  const useDefault = picker.getByTestId("schedule-model-default");
  const card = page.getByTestId("explain-card");
  const edit = page.getByTestId("schedule-model-edit");
  const close = page.getByTestId("schedule-model-close");
  const runWith = async (n: number, model: string) => {
    await page.goto(`/schedules?schedule=${id}&pane=runs`);
    await page.getByTestId("schedule-run-now").click();
    await page
      .getByRole("button")
      .and(page.getByTestId(`schedule-run-${n}`))
      .click();
    await expect(page.getByTestId("schedule-run-line")).toBeVisible();
    await expect(page.getByTestId("conversation-model")).toHaveAttribute(
      "data-model",
      model,
    );
  };
  await runWith(1, "openai-codex/gpt-6-astra");

  const inheritedModel = {
    provider: "openai-codex",
    model: "gpt-6-luna",
    thinking: "off",
  };
  const defaultSaved = await page.request.put("/api/v1/account/preferences", {
    headers: await scheduleWriteHeaders(page),
    data: { workspace_model: { [workspace]: inheritedModel } },
  });
  expect(defaultSaved.ok(), await defaultSaved.text()).toBe(true);
  await page.goto(`/schedules?schedule=${id}`);
  await edit.click();
  await useDefault.click();
  await expect(picker).toHaveCount(0);
  await page.reload();
  await edit.click();
  await expect(useDefault).toHaveAttribute("aria-pressed", "true");
  await expect(useDefault).toBeEnabled();
  await close.click();
  expect((await scheduleReader(page, id)()).model).toBeUndefined();
  await runWith(2, "openai-codex/gpt-6-luna");
  await page.goto(`/schedules?schedule=${id}`);

  const english = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { language: "en-GB" },
  });
  expect(english.ok(), await english.text()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await page.getByTestId("navigation-open").click();
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-explain").click();
  await page
    .getByRole("button", { name: "Close navigation" })
    .and(page.getByTestId("close-navigation"))
    .click();
  await page.getByTestId("schedule-model-edit").hover();
  await expect(card).toHaveAttribute("data-card", "SR13");
  await expect(card).toContainText(
    "This choice does not change your chat model.",
  );
  await expect(card).toBeInViewport();
  await edit.click();
  const astra = picker.getByTestId("quick-pick-openai-codex-gpt-6-astra");
  await astra.hover();
  await expect(card).toHaveAttribute("data-card", "SR15");
  await expect(card).toContainText("The choice is saved at once.");
  await expect(card).toBeInViewport();
  await astra.click();
  await expect(picker).toBeVisible();
  await expect(astra).not.toHaveAttribute("aria-pressed", "true");
  await page.screenshot({
    path: testInfo.outputPath("evidence/schedule-model-explain-390-en-GB.png"),
  });
});

test("@scheduled-runs on a phone the list opens one schedule with a way back", async ({
  page,
}) => {
  await signIn(page);
  const id = await agentMakes(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${hostOrigin}/schedules`);
  await expect(page.getByTestId("schedule-detail")).toHaveCount(0);
  await page.getByTestId(`schedule-open-${id}`).click();
  await expect(page.getByTestId("schedule-detail")).toBeVisible();
  await expect(page.getByTestId("schedule-list")).toHaveCount(0);
  await expect(page.getByTestId("schedule-prompt")).toContainText("Ajastin");
  await page.getByTestId("schedule-back").click();
  await expect(page.getByTestId("schedule-list")).toBeVisible();
});

for (const phone of [false, true]) {
  test(`@schedule-acknowledgment ${phone ? "phone: reset before next run" : "desktop: next run before reset and stale acknowledgment"}`, async ({
    page,
  }) => {
    const language = phone ? "en-GB" : "fi";
    await signIn(page, language);
    // The next occurrence is a few days away regardless of when this runs.
    const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const id = await agentMakes(page, {
      ...schedule,
      name: "Inventory check",
      zone: "UTC",
      on: [weekdays[(new Date().getUTCDay() + 3) % 7]],
      prompt: phone
        ? "synthetic-schedule-quota-soon"
        : "synthetic-schedule-quota-late",
    });
    const read = scheduleReader(page, id);
    const headers = await scheduleWriteHeaders(page);
    const path = `/api/v1/schedules/${id}`;
    await page.request.put("/api/v1/account/preferences", {
      headers,
      data: { experimental: { "explain-mode": true } },
    });
    const fire = async (n: number) => {
      const response = await page.request.post(path, {
        headers,
        data: { action: "run_now" },
      });
      expect(response.ok(), await response.text()).toBe(true);
      await expect.poll(async () => (await read()).attention_run?.n).toBe(n);
    };
    await fire(1);
    expect((await read(false)).attention_run).toBeUndefined();
    expect((await read(false)).runs?.[0].failure_evidence).toBeUndefined();
    const before = await read();
    expect(before.attention_run).toMatchObject({
      n: 1,
      failure_evidence: {
        cause: "provider_usage_limit",
        model: phone
          ? "openai-codex/actual-run-model"
          : "claude-bridge/actual-run-model",
        ...(phone ? {} : { window: "seven_day" }),
        resets_at: expect.any(String),
      },
    });
    expect(JSON.stringify(before)).not.toContain("synthetic-private-payload");
    await page.setViewportSize(
      phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const row = page.getByTestId(`schedule-open-${id}`);
    const rail = page.getByTestId("place-schedules");
    await page.goto("/schedules");
    if (phone) {
      await expect(row).toHaveAttribute("data-state", "failed");
      await row.click();
    } else {
      await expect(rail).toHaveAccessibleName(/1 vaatii huomiota/);
    }
    const notice = page.getByTestId("schedule-run-failed");
    const ack = page.getByTestId("schedule-acknowledge");
    await expect(notice.locator('[data-service-status="info"]')).toContainText(
      phone ? "For your information" : "Tiedoksi",
    );
    await expect(notice.getByRole("heading")).toHaveText(
      phone
        ? /openai-codex\/actual-run-model.*usage quota was exhausted/
        : /claude-bridge\/actual-run-model.*viikkokiintiö on käytetty loppuun/,
    );
    await expect(notice.locator("li")).toHaveText(
      phone
        ? [/Run failed/, /Quota reset/, /Next run/]
        : [/Ajo epäonnistui/, /Seuraava ajo/, /Kiintiön uusiutuminen/],
    );
    await expect(
      notice.locator('li[data-event="failed"] time'),
    ).toHaveAttribute("datetime", before.attention_run?.ended_at ?? "");
    if (process.env.OH_SCHEDULE_ACK_CAPTURES)
      await page.screenshot({
        path: join(
          process.env.OH_SCHEDULE_ACK_CAPTURES,
          `schedule-${language}.png`,
        ),
      });
    // The chosen timeline reads down on a phone and across on a desktop.
    const first = await notice.locator("li").first().boundingBox();
    const last = await notice.locator("li").last().boundingBox();
    expect(first).not.toBeNull();
    expect(last).not.toBeNull();
    if (first && last) {
      if (phone) {
        expect(last.x).toBe(first.x);
        expect(last.y).toBeGreaterThan(first.y);
      } else {
        expect(
          last.x,
          `at notice width ${(await notice.boundingBox())?.width}`,
        ).toBeGreaterThan(first.x);
        expect(last.y).toBe(first.y);
      }
    }
    await expect(notice).toContainText(
      phone
        ? "You can wait for that run"
        : "Seuraava ajo on ennen kiintiön uusiutumista",
    );
    await expect(page.getByTestId("schedule-new")).toHaveCount(0);
    expect((await read()).attention_run?.n).toBe(1); // Opening is not acknowledgment.
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="schedule-run-failed"]')
          .analyze()
      ).violations,
    ).toEqual([]);

    if (phone) await page.getByTestId("navigation-open").click();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    if (phone)
      await page
        .getByRole("button", { name: "Close navigation" })
        .and(page.getByTestId("close-navigation"))
        .click();
    const card = page.getByTestId("explain-card");
    await notice.getByRole("heading").hover();
    await expect(card).toHaveAttribute("data-card", "SR18");
    await ack.hover();
    await expect(card).toHaveAttribute("data-card", "SR19");
    await expect(card).toContainText(
      phone ? "does not start another run" : "ei käynnistä uutta ajoa",
    );
    await expect(card).toBeInViewport();
    if (process.env.OH_SCHEDULE_ACK_CAPTURES)
      await page.screenshot({
        path: join(
          process.env.OH_SCHEDULE_ACK_CAPTURES,
          `explain-${language}.png`,
        ),
      });
    await ack.click();
    expect((await read()).attention_run?.n).toBe(1);
    await page.getByTestId("explain-stop").click();

    if (!phone) {
      // Hold the real acknowledgment request until another run has failed.
      // Let both writes reach the real gateway/daemon; mock no read or reply.
      await page.route(
        `**${path}`,
        async (route) => {
          if (route.request().method() === "POST") {
            expect(route.request().postDataJSON()).toEqual({
              action: "acknowledge_run",
              run: 1,
            });
            await fire(2);
          }
          await route.continue();
        },
        { times: 1 },
      );
      await ack.click();
      await expect.poll(async () => (await read()).attention_run?.n).toBe(2);
      await expect(notice).toBeVisible();
      await expect(rail).toHaveAccessibleName(/1 vaatii huomiota/);
      await expect(ack).toBeEnabled();
    }
    await ack.click();
    await expect(notice).toHaveCount(0);
    await expect(
      page
        .getByTestId("schedule-detail")
        .getByRole("heading", { name: "Inventory check" }),
    ).toBeFocused();
    const after = await read();
    expect(after.attention_run).toBeNull();
    expect(after).toMatchObject({
      state: before.state,
      next_run_at: before.next_run_at,
      model: before.model,
      run_count: phone ? 1 : 2,
    });
    expect(after.runs?.map((r) => r.state)).toEqual(
      phone ? ["failed"] : ["failed", "failed"],
    );
    expect(after.runs?.at(-1)).toEqual(before.runs?.[0]);
    await page.reload();
    await expect(notice).toHaveCount(0);
    await page.getByTestId("schedule-pane-runs").locator("summary").click();
    await expect(page.getByTestId("schedule-run-1")).toContainText(
      phone ? "Failed" : "Epäonnistui",
    );
    await expect(page.getByTestId("schedule-run-1")).not.toContainText(
      phone ? /seen|acknowledged/i : /nähty|kuitattu/i,
    );
    if (phone) await page.getByTestId("schedule-back").click();
    await expect(row).toHaveAttribute("data-state", "ok");
    if (!phone) await expect(rail).toHaveAccessibleName("Ajastukset");
  });
}

async function scheduleWriteHeaders(page: Page) {
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

function scheduleReader(page: Page, id: string) {
  return async (attention = true): Promise<Schedule> => {
    const response = await page.request.get("/api/v1/schedules", {
      headers: attention ? { "X-Open-Habitat-Schedule-Attention": "1" } : {},
    });
    expect(response.ok()).toBe(true);
    const body = await response.json();
    const match = body.schedules.find((s: Schedule) => s.id === id);
    expect(match).toBeDefined();
    return match;
  };
}

test.describe("schedule run dates", () => {
  test.use({ timezoneId: "Europe/Helsinki" });

  test("@schedule-run-year shows the year in the summary and visible run row after New Year", async ({
    page,
  }) => {
    await signIn(page);
    const id = await agentMakes(page);
    const due = "2026-12-31T12:00:00Z";
    await page.route("**/api/v1/schedules", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      const schedules = (body.schedules as Schedule[]).map((s) =>
        s.id === id
          ? {
              ...s,
              run_count: 1,
              runs: [{ n: 1, due_at: due, started_at: due, state: "done" }],
            }
          : s,
      );
      await route.fulfill({ response, json: { ...body, schedules } });
    });

    for (const [now, date] of [
      ["2026-12-31T18:00:00Z", "to 31.12."],
      ["2026-12-31T22:30:00Z", "to 31.12.2026"], // Jan 1 in the browser, still Dec 31 UTC.
    ]) {
      await page.clock.setFixedTime(new Date(now));
      await page.goto(`/schedules?schedule=${id}`);
      const summary = page.getByTestId("schedule-pane-runs").locator("summary");
      await expect(summary).toContainText(`viimeisin ${date} valmis`);
      await summary.click();
      const when = page.getByTestId("schedule-run-1").locator(".sc-run-when");
      await expect(when).toBeVisible();
      await expect(when).toHaveText(`${date} 14.00`);
    }
  });
});

test("@schedule-acknowledgment an unknown failure gives a path to the exact conversation", async ({
  page,
}) => {
  await signIn(page);
  const id = await agentMakes(page, {
    ...schedule,
    prompt: "synthetic-schedule-unknown",
  });
  const headers = await scheduleWriteHeaders(page);
  const response = await page.request.post(`/api/v1/schedules/${id}`, {
    headers,
    data: { action: "run_now" },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const read = scheduleReader(page, id);
  await expect
    .poll(async () => (await read()).attention_run?.reason)
    .toBe("turn_error");
  const run = (await read()).attention_run;
  expect(run?.failure_evidence).toBeUndefined();
  expect(run?.agent_id).toMatch(/^pi:/);
  await page.goto(`/schedules?schedule=${id}`);
  const notice = page.getByTestId("schedule-run-failed");
  await expect(notice.getByRole("heading")).toHaveText(
    "Epäonnistumisen syy ei ole tiedossa",
  );
  await expect(notice.locator('li[data-event="reset"]')).toHaveCount(0);
  await expect(notice).toContainText("Katso Ajot-kohdasta ajon keskustelu");
  await expect(notice).not.toContainText("synthetic-private-payload");
  await page.getByTestId("schedule-acknowledge").click();
  await expect(notice).toHaveCount(0);
  await page.getByTestId("schedule-pane-runs").locator("summary").click();
  await page.getByTestId("schedule-run-1").click();
  await expect
    .poll(() => decodeURIComponent(page.url()))
    .toContain(run?.agent_id);
});

test("@scheduled-runs the conversation that made a schedule shows Habitat's line with its controls", async ({
  page,
}) => {
  await signIn(page);
  const id = await agentMakes(page);
  // No bash result is printed or injected: the daemon's native record
  // alone supplies the line, including after a fresh history read.
  await page.reload();
  const line = page.getByTestId("schedule-change-line");
  await expect(line).toBeVisible({ timeout: 15000 });
  await expect(line).toHaveCount(1);
  await line.getByTestId("schedule-change-line-pause").click();
  await expect(line.getByTestId("schedule-change-line-resume")).toBeVisible();
  await line.getByTestId("schedule-change-line-open").click();
  await expect(page).toHaveURL(new RegExp(`/schedules\\?schedule=${id}`));
  await expect(page.getByTestId("schedule-detail")).toHaveAttribute(
    "data-schedule",
    id,
  );
});
