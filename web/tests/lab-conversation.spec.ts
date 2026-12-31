import type { Response } from "@playwright/test";
import type { HistoryPage } from "../src/app/history";
import { labOrigin } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import { expect, test } from "./lab-host";
import { recordStopStates, stopStates } from "./stop-states";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });
async function openTurnWork(page: import("@playwright/test").Page) {
  const turn = page.getByTestId("agent-turn").last();
  const live = turn.getByTestId("turn-work-toggle");
  const settled = turn.getByTestId("history-stage-toggle");
  await expect(live.or(settled)).toBeVisible({ timeout: 20000 });
  // Either toggle may already be open (the live one follows the saved work
  // preference); a click then would hide the work this helper should show.
  const toggle = (await live.isVisible()) ? live : settled;
  if ((await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
}

// The real synthetic controller has a bounded live-child budget. Each browser
// journey owns a fresh disposable daemon incarnation, not a previous test's Pi.
test.beforeEach(async ({ page }) => {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

test("@lab browser Pi resolves the user's own executable", async ({ page }) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page.getByTestId("message-input").fill("agent path probe");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const turn = page.getByTestId("agent-turn").last();
  await expect(turn.getByTestId("history-stage-toggle")).toBeVisible({
    timeout: 20000,
  });
  await turn.getByTestId("history-stage-toggle").click();
  const bash = turn
    .getByTestId("tool-row")
    .and(page.locator('[data-tool-name="bash"]'))
    .getByTestId("history-tool-toggle");
  await expect(bash).toBeVisible({ timeout: 20000 });
  if ((await bash.getAttribute("aria-expanded")) === "false")
    await bash.click();
  await expectNativeContent(page, "agent-probe: alice", {});
});

test("@lab recap is separate, persisted, hidden once outdated and regenerated after the next turn", async ({
  page,
}) => {
  test.setTimeout(90000);
  expect(
    (await page.request.get("/fixture/scenario?value=pi-recap")).status(),
  ).toBe(204);
  try {
    await page.clock.install();
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "aurinkokello");
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const editor = page.getByTestId("message-input");
    await editor.fill("Tutki synteettinen työtila");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expectNativeContent(
      page,
      'Selvä. Kysyit: "Tutki synteettinen työtila".',
      { timeout: 20000 },
    );
    // The synthetic idle interval is far shorter than the pause that typing
    // the message earns; let the browser's own pause pass.
    await page.clock.fastForward(61_000);
    const card = page.getByTestId("recap-card");
    await expect(card).toHaveAttribute("data-trigger", "automatic", {
      timeout: 20000,
    });
    const cardWidth = await card.evaluate(
      (node) => node.getBoundingClientRect().width,
    );
    const editorWidth = await page
      .locator(".ah-cbox")
      .evaluate((node) => node.getBoundingClientRect().width);
    expect(Math.abs(cardWidth - editorWidth)).toBeLessThan(1);
    const layout = await page.evaluate(() => {
      const rect = (selector: string) =>
        document.querySelector(selector)?.getBoundingClientRect();
      return {
        markerRight: rect(".ah-agent-turn")?.right,
        recapRight: rect(".ah-recap")?.right,
        composerRight: rect(".ah-cbox")?.right,
        editorHeight: rect(".ah-cbox textarea")?.height,
      };
    });
    expect(
      Math.abs((layout.markerRight ?? 0) - (layout.recapRight ?? 0)),
    ).toBeLessThan(1);
    expect(
      Math.abs((layout.composerRight ?? 0) - (layout.recapRight ?? 0)),
    ).toBeLessThan(1);
    expect(layout.editorHeight).toBeLessThanOrEqual(46);
    await expectNativeContent(
      card,
      "Synteettinen työtila tutkittiin ja vastaus valmistui.",
      {},
    );
    expect(
      await card.evaluate((node) => {
        const editor = document.querySelector(".ah-composer");
        return (
          editor &&
          node.getBoundingClientRect().bottom <=
            editor.getBoundingClientRect().top
        );
      }),
    ).toBe(true);
    await expect(
      page.getByTestId("conversation-stream").getByTestId("recap-card"),
    ).toHaveCount(1);
    const id = new URL(page.url()).searchParams.get("conversation");
    expect(id).toMatch(/^pi:/);
    const native = await (
      await page.request.get(`/api/v1/agents/${id}/recap`)
    ).json();
    expect(native.recap.through).toBe(native.latest_message);
    expect(native.recap.trigger).toBe("automatic");
    // The card's age counts from Pi's own time of the latest message.
    expect(native.latest_message_at).toEqual(expect.any(String));
    await expect(card.getByTestId("recap-age")).toHaveAttribute(
      "datetime",
      native.latest_message_at,
    );
    const history = await page.context().newPage();
    // Present the same conversation as terminal history to exercise the
    // read-only stream independently of the browser composer.
    await history.route("**/api/v1/snapshot", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      for (const agent of body.agents)
        if (agent.agent_id === id) {
          agent.control = "read_only";
          agent.capabilities = {
            agent_resume: {
              state: "unsupported",
              reason_code: "read_only_slice",
            },
          };
        }
      await route.fulfill({ response, json: body });
    });
    await history.route("**/api/v1/conversations", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      body.sessions = body.sessions.filter(
        (s: { agent_id: string }) => s.agent_id !== id,
      );
      await route.fulfill({ response, json: body });
    });
    await history.goto(`/agents/${id}`);
    await expect(history.locator(".ah-read-only-footer")).toBeVisible();
    await expect(history.locator(".ah-recap")).toBeVisible();
    await expect(
      history.locator(".ah-recap").getByTestId("recap-age"),
    ).toHaveAttribute("datetime", native.latest_message_at);
    // Open an existing conversation for the layout check. One just started
    // here starts at the top to keep its first message from sliding around.
    await page.reload();
    await expectNativeContent(
      card,
      "Synteettinen työtila tutkittiin ja vastaus valmistui.",
      {},
    );
    for (const width of [1440, 390]) {
      for (const [view, surface] of [
        [page, ".ah-cbox"],
        [history, ".ah-read-only-footer"],
      ] as const) {
        await view.setViewportSize({ width, height: 900 });
        const stream = view.getByTestId("conversation-stream");
        const recap = stream.getByTestId("recap-card");
        for (const theme of ["light", "dark"]) {
          await view.locator("html").evaluate((root, theme) => {
            root.dataset.theme = theme;
          }, theme);
          await expect(recap).toBeInViewport({ ratio: 1 });
          await expect(view.locator(surface)).toBeInViewport();
          const fit = await recap.evaluate((node) => {
            const row = node.closest("li");
            const turn = row?.previousElementSibling;
            const list = row?.parentElement;
            if (!turn || !list) return false;
            const card = node.getBoundingClientRect();
            const message = turn.getBoundingClientRect();
            const column = list.getBoundingClientRect();
            return (
              turn.getAttribute("data-kind") === "assistant" &&
              message.bottom <= card.top &&
              Math.abs(card.left - column.left) < 1 &&
              Math.abs(card.right - column.right) < 1
            );
          });
          expect(fit).toBe(true);
          if (
            view === page &&
            process.env.OH_RECAP_EVIDENCE &&
            test.info().repeatEachIndex === 0
          ) {
            await view.screenshot({
              path: `${process.env.OH_RECAP_EVIDENCE}/${width}-${theme}.png`,
              animations: "disabled",
            });
          }
        }
      }
    }
    await history.close();
    await page.setViewportSize({ width: 1440, height: 900 });
    const other = await page.context().newPage();
    await other.goto(page.url());
    await expect(other.getByTestId("recap-card")).toHaveAttribute(
      "data-trigger",
      "automatic",
    );
    // Another browser never dismissed this recap, so only its being outdated
    // can keep it off the card while the next turn runs.
    const browser = page.context().browser();
    if (!browser) throw new Error("Missing browser");
    const elsewhere = await browser.newContext({
      baseURL: labOrigin,
      ignoreHTTPSErrors: true,
    });
    const away = await elsewhere.newPage();
    await away.goto("/workspaces");
    await away.getByTestId("github-sign-in").click();
    await away
      .getByRole("link")
      .and(away.locator('a[href*="code=42"]'))
      .click();
    await away.goto(page.url());
    const awayCard = away.getByTestId("recap-card");
    await expect(awayCard).toHaveAttribute("data-trigger", "automatic");
    await card.getByTestId("recap-refresh").click();
    const again = await (
      await page.request.get(`/api/v1/agents/${id}/recap`)
    ).json();
    expect(again.recap.generated_at).toBe(native.recap.generated_at);
    // Dismissal follows this recap across tabs, not a newer recap (or a
    // different browser which has never dismissed the current one).
    await card.getByTestId("recap-dismiss").click();
    await expect(card).toHaveCount(0);
    await expect(other.getByTestId("recap-card")).toHaveCount(0);
    await expect(awayCard).toHaveAttribute("data-trigger", "automatic");
    await editor.fill("hidas toinen viesti");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId("older-history")).toHaveCount(0);
    await expect(other.getByTestId("recap-card")).toHaveCount(0);
    await expect(awayCard).toHaveCount(0);
    await other.close();
    await page.reload();
    await expect(card).toHaveCount(0);
    // The daemon replaces the outdated automatic recap once Pi is idle again,
    // and every open view shows the new one without a reload.
    await expect(card).toHaveAttribute("data-trigger", "automatic", {
      timeout: 30000,
    });
    await expect(awayCard).toHaveAttribute("data-trigger", "automatic");
    await elsewhere.close();
    const newer = await (
      await page.request.get(`/api/v1/agents/${id}/recap`)
    ).json();
    expect(newer.recap.through).not.toBe(native.recap.through);
    expect(newer.recap.through).toBe(newer.latest_message);
  } finally {
    expect(
      (await page.request.get("/fixture/scenario?value=ready")).status(),
    ).toBe(204);
  }
});

