import type { Page, Route } from "@playwright/test";
import type { HistoryPage } from "../src/app/history";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

// proto-ai-sign-in-expired, R1: Claude refuses the stored sign-in. The
// failed turn is a short row, the warning sits above the field, the message
// waits in the field, and once the person signs in in the window over the
// conversation every waiting message goes, the edited one as edited and the
// one in another Claude conversation although it is not open.

async function signIn(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
}
async function newConversation(page: Page) {
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  return page.url();
}
const send = (page: Page) =>
  page.getByTestId("send").and(page.locator('[data-mode="send"]')).click();

const claudeShortLink =
  "https://claude.ai/oauth/authorize?synthetic_Short-Link_Token_0123456789abcdef";

/** Claude's own sign-in, as the daemon's claude-login route answers it; the
 * code's confirmation is the sign-in, which ends the fixture's refusal. */
async function claudeLogin(page: Page) {
  let state = "completed";
  const attempt = "20261106T120000.000000001";
  await page.route("**/api/v1/pi/claude-login", async (route: Route) => {
    const method = route.request().method();
    if (method === "POST") state = "code";
    if (method === "PUT") {
      await page.request.get("/fixture/ai-refused?value=off");
      state = "completed";
    }
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        schema_version: 1,
        state,
        attempt_id: attempt,
        ...(state === "code"
          ? {
              verification_uri: claudeShortLink,
            }
          : {}),
      }),
    });
  });
}

test("@ai-sign-in an expired Claude sign-in is repaired in the window and the waiting messages go", async ({
  page,
}) => {
  await signIn(page);
  await page.request.get("/fixture/ai-refused?value=claude");

  // The other Claude conversation fails first; a send while refused waits.
  const other = await newConversation(page);
  await page.getByTestId("message-input").fill("Korjaa kesäajan testit.");
  await send(page);
  // Wait for the saved refusal, not just the early live refusal. The edit
  // below replaces the returned draft after the native turn is known.
  await expect(
    page.getByTestId("agent-turn").last().getByTestId("turn-short"),
  ).toHaveText("Claude-kirjautuminen on vanhentunut. Viestiäsi ei käsitelty.");
  await expect(page.getByTestId("ai-sign-in-warning")).toHaveAttribute(
    "data-state",
    "claude-bridge",
  );
  await expect(page.getByTestId("message-input")).toHaveValue(
    "Korjaa kesäajan testit.",
  );
  await page.getByTestId("message-input").fill("Aja myös kaikki testit.");
  await send(page);
  await expect(page.getByTestId("message-input")).toHaveValue(
    "Aja myös kaikki testit.",
  );
  await expect(page.getByTestId("composer-waiting")).toContainText(
    "Odottaa kentässä",
  );

  // The conversation where the person signs in.
  const here = await newConversation(page);
  await page.getByTestId("message-input").fill("Kirjaa tunnit.");
  await send(page);
  const turn = page.getByTestId("agent-turn").last();
  await expect(turn.getByTestId("turn-short")).toHaveText(
    "Claude-kirjautuminen on vanhentunut. Viestiäsi ei käsitelty.",
  );
  await expect(page.locator("main")).not.toContainText("OAuth session");
  const warning = page.getByTestId("ai-sign-in-warning");
  await expect(warning).toHaveAttribute("data-service-status", "waiting");
  await expect(warning).toContainText("Odottaa sinua");
  await expect(warning).toContainText("Claude-kirjautuminen on vanhentunut");
  const rowBox = await warning.boundingBox();
  const buttonBox = await warning.getByTestId("ai-sign-in-fix").boundingBox();
  if (!rowBox || !buttonBox) throw new Error("Missing sign-in action geometry");
  expect(buttonBox.x + buttonBox.width).toBeCloseTo(rowBox.x + rowBox.width, 0);
  await expect(page.getByTestId("message-input")).toHaveValue("Kirjaa tunnit.");
  await expect(page.getByTestId("composer-waiting")).toContainText(
    "lähtee itse heti, kun olet kirjautunut",
  );
  await page.getByTestId("message-input").fill("Kirjaa tunnit. Kiitos!");
  await expect(page.getByTestId("composer-waiting")).toContainText("Muokattu");

  await claudeLogin(page);

  await warning.getByTestId("ai-sign-in-fix").click();
  const window = page.getByTestId("sign-in-window");
  await expect(window).toHaveAttribute("data-state", "claude-bridge");
  const waiting = window.getByTestId("window-waiting").locator("li");
  await expect(waiting).toHaveCount(2);
  await expect(window.getByTestId("window-waiting")).toContainText("muokattu");
  await expect(window.getByTestId("claude-sign-in-link")).toHaveAttribute(
    "href",
    claudeShortLink,
  );
  await window.getByTestId("claude-code-input").fill("synthetic-code#state");
  // Until a status read after the resend is answered, the status held
  // still reports the refusal; under load history can show the resent
  // message first. Held so, that message must not come back into the field.
  let historyShowsResend!: () => void;
  const resendInHistory = new Promise<void>((resolve) => {
    historyShowsResend = resolve;
  });
  page.on("response", async (response) => {
    if (!/\/api\/v1\/agents\/[^/]+\/history\b/.test(response.url())) return;
    const body = await response.text().catch(() => "");
    if (body.includes('"Kirjaa tunnit. Kiitos!"')) historyShowsResend();
  });
  let resentStatusPath: string | undefined;
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      request.method() === "POST" &&
      /^\/api\/v1\/conversations\/[^/]+\/send$/.test(path) &&
      request.postDataJSON()?.message === "Kirjaa tunnit. Kiitos!"
    )
      resentStatusPath = path.replace(/\/send$/, "/status");
  });
  await page.route("**/api/v1/conversations/*/status*", async (route) => {
    // Let reads that enable the resend through, and don't hold the other
    // conversation's status. Classify the read before awaiting its response.
    if (new URL(route.request().url()).pathname !== resentStatusPath) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    await resendInHistory;
    await route.fulfill({ response });
  });
  await window.getByTestId("claude-code-confirm").click();
  await expect(window).toHaveCount(0);

  // The edited message went here, as it was.
  await expect(page.getByTestId("ai-sign-in-ok")).toContainText(
    "Claude-tilaus kirjautunut. Viestisi lähti.",
  );
  await expect(page.getByTestId("ai-sign-in-warning")).toHaveCount(0);
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect(page.locator("main")).toContainText(
    'Kysyit: "Kirjaa tunnit. Kiitos!"',
  );
  expect(page.url()).toBe(here);

  // The other conversation's edited message reaches native history before
  // we revisit it. The original words appear only in the initial attempt.
  const otherId = new URL(other).searchParams.get("conversation");
  await expect
    .poll(async () => {
      const response = await page.request.get(
        `/api/v1/agents/${otherId}/history`,
      );
      expect(response.ok()).toBe(true);
      const history: HistoryPage = await response.json();
      return history.entries
        .filter((entry) => entry.kind === "user")
        .map((entry) => entry.content.text);
    })
    .toEqual(["Korjaa kesäajan testit.", "Aja myös kaikki testit."]);
  await page.goto(other);
  await expect(page.locator("main")).toContainText(
    'Kysyit: "Aja myös kaikki testit."',
  );
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect(page.getByTestId("ai-sign-in-warning")).toHaveCount(0);
  await expect(
    page.getByTestId("ai-sign-in-ok").filter({ hasText: "ChatGPT-tilaus" }),
  ).toHaveCount(0);
});

