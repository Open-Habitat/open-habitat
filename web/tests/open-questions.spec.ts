import { workerHostPort } from "../test-ports.mjs";
import { openHeaderPanel, pressHeaderRow } from "./conversation-view";
import { createHostTest, expect, type Page } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));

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
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
}

// The synthetic Pi opens its questions before its opening turn finishes.
// A visible question is not proof that the next message will start a turn.
async function openQuestionsAndSettle(page: Page, prompt: string) {
  await send(page, prompt);
  await expect(page.locator(".ah-turn-reply").last()).toContainText(prompt);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
}

test.use({
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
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

for (const width of [1440, 390]) {
  test(`question page links only to its own outputs and takes an answer (${width}px)`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, width === 390 ? "fi" : "en-US");
    const conversation = () =>
      new URL(page.url()).searchParams.get("conversation") ?? "";
    const offerFile = async () => {
      const answer = await page.request.get(
        `/fixture/files?target=${encodeURIComponent(conversation())}&set=single`,
      );
      expect(answer.ok()).toBe(true);
      return (await answer.json()).offer_ids[0];
    };
    const other = await offerFile();
    await page.goto(new URL(page.url()).pathname);
    await startEmptyConversation(page);
    await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
    const file = await offerFile();
    const viewResponse = await page.request.get(
      `/fixture/view?target=${encodeURIComponent(conversation())}`,
    );
    expect(viewResponse.ok()).toBe(true);
    const view = (await viewResponse.json()).view_id;
    await send(page, `Fixture: ask about backups ${view} ${file} ${other}`);
    await notice(page).click();
    await page.reload();
    const detail = panel(page).getByTestId("open-question-details");
    const questionPage = panel(page).getByTestId("open-question-page");
    const outputs = panel(page).getByTestId("open-question-offer");
    const unavailable = panel(page).getByTestId("open-question-offer-status");
    const missing = /missing or has been removed|puuttuu tai se on poistettu/;
    await expect(outputs).toHaveCount(2);
    await expect(unavailable).toHaveText(missing);
    await expect(
      panel(page).getByTestId("open-question-web-link"),
    ).toHaveAttribute("href", "https://example.com/backups");
    await detail.click();
    const heading = questionPage.getByRole("heading", { level: 2 });
    await expect(heading).toBeFocused();
    await expect(heading).toHaveText(/backups\?\s+- weekly-a\s+- weekly-b/);
    await expect(heading).toHaveCSS("white-space", "pre-wrap");
    await expect(
      questionPage.locator("strong").filter({ hasText: "two archives" }),
    ).toBeVisible();
    await questionPage.getByTestId("open-question-prepared").click();
    await expect(questionPage).toContainText("Copies of the sample catalog.");
    await expect(
      questionPage.getByTestId("open-question-choice").first(),
    ).toHaveAttribute("data-recommended", "true");
    await page.screenshot({
      path: info.outputPath(`question-page-${width}.png`),
    });
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await pressHeaderRow(page, "explain");
    if (width === 390) {
      await notice(page).press("Enter");
      await detail.press("Enter");
    }
    await questionPage.getByTestId("open-question-choice").first().hover();
    await expect(page.getByTestId("explain-card")).toHaveAttribute(
      "data-card",
      "P27",
    );
    await expect(page.getByTestId("explain-card")).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`answer-explain-${width}.png`),
    });
    await questionPage
      .getByTestId("open-question-choice")
      .first()
      .press("Enter");
    await expect(questionPage).toBeVisible();
    await page.getByTestId("explain-stop").click();
    const [fileTab] = await Promise.all([
      page.context().waitForEvent("page"),
      questionPage.getByTestId("open-question-offer-tab").last().click(),
    ]);
    await expect(fileTab).toHaveURL(new RegExp(`/offer\\?id=${file}`));
    await fileTab.close();
    await questionPage.getByTestId("open-question-own").click();
    await questionPage
      .getByTestId("open-question-answer-input")
      .fill("Keep this draft for later.");
    await outputs.first().click();
    await expect(
      page.frameLocator('[data-testid="view-frame"]').locator("body"),
    ).toHaveAttribute("data-script", "yes");
    await page.getByTestId("slot-back").click();
    await expect(outputs).toHaveCount(2);
    await detail.click();
    await expect(
      questionPage.getByTestId("open-question-answer-input"),
    ).toHaveValue("Keep this draft for later.");
    expect(
      (await page.request.get(`/fixture/files-remove?id=${file}`)).status(),
    ).toBe(204);
    await page.reload();
    await expect(outputs).toHaveCount(1);
    await expect(unavailable.filter({ hasText: missing })).toHaveCount(2);
    await detail.click();
    await questionPage.getByTestId("open-question-own").click();
    const field = questionPage.getByTestId("open-question-answer-input");
    await field.fill("Could we keep both?");
    await field.press("Enter");
    await expect(field).toHaveValue("Could we keep both?\n");
    await questionPage.getByTestId("open-question-send-answer").click();
    await expect(
      questionPage
        .getByRole("status")
        .filter({ hasText: /Did you mean|Oliko tämä/ }),
    ).toBeVisible();
    await expect(questionPage).toBeVisible();
    const answer =
      width === 390 ? "Keep both archives for now." : "Keep the backups";
    if (width === 390) {
      await field.fill(answer);
      await questionPage.getByTestId("open-question-send-answer").click();
    } else
      await questionPage.getByTestId("open-question-choice").first().click();
    await expect(questionPage).toHaveCount(0);
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await expect(notice(page)).toHaveCount(0);
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
  });
}