// Jari 27.10.2026: the recap must not pop up while a long message is being
// written. The person's report postpones the daemon's own timer (Go tests);
// here the synthetic idle interval is shorter than the report gap, so the
// daemon does write a recap, and the browser must still hold it back.
for (const firstRead of [false, true]) {
  test(`@lab recap waits while the person writes a long message (${firstRead ? "first read" : "existing conversation"})`, async ({
    page,
  }) => {
    // An already displayed recap stays displayed: deliver this one only once
    // composition has begun, rather than racing the native recap generator.
    let readInitial!: () => void;
    const initialRead = new Promise<void>((resolve) => {
      readInitial = resolve;
    });
    let releaseRecap!: () => void;
    const writing = new Promise<void>((resolve) => {
      releaseRecap = resolve;
    });
    await page.route("**/api/v1/agents/*/recap", async (route) => {
      // In the first-read order even an empty initial reply must not establish
      // a baseline before composition starts. Fetch only once writing begins.
      if (firstRead) await writing;
      const response = await route.fetch();
      const body = await response.json();
      // Let the initial empty read establish what was present on opening.
      // Only the newly generated recap belongs to the typing transition.
      if (body.recap) await writing;
      await route.fulfill({ response, json: body });
      if (!body.recap) readInitial();
    });
    test.setTimeout(90000);
    expect(
      (
        await page.request.get(
          `/fixture/scenario?value=${firstRead ? "pi-recap" : "ready"}`,
        )
      ).status(),
    ).toBe(204);
    try {
      await page.clock.install();
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await openWorkspacePage(page, "aurinkokello");
      await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
      const editor = page.getByTestId("message-input");
      await editor.fill("Tutki synteettinen työtila");
      await page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'))
        .click();
      await expectNativeContent(
        page,
        'Selvä. Kysyit: "Tutki synteettinen työtila".',
        { timeout: 20000 },
      );
      const id = new URL(page.url()).searchParams.get("conversation");
      expect(id).toMatch(/^pi:/);
      if (!firstRead) {
        await initialRead;
        await page.request.get("/fixture/scenario?value=pi-recap");
        await editor.fill("Toinen vuoro yhteenvetoa varten");
        await page
          .getByTestId("send")
          .and(page.locator('[data-mode="send"]'))
          .click();
        await expectNativeContent(
          page,
          'Selvä. Kysyit: "Toinen vuoro yhteenvetoa varten".',
          { timeout: 20000 },
        );
      }
      // Typing reports presence through the gateway to the user's daemon.
      const presence = page.waitForResponse(
        (response) =>
          response.url().endsWith("/presence") &&
          response.request().method() === "POST",
      );
      await editor.click();
      await editor.pressSequentially(
        "Tämä on pitkä viesti, jota kirjoitan rauhassa ja ajatuksella. ".repeat(
          3,
        ),
        { delay: 15 },
      );
      expect((await presence).status()).toBe(200);
      releaseRecap();
      const card = page.getByTestId("recap-card");
      await expect
        .poll(
          async () => {
            const native = await (
              await page.request.get(`/api/v1/agents/${id}/recap`)
            ).json();
            return native.recap?.through === native.latest_message;
          },
          { timeout: 20000 },
        )
        .toBe(true);
      // The recap exists natively and the browser has read it after its
      // history changed, but the person is still writing.
      await page.clock.runFor(1500);
      await expect(card).toHaveCount(0);
      await expect(editor).not.toHaveValue("");
      // An unsent draft keeps holding it however long it stays.
      await page.clock.fastForward(5 * 60_000);
      await expect(card).toHaveCount(0);
      // Once the draft is gone and the person has paused, it appears.
      await editor.fill("");
      await expect(card).toHaveCount(0);
      await page.clock.fastForward(61_000);
      await expect(card).toHaveAttribute("data-trigger", "automatic", {
        timeout: 10000,
      });
    } finally {
      releaseRecap();
      expect(
        (await page.request.get("/fixture/scenario?value=ready")).status(),
      ).toBe(204);
    }
  });
}

