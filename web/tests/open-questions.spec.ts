import { hostOrigin } from "../test-ports.mjs";
import { openHeaderPanel, pressHeaderRow } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";

const notice = (page: Page) => page.getByTestId("open-questions-notice");
const panel = (page: Page) => page.getByTestId("open-questions-panel");

async function open(page: Page, explainLanguage?: "fi" | "en-US") {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  if (explainLanguage) {
    const session = await (await page.request.get("/auth/session")).json();
    for (const data of [
      { language: explainLanguage },
      { experimental: { "explain-mode": true } },
    ]) {
      const saved = await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data,
      });
      expect(saved.ok()).toBe(true);
    }
  }
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  );
  await page.goto(`/workspaces/${workspace.workspace_id}`);
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
}

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const phone = viewport.width === 390;
  test(`open questions use the last-opened panel and close one at a time (${phone ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await open(page);
    await expect(notice(page)).toHaveCount(0);
    await send(page, "Fixture: open two questions");
    // The host really projected native records into the snapshot.
    await expect(notice(page)).toContainText(/2 (avointa|open)/);
    await expect(notice(page)).not.toContainText("Which day");
    await expect(notice(page)).not.toHaveAttribute("data-blocking", "true");

    const id = new URL(page.url()).searchParams.get("conversation") ?? "";
    const offers = await page.request.get(
      `/fixture/files?target=${encodeURIComponent(id)}&set=types`,
    );
    expect(offers.ok()).toBe(true);
    // Open with both conversation-level rows already in the host's records.
    await page.reload();
    const assets = page.getByTestId("assets-chip");
    await expect(assets).toBeVisible();
    await expect(notice(page)).toBeVisible();
    const chooser = page.waitForEvent("filechooser");
    await page.getByTestId("attach-file").click();
    await (await chooser).setFiles({
      name: "draft.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A synthetic draft attachment"),
    });
    const chips = page.locator(".ah-composer").getByTestId("attachment-chips");
    const field = page.getByTestId("message-input");
    const rows = [assets, notice(page), chips, field];
    for (const row of rows) await expect(row).toBeVisible();
    await expect
      .poll(
        async () => {
          const boxes = await Promise.all(rows.map((row) => row.boundingBox()));
          return boxes.slice(1).map((below, index) => {
            const above = boxes[index];
            return !!above && !!below && above.y + above.height <= below.y;
          });
        },
        { message: "asset counters → questions → attachments → message field" },
      )
      .toEqual([true, true, true]);
    await chips.getByTestId("attachment-remove").click();
    await expect(chips).toHaveCount(0);

    await openHeaderPanel(page, "toggle-editor");
    await expect(page.getByTestId("editor-header")).toBeVisible();
    if (phone) await page.getByTestId("slot-conversation").click();
    await notice(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toContainText("Tuesday");
    await expect(panel(page)).toContainText("What budget should we use?");
    await expect(panel(page).getByRole("tab")).toHaveCount(0);
    await expect(notice(page)).toHaveAttribute("aria-pressed", "true");
    if (phone) await expect(page.getByTestId("message-input")).toBeHidden();
    await page.getByTestId("slot-back").click();
    await expect(page.getByTestId("editor-header")).toBeVisible();
    await expect(panel(page)).toBeHidden();
    if (phone) await page.getByTestId("slot-conversation").click();

    await notice(page).click();
    await panel(page).getByTestId("open-question-reply").first().click();
    await expect(page.getByTestId("message-input")).toBeFocused();
    await expect(page.getByTestId("composer-quote")).toContainText(
      "Which day should we meet?",
    );
    await send(page, "Tuesday works.");
    await expect(notice(page)).toContainText(/1 (avoin|open)/);
    if (phone) await notice(page).click();
    await expect(panel(page)).not.toContainText("Which day should we meet?");
    await panel(page).getByTestId("open-question-reply").click();
    await send(page, "Use the smaller budget.");
    await expect(notice(page)).toHaveCount(0);
  });
}

for (const language of ["fi", "en-US"] as const) {
  for (const width of [1440, 390]) {
    test(`Explain maps the notice and safe navigation in ${language} at ${width}px`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, language);
      await send(page, "Fixture: open two questions");
      await pressHeaderRow(page, "explain");
      const card = page.getByTestId("explain-card");
      await notice(page).hover();
      await expect(card).toHaveAttribute("data-card", "P21");
      await expect(page.getByTestId("explain-state-card")).toHaveCount(0);
      await expect(card).toContainText(
        language === "fi" ? "Avoimet kysymykset" : "Open questions",
      );
      await expect(card).toBeInViewport();
      await page.screenshot({
        path: info.outputPath(`notice-${language}-${width}.png`),
      });
      await notice(page).press("Enter");
      const reply = panel(page).getByTestId("open-question-reply").first();
      await reply.hover();
      await expect(card).toHaveAttribute("data-card", "P23");
      await expect(card).toBeInViewport();
      await page.screenshot({
        path: info.outputPath(`panel-${language}-${width}.png`),
      });
      await panel(page).getByTestId("close-view").press("Enter");
      await expect(panel(page)).toBeHidden();
    });
  }
}

test("only a worker ask escalated to the person belongs in the notice", async ({
  page,
}) => {
  await open(page);
  await send(page, "Start comparing the alternatives.");
  const parent = new URL(page.url()).searchParams
    .get("conversation")
    ?.replace(/^pi:/, "");
  expect(parent).toMatch(/^[a-f0-9-]{36}$/);
  const worker = `/fixture/taskfleet?parent=${parent}&workspace=ordinary-dir&harness=claude&status=running&history=ready`;
  expect((await page.request.get(`${worker}&ask=open`)).status()).toBe(204);
  await expect(page.getByTestId("background-spinoffs")).toHaveAttribute(
    "data-count",
    "1",
  );
  await expect(notice(page)).toHaveCount(0);
  expect((await page.request.get(`${worker}&ask=escalated`)).status()).toBe(
    204,
  );
  await expect(notice(page)).toContainText(/1 (avoin|open)/);
  await notice(page).click();
  await expect(panel(page)).toContainText("Pudotetaanko v1-rajapinta?");
  await panel(page).getByTestId("open-question-jump").click();
  await expect(page.getByTestId("worker-parent-ask")).toBeVisible();
  await expect(panel(page)).toBeHidden();
});

test("a blocking Pi question is named and opens the existing response control", async ({
  page,
}) => {
  let pending = true;
  const question = "Which branch should Pi keep?";
  await page.route("**/api/v1/conversations/*/status", async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const json = await response.json();
    json.pending_question = pending
      ? {
          request_id: "fixture-question",
          question_kind: "confirm",
          prompt: question,
          choices: [],
        }
      : null;
    await route.fulfill({ response, json });
  });
  await page.route("**/api/v1/conversations/*/question", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      request_id: "fixture-question",
      action: "answer",
    });
    pending = false;
    await route.fulfill({
      json: {
        schema_version: 1,
        request_id: "fixture-question",
        state: "uncertain",
      },
    });
  });
  await open(page);
  await expect(notice(page)).toContainText(question);
  await expect(notice(page)).toHaveAttribute("data-blocking", "true");
  await notice(page).click();
  await expect(panel(page)).toContainText(question);
  await panel(page).getByTestId("open-question-jump").click();
  await expect(panel(page)).toBeHidden();
  await expect(page.getByTestId("agent-question")).toBeVisible();
  await page.getByTestId("agent-question").getByRole("button").first().click();
  await expect(notice(page)).toHaveCount(0);
});