for (const width of [1440, 390]) {
  test(`Ketju queues, replies and leaves the decision open (${width}px)`, async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await open(page, width === 390 ? "fi" : "en-US");
    const url = page.url();
    await openQuestionsAndSettle(page, "Fixture: open backup clarification");
    await expect(notice(page)).toBeVisible();
    await page.request.get("/fixture/scenario?value=pi-visual-hold");
    await page.getByTestId("message-input").fill("Hold before replying");
    await page.getByTestId("send").click();
    await expect(page.getByTestId("composer-stop")).toBeVisible();
    const detail = (p: Page) => panel(p).getByTestId("open-question-details");
    const thread = (p: Page) => panel(p).getByTestId("open-question-thread");
    await notice(page).click();
    await detail(page).click();
    const questionPage = panel(page).getByTestId("open-question-page");
    const first = "What is in the backups?";
    await questionPage.getByTestId("open-question-ask").click();
    const input = questionPage.getByTestId("open-question-clarification-input");
    await input.fill(first);
    await expect(
      questionPage.getByTestId("open-question-send-clarification"),
    ).toBeEnabled();
    const queued = page.waitForResponse(
      (response) =>
        response.url().endsWith("/follow_up") &&
        response.request().method() === "POST",
      { timeout: 10000 },
    );
    await input.press("Enter");
    expect((await queued).ok()).toBe(true);
    await expect(thread(page)).toContainText(first);
    await expect(thread(page)).toContainText(/Queued|Jonossa/);
    await expect(
      questionPage.getByTestId("open-question-choice").last(),
    ).toHaveAttribute("data-recommended", "true");
    await page.screenshot({
      path: info.outputPath(`ketju-queued-${width}.png`),
    });

    const other = await page.context().newPage();
    await other.setViewportSize({ width, height: 900 });
    await other.goto(url);
    await notice(other).click();
    await detail(other).click();
    await expect(thread(other)).toContainText(/Queued|Jonossa/);
    await other.reload();
    await detail(other).click();
    await expect(thread(other)).toContainText(first);
    // Leave the second window at the composer while the reply comes in.
    if (width === 390) await other.getByTestId("slot-conversation").click();
    else await notice(other).click();
    await expect(other.getByTestId("composer-restore-queue")).toHaveCount(0);
    await page.request.get("/fixture/scenario?value=ready");
    const reply =
      "They contain two versions of the sample catalog. One has the only copy of the index.";
    await expect(thread(page)).toContainText(reply, { timeout: 15000 });
    await expect(
      notice(other).getByText(/Clarification received|Selvennys saapui/),
    ).toBeVisible();
    const timeline = other.getByTestId("conversation-timeline");
    await expect(timeline.getByText(reply, { exact: true })).toBeVisible();
    await expect(timeline.getByText(first, { exact: true })).toBeVisible();
    await expect(
      questionPage.getByTestId("open-question-recommendation-changed"),
    ).toContainText("Delete the backups");
    const choices = questionPage.getByTestId("open-question-choice");
    await expect(choices.first()).toHaveAttribute("data-recommended", "true");
    await expect(choices.last()).toContainText("Delete the backups");
    await page.screenshot({
      path: info.outputPath(`ketju-reply-${width}.png`),
    });
    await other.close();

    const second = "Can we move them to cold storage?";
    // No action or auto-send when disconnected; an existing page remains readable.
    await page.context().setOffline(true);
    const ask = questionPage.getByTestId("open-question-ask");
    if (await ask.isVisible()) await ask.click();
    await input.fill(second);
    await expect(
      questionPage.getByTestId("open-question-send-clarification"),
    ).toBeDisabled({ timeout: 15000 });
    await input.press("Enter");
    await expect(thread(page)).not.toContainText(second);
    await page.context().setOffline(false);
    await expect(
      questionPage.getByTestId("open-question-send-clarification"),
    ).toBeEnabled({ timeout: 20000 });
    await expect(thread(page)).not.toContainText(second);
    await questionPage.getByTestId("open-question-send-clarification").click();
    await expect(thread(page)).toContainText(
      "Cold storage keeps both versions",
    );
    await expect(thread(page).locator("details").first()).not.toHaveAttribute(
      "open",
      "",
    );
    await expect(ask).toBeVisible();
    await ask.click();
    await input.fill("Who made the archives?");
    await expect(
      questionPage.getByTestId("open-question-send-clarification"),
    ).toBeEnabled();
    await input.press("Enter");
    await expect(thread(page)).toContainText(
      /finished without replying|lopetti työnsä vastaamatta/,
    );
    await expect(ask).toBeVisible();
    await expect(choices.first()).toBeEnabled();
    // The test waits for the half-second safety window to pass by retrying the
    // same physical press until the question closes, never by issuing a POST.
    await expect(async () => {
      if (
        (await choices.first().isVisible()) &&
        (await choices.first().isEnabled())
      )
        await choices.first().click();
      await expect(questionPage).toHaveCount(0, { timeout: 750 });
    }).toPass({ timeout: 12000 });
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await expect(notice(page)).toHaveCount(0);
    await expect(
      page.getByText("Keep the backups", { exact: true }),
    ).toBeVisible();
  });
}