test("@lab a failed recap shows its reason, automatic and on request", async ({
  page,
}) => {
  test.setTimeout(60000);
  expect(
    (
      await page.request.get("/fixture/scenario?value=pi-recap-failing")
    ).status(),
  ).toBe(204);
  try {
    await page.clock.install();
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "aurinkokello");
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await page.getByTestId("message-input").fill("Tutki synteettinen työtila");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expectNativeContent(
      page,
      'Selvä. Kysyit: "Tutki synteettinen työtila".',
      { timeout: 20000 },
    );
    await page.clock.fastForward(61_000);
    // No recap was ever written, yet the automatic failure has a card.
    const card = page.getByTestId("recap-card");
    const failure = card.getByTestId("recap-failure");
    await expect(failure).toHaveAttribute("data-reason", "model_error", {
      timeout: 20000,
    });
    await expect(card.getByTestId("recap-refresh")).toBeEnabled();
    const reply = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/recap"),
    );
    await card.getByTestId("recap-refresh").click();
    expect(await (await reply).json()).toMatchObject({
      state: "failed",
      reason: "model_error",
    });
    await expect(failure).toHaveAttribute("data-reason", "model_error");
    // A plan refusal on the same helper must not become an unknown outcome
    // or displace the chat reply.
    await page.route("**/api/v1/conversations/*/recap", (route) =>
      route.fulfill({
        json: {
          schema_version: 1,
          state: "failed",
          reason: "model_interactive_only",
        },
      }),
    );
    await card.getByTestId("recap-refresh").click();
    await expect(failure).toHaveAttribute(
      "data-reason",
      "model_interactive_only",
    );
    await expectNativeContent(
      page,
      'Selvä. Kysyit: "Tutki synteettinen työtila".',
    );
    await card.getByTestId("recap-dismiss").click();
    await expect(card).toHaveCount(0);
  } finally {
    expect(
      (await page.request.get("/fixture/scenario?value=ready")).status(),
    ).toBe(204);
  }
});

test("@lab unsupported-model action remains usable when a native recap arrives", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1100, height: 600 });
  expect(
    (
      await page.request.get("/fixture/scenario?value=pi-recap-unsupported")
    ).status(),
  ).toBe(204);
  try {
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "aurinkokello");
    const { csrf } = await (await page.request.get("/auth/session")).json();
    const headers = {
      "X-Agent-Host-CSRF": csrf,
      Origin: new URL(page.url()).origin,
    };
    // Deliver the recap after the picker is open. An automatic recap on the
    // fixture's short idle timer can otherwise race the one requested below.
    const settingsPath = "/api/v1/pi/recap-settings";
    const { settings } = await (await page.request.get(settingsPath)).json();
    expect(
      (
        await page.request.put(settingsPath, {
          headers,
          data: { ...settings, level: "off" },
        })
      ).ok(),
    ).toBe(true);
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await page.getByTestId("message-input").fill("kokeilu");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    const warning = page.getByTestId("model-unavailable");
    await expect(warning).toBeVisible();
    await page.getByTestId("model-unavailable").getByRole("button").click();
    const selector = page.locator(
      ".ah-actionable-notices .ah-pi-model-selector",
    );
    await expect(selector).toBeVisible();
    const id = new URL(page.url()).searchParams.get("conversation")?.slice(3);
    expect(id).toBeTruthy();
    await expect
      .poll(async () => {
        const status = await page.request.get(
          `/api/v1/conversations/${id}/status`,
        );
        const body = await status.json();
        return (
          (body.state === "rejected" || body.state === "idle") &&
          !!body.turn_settled
        );
      })
      .toBe(true);
    const response = await page.request.post(
      `/api/v1/conversations/${id}/recap`,
      { headers },
    );
    expect(response.status()).toBe(200);
    await expect(page.getByTestId("recap-card")).toBeVisible();

    await expect(warning).toBeInViewport();
    await expect(selector).toBeInViewport();
    await selector.getByTestId("quick-pick-openai-codex-gpt-6-astra").click();
    await selector.getByTestId("model-commit").click();
    await expect
      .poll(
        async () =>
          (await (await page.request.get("/api/v1/pi/models")).json())
            .default_model,
      )
      .toBe("gpt-6-astra");
  } finally {
    expect(
      (await page.request.get("/fixture/scenario?value=ready")).status(),
    ).toBe(204);
  }
});

