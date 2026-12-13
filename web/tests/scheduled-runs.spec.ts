import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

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

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto(`${hostOrigin}/workspaces`);
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  for (const data of [{ language: "fi" }]) {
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
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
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
  const place = page.getByTestId("rail-schedules");
  await expect(place).toHaveAccessibleName(/Ajastukset, 1 vaatii huomiota/, {
    timeout: 15000,
  });
  await place.click();
  await expect(page).toHaveURL(/\/schedules/);
  const detail = page.getByTestId("schedule-detail");
  await expect(detail).toHaveAttribute("data-schedule", id);
  await expect(
    page.getByTestId(`schedule-open-${id}`).getByTestId("schedule-model"),
  ).toHaveText(schedule.model);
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

test("@scheduled-runs a chat-only default pauses a run and a schedule-only model repairs it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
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
  // The fake Pi catalog predates route metadata; add it without stubbing
  // any schedule call or the daemon's actual admission decision.
  await page.route("**/api/v1/pi/models", async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    await route.fulfill({
      response,
      json: {
        ...catalog,
        routes: [
          {
            provider: "openai-codex",
            service: "chatgpt",
            payment: "subscription",
            region: "world",
          },
          {
            provider: "kimi-coding",
            service: "kimi-code",
            payment: "subscription_key",
            region: "mainland-china",
            key_shape: "kimi-code",
            interactive_only: true,
          },
        ],
      },
    });
  });
  await page.goto(`/schedules?schedule=${id}`);
  const sentence =
    "kimi-coding/chat-fixture käy vain keskusteluihin; valitse malli, joka tukee ajastettuja ajoja.";
  await page.getByTestId("schedule-run-now").click();
  await expect(page.getByTestId("schedules-said")).toHaveText(sentence);
  const row = page.getByTestId(`schedule-open-${id}`);
  await expect(row).toContainText("Odottaa mallia");
  await expect(row).toContainText(sentence);
  await expect(page.getByTestId("schedule-model-refusal")).toContainText(
    sentence,
  );
  await page.getByTestId("schedule-pane-runs").locator("summary").click();
  const attempt = page.getByTestId("schedule-run-1");
  await expect(attempt).toContainText("Ei aloitettu · Aja nyt");
  await expect(attempt).toContainText(sentence);
  await expect(attempt.getByTestId("schedule-run-model")).toHaveText(
    "kimi-coding/chat-fixture",
  );
  await expect(attempt.getByRole("button")).toHaveCount(0);
  await page.getByTestId("schedule-resume").click();
  await expect(page.getByTestId("schedule-model-setting")).toBeVisible();
  const picker = page.getByTestId("schedule-model-choice");
  await expect(picker.locator('option[value=""]')).toContainText(
    "kimi-coding/chat-fixture",
  );
  await expect(picker.locator('option[value=""]')).toHaveJSProperty(
    "disabled",
    true,
  );
  const save = page.getByTestId("schedule-model-save");
  await expect(save).toBeDisabled();
  await picker.selectOption("openai-codex/gpt-6-astra");
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-explain").click();
  const card = page.getByTestId("explain-card");
  await page.getByTestId("schedule-model-edit").hover();
  await expect(card).toHaveAttribute("data-card", "SR13");
  await save.hover();
  await expect(card).toHaveAttribute("data-card", "SR14");
  await expect(card).toContainText("Keskeytetty ajastus pysyy keskeytettynä");
  await save.click();
  await expect(picker).toBeVisible(); // Save is a lasting action: Explain mode waits.
  await page.getByTestId("explain-stop").click();
  await save.click();
  await expect(row.getByTestId("schedule-model")).toHaveText(
    "openai-codex/gpt-6-astra",
  );
  await expect(row).toContainText("Odottaa mallia");
  await page.getByTestId("schedule-resume").click();
  await expect(row).toContainText("Seuraava ajo");
  await expect(row).not.toContainText("Odottaa mallia");
  const prefs = await (
    await page.request.get("/api/v1/account/preferences")
  ).json();
  expect(prefs.workspace_models[workspace]).toMatchObject(original);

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