for (const width of [1440, 390]) {
  test(`Explain maps Ketju asking and sending (${width}px)`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, width === 390 ? "fi" : "en-US");
    await send(page, "Fixture: open backup clarification");
    await notice(page).click();
    const details = panel(page).getByTestId("open-question-details");
    await details.click();
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await pressHeaderRow(page, "explain");
    if (width === 390) {
      await notice(page).press("Enter");
      await details.press("Enter");
    }
    const ask = panel(page).getByTestId("open-question-ask");
    await ask.hover();
    const card = page.getByTestId("explain-card");
    await expect(card).toHaveAttribute("data-card", "P33");
    await ask.press("Enter");
    const input = panel(page).getByTestId("open-question-clarification-input");
    await input.hover();
    await expect(card).toHaveAttribute("data-card", "P34");
    await expect(card).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`ketju-explain-${width}.png`),
    });
  });
}

for (const width of [1440, 390]) {
  test(`busy answers are final on the page and follow the native queue (${width}px)`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, width === 390 ? "fi" : "en-US");
    const url = page.url();
    const session = await (await page.request.get("/auth/session")).json();
    const headers = {
      Origin: new URL(url).origin,
      "X-Agent-Host-CSRF": session.csrf,
    };
    await openQuestionsAndSettle(page, "Fixture: open two backup questions");
    await page.request.get("/fixture/scenario?value=pi-visual-hold");
    await page.getByTestId("message-input").fill("Hold before replying");
    await page.getByTestId("send").click();
    await expect(page.getByTestId("composer-stop")).toBeVisible();
    await notice(page).click();
    const details = (view: Page) =>
      panel(view).getByTestId("open-question-details");
    const questionPage = panel(page).getByTestId("open-question-page");
    const pending = (view: Page) =>
      panel(view).getByTestId("open-question-pending-answer");
    const choice = questionPage.getByTestId("open-question-choice").first();
    await details(page).first().click();
    await choice.click();
    await expect(pending(page)).toContainText("Keep the backups");
    await expect(pending(page)).toContainText(
      width === 390 ? "Jos muutat mielesi" : "If you change your mind",
    );
    await expect(choice).toBeDisabled();
    await expect(questionPage.getByTestId("open-question-own")).toHaveCount(0);
    await expect(
      questionPage.getByTestId("open-question-answer-input"),
    ).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`pending-answer-${width}.png`),
    });
    await questionPage.getByTestId("open-question-list-back").click();
    await details(page).last().click();
    await choice.click();
    await expect(pending(page)).toContainText("Check the backup");

    const other = await page.context().newPage();
    await other.setViewportSize({ width, height: 900 });
    await other.goto(url);
    await notice(other).click();
    await expect(pending(other)).toHaveCount(2);
    await expect(pending(other).first()).toContainText("Keep the backups");
    await expect(pending(other).last()).toContainText("Check the backup");
    // A stale tab can still post even though updated tabs disable the controls.
    const agentId = new URL(url).searchParams.get("conversation") ?? "";
    const snapshot = await (await other.request.get("/api/v1/snapshot")).json();
    const question = snapshot.agents.find(
      (agent: { agent_id: string }) => agent.agent_id === agentId,
    ).open_questions[0];
    const contradictory = await other.request.post(
      `/api/v1/conversations/${agentId.slice(3)}/follow_up`,
      {
        headers,
        data: {
          command_id: crypto.randomUUID(),
          message: "Delete the backups",
          reply_to: { entry_key: question.entry_key },
        },
      },
    );
    expect(contradictory.status()).toBe(409);
    expect(await contradictory.json()).toMatchObject({
      error: { code: "reply_target_gone" },
    });
    await other.reload();
    await expect(panel(other)).toBeVisible();
    await expect(pending(other)).toHaveCount(2);
    await other.close();

    // Clearing the ordinary queue returns the answers with their questions to
    // the composer and reopens the questions, since nothing is queued now.
    if (width === 390) await page.getByTestId("slot-conversation").click();
    const queueCard = page.getByTestId("composer-queue");
    await expect(queueCard).toContainText("May I delete the old backups?");
    await expect(queueCard).toContainText("Should I check the new backup?");
    await page.getByTestId("composer-restore-queue").click();
    const composer = page.getByTestId("message-input");
    await expect(composer).toHaveValue(
      "> May I delete the old backups?\n\nKeep the backups\n\n> Should I check the new backup?\n\nCheck the backup",
    );
    if (width === 390) await notice(page).click();
    // The phone may have returned to the list when changing slots.
    if (await questionPage.isVisible())
      await questionPage.getByTestId("open-question-list-back").click();
    await expect(pending(page)).toHaveCount(0);
    await expect(details(page)).toHaveCount(2);
    await details(page).first().click();
    await expect(choice).toBeEnabled();
    await expect(questionPage.getByTestId("open-question-own")).toBeVisible();
    await questionPage.getByTestId("open-question-list-back").click();
    expect((await page.request.get("/fixture/scenario?value=ready")).ok()).toBe(
      true,
    );
    await expect(details(page)).toHaveCount(2);

    if (width === 390) await page.getByTestId("slot-conversation").click();
    await page.request.get("/fixture/scenario?value=pi-visual-hold");
    await composer.fill("Hold again before replying");
    await page.getByTestId("send").click();
    await expect(page.getByTestId("composer-stop")).toBeVisible();
    if (width === 390) await notice(page).click();
    await details(page).last().click();
    await questionPage.getByTestId("open-question-own").click();
    const edited = "Verify the new backup this evening.";
    await questionPage.getByTestId("open-question-answer-input").fill(edited);
    await questionPage.getByTestId("open-question-send-answer").click();
    await expect(pending(page)).toContainText(edited);
    await questionPage.getByTestId("open-question-list-back").click();
    await details(page).first().click();
    await choice.click();
    await expect(pending(page)).toContainText("Keep the backups");
    expect((await page.request.get("/fixture/scenario?value=ready")).ok()).toBe(
      true,
    );
    await expect(questionPage).toHaveCount(0);
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await expect(notice(page)).toHaveCount(0);
    await expect(
      page.getByText("Verify the new backup this evening.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Keep the backups", { exact: true }),
    ).toBeVisible();
  });
}