test("@lab real controller creates and persists a fake-Pi turn", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
  await openWorkspacePage(page, "aurinkokello");
  await page.goto("/agents/pi:a1a1a1a1-0000-4000-8000-000000000001");
  await expect(
    page.locator("main").getByRole("heading", { level: 1 }),
  ).toHaveText(/Lisää komentoriville --json-lippu/);
  // The header's workspace link is the first thing a short row moves into
  // the ⋯ menu, so a person reaches the workspace from whichever it shows.
  const workspaceLink = page
    .locator("main")
    .getByTestId("conversation-workspace");
  const menu = page.locator("main").getByTestId("conversation-menu");
  // The header measures again as fonts and its chips arrive and can swap the
  // menu for the link; a choice read before it settled clicked a menu that
  // then stayed hidden. Decide once the same one has shown for two reads.
  let shown = "";
  await expect
    .poll(
      async () => {
        const now = `${await workspaceLink.isVisible()}/${await menu.isVisible()}`;
        const settled = now === shown && now !== "false/false";
        shown = now;
        return settled;
      },
      { intervals: [300] },
    )
    .toBe(true);
  if (await workspaceLink.isVisible()) await workspaceLink.click();
  else {
    await menu.click();
    await page
      .getByRole("menuitem")
      .and(page.getByTestId("menu-workspace"))
      .click();
  }
  await expect(page).toHaveURL(/\/workspaces\/[^/?]+$/);
  await page.getByTestId("conversation-start").click();
  await expect(page).toHaveURL(/\?conversation=new$/);
  const editor = page.getByTestId("message-input");
  // The field is usable before a native conversation exists. Its first
  // message starts one, and only then does the route name Pi's ID.
  await editor.fill("Tutki synteettinen työtila");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/\?conversation=pi:/);
  const agent = new URL(page.url()).searchParams.get("conversation");
  expect(agent).toMatch(/^pi:/);
  await expectNativeContent(
    page.getByTestId("conversation-timeline"),
    "Tutki synteettinen työtila",
    { exact: true, timeout: 20000 },
  );
  await expectNativeContent(
    page.getByTestId("agent-turn"),
    "Katson ensin, mitä työtilassa on.",
    { exact: true, timeout: 20000 },
  );
  await expectNativeContent(page, "Selvä. Kysyit:", { timeout: 20000 });
  const settledTurn = page.getByTestId("agent-turn").last();
  await settledTurn.getByTestId("history-stage-toggle").click();
  const bash = settledTurn
    .getByTestId("tool-row")
    .and(page.locator('[data-tool-name="bash"]'))
    .getByTestId("history-tool-toggle");
  if ((await bash.getAttribute("aria-expanded")) === "false")
    await bash.click();
  // The editor's cmd directory makes this listing long enough to fold its
  // middle (including README.md). Reveal the native output before reading it.
  await settledTurn.getByTestId("output-expand-gap").click();
  await expectNativeContent(page, "README.md", {});
  await expect(page.getByTestId("live-events-heading")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Tutki synteettinen työtila",
  );
  await editor.fill("hylkää");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.getByTestId("message-rejected").and(page.getByRole("alert")),
  ).toBeVisible({ timeout: 20000 });
  await expect(editor).toHaveValue("hylkää");
  await expect(
    page.getByTestId("send").and(page.locator('[data-mode="send"]')),
  ).toBeEnabled();
  await editor.fill("hidas toinen viesti");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.locator(".ah-agent-header")).toHaveAttribute(
    "data-activity",
    "working",
    { timeout: 20000 },
  );
  await expectNativeContent(page, 'Selvä. Kysyit: "hidas toinen viesti".', {
    timeout: 30000,
  });
  await page.reload();
  await expectNativeContent(page, 'Selvä. Kysyit: "hidas toinen viesti".', {});
  const navLink = (
    await nativeConversationLink(
      page,
      page.getByTestId("workspace-navigation"),
      /Tutki synteettinen työtila/,
    )
  ).last();
  await expect(navLink).toBeVisible();
  await expect(navLink).toHaveAttribute(
    "href",
    new RegExp(`conversation=${agent}`),
  );
  await openWorkspacePage(page, "aurinkokello");
  await navLink.click();
  await expect(page.getByTestId("message-input")).toBeVisible();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  expect(
    snapshot.agents.some(
      (entry: { agent_id: string }) => entry.agent_id === agent,
    ),
  ).toBe(true);
});