test("@ai-sign-in Settings does not call a refused Claude sign-in signed in", async ({
  page,
}) => {
  await signIn(page);
  await page.request.get("/fixture/ai-refused?value=claude");
  await newConversation(page);
  await page.getByTestId("message-input").fill("Kirjaa tunnit.");
  await send(page);
  await expect(page.getByTestId("ai-sign-in-warning")).toBeVisible();
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ schema_version: 1, state: "completed" }),
    }),
  );
  await page.goto("/settings/ai");
  const row = page.getByTestId("claude-sign-in");
  const refusal = row.getByTestId("claude-refused");
  await expect(refusal).toHaveAttribute("data-service-status", "waiting");
  await expect(refusal).toContainText(
    "Claude hylkäsi tallennetun kirjautumisen",
  );
  await expect(refusal.getByTestId("claude-sign-in-start")).toBeEnabled();
  // The bell says it too, with the same repair. Settings carries it while
  // the app rail gives Settings its room.
  await page.locator('[data-testid="status-bell"]:visible').click();
  const bellRow = page
    .getByTestId("status-item")
    .filter({ has: page.getByTestId("status-ai-fix") });
  await expect(bellRow.locator("[data-service-status]")).toHaveAttribute(
    "data-service-status",
    "waiting",
  );
  await bellRow.getByTestId("status-ai-fix").click();
  await expect(page.getByTestId("sign-in-window")).toHaveAttribute(
    "data-state",
    "claude-bridge",
  );
});