test("@open-question-restore a restored answer can be sent again while the agent works", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const id = conversation.replace(/^pi:/, "");
  const questionKey = snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === conversation,
  ).open_questions[0].entry_key;
  const answer = "Keep the backups";
  const queued = async () => {
    const reply = await page.request.get(`/api/v1/conversations/${id}/status`);
    const status = await reply.json();
    return [
      ...(status.queue?.steering ?? []),
      ...(status.queue?.follow_up ?? []),
    ];
  };
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("Hold before answering");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const questionPage = panel(page).getByTestId("open-question-page");
  const pending = panel(page).getByTestId("open-question-pending-answer");
  const choice = questionPage.getByTestId("open-question-choice").first();
  await choice.click();
  await expect(pending).toContainText(answer);
  await expect.poll(queued, { timeout: 15000 }).toContain(answer);

  await page.getByTestId("composer-restore-queue").click();
  await expect(page.getByTestId("message-input")).toHaveValue(answer);
  await expect(page.getByTestId("composer-quote")).toContainText(
    "May I delete the old backups?",
  );
  await expect(pending).toHaveCount(0);
  await expect(choice).toBeEnabled();
  await expect(questionPage.getByTestId("open-question-own")).toBeVisible();

  await page.getByTestId("send").click();
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect.poll(queued, { timeout: 15000 }).toContain(answer);
  expect((await page.request.get("/fixture/scenario?value=ready")).ok()).toBe(
    true,
  );
  await expect
    .poll(
      async () => {
        const reply = await page.request.get(
          `/api/v1/agents/pi:${id}/history?limit=100&after=`,
        );
        const body = await reply.json();
        const matches = (
          body.entries as {
            kind: string;
            content?: { text?: string };
            reply_to?: { entry_key: string; excerpt: string };
          }[]
        ).filter(
          (entry) => entry.kind === "user" && entry.content?.text === answer,
        );
        return (
          matches.length === 1 &&
          matches[0]?.reply_to?.entry_key === questionKey &&
          !!matches[0]?.reply_to?.excerpt.includes(
            "May I delete the old backups?",
          )
        );
      },
      { timeout: 30000 },
    )
    .toBe(true);
});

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