test("@lab typed Pi fragments converge to saved blocks across paging, reconnect and warm return", async ({
  page,
}) => {
  test.setTimeout(90000);
  expect(
    (await page.request.get("/fixture/scenario?value=pi-typed")).status(),
  ).toBe(204);
  try {
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "aurinkokello");
    await page.getByTestId("conversation-start").click();
    await expect(page).toHaveURL(/\?conversation=new$/);
    const editor = page.getByTestId("message-input");
    await editor.fill("hidas typed-journey");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page).toHaveURL(/\?conversation=pi:/);
    await openTurnWork(page);
    await expectNativeContent(page, "Synteettinen pohdinta", {
      timeout: 20000,
    });
    await expect(page.locator(".ah-live-tool-row")).toHaveCount(1, {
      timeout: 20000,
    });
    await expectNativeContent(page, 'Selvä. Kysyit: "hidas typed-journey".', {
      timeout: 30000,
    });
    await expect(page.locator(".ah-live-tool-row")).toHaveCount(0, {
      timeout: 30000,
    });
    await openTurnWork(page);
    await expectNativeContent(page, "Synteettinen pohdinta", {
      count: 1,
      visible: false,
    });
    let gapInjected = false;
    let recoveryReads = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/v1/snapshot")
        recoveryReads++;
    });
    await page.route("**/api/v1/events?after=*", async (route) => {
      if (gapInjected) return route.continue();
      gapInjected = true;
      const after =
        new URL(route.request().url()).searchParams.get("after") ?? "";
      const match = /^ev1:([0-9a-f-]{36}):(\d+)$/.exec(after);
      if (!match) throw new Error("missing cursor");
      const sequence = Number(match[2]) + 2;
      const cursor = `ev1:${match[1]}:${sequence}`;
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: `id: ${cursor}\nevent: assistant.thinking.delta\ndata: ${JSON.stringify({ schema_version: 1, event_id: "evt_abcdefgh12345", cursor, server_instance_id: match[1], sequence, emitted_at: "2026-09-30T20:00:00Z", kind: "assistant.thinking.delta", resource: { agent_id: new URL(page.url()).searchParams.get("conversation") }, payload: { text: "must not appear", content_index: 1 } })}\n\n`,
      });
    });
    await page.reload();
    await openTurnWork(page);
    await expect.poll(() => gapInjected).toBe(true);
    await expect.poll(() => recoveryReads).toBeGreaterThan(1);
    await expectNativeContent(page, "must not appear", {
      count: 0,
      visible: false,
    });
    await expectNativeContent(page, "Synteettinen pohdinta", {
      count: 1,
      visible: false,
    });
    await expect(page.locator(".ah-live-tool-row")).toHaveCount(0);
    const conversation = page.url();
    await openWorkspacePage(page, "aurinkokello");
    await page.goto(conversation);
    await openTurnWork(page);
    await expectNativeContent(page, "Synteettinen pohdinta", {
      count: 1,
      visible: false,
    });
    await expect(page.locator(".ah-live-tool-row")).toHaveCount(0);
  } finally {
    expect(
      (await page.request.get("/fixture/scenario?value=ready")).status(),
    ).toBe(204);
  }
});
test("@lab browser renders provisional delta and tool from verified combined SSE frames", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Native = window.EventSource;
    window.EventSource = class extends EventTarget {
      static readonly CONNECTING = Native.CONNECTING;
      static readonly OPEN = Native.OPEN;
      static readonly CLOSED = Native.CLOSED;
      readonly CONNECTING = Native.CONNECTING;
      readonly OPEN = Native.OPEN;
      readonly CLOSED = Native.CLOSED;
      readonly withCredentials = false;
      readonly url: string;
      readyState: number = Native.OPEN;
      onopen: ((event: Event) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      onmessage: ((event: MessageEvent) => void) | null = null;
      constructor(url: string | URL) {
        super();
        this.url = String(url);
        // Native EventSource announces readiness after listeners are installed.
        queueMicrotask(() => {
          if (this.readyState === Native.CLOSED) return;
          const event = new Event("open");
          this.dispatchEvent(event);
          this.onopen?.(event);
        });
      }
      override addEventListener(
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
      ) {
        super.addEventListener(type, listener, options);
        // The hook is ready only after the consumer installs its listeners.
        if (type === "unknown.native" && this.url.startsWith("/api/v1/events?"))
          Object.assign(window, { testStream: this });
      }
      close() {
        this.readyState = Native.CLOSED;
      }
    } as typeof EventSource;
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/\?conversation=pi:/);
  // Request our own body: Chromium may discard an in-page snapshot response
  // when the creation action navigates to the new conversation.
  const newSnapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const agentId = new URL(page.url()).searchParams.get("conversation");
  expect(
    newSnapshot.agents.some(
      (agent: { agent_id: string }) => agent.agent_id === agentId,
    ),
  ).toBe(true);
  // The stand-in stream never delivers the controller's own events, so the
  // page would not learn about anything journalled after its last snapshot
  // and could keep an older cursor than ours forever. Boot a fresh document
  // from a snapshot no older than ours before injecting the frames.
  const [, instance, sequence] =
    /^ev1:([0-9a-f-]{36}):(\d+)$/.exec(newSnapshot.event_cursor) ?? [];
  await page.reload();
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await expect
    .poll(async () => {
      const after = await page.evaluate(() => {
        const url = (window as unknown as { testStream?: EventSource })
          .testStream?.url;
        return url && new URL(url, location.href).searchParams.get("after");
      });
      const [, i, n] = /^ev1:([0-9a-f-]{36}):(\d+)$/.exec(after ?? "") ?? [];
      return i === instance && Number(n) >= Number(sequence);
    })
    .toBe(true);
  await page.evaluate(async () => {
    const source = (window as unknown as { testStream: EventSource })
      .testStream;
    const after =
      new URL(source.url, location.href).searchParams.get("after") ?? "";
    const parts = /^ev1:([0-9a-f-]{36}):(\d+)$/.exec(after);
    if (!parts) throw new Error("missing cursor");
    const agent = new URL(location.href).searchParams.get("conversation");
    // A real first turn saves the person's message before streaming a reply.
    // Without that fact an empty conversation keeps showing its start view.
    for (const [index, kind, payload] of [
      [
        1,
        "history.entry",
        {
          entry_key: "synthetic-user-entry",
          entry_kind: "user",
          content: {
            media_type: "text/plain",
            text: "Synthetic prompt",
            complete: true,
          },
        },
      ],
      [
        2,
        "assistant.delta",
        { text: "Synteettinen live-teksti", content_index: 0 },
      ],
      [
        3,
        "tool.started",
        {
          tool_call_id: "synthetic-tool",
          tool_name: "write",
          state: "running",
        },
      ],
    ] as const) {
      const sequence = Number(parts[2]) + index;
      const cursor = `ev1:${parts[1]}:${sequence}`;
      source.dispatchEvent(
        new MessageEvent(kind, {
          lastEventId: cursor,
          data: JSON.stringify({
            schema_version: 1,
            event_id: `evt_abcdefgh${index}`,
            cursor,
            server_instance_id: parts[1],
            sequence,
            emitted_at: "2026-09-30T20:00:00Z",
            kind,
            resource: { agent_id: agent },
            ...(kind === "history.entry"
              ? { native_key: payload.entry_key }
              : {}),
            payload,
          }),
        }),
      );
    }
  });
  await openTurnWork(page);
  await expectNativeContent(page, "Synteettinen live-teksti", {});
  await expect(
    page.locator(".ah-live-tool-row").locator('[data-state="running"]'),
  ).toBeVisible();
  const tool = page.locator(".ah-live-tool-row .ah-tool-row");
  const toggle = tool.getByRole("button").first();
  if ((await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
  await expect(tool).toHaveAttribute("data-state", "running");
  await expect(tool.locator(".ah-disclosure-panel")).toBeVisible();
  await tool.evaluate((node) => {
    (window as unknown as { openTool: Element }).openTool = node;
    const panel = node.querySelector(".ah-disclosure-panel") as HTMLElement;
    (window as unknown as { openPanel: Element }).openPanel = panel;
    panel.style.height = "20px";
    panel.style.overflow = "auto";
    const spacer = document.createElement("div");
    spacer.style.height = "100px";
    panel.append(spacer);
    panel.scrollTop = 12;
  });
  await page.evaluate(() => {
    const source = (window as unknown as { testStream: EventSource })
      .testStream;
    const after =
      new URL(source.url, location.href).searchParams.get("after") ?? "";
    const parts = /^ev1:([0-9a-f-]{36}):(\d+)$/.exec(after);
    if (!parts) throw new Error("missing cursor");
    const cursor = `ev1:${parts[1]}:${Number(parts[2]) + 4}`;
    source.dispatchEvent(
      new MessageEvent("assistant.delta", {
        lastEventId: cursor,
        data: JSON.stringify({
          schema_version: 1,
          event_id: "evt_abcdefgh4",
          cursor,
          server_instance_id: parts[1],
          sequence: Number(parts[2]) + 4,
          emitted_at: "2026-09-30T20:00:01Z",
          kind: "assistant.delta",
          resource: {
            agent_id: new URL(location.href).searchParams.get("conversation"),
          },
          payload: { text: "Myöhempi lohko", content_index: 1 },
        }),
      }),
    );
  });
  await expectNativeContent(page, "Myöhempi lohko", {});
  expect(
    await tool.evaluate(
      (node) => node === (window as unknown as { openTool: Element }).openTool,
    ),
  ).toBe(true);
  expect(
    await tool.evaluate((node) => {
      const panel = node.querySelector(".ah-disclosure-panel") as HTMLElement;
      return (
        panel === (window as unknown as { openPanel: Element }).openPanel &&
        panel.scrollTop === 12
      );
    }),
  ).toBe(true);
  await expect(tool.getByRole("button").first()).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("@lab expired combined cursor waits for a newer snapshot without another send", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await startEmptyConversation(page, "aurinkokello");
  await expect(page.getByTestId("message-input")).toBeVisible();
  // Reload the durable conversation, not the workspace page.
  expect(new URL(page.url()).searchParams.get("conversation")).toMatch(/^pi:/);
  // Tear down the old EventSource before arming the interception. Otherwise an
  // old-page reconnect can consume one of the two forced 409s before return.
  const conversationURL = page.url();
  await page.goto("about:blank");
  let snapshots = 0;
  let streams = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/snapshot") snapshots++;
  });
  await page.route("**/api/v1/events?after=*", async (route) => {
    streams++;
    if (streams <= 2)
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: '{"code":"cursor_expired"}',
      });
    else await route.continue();
  });
  await page.goto(conversationURL);
  await expect.poll(() => streams).toBe(2); // initial connection and its 409 probe
  await expect.poll(() => snapshots).toBeGreaterThan(1);
  // This synthetic 409 does not advance the daemon cursor. Reopening from the
  // same stale snapshot would replay a known-expired cursor forever.
  expect(streams).toBe(2);
  await expect(page.getByTestId("message-input")).toBeVisible();
});

