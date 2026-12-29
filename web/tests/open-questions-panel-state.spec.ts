import { randomUUID } from "node:crypto";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));

const notice = (page: Page) => page.getByTestId("open-questions-notice");
const panel = (page: Page) => page.getByTestId("open-questions-panel");
const questionPage = (page: Page) =>
  panel(page).getByTestId("open-question-page");

test.use({
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

function conversationPath(workspace: string, id: string) {
  return `/workspaces/${workspace}?conversation=${id.replace(/:/g, "%3A")}`;
}

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  );
  expect(workspace).toBeTruthy();
  await page.goto(`/workspaces/${workspace.workspace_id}`);
  return workspace.workspace_id as string;
}

async function openConversation(page: Page, workspace: string, prompt: string) {
  await page.goto(`/workspaces/${workspace}`);
  await startEmptyConversation(page);
  const id = decodeURIComponent(
    new URL(page.url()).searchParams.get("conversation") ?? "",
  );
  await page.getByTestId("message-input").fill(prompt);
  await page.getByTestId("send").click();
  await expect(page.locator(".ah-turn-reply").last()).toContainText(prompt);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  return id;
}

async function switchWithSwitcher(page: Page, id: string) {
  await page.keyboard.press(
    process.platform === "darwin" ? "Meta+K" : "Control+K",
  );
  await expect(page.getByTestId("switcher-input")).toBeVisible();
  await page.getByTestId(`switcher-row-c-${id}`).click();
  await expect(page).toHaveURL(
    new RegExp(id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
}

async function questionKeys(page: Page, conversation: string) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const agent = snapshot.agents.find(
    (a: { agent_id: string }) => a.agent_id === conversation,
  );
  return (agent?.open_questions ?? []).map(
    (q: { entry_key: string }) => q.entry_key as string,
  );
}

async function apiSend(
  page: Page,
  conversation: string,
  message: string,
  replyTo?: { entry_key: string; clarify?: boolean },
) {
  const session = await (await page.request.get("/auth/session")).json();
  const response = await page.request.post(
    `/api/v1/conversations/${conversation.replace(/^pi:/, "")}/send`,
    {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: {
        message,
        command_id: randomUUID(),
        ...(replyTo ? { reply_to: replyTo } : {}),
      },
    },
  );
  expect(response.ok(), await response.text()).toBe(true);
}

async function waitIdle(page: Page, conversation: string) {
  await expect
    .poll(
      async () => {
        const status = await (
          await page.request.get(
            `/api/v1/conversations/${conversation.replace(/^pi:/, "")}/status`,
          )
        ).json();
        return status.state === "idle" && status.run_active !== true;
      },
      { timeout: 30000 },
    )
    .toBe(true);
}

async function waitForQuestions(
  page: Page,
  conversation: string,
  check: (questions: Record<string, unknown>[]) => boolean,
) {
  await expect
    .poll(
      async () => {
        const snapshot = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        const agent = snapshot.agents.find(
          (a: { agent_id: string }) => a.agent_id === conversation,
        );
        return check(agent?.open_questions ?? []);
      },
      { timeout: 30000 },
    )
    .toBe(true);
}

async function createConversation(
  page: Page,
  workspace: string,
  prompt: string,
) {
  return openConversation(page, workspace, prompt);
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const phone = viewport.width === 390;
  test(`open questions panel keeps its page and both drafts per conversation (${phone ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize(viewport);
    const workspace = await signIn(page);

    // Conversation A: two questions, both with half-written texts.
    const a = await openConversation(
      page,
      workspace,
      "Fixture: open two backup questions",
    );
    await notice(page).click();
    const details = panel(page).getByTestId("open-question-details");
    await details.first().click();
    await expect(questionPage(page)).toContainText(
      "May I delete the old backups?",
    );
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Keep the older archive for now.");
    await questionPage(page).getByTestId("open-question-ask").click();
    await questionPage(page)
      .getByTestId("open-question-clarification-input")
      .fill("Which archive holds the index?");
    await panel(page).getByTestId("open-question-list-back").click();
    await details.last().click();
    await expect(questionPage(page)).toContainText(
      "Should I check the new backup?",
    );
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Check it after midnight.");
    // Leave A on the second question's answer field.
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toBeVisible();

    // Conversation B: one question, both drafts, ending on its answer field.
    const b = await openConversation(
      page,
      workspace,
      "Fixture: open backup clarification",
    );
    await expect(panel(page)).toHaveCount(0);
    await notice(page).click();
    await panel(page).getByTestId("open-question-details").click();
    await expect(questionPage(page)).toContainText(
      "May I delete the old backups?",
    );
    await expect(questionPage(page)).not.toContainText(
      "Should I check the new backup?",
    );
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Keep both archives for this test.");
    await questionPage(page).getByTestId("open-question-ask").click();
    await questionPage(page)
      .getByTestId("open-question-clarification-input")
      .fill("Which one is newer?");
    await questionPage(page).getByTestId("open-question-own").click();
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toBeVisible();

    // Return to A: search on desktop, Back on the phone.
    if (!phone) {
      await switchWithSwitcher(page, a);
      // Keep focus on the conversation side. Its writing target is the
      // resume row while the restored question field is open.
      await expect(
        page.getByTestId("open-question-return-to-message"),
      ).toBeFocused();
      await expect(page.getByTestId("message-input")).toBeHidden();
    } else {
      await page.goto(conversationPath(workspace, a));
    }
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toContainText(
      "Should I check the new backup?",
    );
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Check it after midnight.");
    await panel(page).getByTestId("open-question-list-back").click();
    await panel(page).getByTestId("open-question-details").first().click();
    await expect(questionPage(page)).toContainText(
      "May I delete the old backups?",
    );
    await expect(
      questionPage(page).getByTestId("open-question-clarification-input"),
    ).toHaveValue("Which archive holds the index?");
    await questionPage(page).getByTestId("open-question-own").click();
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Keep the older archive for now.");

    // Reload restores the same conversation's inner panel state and drafts.
    await page.reload();
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toContainText(
      "May I delete the old backups?",
    );
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Keep the older archive for now.");
    await questionPage(page).getByTestId("open-question-ask").click();
    await expect(
      questionPage(page).getByTestId("open-question-clarification-input"),
    ).toHaveValue("Which archive holds the index?");

    // Back to B through browser Back on desktop and a direct link on the phone.
    if (!phone) {
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(b.replace(/^pi:/, "")));
    } else await page.goto(conversationPath(workspace, b));
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toContainText(
      "May I delete the old backups?",
    );
    await expect(questionPage(page)).not.toContainText(
      "Should I check the new backup?",
    );
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Keep both archives for this test.");
    await questionPage(page).getByTestId("open-question-ask").click();
    await expect(
      questionPage(page).getByTestId("open-question-clarification-input"),
    ).toHaveValue("Which one is newer?");
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const phone = viewport.width === 390;
  test(`open questions panel does not reopen a question settled while away (${phone ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    test.setTimeout(240000);
    await page.setViewportSize(viewport);
    const workspace = await signIn(page);

    // A has two questions with unsent texts, both closed or withdrawn later.
    const a = await createConversation(
      page,
      workspace,
      "Fixture: open two backup questions",
    );
    await notice(page).click();
    await panel(page).getByTestId("open-question-details").first().click();
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Keep the older archive.");
    await questionPage(page).getByTestId("open-question-ask").click();
    await questionPage(page)
      .getByTestId("open-question-clarification-input")
      .fill("Which archive holds the index?");
    await panel(page).getByTestId("open-question-list-back").click();
    await panel(page).getByTestId("open-question-details").last().click();
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Check the new backup.");
    const aKeys = await questionKeys(page, a);
    expect(aKeys).toHaveLength(2);

    // B has one question with an unsent text, answered while we are away.
    const b = await createConversation(
      page,
      workspace,
      "Fixture: open backup clarification",
    );
    await notice(page).click();
    await panel(page).getByTestId("open-question-details").click();
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Keep both archives.");
    const [bKey] = await questionKeys(page, b);
    expect(bKey).toBeTruthy();

    // C is where we wait while the others settle.
    await createConversation(page, workspace, "Fixture: open two questions");
    await apiSend(page, a, `Fixture: close question ${aKeys[0]}`);
    await waitIdle(page, a);
    await apiSend(page, a, "Please withdraw this question.", {
      entry_key: aKeys[1],
      clarify: true,
    });
    await waitIdle(page, a);
    await apiSend(page, b, "Keep the backups", { entry_key: bKey });
    await waitIdle(page, b);
    await waitForQuestions(
      page,
      a,
      (questions) =>
        !questions.some((q) => q.entry_key === aKeys[0]) &&
        questions.some((q) => q.entry_key === aKeys[1] && !!q.withdrawn),
    );
    await waitForQuestions(
      page,
      b,
      (questions) => !questions.some((q) => q.entry_key === bKey),
    );

    // Returning to A keeps the panel and the unsent texts, but not the page.
    if (!phone) {
      const link = page
        .locator(
          `a[data-testid="agent-link"][href*="${a.replace(/^pi:/, "")}"]`,
        )
        .filter({ visible: true })
        .first();
      await link.click();
      await expect(page).toHaveURL(new RegExp(a.replace(/^pi:/, "")));
    } else await page.goto(conversationPath(workspace, a));
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toHaveCount(0);
    const rowFor = (text: string) =>
      panel(page).locator(".ah-question-item").filter({ hasText: text });
    await rowFor("May I delete the old backups?")
      .getByTestId("open-question-details")
      .click();
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Keep the older archive.");
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveJSProperty("readOnly", true);
    await expect(
      questionPage(page).getByTestId("open-question-clarification-input"),
    ).toHaveValue("Which archive holds the index?");
    await panel(page).getByTestId("open-question-list-back").click();
    await rowFor("Should I check the new backup?")
      .getByTestId("open-question-details")
      .click();
    await expect(
      panel(page).getByTestId("open-question-withdrawn"),
    ).toBeVisible();
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Check the new backup.");
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveJSProperty("readOnly", true);

    // Returning to B likewise keeps the unsent text without reopening a page.
    if (!phone) {
      const link = page
        .locator(
          `a[data-testid="agent-link"][href*="${b.replace(/^pi:/, "")}"]`,
        )
        .filter({ visible: true })
        .first();
      await link.click();
      await expect(page).toHaveURL(new RegExp(b.replace(/^pi:/, "")));
    } else await page.goto(conversationPath(workspace, b));
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toHaveCount(0);
    await rowFor("May I delete the old backups?")
      .getByTestId("open-question-details")
      .click();
    await expect(
      questionPage(page).getByTestId("open-question-answer-input"),
    ).toHaveValue("Keep both archives.");
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const phone = viewport.width === 390;
  test(`sent answers and clarifications leave no open question draft (${phone ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize(viewport);
    const workspace = await signIn(page);
    await createConversation(
      page,
      workspace,
      "Fixture: open two backup questions",
    );
    await notice(page).click();
    await panel(page).getByTestId("open-question-details").first().click();
    await questionPage(page).getByTestId("open-question-own").click();
    await questionPage(page)
      .getByTestId("open-question-answer-input")
      .fill("Keep the first archive.");
    await questionPage(page).getByTestId("open-question-send-answer").click();
    await expect(panel(page).getByTestId("open-question-details")).toHaveCount(
      1,
      { timeout: 20000 },
    );
    await expect(panel(page)).not.toContainText(
      "May I delete the old backups?",
    );

    await panel(page).getByTestId("open-question-details").click();
    await questionPage(page).getByTestId("open-question-ask").click();
    await questionPage(page)
      .getByTestId("open-question-clarification-input")
      .fill("What is in the backups?");
    await questionPage(page)
      .getByTestId("open-question-send-clarification")
      .click();
    await expect(
      questionPage(page).getByTestId("open-question-thread"),
    ).toContainText("One has the only copy");
    await expect(
      questionPage(page).getByTestId("open-question-ask"),
    ).toBeVisible();

    await page.reload();
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toContainText(
      "Should I check the new backup?",
    );
    await expect(
      questionPage(page).getByTestId("open-question-ask"),
    ).toBeVisible();
    await questionPage(page).getByTestId("open-question-ask").click();
    await expect(
      questionPage(page).getByTestId("open-question-clarification-input"),
    ).toHaveValue("");
    await panel(page).getByTestId("open-question-list-back").click();
    await expect(panel(page).getByTestId("open-question-details")).toHaveCount(
      1,
    );
    await expect(panel(page)).not.toContainText(
      "May I delete the old backups?",
    );
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const phone = viewport.width === 390;
  test(`open question page keeps its scroll across return and reload (${phone ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize(viewport);
    await page.route("**/api/v1/snapshot", async (route) => {
      const response = await route.fetch();
      const snapshot = await response.json();
      for (const agent of snapshot.agents ?? []) {
        for (const question of agent.open_questions ?? []) {
          if (!question.details) continue;
          question.details +=
            "\n\n" +
            Array.from(
              { length: 50 },
              (_, index) => `Sample paragraph ${index} for scrolling.`,
            ).join("\n\n");
        }
      }
      await route.fulfill({ response, json: snapshot });
    });
    const workspace = await signIn(page);
    const a = await createConversation(
      page,
      workspace,
      "Fixture: open backup clarification",
    );
    await notice(page).click();
    await panel(page).getByTestId("open-question-details").click();
    const body = panel(page).locator(".ah-question-panel-body");
    await expect
      .poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(300);
    await body.evaluate((el) => el.scrollTo(0, 320));
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(300);
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );

    await createConversation(page, workspace, "Fixture: open two questions");
    await page.goto(conversationPath(workspace, a));
    await expect(panel(page)).toBeVisible();
    await expect(questionPage(page)).toContainText(
      "May I delete the old backups?",
    );
    const restored = panel(page).locator(".ah-question-panel-body");
    await expect
      .poll(() => restored.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(300);
    await page.reload();
    await expect(panel(page)).toBeVisible();
    await expect
      .poll(() =>
        panel(page)
          .locator(".ah-question-panel-body")
          .evaluate((el) => el.scrollTop),
      )
      .toBeGreaterThan(300);
  });
}

test("two tabs keep independent open question drafts and sign-out drops them", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const workspace = await signIn(page);
  const a = await createConversation(
    page,
    workspace,
    "Fixture: open backup clarification",
  );
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  await questionPage(page).getByTestId("open-question-own").click();
  const mainAnswer = questionPage(page).getByTestId(
    "open-question-answer-input",
  );
  await mainAnswer.fill("Main tab draft.");

  const other = await page.context().newPage();
  await other.setViewportSize({ width: 1440, height: 900 });
  await other.goto(conversationPath(workspace, a));
  await notice(other).click();
  await panel(other).getByTestId("open-question-details").click();
  await questionPage(other).getByTestId("open-question-own").click();
  const otherAnswer = questionPage(other).getByTestId(
    "open-question-answer-input",
  );
  await expect(otherAnswer).toHaveValue("");
  await otherAnswer.fill("Second tab draft.");
  await expect(mainAnswer).toHaveValue("Main tab draft.");
  await other.reload();
  await expect(
    questionPage(other).getByTestId("open-question-answer-input"),
  ).toHaveValue("Second tab draft.");
  await page.reload();
  await expect(
    questionPage(page).getByTestId("open-question-answer-input"),
  ).toHaveValue("Main tab draft.");
  await other.close();

  await page
    .getByRole("button")
    .and(page.getByTestId("account-menu-trigger"))
    .click();
  await page.getByRole("menuitem").and(page.getByTestId("menu-logout")).click();
  await page
    .getByRole("dialog")
    .getByRole("button")
    .and(page.getByTestId("logout-confirm"))
    .click();
  await expect(page.getByTestId("github-sign-in")).toBeVisible();
  const left = await page.evaluate(() =>
    Object.keys(sessionStorage).filter((key) => key.includes(":questions:")),
  );
  expect(left).toEqual([]);
});