test("an escalated worker question is shown in the conversation and disappears when it ends", async ({
  page,
}) => {
  await open(page);
  await send(page, "Start comparing the alternatives.");
  const parent = new URL(page.url()).searchParams
    .get("conversation")
    ?.replace(/^pi:/, "");
  expect(parent).toMatch(/^[a-f0-9-]{36}$/);
  const worker = `/fixture/taskfleet?parent=${parent}&workspace=ordinary-dir&harness=claude&status=running&history=ready&ask=escalated`;
  expect((await page.request.get(worker)).status()).toBe(204);
  const question = "Pudotetaanko v1-rajapinta?";
  const pill = page.getByTestId("background-spinoffs");
  await expect(pill).toHaveAttribute("data-count", "1");
  await expect(notice(page)).toContainText(/1 (avoin|open)/, {
    timeout: 10000,
  });
  await notice(page).click();
  const workerRow = panel(page).locator('[data-source="worker"]');
  await expect(workerRow).toBeVisible();
  await expect(workerRow).toContainText(question);
  await expect(workerRow).toContainText(/Työntekijä kysyy|Worker asks/);
  await expect(
    workerRow.getByRole("button", { name: /Vastaa|Reply/ }),
  ).toBeVisible();
  await workerRow.getByRole("button", { name: /Vastaa|Reply/ }).click();
  await expect(page.getByTestId("message-input")).toBeFocused();
  await expect(page.getByTestId("composer-quote")).toContainText(question);
  await send(page, "Keep it for now.");
  await expect(
    panel(page).locator(
      '[data-source="worker"] [data-testid="open-question-pending-answer"]',
    ),
  ).toBeVisible();

  // Taskfleet records the answer: the row disappears on the next read,
  // with no Habitat-side copy left behind.
  const settled = `/fixture/taskfleet?parent=${parent}&workspace=ordinary-dir&harness=claude&status=running&history=ready`;
  expect((await page.request.get(settled)).status()).toBe(204);
  await expect(notice(page)).toHaveCount(0, { timeout: 15000 });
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

test("@open-question-stop Stop returns an open question's answer with its question", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await send(page, "Fixture: open backup clarification");
  await expect(notice(page)).toBeVisible();
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("Hold before answering");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const questionPage = panel(page).getByTestId("open-question-page");
  const answer = "Keep the backups";
  await questionPage.getByTestId("open-question-choice").first().click();
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const id = conversation.replace(/^pi:/, "");
  await expect
    .poll(async () => {
      const reply = await page.request.get(
        `/api/v1/conversations/${id}/status`,
      );
      const status = await reply.json();
      return [
        ...(status.queue?.steering ?? []),
        ...(status.queue?.follow_up ?? []),
      ];
    })
    .toContain(answer);
  await panel(page).getByTestId("close-view").click();
  await expect(panel(page)).toBeHidden();
  await page.getByTestId("composer-stop").click();
  await expect(page.getByTestId("message-input")).toHaveValue(answer);
  const quote = page.getByTestId("composer-quote");
  await expect(quote).toBeVisible();
  await expect(quote).toContainText("May I delete the old backups?");
  await page.reload();
  await expect(page.getByTestId("message-input")).toHaveValue(answer, {
    timeout: 20000,
  });
  await expect(page.getByTestId("composer-quote")).toContainText(
    "May I delete the old backups?",
  );
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect
    .poll(
      async () => {
        const reply = await page.request.get(
          `/api/v1/agents/pi:${id}/history?limit=100&after=`,
        );
        const body = await reply.json();
        return (
          body.entries as {
            kind: string;
            content?: { text?: string };
            reply_to?: { entry_key: string; excerpt: string };
          }[]
        ).some(
          (entry) =>
            entry.kind === "user" &&
            entry.content?.text === answer &&
            !!entry.reply_to?.entry_key &&
            entry.reply_to.excerpt.includes("May I delete the old backups?"),
        );
      },
      { timeout: 30000 },
    )
    .toBe(true);
});

test("@open-question-stop Stop returns several open answers with their questions", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open two backup questions");
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("Hold before answering");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await notice(page).click();
  const details = panel(page).getByTestId("open-question-details");
  const questionPage = panel(page).getByTestId("open-question-page");
  await details.first().click();
  await questionPage.getByTestId("open-question-choice").first().click();
  await questionPage.getByTestId("open-question-list-back").click();
  await details.last().click();
  await questionPage.getByTestId("open-question-choice").first().click();
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const id = conversation.replace(/^pi:/, "");
  await expect
    .poll(async () => {
      const reply = await page.request.get(
        `/api/v1/conversations/${id}/status`,
      );
      const status = await reply.json();
      return [
        ...(status.queue?.steering ?? []),
        ...(status.queue?.follow_up ?? []),
      ];
    })
    .toEqual(["Keep the backups", "Check the backup"]);
  await panel(page).getByTestId("close-view").click();
  await expect(panel(page)).toBeHidden();
  await page.getByTestId("composer-stop").click();
  const expected =
    "> May I delete the old backups?\n\nKeep the backups\n\n> Should I check the new backup?\n\nCheck the backup";
  await expect(page.getByTestId("message-input")).toHaveValue(expected);
  await expect(page.getByTestId("composer-quote")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("message-input")).toHaveValue(expected, {
    timeout: 20000,
  });
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect
    .poll(
      async () => {
        const reply = await page.request.get(
          `/api/v1/agents/pi:${id}/history?limit=100&after=`,
        );
        const body = await reply.json();
        return (
          body.entries as {
            kind: string;
            content?: { text?: string };
            reply_to?: unknown;
          }[]
        )
          .filter((entry) => entry.kind === "user")
          .map((entry) => ({
            text: entry.content?.text,
            replyTo: entry.reply_to,
          }));
      },
      { timeout: 30000 },
    )
    .toContainEqual({ text: expected, replyTo: undefined });
});