test("@lab combined stream reconciles a forced gap without reposting", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const editor = page.getByTestId("message-input");
  // Recovery is injected only after the native answer has settled. This case
  // does not need the deliberately slow Pi turn used by in-flight races.
  await editor.fill("stream-tarkistus");
  let sends = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/send")) sends++;
  });
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expectNativeContent(page, 'Selvä. Kysyit: "stream-tarkistus".', {
    timeout: 30000,
  });
  expect(sends).toBe(1);
  let snapshotReads = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/snapshot") snapshotReads++;
  });
  let injected = false;
  let streamReads = 0;
  await page.route("**/api/v1/events?after=*", async (route) => {
    streamReads++;
    if (injected) return route.continue();
    injected = true;
    const after =
      new URL(route.request().url()).searchParams.get("after") ?? "";
    const match = /^ev1:([0-9a-f-]{36}):(\d+)$/.exec(after);
    if (!match) throw new Error("missing snapshot cursor");
    // Deliberately far ahead: the daemon's own late events (a title, a read
    // position) must not reach this cursor, or reopening would be right.
    const sequence = Number(match[2]) + 1000;
    const cursor = `ev1:${match[1]}:${sequence}`;
    const frame = {
      schema_version: 1,
      event_id: "evt_abcdefgh12345",
      cursor,
      server_instance_id: match[1],
      sequence,
      emitted_at: "2026-09-30T20:00:00Z",
      kind: "assistant.delta",
      resource: {
        agent_id: new URL(page.url()).searchParams.get("conversation"),
      },
      payload: { text: "This frame must not appear", content_index: 0 },
    };
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: `id: ${cursor}\nevent: assistant.delta\ndata: ${JSON.stringify(frame)}\n\n`,
    });
  });
  await page.reload();
  await expect.poll(() => injected).toBe(true);
  await expect.poll(() => snapshotReads).toBeGreaterThan(1);
  // The injected gap is ahead of the native daemon. Until its snapshot moves
  // past that cursor, the router must not reopen from the stale position.
  expect(streamReads).toBe(1);
  await expectNativeContent(page, "This frame must not appear", {
    count: 0,
    visible: false,
  });
  await expectNativeContent(page, 'Selvä. Kysyit: "stream-tarkistus".', {});
  expect(sends).toBe(1);
});

test("@lab fresh replies and exhausted older history survive paging and recovery", async ({
  page,
}) => {
  test.setTimeout(90000);
  const older = page.getByTestId("older-history");
  const send = page.getByTestId("send");
  const expectIdleComposer = async () => {
    // The textarea is intentionally writable during a turn. Native answer text
    // can also arrive before agent_end/status reconciliation: neither proves
    // that the next message will be a new turn rather than a queued follow-up.
    await expect(send).toHaveAttribute("data-mode", "send", {
      timeout: 30000,
    });
    await expect(send).not.toHaveAttribute("aria-busy", "true", {
      timeout: 30000,
    });
  };
  const isWindowRead = (response: Response) => {
    const url = new URL(response.url());
    return (
      url.pathname.endsWith("/history") && url.searchParams.has("messages")
    );
  };
  const isTail = (response: Response) =>
    isWindowRead(response) &&
    !new URL(response.url()).searchParams.has("before");
  const isUnconditionalTail = (response: Response) =>
    isTail(response) &&
    !new URL(response.url()).searchParams.has("if_revision");
  const pages = new Map<string | null, HistoryPage>();
  const readPage = (response: Response): HistoryPage => {
    expect(response.status()).toBe(200);
    const before = new URL(response.url()).searchParams.get("before");
    const body = pages.get(before);
    pages.delete(before);
    if (!body) throw new Error("Missing observed history page");
    expect(body.boundary_found).toBe(true);
    expect(body.entries.length).toBeGreaterThan(0);
    return body;
  };
  // Eight rounds fit one 100-message page; ask the real daemon for small pages
  // so the older-history boundary is still crossed several times.
  let observePages = false;
  let holdTail: (() => Promise<void>) | undefined;
  await page.route("**/api/v1/agents/*/history?*", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("messages")) {
      url.searchParams.set("messages", "4");
      if (!url.searchParams.has("before") && holdTail) {
        const hold = holdTail;
        holdTail = undefined;
        await hold();
      }
      if (observePages && !url.searchParams.has("if_revision")) {
        // Forward the real response unchanged. Record its body before
        // delivery instead of asking Chromium to retain a rewritten request.
        const upstream = await route.fetch({
          url: url.toString(),
          maxRedirects: 0,
        });
        if (upstream.ok())
          pages.set(url.searchParams.get("before"), await upstream.json());
        await route.fulfill({ response: upstream });
        return;
      }
    }
    await route.continue({ url: url.toString() });
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const editor = page.getByTestId("message-input");
  for (let i = 1; i <= 8; i++) {
    await test.step(`Send round ${i} from an idle composer`, async () => {
      await expectIdleComposer();
      await editor.fill(`Kierros ${i}`);
      await expect(send).toBeEnabled({ timeout: 30000 });
      await send.click();
    });
    await expectNativeContent(
      page.getByTestId("conversation-timeline"),
      `Kierros ${i}`,
      { exact: true, timeout: 20000 },
    );
    await expectNativeContent(page, `Selvä. Kysyit: "Kierros ${i}".`, {
      timeout: 30000,
    });
    await expectIdleComposer();
    // Every native entry is already in this live window, even after it grows
    // past a tail page. An absent cursor is a known exhausted boundary.
    await expect(older).toHaveCount(0);
    if (i === 1) {
      await page.reload();
      await expectIdleComposer();
      await expect(older).toHaveCount(0);
    }
  }
  await expectNativeContent(
    page.getByTestId("conversation-timeline"),
    "Kierros 8",
    { exact: true },
  );
  // A cold reload reads only the tail: older native entries genuinely exist.
  observePages = true;
  const [tail] = await Promise.all([
    page.waitForResponse(isUnconditionalTail).then(readPage),
    page.reload(),
  ]);
  let current = tail;
  expect(current.older_complete).toBe(false);
  const timeline = page.getByTestId("conversation-timeline");
  const prompts = timeline.getByText(/^Kierros \d+$/);
  let loadedPrompts: string[] = [];
  const expectPageRendered = async (entries: HistoryPage["entries"]) => {
    const newPrompts = entries
      .filter((e) => e.kind === "user")
      .map((e) => e.content.text);
    expect(newPrompts.length).toBeGreaterThan(0);
    loadedPrompts = [...newPrompts, ...loadedPrompts];
    await expect(prompts).toHaveText(loadedPrompts);
  };
  await expectPageRendered(current.entries);
  await expect(older).toBeVisible();

  // An older-page press must not get lost behind a concurrent tail refresh.
  // Hold a real recheck in flight across the first press, then release it.
  await pressHeaderRow(page, "details");
  let releaseTail!: () => void;
  const tailHeld = new Promise<void>((resolve) => {
    releaseTail = resolve;
  });
  const tailStarted = new Promise<void>((resolve) => {
    holdTail = () => {
      resolve();
      return tailHeld;
    };
  });
  await page.getByTestId("details-recheck").click();
  await tailStarted;
  await pressHeaderRow(page, "details");

  for (let i = 0; i < 8 && !current.older_complete; i++) {
    const cursor = current.next_before;
    expect(cursor).toBe(current.entries[0].entry_key);
    const [response] = await Promise.all([
      page.waitForResponse(
        (res) =>
          isWindowRead(res) && new URL(res.url()).searchParams.has("before"),
        { timeout: 5000 },
      ),
      older.click().finally(releaseTail),
    ]);
    expect(new URL(response.url()).searchParams.get("before")).toBe(cursor);
    current = readPage(response);
    expect(current.entries.at(-1)?.entry_key).toBe(cursor);
    expect(current.next_before).not.toBe(cursor);
    // Native page boundaries can split a turn. Require the actual prompts in
    // order, not growth in the count of projected assistant turn containers.
    await expectPageRendered(current.entries.slice(0, -1));
  }
  expect(current.older_complete).toBe(true);
  expect(current.next_before).toBeUndefined();
  await expect(older).toHaveCount(0);
  await expect(prompts).toHaveText(
    Array.from({ length: 8 }, (_, i) => `Kierros ${i + 1}`),
  );
  for (let i = 1; i <= 8; i++) {
    await expectNativeContent(timeline, `Selvä. Kysyit: "Kierros ${i}".`, {
      count: 1,
      visible: false,
    });
  }
  await pressHeaderRow(page, "details");
  const refreshed = page.waitForResponse(isTail);
  const recheck = page.getByTestId("details-recheck");
  await recheck.click();
  expect([200, 304]).toContain((await refreshed).status());
  await expect(recheck).not.toHaveAttribute("data-pending");
  await expect(older).toHaveCount(0);
  await expectIdleComposer();
  await editor.fill("Kierros 9");
  await expect(send).toBeEnabled({ timeout: 30000 });
  await send.click();
  await expectNativeContent(page, 'Selvä. Kysyit: "Kierros 9".', {
    timeout: 30000,
  });
  await expectIdleComposer();
  await expect(older).toHaveCount(0);
  // A new daemon incarnation forces snapshot reseeding and history reconnect.
  const reconnected = page.waitForResponse(isUnconditionalTail).then(readPage);
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await reconnected;
  // Without its Pi the conversation stays writable; nothing restarts Pi yet.
  await expect(editor).toBeEnabled({ timeout: 20000 });
  await expect(page.getByTestId("continue-conversation")).toHaveCount(0);
  await expectNativeContent(
    page.getByTestId("conversation-timeline"),
    "Kierros 1",
    { exact: true, count: 1, visible: false },
  );
  await expect(older).toHaveCount(0);
});

test("@lab fake-Pi crash leaves the turn readable and the next send starts Pi again", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const editor = page.getByTestId("message-input");
  await editor.fill("kaadu nyt");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expectNativeContent(
    page.getByTestId("conversation-timeline"),
    "kaadu nyt",
    { exact: true, timeout: 20000 },
  );
  // The crashed turn's outcome stays uncertain and is never resent, but the
  // conversation is not read-only: there is no explicit continuation.
  await expect(editor).toBeEnabled({ timeout: 20000 });
  await expect(page.getByTestId("continue-conversation")).toHaveCount(0);
  // The optimistic bubble does not prove that native Pi wrote the prompt
  // and crashed. Cross that boundary before throwing the current view away.
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("Missing native conversation identity");
  await expect
    .poll(async () => {
      const status = await (
        await page.request.get(`/api/v1/conversations/${id.slice(3)}/status`)
      ).json();
      return status.state === "stopped" && status.native_history === "present";
    })
    .toBe(true);
  await page.reload();
  await expect(page.getByTestId("workspace-title")).toHaveText("kaadu nyt");
  await expect(editor).toBeEnabled();
  await editor.fill("jatketaan");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expectNativeContent(page, 'Selvä. Kysyit: "jatketaan".', {
    timeout: 30000,
  });
});