for (const mode of ["idle", "working"] as const) {
  test(`@open-question-answer an answered question goes at once with a delayed send and stale history (${mode})`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await open(page);
    await send(
      page,
      mode === "idle"
        ? "Fixture: open backup clarification"
        : "Fixture: open two backup questions",
    );
    if (mode === "working") {
      await page.request.get("/fixture/scenario?value=pi-visual-hold");
      await page.getByTestId("message-input").fill("Hold before answering");
      await page.getByTestId("send").click();
      await expect(page.getByTestId("composer-stop")).toBeVisible();
    }
    await expect(notice(page)).toBeVisible();
    const conversation =
      new URL(page.url()).searchParams.get("conversation") ?? "";
    const id = conversation.replace(/^pi:/, "");
    const staleHistory = await (
      await page.request.get(`/api/v1/agents/pi:${id}/history?limit=100&after=`)
    ).text();
    const staleSnapshot = await (
      await page.request.get("/api/v1/snapshot")
    ).text();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let posted = 0;
    await page.route(
      mode === "idle"
        ? "**/api/v1/conversations/*/send"
        : "**/api/v1/conversations/*/steer",
      async (route) => {
        posted++;
        await gate;
        await route.continue();
      },
    );
    let staleReads = 0;
    await page.route(`**/api/v1/agents/pi:${id}/history*`, async (route) => {
      staleReads++;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: staleHistory,
      });
    });
    await page.route("**/api/v1/snapshot", async (route) => {
      staleReads++;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: staleSnapshot,
      });
    });
    await notice(page).click();
    await panel(page).getByTestId("open-question-details").first().click();
    const choice = panel(page).getByTestId("open-question-choice").first();
    await choice.click();
    const pending = panel(page).getByTestId("open-question-pending-answer");
    await expect(pending.first()).toBeVisible();
    await expect(
      panel(page).getByTestId("open-question-choice").first(),
    ).toBeDisabled();
    if (mode === "idle") await expect(notice(page)).toHaveCount(0);
    else await expect(notice(page)).toContainText(/1 (avoin|open)/);
    release();
    await expect.poll(() => posted).toBe(1);
    await expect.poll(() => staleReads).toBeGreaterThan(0);
    // A slow or stale history read does not offer the question again.
    await expect(pending.first()).toBeVisible();
    await expect(
      panel(page).getByTestId("open-question-choice").first(),
    ).toBeDisabled();
    if (mode === "idle") await expect(notice(page)).toHaveCount(0);
    else await expect(notice(page)).toContainText(/1 (avoin|open)/);
    await page.unroute(`**/api/v1/agents/pi:${id}/history*`);
    await page.unroute("**/api/v1/snapshot");
    if (mode === "working")
      await page.request.get("/fixture/scenario?value=ready");
  });
}