test("@lab slow turn explains work and stops in one calm step", async ({
  page,
}) => {
  expect(
    (await page.request.get("/fixture/scenario?value=pi-visual-hold")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page.getByTestId("message-input").fill("katso työtila");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  // The visual-hold scenario stops native Pi at tool start until the fixture
  // releases it or Pi is aborted. Inspect the intermediate reply while the
  // turn is live.
  const intermediate = page
    .getByTestId("message")
    .and(page.locator('[data-interim="true"]'))
    .last();
  await expect(intermediate).toBeVisible({ timeout: 20000 });
  // Once its message is saved, the text before the tool is an interim reply:
  // its own card, shown once, while the next stage runs.
  await expect(intermediate).toHaveAttribute("data-interim", "true", {
    timeout: 20000,
  });
  await expectNativeContent(page, "Katson ensin, mitä työtilassa on.", {
    exact: true,
    count: 1,
    visible: false,
  });
  // Normal work is explained once, in the live turn's quiet header.
  const progress = page.getByTestId("agent-turn").last().getByRole("status");
  await expect(progress).toBeVisible({
    timeout: 20000,
  });
  await expect(progress).toBeVisible({ timeout: 20000 });
  const stopOffset = await page
    .getByTestId("composer-stop")
    .and(page.locator('[data-stop-target="agent"]'))
    .evaluate((button) => {
      const outer = button.getBoundingClientRect();
      const square = button.querySelector("rect")?.getBoundingClientRect();
      if (!square) throw new Error("Missing Stop square");
      return {
        dx: Math.abs(
          (outer.left + outer.right) / 2 - (square.left + square.right) / 2,
        ),
        dy: Math.abs(
          (outer.top + outer.bottom) / 2 - (square.top + square.bottom) / 2,
        ),
      };
    });
  expect(stopOffset.dx).toBeLessThanOrEqual(0.5);
  expect(stopOffset.dy).toBeLessThanOrEqual(0.5);
  const stop = page
    .getByTestId("composer-stop")
    .and(page.locator('[data-stop-target="agent"]'));
  // Palkki: Stop sits beside Ohjaa, left of Sanele and Send, 28 px on the
  // desktop (proto-composer-actions round 2).
  await expect(stop).toHaveCSS("width", "28px");
  // Stop must be findable at a glance (pilot.231: a bare glyph went unseen):
  // its own surface meets WCAG 1.4.11 non-text contrast against the page.
  const stopContrast = await stop.evaluate((button) => {
    const rgb = (value: string) =>
      (value.match(/[\d.]+/g) ?? []).map(Number) as number[];
    const behind = (element: Element | null): number[] => {
      for (let e = element; e; e = e.parentElement) {
        const c = rgb(getComputedStyle(e).backgroundColor);
        if (c.length === 3 || c[3] === 1) return c;
      }
      return [255, 255, 255];
    };
    const own = rgb(getComputedStyle(button).backgroundColor);
    if (own.length === 4 && own[3] < 1) return 1;
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const [a, b] = [lum(own), lum(behind(button.parentElement))];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(stopContrast).toBeGreaterThanOrEqual(3);
  await expect(page.getByTestId("composer-mode")).toHaveCSS("height", "28px");
  // Stop during a running tool, with a queued message and an unsent draft.
  // Pi keeps its queue over an abort, so Stop takes the queued text back into
  // the field. The whole stop is one step (Jari 24.10.): the turn ends, the
  // text is back, and nothing in between asks the person to check anything.
  const editor = page.getByTestId("message-input");
  await editor.fill("jonoon yksi");
  await editor.press("Alt+Enter");
  await expect(page.getByTestId("composer-queue")).toBeVisible();
  await editor.fill("kesken");
  await recordStopStates(page);
  const pressed = Date.now();
  await stop.click();
  await expect(stop).toHaveCount(0);
  await expect(
    page.getByTestId("send").and(page.locator('[data-mode="send"]')),
  ).toBeVisible();
  test.info().annotations.push({
    type: "stop-to-idle",
    description: `${Date.now() - pressed} ms`,
  });
  await expect(editor).toHaveValue("kesken\n\njonoon yksi");
  // Late status reads must not bring a warning back either.
  await page.waitForTimeout(1500);
  const samples = await stopStates(page);
  expect(samples.filter((s) => s.banner || s.recheck || s.uncertain)).toEqual(
    [],
  );
  // The restored text is never shown both in the queue and in the field.
  expect(
    samples.filter((s) => s.queue && s.draft.includes("jonoon yksi")),
  ).toEqual([]);
  // One layout change: the queue leaves as its text enters the field.
  expect(new Set(samples.map((s) => s.height)).size).toBeLessThanOrEqual(2);
  await expect(page.getByTestId("working-uncertain")).toHaveCount(0);
  // The stopped turn says it was stopped (Jari 24.10.).
  await expect(
    page.getByTestId("agent-turn").last().getByTestId("turn-stopped"),
  ).toBeVisible();
  await expectNativeContent(page, "jonoon yksi", {
    exact: true,
    count: 0,
    visible: false,
  });
});

// Resolve native conversation identity from the host, not translated link copy.
async function nativeConversationLink(
  page: import("@playwright/test").Page,
  scope: import("@playwright/test").Page | import("@playwright/test").Locator,
  title: string | RegExp,
) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const agent = snapshot.agents.find((entry: { title: { display: string } }) =>
    typeof title === "string"
      ? entry.title.display.includes(title)
      : title.test(entry.title.display),
  );
  if (!agent) throw new Error("Missing native conversation identity");
  return scope
    .getByTestId(/^(agent-link|home-conversation-.*)$/)
    .and(
      page.locator(
        `a[href*="conversation=${encodeURIComponent(agent.agent_id)}"], a[href*="conversation=${agent.agent_id}"], a[href="/agents/${agent.agent_id}"]`,
      ),
    );
}

// Native content is asserted independently of translated controls. This helper
// only reads rendered content; it never finds an element for an interaction.
async function expectNativeContent(
  scope: import("@playwright/test").Page | import("@playwright/test").Locator,
  expected: string | RegExp,
  options: {
    count?: number;
    visible?: boolean;
    exact?: boolean;
    timeout?: number;
  } = {},
) {
  const { count, visible = true, exact = false, timeout } = options;
  const read = () =>
    scope.locator("*").evaluateAll(
      (nodes, args) => {
        const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
        const matches = (node: Element) => {
          if (["SCRIPT", "STYLE", "HEAD"].includes(node.tagName)) return false;
          const text = normalize(node.textContent ?? "");
          return args.regex
            ? new RegExp(args.regex, args.flags).test(text)
            : args.exact
              ? text === normalize(args.text)
              : text.includes(normalize(args.text));
        };
        return nodes.filter(
          (node) =>
            matches(node) &&
            ![...node.children].some(matches) &&
            (!args.visible ||
              (node.getClientRects().length > 0 &&
                getComputedStyle(node).visibility !== "hidden")),
        ).length;
      },
      {
        text: typeof expected === "string" ? expected : "",
        regex: expected instanceof RegExp ? expected.source : "",
        flags: expected instanceof RegExp ? expected.flags : "",
        exact,
        visible,
      },
    );
  if (count === undefined)
    await expect.poll(read, { timeout }).toBeGreaterThan(0);
  else await expect.poll(read, { timeout }).toBe(count);
}
