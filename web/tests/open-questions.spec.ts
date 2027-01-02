import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { workerHostPort } from "../test-ports.mjs";
import { openHeaderPanel, pressHeaderRow } from "./conversation-view";
import { holdResponse } from "./held-response";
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
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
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
    const firstAnswer = panel(page)
      .getByTestId("open-question-inline-answer")
      .first();
    await firstAnswer.fill("Tuesday works.");
    await firstAnswer.press("Control+Enter");
    await expect(notice(page)).toContainText(/1 (avoin|open)/);
    await expect(panel(page)).not.toContainText("Which day should we meet?");
    const nextAnswer = panel(page).getByTestId("open-question-inline-answer");
    await nextAnswer.fill("Use the smaller budget.");
    await expect(
      panel(page).getByTestId("open-question-send-answer"),
    ).toBeEnabled();
    await nextAnswer.press("Control+Enter");
    await expect(notice(page)).toHaveCount(0);
    await expectOneNativeSend(page, id, "Tuesday works.");
    await expectOneNativeSend(page, id, "Use the smaller budget.");
    await expect.poll(() => hasSavedQuestionDraft(page, id)).toBe(false);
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
    await expect(questionPage).toBeVisible();
    const field = questionPage.getByTestId("open-question-answer-input");
    await expect(field).toHaveValue("Keep this draft for later.");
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
    } else {
      await questionPage.getByTestId("open-question-choice").first().click();
      // The decision leaves at once; the unrelated draft still has a card.
      await expect(questionPage).toHaveCount(0);
      await expect(
        panel(page).getByTestId("open-question-move-draft"),
      ).toBeVisible();
      await panel(page).getByTestId("open-question-move-draft").click();
      await expect(page.getByTestId("message-input")).toHaveValue(
        "Could we keep both?\n",
      );
    }
    await expect(questionPage).toHaveCount(0);
    await expect(panel(page)).toHaveCount(0);
    await expect(notice(page)).toHaveCount(0);
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
  });
}

test("@question-writing page edges follow panel width, not viewport width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1720, height: 900 });
  await open(page, "en-US");
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const question = panel(page).getByTestId("open-question-page");
  for (const [width, textWidth, answerWidth] of [
    [390, 357, 357],
    [420, 387, 387],
    [600, 567, 567],
    [759, 600, 600],
    [760, 395, 300],
    [900, 488, 347],
    [1200, 600, 360],
  ]) {
    await panel(page).evaluate((panel, size) => {
      panel
        .closest<HTMLElement>(".ah-view-slot")
        ?.style.setProperty("--ah-view-width", `${size}px`);
    }, width);
    const measure = () =>
      question.evaluate((node) => {
        function rect(selector: string) {
          const box = node.querySelector(selector)?.getBoundingClientRect();
          return box
            ? {
                left: box.left,
                right: box.right,
                top: box.top,
                width: box.width,
              }
            : null;
        }
        return {
          text: rect(".ah-question-explanation"),
          answers: rect(".ah-question-answers"),
          field: rect(".ah-question-ask-field, .ah-question-field .ah-cbox"),
          send: rect('[data-testid="open-question-send-answer"]'),
        };
      });
    await question.getByTestId("open-question-own").click();
    await expect
      .poll(
        async () => {
          const { text, answers, field, send } = await measure();
          if (!text || !answers || !field || !send)
            return { text, answers, field, send };
          const aligned =
            Math.abs(text.width - textWidth) <= 1 &&
            Math.abs(answers.width - answerWidth) <= 1 &&
            Math.abs(answers.left - field.left) <= 1 &&
            Math.abs(answers.right - field.right) <= 1 &&
            send.width < 0.75 * field.width &&
            send.right <= field.right &&
            field.right - send.right <= 15 &&
            (width >= 760
              ? Math.abs(answers.left - text.right - 32) <= 1
              : text.left === answers.left && answers.top > text.top);
          return aligned || { text, answers, field, send };
        },
        { message: `answer edges at ${width}px` },
      )
      .toBe(true);
    await question.getByTestId("open-question-ask").click();
    await expect
      .poll(
        async () => {
          const { text, field } = await measure();
          return !!(
            text &&
            field &&
            text.left === field.left &&
            text.right === field.right
          );
        },
        { message: `clarification edges at ${width}px` },
      )
      .toBe(true);
    await question
      .getByTestId("open-question-clarification-input")
      .press("Escape");
    await expect(question.getByTestId("open-question-ask")).toBeFocused();
  }
  const sticky = await question.evaluate((node) => {
    const scroller = node.closest<HTMLElement>(".ah-question-panel-body");
    const explanation = node.querySelector<HTMLElement>(
      ".ah-question-explanation",
    );
    const answers = node.querySelector(".ah-question-answers");
    if (!scroller || !explanation || !answers) return null;
    // Give this synthetic explanation enough length to scroll while the
    // choices still fit within the panel.
    explanation.style.paddingBottom = "1200px";
    scroller.scrollTop = 100;
    const answerTop = answers.getBoundingClientRect().top;
    const before = explanation.getBoundingClientRect().top;
    scroller.scrollTop = 500;
    return {
      textTravel: before - explanation.getBoundingClientRect().top,
      answerTravel: answerTop - answers.getBoundingClientRect().top,
    };
  });
  expect(sticky).toEqual({ textTravel: 400, answerTravel: 0 });
});

test("@question-writing the live answer Composer owns attachments and sends slash text literally", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/v1/**/commands*", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        answered_by: "helper",
        commands: [
          {
            name: "skill:alpha",
            description: "Check the sample",
            source: "skill",
            scope: "project",
            terminal_only: false,
          },
          {
            name: "a-template",
            description: "A sample template",
            source: "prompt",
            scope: "project",
            terminal_only: false,
          },
        ],
      },
    }),
  );
  await open(page, "en-US");
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const message = page.getByTestId("message-input");
  await message.fill("Unsent conversation draft");
  await message.evaluate((input: HTMLTextAreaElement) =>
    input.setSelectionRange(2, 6),
  );
  await notice(page).click();
  const detail = panel(page).getByTestId("open-question-details");
  await detail.click();
  const question = panel(page).getByTestId("open-question-page");
  const opener = question.getByTestId("open-question-own");
  await opener.click();
  const answer = question.getByTestId("open-question-answer-input");
  await expect(answer).toBeFocused();
  await expect(message).toBeHidden();
  await expect(question.getByTestId("composer-stop")).toHaveCount(0);
  await expect(question.getByTestId("dictation-mic")).toBeVisible();
  await expect(question.getByTestId("file-picker")).toBeVisible();
  await answer.fill("Use the notes");
  await answer.press("Home");
  await answer.press("ArrowRight");
  await answer.press("ArrowRight");
  await answer.press("ArrowRight");
  await answer.press("ArrowRight");
  const skills = question.getByRole("button", { name: "Skills", exact: true });
  await skills.click();
  await expect(question.getByRole("listbox").getByRole("option")).toHaveCount(
    1,
  );
  await question.getByTestId("composer-command-skill:alpha").click();
  await expect(answer).toHaveValue("Use /skill:alpha the notes");
  const chooser = page.waitForEvent("filechooser");
  await question.getByTestId("attach-file").click();
  await (await chooser).setFiles({
    name: "chosen.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("A synthetic attachment"),
  });
  await expect(question.getByTestId("attachment-chips")).toContainText(
    "chosen.txt",
  );
  for (const [kind, name] of [
    ["paste", "pasted.png"],
    ["drop", "dropped.txt"],
  ]) {
    await answer.evaluate(
      (input, { kind, name }) => {
        const data = new DataTransfer();
        const png =
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";
        data.items.add(
          kind === "paste"
            ? new File(
                [Uint8Array.from(atob(png), (c) => c.charCodeAt(0))],
                name,
                { type: "image/png" },
              )
            : new File(["A synthetic attachment"], name, {
                type: "text/plain",
              }),
        );
        input.dispatchEvent(
          kind === "paste"
            ? new ClipboardEvent("paste", {
                bubbles: true,
                cancelable: true,
                clipboardData: data,
              })
            : new DragEvent("drop", {
                bubbles: true,
                cancelable: true,
                dataTransfer: data,
              }),
        );
      },
      { kind, name },
    );
    await expect(question.getByTestId("attachment-chips")).toContainText(name);
  }
  await expect(question.getByTestId("attachment-progress")).toHaveCount(0);
  await page.getByTestId("open-question-return-to-message").click();
  await expect(message).toBeFocused();
  await expect(message).toHaveValue("Unsent conversation draft");
  await expect(message).toHaveJSProperty("selectionStart", 2);
  await expect(message).toHaveJSProperty("selectionEnd", 6);
  await expect(
    page.locator(".ah-composer-hold").getByTestId("attachment-chips"),
  ).toHaveCount(0);
  await opener.click();
  await expect(question.getByTestId("attachment-chips")).toContainText(
    "dropped.txt",
  );
  await page.reload();
  await expect(answer).toBeVisible();
  await expect(question.getByTestId("attachment-chips")).toContainText(
    "pasted.png",
  );
  await answer.fill("/compact is just text");
  await answer.press("Enter");
  await expect(answer).toHaveValue("/compact is just text\n");
  const sent = page.waitForResponse(
    (response) =>
      response.url().endsWith("/send") &&
      response.request().method() === "POST",
  );
  await answer.press("Control+Enter");
  const response = await sent;
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON()).toMatchObject({
    message: expect.stringMatching(/^\/compact is just text/),
    reply_to: { entry_key: expect.any(String) },
  });
  for (const name of ["chosen.txt", "pasted.png", "dropped.txt"])
    expect(response.request().postDataJSON().message).toContain(name);
  await expect(panel(page)).toHaveCount(0);
  await expect(
    page
      .getByTestId("conversation-timeline")
      .getByText("/compact is just text", { exact: true }),
  ).toBeVisible();
  await expect(message).toHaveValue("Unsent conversation draft");
});

test("@question-writing a preset leaves its unsent draft when native history closes the question", async ({
  page,
}) => {
  await open(page, "en-US");
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const message = page.getByTestId("message-input");
  await message.fill("An unrelated conversation draft");
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const question = panel(page).getByTestId("open-question-page");
  await question.getByTestId("open-question-own").click();
  await question
    .getByTestId("open-question-answer-input")
    .fill("Keep the catalogue index separately.");
  const chooser = page.waitForEvent("filechooser");
  await question.getByTestId("attach-file").click();
  await (await chooser).setFiles({
    name: "index-note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("A synthetic note"),
  });
  await expect(question.getByTestId("attachment-chips")).toContainText(
    "index-note.txt",
  );
  await expect(question.getByTestId("attachment-progress")).toHaveCount(0);
  await question.getByTestId("open-question-choice").first().click();
  await expect(question).toHaveCount(0);
  await panel(page).getByTestId("open-question-move-draft").click();
  await expect(message).toHaveValue(
    "An unrelated conversation draft\n\nKeep the catalogue index separately.",
  );
  await expect(
    page.locator(".ah-composer-hold").getByTestId("attachment-chips"),
  ).toContainText("index-note.txt");
});

test("@question-writing a question-shaped answer can ask without closing the decision", async ({
  page,
}) => {
  await open(page, "en-US");
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const question = panel(page).getByTestId("open-question-page");
  const own = question.getByTestId("open-question-own");
  await own.click();
  const answer = question.getByTestId("open-question-answer-input");
  await answer.fill("What is in the backups?");
  await expect(question.getByTestId("open-question-send-answer")).toBeEnabled();
  await answer.press("Control+Enter");
  await expect(
    question.getByRole("status").filter({ hasText: "Did you mean" }),
  ).toBeVisible();
  const sent = page.waitForResponse(
    (response) =>
      /\/(send|follow_up)$/.test(response.url()) &&
      response.request().method() === "POST",
  );
  await question.getByTestId("open-question-ask-instead").click();
  const response = await sent;
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON()).toMatchObject({
    message: "What is in the backups?",
    reply_to: { clarify: true },
  });
  await expect(question.getByTestId("open-question-thread")).toContainText(
    "What is in the backups?",
  );
  await expect(
    question.getByTestId("open-question-choice").first(),
  ).toBeEnabled();
  await expect(answer).toHaveCount(0);
  await expect(own).toHaveText("Answer in your own words");
});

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
    await expect(panel(other).getByTestId("open-question-page")).toBeVisible();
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
    await expect(
      questionPage.getByTestId("open-question-choice").first(),
    ).toBeDisabled({ timeout: 15000 });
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
    await expect(panel(page)).toHaveCount(0);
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
  test(`busy answers go at once and follow the native queue (${width}px)`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, width === 390 ? "fi" : "en-US");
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
    await details(page).first().click();
    await questionPage.getByTestId("open-question-choice").first().click();
    await expect(questionPage).toHaveCount(0);
    await expect(pending(page)).toHaveCount(0);
    await expect(panel(page)).not.toContainText(
      "May I delete the old backups?",
    );
    await expect(panel(page)).toContainText("Should I check the new backup?");
    await expect(panel(page).getByTestId("open-question-own")).toHaveCount(0);
    await expect(
      panel(page).getByTestId("open-question-answer-input"),
    ).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`pending-answer-${width}.png`),
    });
    await details(page).last().click();
    const nextChoice = questionPage.getByTestId("open-question-choice").first();
    await expect(nextChoice).toBeEnabled();
    await nextChoice.click();
    await expect(panel(page)).toHaveCount(0);
    await expect(notice(page)).toHaveCount(0);

    // Clearing the ordinary queue returns the answers with their questions to
    // the composer and reopens the questions, since nothing is queued now.
    const queueCard = page.getByTestId("composer-queue");
    await expect(queueCard).toContainText("May I delete the old backups?");
    await expect(queueCard).toContainText("Should I check the new backup?");
    await page.getByTestId("composer-restore-queue").click();
    const composer = page.getByTestId("message-input");
    await expect(composer).toHaveValue(
      "> May I delete the old backups?\n\nKeep the backups\n\n> Should I check the new backup?\n\nCheck the backup",
    );
    await expect(notice(page)).toBeVisible();
    await notice(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(pending(page)).toHaveCount(0);
    await expect(details(page)).toHaveCount(2);
    await details(page).first().click();
    await expect(
      questionPage.getByTestId("open-question-choice").first(),
    ).toBeEnabled();
    await expect(questionPage.getByTestId("open-question-own")).toBeVisible();
    await questionPage.getByTestId("open-question-list-back").click();
    await panel(page).getByTestId("close-view").click();
    await expect(panel(page)).toBeHidden();
    expect((await page.request.get("/fixture/scenario?value=ready")).ok()).toBe(
      true,
    );

    await page.request.get("/fixture/scenario?value=pi-visual-hold");
    await composer.fill("Hold again before replying");
    await page.getByTestId("send").click();
    await expect(page.getByTestId("composer-stop")).toBeVisible();
    await notice(page).click();
    await expect(panel(page)).toBeVisible();
    await details(page).last().click();
    await questionPage.getByTestId("open-question-own").click();
    const edited = "Verify the new backup this evening.";
    await questionPage.getByTestId("open-question-answer-input").fill(edited);
    await questionPage.getByTestId("open-question-send-answer").click();
    await expect(panel(page)).not.toContainText(
      "Should I check the new backup?",
    );
    await expect(page.getByTestId("composer-queue")).toContainText(edited);
    await details(page).first().click();
    await questionPage.getByTestId("open-question-choice").first().click();
    await expect(panel(page)).toHaveCount(0);
    expect((await page.request.get("/fixture/scenario?value=ready")).ok()).toBe(
      true,
    );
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
  await questionPage.getByTestId("open-question-choice").first().click();
  await expect(panel(page)).toHaveCount(0);
  await expect.poll(queued, { timeout: 15000 }).toContain(answer);

  const other = await page.context().newPage();
  await other.goto(page.url());
  await expect(other.getByTestId("composer-restore-queue")).toBeVisible();
  await expect(notice(other)).toHaveCount(0);
  const yours = (p: Page) =>
    p.getByTestId("rail-yours").getByTestId(`agent-item-${conversation}`);
  await expect(yours(page)).toHaveCount(0);
  await expect(yours(other)).toHaveCount(0);
  // The pending answer belongs to the host now. Leaving the conversation
  // must not restore its row, and another tab can still take the answer back.
  const url = page.url();
  await page.evaluate((id) => {
    const selector = `[data-testid="rail-yours"] [data-testid="agent-item-${id}"]`;
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) {
        document.documentElement.dataset.questionRowFlashed = "yes";
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }, conversation);
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(/conversation=new/);
  await expect(yours(page)).toHaveCount(0);
  expect(
    await page.locator("html").getAttribute("data-question-row-flashed"),
  ).toBeNull();
  await other.getByTestId("composer-restore-queue").click();
  await expect(yours(page)).toBeVisible();
  await expect(yours(other)).toBeVisible();
  await page.goto(url);
  await expect(notice(page)).toBeVisible();
  await expect(other.getByTestId("message-input")).toHaveValue(answer);
  await expect(other.getByTestId("composer-quote")).toContainText(
    "May I delete the old backups?",
  );
  await notice(page).click();
  await expect(pending).toHaveCount(0);
  await panel(page).getByTestId("open-question-details").click();
  const choice = panel(page)
    .getByTestId("open-question-page")
    .getByTestId("open-question-choice")
    .first();
  await expect(choice).toBeEnabled();
  await expect(
    panel(page)
      .getByTestId("open-question-page")
      .getByTestId("open-question-own"),
  ).toBeVisible();

  await other.getByTestId("send").click();
  await expect(other.getByTestId("message-input")).toHaveValue("");
  await expect.poll(queued, { timeout: 15000 }).toContain(answer);
  await other.close();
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
      const reply = panel(page)
        .getByTestId("open-question-inline-answer")
        .first();
      await reply.hover();
      await expect(card).toHaveAttribute("data-card", "P39");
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
  await expect(panel(page)).toHaveCount(0);

  // Taskfleet records the answer: the row disappears on the next read,
  // with no Habitat-side copy left behind.
  const settled = `/fixture/taskfleet?parent=${parent}&workspace=ordinary-dir&harness=claude&status=running&history=ready`;
  expect((await page.request.get(settled)).status()).toBe(204);
  await expect(notice(page)).toHaveCount(0, { timeout: 15000 });
});

for (const kind of ["agent", "worker"] as const) {
  test(`@question-recovery a timed-out ${kind} answer releases its question before receipt reconciliation`, async ({
    page,
  }) => {
    await open(page);
    await openQuestionsAndSettle(
      page,
      kind === "agent"
        ? "Fixture: open backup clarification"
        : "Start comparing the alternatives.",
    );
    const conversation =
      new URL(page.url()).searchParams.get("conversation") ?? "";
    if (kind === "worker") {
      const worker = `/fixture/taskfleet?parent=${conversation.slice(3)}&workspace=ordinary-dir&harness=claude&status=running&history=ready&ask=escalated`;
      expect((await page.request.get(worker)).status()).toBe(204);
    }
    await expect(notice(page)).toContainText(/1 (avoin|open)/);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let command = "";
    let refused = false;
    await page.route("**/api/v1/conversations/*/send", async (route) => {
      command = route.request().postDataJSON().command_id;
      await gate;
      await route.fulfill({
        status: 504,
        json: { error: { code: "upstream_timeout" } },
      });
    });
    await page.route("**/api/v1/conversations/*/receipt?*", (route) =>
      route.fulfill({
        json: {
          schema_version: 1,
          command_id: command,
          state: refused ? "rejected" : "uncertain",
        },
      }),
    );
    await notice(page).click();
    const answer = kind === "agent" ? "Keep the backups" : "Keep it for now.";
    if (kind === "agent") {
      await panel(page).getByTestId("open-question-details").click();
      await panel(page).getByTestId("open-question-choice").first().click();
    } else {
      await panel(page).getByTestId("open-question-reply").click();
      await page.getByTestId("message-input").fill(answer);
      await page.getByTestId("send").click();
    }
    await expect.poll(() => command).not.toBe("");
    await expect(notice(page)).toHaveCount(0);
    release();
    await expect(notice(page)).toContainText(/1 (avoin|open)/);
    await expect(page.getByTestId("message-input")).toHaveValue(answer);
    if (kind === "agent") {
      await expect(
        page
          .getByTestId("rail-yours")
          .getByTestId(`agent-item-${conversation}`),
      ).toBeVisible();
    }
    // Uncertain is not permission to send another answer. A later receipt
    // proving refusal makes the question genuinely answerable again.
    refused = true;
    await page.unroute("**/api/v1/conversations/*/send");
    await page.reload();
    await expect(notice(page)).toBeVisible();
    if (!(await panel(page).isVisible())) await notice(page).click();
    if (kind === "agent") {
      const restored = panel(page).getByTestId("open-question-page");
      const details = panel(page).getByTestId("open-question-details");
      // A quick refusal can restore the page before its answered transition
      // returns to the list. Either path must make the same choice usable.
      await expect(restored.or(details)).toBeVisible();
      if (await details.isVisible()) await details.click();
      await expect(
        restored.getByTestId("open-question-choice").first(),
      ).toBeEnabled();
    } else {
      await panel(page).getByTestId("open-question-reply").click();
      await expect(page.getByTestId("composer-quote")).toBeVisible();
      await expect(page.getByTestId("send")).toBeEnabled();
    }
  });
}

const recoveryKinds = ["own", "choice", "clarification", "message"] as const;

async function recoveryQuestionPage(page: Page) {
  const question = panel(page).getByTestId("open-question-page");
  const details = panel(page).getByTestId("open-question-details");
  await expect(notice(page)).toBeVisible();
  if (!(await panel(page).isVisible())) await notice(page).click();
  await expect(question.or(details)).toBeVisible();
  if (await details.isVisible()) await details.click();
  return question;
}

async function prepareRecoverySend(
  page: Page,
  kind: (typeof recoveryKinds)[number],
  attach: boolean,
) {
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const text =
    kind === "clarification"
      ? "What is in the backups?"
      : "Keep a separate copy of the sample index.";
  const question = panel(page).getByTestId("open-question-page");
  const field =
    kind === "message"
      ? page.getByTestId("message-input")
      : question.getByTestId(
          kind === "own"
            ? "open-question-answer-input"
            : "open-question-clarification-input",
        );
  if (kind !== "message") await recoveryQuestionPage(page);
  if (kind === "own") await question.getByTestId("open-question-own").click();
  if (kind === "clarification")
    await question.getByTestId("open-question-ask").click();
  if (kind !== "choice") await field.fill(text);
  if (attach) {
    const chooser = page.waitForEvent("filechooser");
    await question.getByTestId("attach-file").click();
    await (await chooser).setFiles({
      name: "sample-index.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A fictional catalogue index"),
    });
    await expect(question.getByTestId("attachment-chips")).toContainText(
      "sample-index.txt",
    );
  }
  const button =
    kind === "message"
      ? page.getByTestId("send")
      : question
          .getByTestId(
            kind === "own"
              ? "open-question-send-answer"
              : kind === "clarification"
                ? "open-question-send-clarification"
                : "open-question-choice",
          )
          .first();
  const receiptPath = (command: string) =>
    `/api/v1/conversations/${conversation.replace(/^pi:/, "")}/receipt?command_id=${command}`;
  return { button, field, question, text, conversation, receiptPath };
}

const recoverySendRoute = "**/api/v1/conversations/*/send";
type RecoveryPost = { command_id: string; message: string };

async function expectOneNativeSend(
  page: Page,
  conversation: string,
  text: string,
) {
  await expect
    .poll(async () => {
      const response = await page.request.get(
        `/api/v1/agents/${conversation}/history`,
      );
      if (!response.ok()) return [];
      const { entries } = await response.json();
      return entries.filter(
        (entry: { kind: string; content?: { text?: string } }) =>
          entry.kind === "user" && entry.content?.text?.includes(text),
      );
    })
    .toHaveLength(1);
}

function hasSavedQuestionDraft(page: Page, conversation: string) {
  return page.evaluate(
    (id) =>
      Object.keys(sessionStorage).some((key) => {
        if (!key.endsWith(`:questions:${id}`)) return false;
        return (
          JSON.parse(sessionStorage.getItem(key) ?? "{}").drafts?.length > 0
        );
      }),
    conversation,
  );
}

// Release fresh observations in each order. Preparing the native turn is
// independent of this tab's reads; the journal notice requests new reads
// through the same handlers the app ordinarily uses.
for (const order of [
  ["snapshot", "receipt", "history"],
  ["snapshot", "history", "receipt"],
  ["history", "snapshot", "receipt"],
  ["history", "receipt", "snapshot"],
  ["receipt", "snapshot", "history"],
  ["receipt", "history", "snapshot"],
] as const) {
  test(`@own-answer-order does not return a delivered answer (${order.join(" → ")})`, async ({
    page,
  }) => {
    const { button, conversation, text } = await prepareRecoverySend(
      page,
      "own",
      true,
    );
    const id = conversation.replace(/^pi:/, "");
    const allowed = new Set<(typeof order)[number]>();
    const snapshotPath = "/api/v1/snapshot";
    const historyPath = `/api/v1/agents/${conversation}/history`;
    const statusPath = `/api/v1/conversations/${id}/status`;
    const receiptPath = `/api/v1/conversations/${id}/receipt`;
    let command = "";
    for (const [signal, path] of [
      ["snapshot", snapshotPath],
      ["history", historyPath],
      ["receipt", statusPath],
      ["receipt", receiptPath],
    ] as const) {
      const stale =
        path === receiptPath
          ? undefined
          : await (await page.request.get(path)).json();
      await page.route(`**${path}*`, async (route) => {
        if (!allowed.has(signal)) {
          if (stale) await route.fulfill({ json: stale });
          else
            await route.fulfill({
              status: 404,
              json: { error: { code: "not_found" } },
            });
          return;
        }
        const response = await route.fetch();
        const value = response.ok() ? await response.json() : undefined;
        const fresh =
          signal === "snapshot"
            ? value?.agents.some(
                (agent: { agent_id: string; open_questions?: unknown[] }) =>
                  agent.agent_id === conversation &&
                  !agent.open_questions?.length,
              )
            : signal === "history"
              ? value?.entries?.some(
                  (entry: { kind: string; content?: { text?: string } }) =>
                    entry.kind === "user" &&
                    entry.content?.text?.includes(text),
                )
              : !!command &&
                value?.command_id === command &&
                (value.send_receipt || value.ack || value.state) === "accepted";
        await route.fulfill({
          response,
          headers: {
            ...response.headers(),
            ...(fresh ? { "x-fixture-observation": signal } : {}),
          },
        });
      });
    }
    const { reply } = await holdResponse(page, recoverySendRoute, "POST");
    await page.evaluate(() => {
      const notice = '[data-testid="open-questions-notice"]';
      const unsent = `[data-testid="open-question-move-draft"], ${notice}[data-open-count="0"]`;
      let disappeared = false;
      const observer = new MutationObserver(() => {
        const shown = !!document.querySelector(notice);
        if (document.querySelector(unsent) || (disappeared && shown)) {
          document.documentElement.dataset.fixtureUnsent = "true";
          observer.disconnect();
        }
        if (!shown) disappeared = true;
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-open-count"],
      });
    });
    await button.click();
    await expect(panel(page)).not.toBeVisible();
    const sent = await reply;
    expect(sent.status).toBe(200);
    command = JSON.parse(sent.postData ?? "{}").command_id;
    expect(command).toBeTruthy();
    await expectOneNativeSend(page, conversation, text);
    let released = false;
    try {
      for (const signal of order) {
        const observed = page.waitForResponse(
          (response) => response.headers()["x-fixture-observation"] === signal,
        );
        allowed.add(signal);
        if (signal === "receipt") {
          await sent.release();
          released = true;
        }
        expect(
          (
            await page.request.get("/fixture/snapshot-hold?action=notice")
          ).status(),
        ).toBe(204);
        await observed;
        await expect(notice(page)).toHaveCount(0);
        await expect(panel(page)).not.toBeVisible();
        await expect(page.getByTestId("open-question-move-draft")).toHaveCount(
          0,
        );
        await expect(page.locator("html")).not.toHaveAttribute(
          "data-fixture-unsent",
          "true",
        );
      }
    } finally {
      if (!released) await sent.release();
    }
  });
}

test("@own-answer-order cold Pi admits an answer before startup and native history settles its lost reply", async ({
  page,
}) => {
  const { conversation, text } = await prepareRecoverySend(page, "own", false);
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  expect((await page.request.get("/fixture/pi-start-hold?on=1")).status()).toBe(
    204,
  );
  await page.reload();
  const question = await recoveryQuestionPage(page);
  const send = question.getByTestId("open-question-send-answer");
  await expect(send).toBeEnabled();
  const statusPath = `/api/v1/conversations/${conversation.replace(/^pi:/, "")}/status`;
  const stopped = await (await page.request.get(statusPath)).json();
  expect(stopped.state).toBe("stopped");
  await page.route(`**${statusPath}*`, (route) =>
    route.fulfill({ json: stopped }),
  );
  await page.route("**/api/v1/conversations/*/receipt?*", (route) =>
    route.fulfill({ status: 404 }),
  );
  const { reply } = await holdResponse(page, recoverySendRoute, "POST");
  await send.click();
  const sent = await reply;
  expect(sent.status).toBe(200);
  await expect(panel(page)).not.toBeVisible();
  const historyPath = `/api/v1/agents/${conversation}/history`;
  const before = await (await page.request.get(historyPath)).json();
  expect(
    before.entries.some((entry: { content?: { text?: string } }) =>
      entry.content?.text?.includes(text),
    ),
  ).toBe(false);
  await sent.drop();
  expect((await page.request.get("/fixture/pi-start-hold?on=0")).status()).toBe(
    204,
  );
  await expectOneNativeSend(page, conversation, text);
  await expect
    .poll(() => hasSavedQuestionDraft(page, conversation))
    .toBe(false);
  await expect(notice(page)).toHaveCount(0);
});

test("@own-answer-order Stop returns a cold answer to only one field before status shows it held", async ({
  page,
}) => {
  const { conversation, text } = await prepareRecoverySend(page, "own", false);
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  expect((await page.request.get("/fixture/pi-start-hold?on=1")).status()).toBe(
    204,
  );
  await page.reload();
  const question = await recoveryQuestionPage(page);
  const path = `/api/v1/conversations/${conversation.replace(/^pi:/, "")}/status`;
  await page.route(`**${path}*`, async (route) => {
    const response = await route.fetch();
    const status = await response.json();
    await route.fulfill({ response, json: { ...status, held: [] } });
  });
  const posted = page.waitForResponse((response) =>
    response.url().endsWith("/send"),
  );
  await question.getByTestId("open-question-send-answer").click();
  expect((await posted).ok()).toBe(true);
  await expect(panel(page)).not.toBeVisible();
  const stop = page
    .getByTestId("composer-stop")
    .and(page.locator('[data-stop-target="unsent"]'));
  await stop.click();
  await expect(page.getByTestId("message-input")).toHaveValue(text);
  await expect(notice(page)).toHaveAttribute("data-open-count", "1");
  if (!(await panel(page).isVisible())) await notice(page).click();
  await expect(
    panel(page).getByTestId("open-question-inline-answer"),
  ).toHaveValue("");
  expect((await page.request.get("/fixture/pi-start-hold?on=0")).status()).toBe(
    204,
  );
});

for (const kind of recoveryKinds) {
  test(`@question-send-receipt a dropped ${kind} send returns an actionable draft after its repeat also misses`, async ({
    page,
  }) => {
    const { button, field, question, text, conversation, receiptPath } =
      await prepareRecoverySend(page, kind, kind === "own");
    const posts: RecoveryPost[] = [];
    const absences: string[] = [];
    await page.route("**/api/v1/conversations/*/receipt?*", async (route) => {
      const response = await route.fetch();
      if (response.status() === 404)
        absences.push(
          new URL(route.request().url()).searchParams.get("command_id") ?? "",
        );
      await route.fulfill({ response });
    });
    await page.route(recoverySendRoute, async (route) => {
      posts.push(route.request().postDataJSON());
      // Neither automatic attempt goes to the host. A gateway error is
      // not a known refusal and does not trigger fetch's transit backoff.
      // For the ordinary field, lose the first manual retry too: it took
      // the draft out of the field and has to give it back again.
      if (posts.length <= (kind === "message" ? 3 : 2))
        await route.fulfill({ status: posts.length === 1 ? 502 : 503 });
      else await route.continue();
    });
    await button.click();
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[1]).toEqual(posts[0]);
    const command = posts[0].command_id;
    await expect
      .poll(() => absences.filter((id) => id === command).length)
      .toBeGreaterThanOrEqual(2);
    expect((await page.request.get(receiptPath(command))).status()).toBe(404);
    if (kind !== "message") await recoveryQuestionPage(page);
    else await expect(page.getByTestId("send-receipt")).toBeVisible();
    await expect(button).toBeEnabled();
    if (kind === "own") {
      await page.reload();
      await recoveryQuestionPage(page);
      await expect(question.getByTestId("attachment-chips")).toContainText(
        "sample-index.txt",
      );
    }
    if (kind !== "choice") await expect(field).toHaveValue(text);
    expect(posts).toHaveLength(2);
    await button.click();
    await expect.poll(() => posts.length).toBe(3);
    expect(posts[2]).toEqual(posts[0]);
    if (kind === "message") {
      await expect(page.getByTestId("send-receipt")).toBeVisible();
      await expect(field).toHaveValue(text);
      await button.click();
      await expect.poll(() => posts.length).toBe(4);
      expect(posts[3]).toEqual(posts[0]);
    }
    await expectOneNativeSend(
      page,
      conversation,
      kind === "choice" ? posts[0].message : text,
    );
    if (kind === "own" || kind === "choice")
      await expect(notice(page)).toHaveCount(0);
  });

  for (const fault of ["late", "lost-reply", "offline"] as const) {
    test(`@question-send-receipt ${kind} settles exactly once after ${fault}`, async ({
      page,
      context,
    }) => {
      const { button, conversation, receiptPath, text } =
        await prepareRecoverySend(page, kind, false);
      const posts: RecoveryPost[] = [];
      let release!: () => void;
      let failed!: () => void;
      const aborted = new Promise<void>((resolve) => {
        failed = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(recoverySendRoute, async (route) => {
        posts.push(route.request().postDataJSON());
        if (posts.length > 1) return route.continue();
        if (fault === "lost-reply") {
          const forwarded = await route.fetch();
          expect(forwarded.ok()).toBe(true);
          return route.fulfill({ status: 504 });
        }
        await gate;
        if (fault === "offline") {
          await route.abort("internetdisconnected");
          failed();
        } else await route.continue();
      });
      await button.click();
      await expect.poll(() => posts.length).toBe(1);
      if (fault === "late") {
        expect(
          (await page.request.get(receiptPath(posts[0].command_id))).status(),
        ).toBe(404);
        if (kind === "message" || kind === "clarification")
          await expect(button).toBeDisabled();
        else await expect(button).toBeHidden();
        release();
      } else if (fault === "offline") {
        await context.setOffline(true);
        await expect(
          page.locator('[data-testid^="connection-"][data-state]'),
        ).toBeVisible();
        release();
        await aborted;
        expect(posts).toHaveLength(1);
        await context.setOffline(false);
      }
      await expectOneNativeSend(
        page,
        conversation,
        kind === "choice" ? posts[0].message : text,
      );
      await expect
        .poll(async () => {
          const receipt = await page.request.get(
            receiptPath(posts[0].command_id),
          );
          return receipt.ok() ? (await receipt.json()).state : receipt.status();
        })
        .toBe("accepted");
      if (kind === "own" || kind === "choice")
        await expect(notice(page)).toHaveCount(0);
      if (kind === "clarification")
        await expect(
          panel(page).getByTestId("open-question-thread"),
        ).toContainText(text);
      if (kind === "message")
        await expect(page.getByTestId("message-input")).toHaveValue("");
      expect(posts).toHaveLength(fault === "offline" ? 2 : 1);
      if (fault === "offline") expect(posts[1]).toEqual(posts[0]);
    });
  }
}

test("@question-send-receipt recheck after reload returns a clarification and an edit sends a new command", async ({
  page,
  context,
}) => {
  const { button, field, question, text, conversation, receiptPath } =
    await prepareRecoverySend(page, "clarification", false);
  const posts: RecoveryPost[] = [];
  let checking = false;
  await page.route("**/api/v1/conversations/*/receipt?*", async (route) => {
    if (checking) return route.continue();
    // The browser has an inconclusive observation until the check can see
    // the real receipt again. It must not resend just because of a reload.
    const command_id = new URL(route.request().url()).searchParams.get(
      "command_id",
    );
    await route.fulfill({
      json: { schema_version: 1, command_id, state: "uncertain" },
    });
  });
  await page.route(recoverySendRoute, async (route) => {
    posts.push(route.request().postDataJSON());
    if (posts.length <= 2) await route.fulfill({ status: 504 });
    else await route.continue();
  });
  await button.click();
  const check = question.getByTestId("conversation-recheck");
  await expect(check).toBeVisible();
  await page.reload();
  await recoveryQuestionPage(page);
  await expect(check).toBeVisible();
  await expect(button).toBeDisabled();
  await expect(field).toHaveValue(text);
  expect(posts).toHaveLength(1);
  checking = true;
  await check.click();
  await expect(button).toBeEnabled();
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual(posts[0]);
  expect(
    (await page.request.get(receiptPath(posts[0].command_id))).status(),
  ).toBe(404);

  const other = await context.newPage();
  await other.goto(page.url());
  await recoveryQuestionPage(other);
  const edited = "Can we move them to cold storage?";
  await field.fill(edited);
  await button.click();
  await expect.poll(() => posts.length).toBe(3);
  expect(posts[2].command_id).not.toBe(posts[0].command_id);
  await expectOneNativeSend(page, conversation, edited);
  const thread = (p: Page) => panel(p).getByTestId("open-question-thread");
  await expect(thread(page)).toContainText(edited);
  await expect(thread(other)).toContainText(edited);
  await other.close();
});

test("@question-send-receipt a late refused answer stays reachable after another tab answers the last question", async ({
  page,
  context,
}) => {
  const { button, field, question, text, conversation } =
    await prepareRecoverySend(page, "own", true);
  const posts: RecoveryPost[] = [];
  let release!: () => void;
  let refused = 0;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(recoverySendRoute, async (route) => {
    posts.push(route.request().postDataJSON());
    if (posts.length === 1) return route.fulfill({ status: 504 });
    await gate;
    const response = await route.fetch();
    refused = response.status();
    await route.fulfill({ response });
  });
  await button.click();
  await expect.poll(() => posts.length).toBe(2);
  expect(posts[1]).toEqual(posts[0]);

  const other = await context.newPage();
  await other.goto(page.url());
  const otherQuestion = await recoveryQuestionPage(other);
  const choice = "Keep the backups";
  await otherQuestion.getByTestId("open-question-choice").first().click();
  await expectOneNativeSend(other, conversation, choice);
  await expect(notice(other)).toHaveCount(0);
  release();
  await expect.poll(() => refused).toBe(409);
  await expect(panel(page)).toBeVisible();
  await recoveryQuestionPage(page);
  await expect(field).toHaveValue(text);
  await expect(question.getByTestId("attachment-chips")).toContainText(
    "sample-index.txt",
  );
  await notice(page).click();
  await expect(panel(page)).toBeHidden();
  await page.reload();
  await recoveryQuestionPage(page);
  await expect(field).toHaveValue(text);
  await expect(field).toHaveJSProperty("readOnly", true);
  await question.getByTestId("open-question-move-draft").click();
  await expect(page.getByTestId("message-input")).toHaveValue(text);
  await expect(
    page.locator(".ah-composer-hold").getByTestId("attachment-chips"),
  ).toContainText("sample-index.txt");
  expect(posts).toHaveLength(2);
  await other.close();
});

for (const kind of ["own", "message"] as const) {
  test(`@send-only-blackout a 32-second ${kind} POST outage frees both composers`, async ({
    page,
  }) => {
    const { button, field, text, receiptPath } = await prepareRecoverySend(
      page,
      kind,
      false,
    );
    const posts: RecoveryPost[] = [];
    const missing: string[] = [];
    let blackout = true;
    await page.route(recoverySendRoute, async (route) => {
      posts.push(route.request().postDataJSON());
      if (blackout)
        await route.fulfill({ status: posts.length === 1 ? 502 : 503 });
      else await route.continue();
    });
    await page.route("**/api/v1/conversations/*/receipt?*", async (route) => {
      const response = await route.fetch();
      if (response.status() === 404)
        missing.push(
          new URL(route.request().url()).searchParams.get("command_id") ?? "",
        );
      await route.fulfill({ response });
    });
    await page.clock.install();
    await button.click();
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[1]).toEqual(posts[0]);
    const command = posts[0].command_id;
    await expect
      .poll(() => missing.filter((id) => id === command).length)
      .toBeGreaterThanOrEqual(2);
    await page.clock.fastForward(32_000);
    blackout = false;
    expect((await page.request.get(receiptPath(command))).status()).toBe(404);

    if (await panel(page).isVisible()) await notice(page).click();
    const chat = page.getByTestId("message-input");
    await expect(chat).toBeEditable();
    if (kind === "own") await chat.fill("A separate conversation draft.");
    else await expect(chat).toHaveValue(text);
    await expect(page.getByTestId("send")).toBeEnabled();
    const question = await recoveryQuestionPage(page);
    if (kind === "own") {
      if (!(await field.isVisible()))
        await question.getByTestId("open-question-own").click();
      await expect(field).toHaveValue(text);
      await expect(button).toBeEnabled();
      await expect(chat).toHaveValue("A separate conversation draft.");
    } else
      await expect(
        question.getByTestId("open-question-choice").first(),
      ).toBeEnabled();
    expect(posts).toHaveLength(2);
  });
}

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
  await expect(panel(page)).toHaveCount(0);
  await page.getByTestId("composer-stop").click();
  await expect(page.getByTestId("message-input")).toHaveValue(answer);
  const quote = page.getByTestId("composer-quote");
  await expect(quote).toBeVisible();
  await expect(quote).toContainText("May I delete the old backups?");
  await expect(notice(page)).toContainText(/1 (avoin|open)/);
  await expect(
    page.getByTestId("rail-yours").getByTestId(`agent-item-${conversation}`),
  ).toBeVisible();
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

for (const kind of ["agent", "worker"] as const) {
  test(`@question-recovery Stop returns a delivered ${kind} answer and lets the person answer again`, async ({
    page,
  }) => {
    await open(page);
    await openQuestionsAndSettle(
      page,
      kind === "agent"
        ? "Fixture: open backup clarification"
        : "Start comparing the alternatives.",
    );
    const conversation =
      new URL(page.url()).searchParams.get("conversation") ?? "";
    if (kind === "worker") {
      const worker = `/fixture/taskfleet?parent=${conversation.slice(3)}&workspace=ordinary-dir&harness=claude&status=running&history=ready&ask=escalated`;
      expect((await page.request.get(worker)).status()).toBe(204);
    }
    await page.request.get("/fixture/scenario?value=pi-visual-hold");
    const input = page.getByTestId("message-input");
    await input.fill("Hold before answering");
    await page.getByTestId("send").click();
    await expect(page.getByTestId("composer-stop")).toBeVisible();
    await notice(page).click();
    const answer = "Fixture: wait after recording the answer";
    if (kind === "agent") {
      await panel(page).getByTestId("open-question-details").click();
      await panel(page).getByTestId("open-question-own").click();
      await panel(page).getByTestId("open-question-answer-input").fill(answer);
      await panel(page).getByTestId("open-question-send-answer").click();
    } else {
      await panel(page).getByTestId("open-question-reply").click();
      await input.fill(answer);
      await page.getByTestId("send").click();
    }
    await expect(page.getByTestId("composer-queue")).toContainText(answer);
    await expect(panel(page)).toHaveCount(0);
    await expect(notice(page)).toHaveCount(0);
    await expect
      .poll(async () => {
        const status = await (
          await page.request.get(
            `/api/v1/conversations/${conversation.slice(3)}/status`,
          )
        ).json();
        return [...status.queue.steering, ...status.queue.follow_up];
      })
      .toContain(answer);
    if (kind === "worker") {
      await page.getByTestId("composer-restore-queue").click();
      await expect(notice(page)).toContainText(/1 (avoin|open)/);
      await expect(input).toHaveValue(answer);
      await expect(page.getByTestId("composer-quote")).toBeVisible();
      await page.getByTestId("send").click();
      await expect(input).toHaveValue("");
      await expect(notice(page)).toHaveCount(0);
    }
    await page.request.get("/fixture/scenario?value=ready");
    // Observe the stored reply, not the queue or optimistic send bubble.
    await expect
      .poll(async () => {
        const history = await (
          await page.request.get(
            `/api/v1/agents/${conversation}/history?limit=100`,
          )
        ).json();
        return history.entries.some(
          (e: {
            kind: string;
            content?: { text?: string };
            reply_to?: unknown;
          }) => e.kind === "user" && e.content?.text === answer && e.reply_to,
        );
      })
      .toBe(true);
    await page.getByTestId("composer-stop").click();
    await expect(input).toHaveValue(answer);
    await expect(page.getByTestId("composer-quote")).toBeVisible();
    await expect(page.getByTestId("composer-stop")).toHaveCount(0);
    await expect(notice(page)).toContainText(/1 (avoin|open)/);
    if (kind === "agent") {
      // Reload from the native branch: this is not browser optimism about
      // the Stop reply. The original question and its choices still work.
      await page.reload();
      await expect(input).toHaveValue(answer);
      await notice(page).click();
      await panel(page).getByTestId("open-question-details").click();
      await expect(
        panel(page).getByTestId("open-question-choice").first(),
      ).toBeEnabled();
    } else {
      await notice(page).click();
      await expect(
        panel(page).getByTestId("open-question-reply"),
      ).toBeEnabled();
    }
  });
}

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
  await expect(questionPage).toHaveCount(0);
  await details.last().click();
  await questionPage.getByTestId("open-question-choice").first().click();
  await expect(panel(page)).toHaveCount(0);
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
    const expectGone = async () => {
      if (mode === "idle") {
        await expect(panel(page)).toHaveCount(0);
        await expect(notice(page)).toHaveCount(0);
      } else {
        await expect(panel(page)).not.toContainText(
          "May I delete the old backups?",
        );
        await expect(panel(page)).toContainText(
          "Should I check the new backup?",
        );
        await expect(notice(page)).toContainText(/1 (avoin|open)/);
      }
    };
    await expectGone();
    release();
    await expect.poll(() => posted).toBe(1);
    await expect.poll(() => staleReads).toBeGreaterThan(0);
    // A slow or stale history read does not offer the question again.
    await expectGone();
    await page.unroute(`**/api/v1/agents/pi:${id}/history*`);
    await page.unroute("**/api/v1/snapshot");
    if (mode === "working")
      await page.request.get("/fixture/scenario?value=ready");
  });
}

async function sendForFixture(page: Page, message: string) {
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const id = conversation.replace(/^pi:/, "");
  const session = await (await page.request.get("/auth/session")).json();
  const sent = await page.request.post(`/api/v1/conversations/${id}/send`, {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { message, command_id: crypto.randomUUID() },
  });
  expect(sent.ok()).toBe(true);
  return { conversation, id };
}

async function openQuestion(page: Page) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const question = snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === conversation,
  ).open_questions[0];
  return {
    key: question.entry_key as string,
    conversation,
    question,
  };
}

for (const width of [1440, 390]) {
  test(`@question-panel-close answering the last question returns focus without raising a phone keyboard (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    await openQuestionsAndSettle(page, "Fixture: open backup clarification");
    await notice(page).click();
    await expect(panel(page)).toBeVisible();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/v1/conversations/*/send", async (route) => {
      await gate;
      await route.continue();
    });
    await panel(page).getByTestId("open-question-details").click();
    await panel(page).getByTestId("open-question-choice").first().click();
    await expect(panel(page)).toHaveCount(0);
    await expect(notice(page)).toHaveCount(0);
    if (width > 800) {
      await expect(page.getByTestId("message-input")).toBeFocused();
      await page.keyboard.type("a b");
      await expect(page.getByTestId("message-input")).toHaveValue("a b");
    } else {
      await expect(page.getByTestId("conversation-stream")).toBeFocused();
      await expect(page.getByTestId("message-input")).not.toBeFocused();
    }
    release();
  });
}

test("@question-panel-close the panel survives a reload with an unread history", async ({
  page,
}) => {
  test.setTimeout(90000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  await notice(page).click();
  await expect(panel(page)).toBeVisible();
  await page.route("**/api/v1/agents/*/history*", (route) =>
    route.fulfill({ status: 503, body: "{}" }),
  );
  await page.reload();
  await expect(panel(page)).toBeVisible({ timeout: 20000 });
  await expect(panel(page)).toContainText("May I delete the old backups?");
  await page.unroute("**/api/v1/agents/*/history*");
});

test("@question-panel-close an answered question keeps the panel on its withdrawn reason and unsent text", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const questionPage = panel(page).getByTestId("open-question-page");
  await questionPage.getByTestId("open-question-own").click();
  const field = questionPage.getByTestId("open-question-answer-input");
  await field.fill("Keep both archives for now.");
  await questionPage.getByTestId("open-question-ask").click();
  await questionPage
    .getByTestId("open-question-clarification-input")
    .fill("Please withdraw this question.");
  await questionPage.getByTestId("open-question-send-clarification").click();
  await expect(panel(page).getByTestId("open-question-withdrawn")).toBeVisible({
    timeout: 20000,
  });
  await expect(panel(page)).toBeVisible();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect(panel(page)).toBeVisible();
});

test("@question-panel-close unsent text keeps the panel open when the agent closes the question", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const { key } = await openQuestion(page);
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const questionPage = panel(page).getByTestId("open-question-page");
  await questionPage.getByTestId("open-question-own").click();
  const field = questionPage.getByTestId("open-question-answer-input");
  await field.fill("Keep both archives for now.");
  await sendForFixture(page, `Fixture: close question ${key}`);
  await expect(panel(page)).toBeVisible();
  await expect(
    panel(page).getByTestId("open-question-answer-input"),
  ).toHaveValue("Keep both archives for now.", { timeout: 20000 });
  await expect(panel(page)).toBeVisible();
  await expect(
    panel(page).getByTestId("open-question-answer-input"),
  ).toHaveJSProperty("readOnly", true);
  await expect(
    panel(page).getByTestId("open-question-send-answer"),
  ).toHaveCount(0);
});

test("@open-question-answer a stored clarification remains open when its thread preview is missing", async ({
  page,
}) => {
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const { conversation, key } = await openQuestion(page);
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  await panel(page).getByTestId("open-question-ask").click();
  const text = "What is in the backups?";
  await panel(page).getByTestId("open-question-clarification-input").fill(text);
  await panel(page).getByTestId("open-question-send-clarification").click();
  await expect(panel(page).getByTestId("open-question-thread")).toContainText(
    "One has the only copy",
  );
  // The host can omit an exchange from its separately budgeted preview,
  // but the same clarification remains in native history with reply_to.
  const history = await (
    await page.request.get(`/api/v1/agents/${conversation}/history?limit=100`)
  ).json();
  expect(history.entries).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "user",
        reply_to: expect.objectContaining({ entry_key: key }),
        content: expect.objectContaining({ text }),
      }),
    ]),
  );
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    for (const agent of snapshot.agents) {
      if (agent.agent_id !== conversation) continue;
      for (const q of agent.open_questions ?? []) delete q.thread;
    }
    await route.fulfill({ response, json: snapshot });
  });
  await page.reload();
  await expect(
    page.getByTestId("conversation-timeline").getByText(text, { exact: true }),
  ).toBeVisible();
  await expect(notice(page)).toContainText(/1 (avoin|open)/);
  await expect(
    page.getByTestId("rail-yours").getByTestId(`agent-item-${conversation}`),
  ).toBeVisible();
  await expect(panel(page).getByTestId("open-question-page")).toBeVisible();
  await expect(
    panel(page).getByTestId("open-question-choice").first(),
  ).toBeEnabled();
});

test("@question-panel-close answering the last open question keeps a draft from another page", async ({
  page,
}) => {
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open two backup questions");
  const { key } = await openQuestion(page);
  await notice(page).click();
  const details = panel(page).getByTestId("open-question-details");
  await details.first().click();
  await panel(page).getByTestId("open-question-own").click();
  await panel(page)
    .getByTestId("open-question-answer-input")
    .fill("Keep both archives for now.");
  await panel(page).getByTestId("open-question-list-back").click();
  await sendForFixture(page, `Fixture: close question ${key}`);
  await expect(notice(page)).toContainText(/1 (avoin|open)/);
  await details.first().click();
  await expect(panel(page).getByTestId("open-question-page")).toContainText(
    "Should I check the new backup?",
  );
  await panel(page).getByTestId("open-question-choice").first().click();
  // There are no open questions now, but the unsent draft still has an entry.
  await expect(notice(page)).toHaveAttribute("data-open-count", "0");
  await details.last().click();
  const field = panel(page).getByTestId("open-question-answer-input");
  await expect(field).toHaveValue("Keep both archives for now.");
  await expect(field).toHaveJSProperty("readOnly", true);
  await expect(
    panel(page).getByTestId("open-question-send-answer"),
  ).toHaveCount(0);
});

test("@question-panel-close new questions arrive while the last answer is on its way", async ({
  page,
}) => {
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/conversations/*/send", async (route) => {
    await gate;
    await route.continue();
  });
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  await panel(page).getByTestId("open-question-choice").first().click();
  await expect(panel(page)).toHaveCount(0);
  await sendForFixture(page, "Fixture: open two questions");
  await expect(notice(page)).toContainText(/2 (avointa|open)/);
  await expect(
    page
      .getByTestId("rail-yours")
      .getByTestId(`agent-item-${(await openQuestion(page)).conversation}`),
  ).toBeVisible();
  await notice(page).click();
  await expect(panel(page)).toContainText("Which day should we meet?");
  await expect(panel(page)).toContainText("What budget should we use?");
  release();
});

test("@question-panel-close the agent closing the last question closes the panel", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const { key } = await openQuestion(page);
  await notice(page).click();
  await expect(panel(page)).toBeVisible();
  const stream = page.getByTestId("conversation-stream");
  await stream.focus();
  await sendForFixture(page, `Fixture: close question ${key}`);
  await expect(panel(page)).toHaveCount(0, { timeout: 20000 });
  await expect(notice(page)).toHaveCount(0);
  await expect(stream).toBeFocused();
});

test("@question-recovery leaving before admission cannot leave an answered mark in the rail", async ({
  page,
}) => {
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const { conversation } = await openQuestion(page);
  const row = page
    .getByTestId("rail-yours")
    .getByTestId(`agent-item-${conversation}`);
  await expect(row).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/conversations/*/send", async (route) => {
    await gate;
    await route.fulfill({
      status: 409,
      json: { error: { code: "reply_target_gone" } },
    });
  });
  const refused = page.waitForResponse(
    (response) => response.url().endsWith("/send") && response.status() === 409,
  );
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  await panel(page).getByTestId("open-question-choice").first().click();
  await expect(row).toHaveCount(0);
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(/conversation=new/);
  release();
  await refused;
  await expect(row).toBeVisible();
  await row.getByTestId("agent-link").click();
  await expect(notice(page)).toContainText(/1 (avoin|open)/);
});

test("@question-panel-close a refused own answer returns to its own field", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  const message = page.getByTestId("message-input");
  await message.fill("An unrelated conversation draft");
  await notice(page).click();
  await panel(page).getByTestId("open-question-details").click();
  const questionPage = panel(page).getByTestId("open-question-page");
  await questionPage.getByTestId("open-question-own").click();
  const answer = questionPage.getByTestId("open-question-answer-input");
  await answer.fill("Keep both archives for now.");
  await page.route("**/api/v1/conversations/*/send", (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "reply_target_gone" } }),
    }),
  );
  await questionPage.getByTestId("open-question-send-answer").click();
  await expect(notice(page)).toContainText(/1 (avoin|open)/);
  await expect(questionPage).toBeVisible();
  await expect(answer).toBeVisible();
  await expect(answer).toHaveValue("Keep both archives for now.");
  await expect(message).toBeHidden();
  await expect(message).toHaveValue("An unrelated conversation draft");
});

for (const width of [1440, 390]) {
  test(`@open-question-look links precede the answer rows in the keyboard order (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    await open(page);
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
    const file = await offerFile();
    const viewResponse = await page.request.get(
      `/fixture/view?target=${encodeURIComponent(conversation())}`,
    );
    expect(viewResponse.ok()).toBe(true);
    const view = (await viewResponse.json()).view_id;
    await send(page, `Fixture: ask about backups ${view} ${file} ${other}`);
    await notice(page).click();
    const card = panel(page).locator(".ah-question-item").first();
    const read = card.locator(".ah-question-read");
    const choices = card.locator(".ah-question-choices");
    await expect(read.getByTestId("open-question-details")).toBeVisible();
    expect(
      await read.evaluate(
        (node, choices) =>
          !!(
            node.compareDocumentPosition(choices as Node) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ),
        await choices.elementHandle(),
      ),
    ).toBe(true);
    await expect(read.getByTestId("open-question-details")).toHaveClass(
      /ah-question-link/,
    );
    for (const offer of await read.getByTestId("open-question-offer").all())
      await expect(offer).toHaveClass(/ah-question-link/);
    for (const tab of await read.getByTestId("open-question-offer-tab").all()) {
      await expect(tab).toHaveClass(/ah-question-link/);
      await expect(tab.locator("svg")).toHaveAttribute("aria-hidden", "true");
    }

    await expect(
      card.getByTestId("open-question-choice").first(),
    ).toBeEnabled();
    const cardWidth = await card.evaluate((el) => el.clientWidth);
    for (const choice of await card.getByTestId("open-question-choice").all()) {
      const box = await choice.boundingBox();
      expect(box).not.toBeNull();
      expect(Math.abs((box?.width ?? 0) - cardWidth)).toBeLessThanOrEqual(1);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(width === 390 ? 44 : 32);
      await expect(choice.locator("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    }
    for (const link of await read.locator(".ah-question-link").all()) {
      const box = await link.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(width === 390 ? 44 : 28);
    }

    await panel(page).locator("header button").last().focus();
    const order: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const current = await page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active) return { id: "", ring: false };
        const style = getComputedStyle(active);
        return {
          id: active.getAttribute("data-testid") ?? active.className,
          ring:
            style.outlineStyle !== "none" &&
            parseFloat(style.outlineWidth) >= 2,
        };
      });
      order.push(current.id);
      if (current.id.startsWith("open-question-")) {
        expect(current.ring, current.id).toBe(true);
      }
      if (order.filter((id) => id === "open-question-choice").length === 2)
        break;
    }
    const firstChoice = order.indexOf("open-question-choice");
    expect(firstChoice).toBeGreaterThan(0);
    expect(order.slice(0, firstChoice)).toEqual(
      expect.arrayContaining([
        "open-question-offer",
        "open-question-offer-tab",
        "open-question-details",
      ]),
    );
    for (const id of [
      "open-question-offer",
      "open-question-offer-tab",
      "open-question-details",
    ]) {
      expect(order.indexOf(id)).toBeLessThan(firstChoice);
    }
    expect(
      order.slice(firstChoice).filter((id) => id === "open-question-choice"),
    ).toHaveLength(2);

    await panel(page).getByTestId("open-question-details").click();
    const questionPage = panel(page).getByTestId("open-question-page");
    const pageRead = questionPage.locator(".ah-question-read");
    const pageChoices = questionPage.locator(".ah-question-answer-box");
    await expect(
      pageRead.getByTestId("open-question-offer").first(),
    ).toBeVisible();
    expect(
      await pageRead.evaluate(
        (node, choices) =>
          !!(
            node.compareDocumentPosition(choices as Node) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ),
        await pageChoices.elementHandle(),
      ),
    ).toBe(true);
  });
}

for (const width of [1440, 390]) {
  test(`@open-question-look long German, Chinese and Japanese answers fit the card (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    await openQuestionsAndSettle(page, "Fixture: open long questions");
    await notice(page).click();
    const items = panel(page).locator(".ah-question-item");
    await expect(items).toHaveCount(4);
    const overflow = await panel(page)
      .locator(".ah-question-panel-body")
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    for (const item of await items.all()) {
      const bad = await item.evaluate((el) => {
        const card = el.getBoundingClientRect();
        const out: string[] = [];
        if (el.scrollWidth > el.clientWidth + 1)
          out.push(`card wide ${el.scrollWidth}`);
        for (const node of el.querySelectorAll(
          ".ah-question-choice, .ah-question-own, .ah-question-link",
        )) {
          const box = node.getBoundingClientRect();
          if (box.left < card.left - 1 || box.right > card.right + 1)
            out.push(`out ${node.className}`);
        }
        return out;
      });
      expect(bad).toEqual([]);
    }
    const german = items.nth(0);
    const chinese = items.nth(1);
    const japanese = items.nth(2);
    const own = items.nth(3);
    await expect(german.locator(".ah-question-choices")).toHaveAttribute(
      "data-stacked",
    );
    await expect(chinese.locator(".ah-question-choices")).not.toHaveAttribute(
      "data-stacked",
    );
    await expect(japanese.locator(".ah-question-choices")).not.toHaveAttribute(
      "data-stacked",
    );
    for (const item of [chinese, japanese]) {
      const first = item.getByTestId("open-question-choice").first();
      const positions = await first.evaluate((el) => {
        const label = el.querySelector("strong")?.getBoundingClientRect();
        const effect = el
          .querySelector(".ah-question-effect")
          ?.getBoundingClientRect();
        return {
          label: label && { top: label.top, bottom: label.bottom },
          effect: effect && { top: effect.top, bottom: effect.bottom },
        };
      });
      expect(positions.label).toBeTruthy();
      expect(positions.effect).toBeTruthy();
      if (!positions.label || !positions.effect)
        throw new Error("the answer row has no label or effect");
      expect(
        Math.abs(
          (positions.label.top + positions.label.bottom) / 2 -
            (positions.effect.top + positions.effect.bottom) / 2,
        ),
      ).toBeLessThan(12);
    }
    const germanFirst = german.getByTestId("open-question-choice").first();
    const stacked = await germanFirst.evaluate((el) => {
      const label = el.querySelector("strong")?.getBoundingClientRect();
      const effect = el
        .querySelector(".ah-question-effect")
        ?.getBoundingClientRect();
      return !label || !effect ? true : effect.top >= label.bottom - 2;
    });
    expect(stacked).toBe(true);

    await expect(own.getByTestId("open-question-choice")).toHaveCount(0);
    const field = own.getByTestId("open-question-inline-answer");
    await field.click();
    await expect(field).toBeVisible();
    await expect(field).toBeFocused();
  });
}

for (const [width, language] of [
  [1440, "en-US"],
  [390, "fi"],
] as const) {
  test(`@open-question-look Explain names both answer rows in ${language} at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, language);
    await openQuestionsAndSettle(page, "Fixture: open long questions");
    await pressHeaderRow(page, "explain");
    await notice(page).press("Enter");
    const explain = page.getByTestId("explain-card");
    const choice = panel(page).getByTestId("open-question-choice").first();
    await choice.hover();
    await expect(explain).toHaveAttribute("data-card", "P27");
    await expect(explain).toContainText(
      language === "fi" ? "Rivillä" : "The row",
    );
    await expect(explain).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`explain-choice-${language}-${width}.png`),
    });
    const own = panel(page).getByTestId("open-question-inline-answer").first();
    await own.hover();
    await expect(explain).toHaveAttribute("data-card", "P39");
    await expect(explain).toContainText(
      language === "fi" ? "Kenttä kasvaa" : "field grows",
    );
    await expect(explain).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`explain-own-${language}-${width}.png`),
    });
  });
}

for (const width of [390, 900, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`@own-answer-card writes and sends from the card (${width}, ${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await open(page);
      await openQuestionsAndSettle(page, "Fixture: open two backup questions");
      const { conversation } = await openQuestion(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.evaluate(() => {
        const view = window as Window & {
          questionChoicesReady?: { frames: number; ms: number };
        };
        let first: number | undefined;
        let frames = 0;
        const sample = (now: number) => {
          const choices = [
            ...document.querySelectorAll<HTMLButtonElement>(
              '[data-testid="open-questions-panel"] [data-testid="open-question-choice"]',
            ),
          ].slice(0, 2);
          if (
            choices.length === 2 &&
            choices.every((choice) => choice.getClientRects().length)
          ) {
            first ??= now;
            if (
              choices.every(
                (choice) =>
                  !choice.disabled && !choice.hasAttribute("data-disabled"),
              )
            ) {
              view.questionChoicesReady = {
                frames,
                ms: Math.round(now - first),
              };
              return;
            }
            frames++;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await notice(page).click();
      const card = panel(page).locator(".ah-question-item").filter({
        hasText: "May I delete the old backups?",
      });
      const field = card.getByTestId("open-question-inline-answer");
      const next = panel(page).locator(".ah-question-item").filter({
        hasText: "Should I check the new backup?",
      });
      const pictures = process.env.OH_CAPTURE_DIR;
      if (pictures) await mkdir(pictures, { recursive: true });
      const capture = async (state: string) => {
        if (pictures)
          await page.screenshot({
            path: join(pictures, `${width}-${theme}-${state}.png`),
          });
      };
      await expect(field).toBeVisible();
      await expect(card.getByTestId("open-question-send-answer")).toBeHidden();
      const readiness = () =>
        page.evaluate(
          () =>
            (
              window as Window & {
                questionChoicesReady?: { frames: number; ms: number };
              }
            ).questionChoicesReady,
        );
      await expect.poll(readiness).toBeDefined();
      if (pictures)
        console.log(
          `Question choices at ${width} ${theme}: ${JSON.stringify(await readiness())}`,
        );
      for (const choice of await card.getByTestId("open-question-choice").all())
        await expect(choice).toBeEnabled();
      await page.mouse.move(2, 2);
      const height = () =>
        field.evaluate((el) => el.getBoundingClientRect().height);
      const restHeight = await height();
      const row = card.locator(".ah-question-inline");
      const rowHeight = await row.evaluate((el, phone) => {
        const style = getComputedStyle(el);
        const token = (name: string) =>
          Number.parseFloat(style.getPropertyValue(name));
        return {
          actual: el.getBoundingClientRect().height,
          expected: phone
            ? token("--ah-touch")
            : token("--ah-control-row") + token("--ah-s2"),
        };
      }, width === 390);
      expect(rowHeight.actual).toBeCloseTo(rowHeight.expected, 0);
      await capture("rest");
      await field.click();
      if (width === 390) await page.setViewportSize({ width, height: 560 });
      await expect(field).toBeFocused();
      await expect(field).toBeInViewport();
      await expect(card.getByTestId("attach-file")).toBeVisible();
      await expect(
        card.getByTestId("open-question-send-answer"),
      ).toBeInViewport();
      await capture("focus");
      const text =
        "Keep a separate copy of the sample index.\n\nCheck it against the retained inventory.\nLeave the source files untouched.";
      await field.fill(text);
      await expect.poll(height).toBeGreaterThan(restHeight);
      await expect(field).toHaveValue(text);
      await capture("long");
      await field.press("Tab");
      await card.getByTestId("open-question-details").click();
      const detail = panel(page).getByTestId("open-question-page");
      await expect(
        detail.getByTestId("open-question-answer-input"),
      ).toHaveValue(text);
      await detail.getByTestId("open-question-list-back").click();
      await expect(field).toHaveValue(text);
      await expect.poll(height).toBe(restHeight);
      await field.click();
      const held = await holdResponse(page, recoverySendRoute, "POST");
      if (width === 390)
        await card.getByTestId("open-question-send-answer").click();
      else await field.press("Control+Enter");
      await expect(card).toHaveCount(0);
      await expect(
        next.getByTestId("open-question-inline-answer"),
      ).toBeEditable();
      await expect(panel(page).getByTestId("open-question-page")).toHaveCount(
        0,
      );
      await capture("sent");
      const receipt = await held.reply;
      expect(receipt.status).toBe(200);
      await receipt.release();
      await expectOneNativeSend(page, conversation, text);
    });
  }
}

test("@own-answer-card an open decision is usable while the preceding ordinary reply is held", async ({
  page,
}) => {
  await open(page);
  await openQuestionsAndSettle(page, "Start the sample conversation.");
  const conversation =
    new URL(page.url()).searchParams.get("conversation") ?? "";
  const { reply } = await holdResponse(page, recoverySendRoute, "POST");
  await page
    .getByTestId("message-input")
    .fill("Fixture: open backup clarification");
  await page.getByTestId("send").click();
  const preceding = await reply;
  expect(preceding.status).toBe(200);
  try {
    await notice(page).click();
    const choice = panel(page).getByTestId("open-question-choice").first();
    await expect(choice).toBeEnabled();
    await choice.click();
    await expect(panel(page)).not.toBeVisible();
  } finally {
    await preceding.release();
  }
  await expectOneNativeSend(page, conversation, "Keep the backups");
});

test("@own-answer-order a snapshot without a stable branch read does not close the next question", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open two backup questions");
  const { conversation } = await openQuestion(page);
  await notice(page).click();
  const fields = panel(page).getByTestId("open-question-inline-answer");
  const text = "Keep a separate copy of the archive.";
  await fields.first().fill(text);
  const send = panel(page).getByTestId("open-question-send-answer").first();
  await expect(send).toBeEnabled();
  const held = await holdResponse(page, recoverySendRoute, "POST");
  const snapshots = "**/api/v1/snapshot**";
  await page.route(snapshots, async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    const agent = snapshot.agents.find(
      (agent: { agent_id: string }) => agent.agent_id === conversation,
    );
    if (
      agent?.open_questions?.length !== 1 ||
      agent.open_questions[0].text !== "Should I check the new backup?"
    ) {
      await route.fulfill({ response });
      return;
    }
    delete agent.open_questions;
    await route.fulfill({
      response,
      json: snapshot,
      headers: { ...response.headers(), "x-fixture-branch-read": "omitted" },
    });
  });
  const omitted = page.waitForResponse(
    (response) => response.headers()["x-fixture-branch-read"] === "omitted",
  );
  await send.click();
  const receipt = await held.reply;
  try {
    expect(receipt.status).toBe(200);
    await omitted;
    await expect(fields).toHaveCount(1);
    await expect(panel(page)).toContainText("Should I check the new backup?");
    await expect(fields).toBeEditable();
  } finally {
    await page.unroute(snapshots);
    await receipt.release();
  }
  await expectOneNativeSend(page, conversation, text);
  await expect(fields).toHaveCount(1);
});

test("@own-answer-card the next answer can be sent while the first POST waits", async ({
  page,
}) => {
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open two backup questions");
  const { conversation } = await openQuestion(page);
  let release!: () => void;
  let posted = 0;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(recoverySendRoute, async (route) => {
    posted++;
    if (posted === 1) await gate;
    await route.continue();
  });
  await notice(page).click();
  const field = panel(page).getByTestId("open-question-inline-answer");
  const firstText = "Keep a separate copy of the archive.";
  const nextText = "Use the smaller sample to check the backup.";
  await field.first().fill(firstText);
  await expect(
    panel(page).getByTestId("open-question-send-answer").first(),
  ).toBeEnabled();
  await field.first().press("Control+Enter");
  await expect(field).toHaveCount(1);
  await field.fill(nextText);
  await expect(
    panel(page).getByTestId("open-question-send-answer"),
  ).toBeEnabled();
  await field.press("Control+Enter");
  await expect(panel(page)).not.toBeVisible();
  await expect.poll(() => posted).toBe(1);
  release();
  await expectOneNativeSend(page, conversation, firstText);
  await expectOneNativeSend(page, conversation, nextText);
});

test("@own-answer-card a refused answer keeps its draft and shows the reason on the phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page, "en-US");
  await openQuestionsAndSettle(page, "Fixture: open backup clarification");
  await notice(page).click();
  const field = panel(page).getByTestId("open-question-inline-answer");
  await field.fill("Keep only the latest archive.");
  await page.route(recoverySendRoute, (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: "invalid_attachments" } },
    }),
  );
  const refused = page.waitForResponse(
    (response) => response.url().endsWith("/send") && response.status() === 400,
  );
  await panel(page).getByTestId("open-question-send-answer").click();
  await refused;
  await expect(panel(page)).toBeVisible();
  await expect(field).toHaveValue("Keep only the latest archive.");
  await expect(
    panel(page)
      .getByRole("status")
      .filter({ hasText: /attachment/i }),
  ).toBeVisible();
});

test("@open-question-look a preset leaves at the press and a refusal returns it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open two backup questions");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(recoverySendRoute, async (route) => {
    await gate;
    await route.fulfill({
      status: 409,
      json: { error: { code: "reply_target_gone" } },
    });
  });
  await notice(page).click();
  const first = panel(page).locator(".ah-question-item").filter({
    hasText: "May I delete the old backups?",
  });
  const second = panel(page).locator(".ah-question-item").filter({
    hasText: "Should I check the new backup?",
  });
  await first.getByTestId("open-question-choice").first().click();
  await expect(first).toHaveCount(0);
  await expect(
    second.getByTestId("open-question-inline-answer"),
  ).toBeEditable();
  release();
  await expect(first.getByTestId("open-question-choice")).toHaveCount(2);
});

test("@open-question-look forced colours keep the answer focus and chosen answer visible", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open two backup questions");
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("Hold before answering");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await notice(page).click();
  expect(
    await page.evaluate(() => matchMedia("(forced-colors: active)").matches),
  ).toBe(true);
  await expect(
    panel(page).getByTestId("open-question-choice").first(),
  ).toBeEnabled();
  await panel(page).getByTestId("open-question-details").first().focus();
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    return active?.getAttribute("data-testid") ?? "";
  });
  expect(focused).toBe("open-question-choice");
  const ring = await page.evaluate(() => {
    const active = document.activeElement as HTMLElement;
    const style = getComputedStyle(active);
    return {
      style: style.outlineStyle,
      width: parseFloat(style.outlineWidth),
      color: style.outlineColor,
      row: active.getBoundingClientRect().height,
    };
  });
  expect(ring.style).not.toBe("none");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.color).not.toBe("rgba(0, 0, 0, 0)");
  expect(ring.row).toBeGreaterThanOrEqual(32);
  const first = panel(page).locator(".ah-question-item").first();
  await first.getByTestId("open-question-choice").first().click();
  await expect(panel(page)).not.toContainText("May I delete the old backups?");
  await expect(
    panel(page).getByTestId("open-question-inline-answer"),
  ).toBeVisible();
});

test("@open-question-look a real double press answers only the first question", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 900 });
  // Exercise the guard even when the next row moves under the pointer at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await openQuestionsAndSettle(page, "Fixture: open guard questions");
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("Hold before answering");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await notice(page).click();
  const first = panel(page).locator(".ah-question-item").first();
  const second = panel(page).locator(".ah-question-item").nth(1);
  const secondText = await second.locator(".ah-question-text").innerText();
  const choice = first.getByTestId("open-question-choice").first();
  await expect(choice).toBeEnabled();
  const box = await choice.boundingBox();
  expect(box).not.toBeNull();
  const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.mouse.click(x, y);
  await expect(panel(page).locator(".ah-question-item")).toHaveCount(1);
  const next = panel(page)
    .locator(".ah-question-item")
    .filter({ hasText: secondText });
  const underPointer = next.getByTestId("open-question-choice");
  const target = await underPointer.evaluateAll(
    (rows, { x, y }) =>
      rows.findIndex((row) => row.contains(document.elementFromPoint(x, y))),
    { x, y },
  );
  expect(target).toBeGreaterThanOrEqual(0);
  const targetRow = underPointer.nth(target);
  await expect(targetRow).toBeEnabled();
  const label = await targetRow.locator("strong").innerText();
  const queued = page.getByRole("listitem").filter({ hasText: label });
  await page.clock.runFor(250);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await expect(next).toBeVisible();
  await expect(targetRow).toBeEnabled();
  // The same coordinates do send that answer once the guard expires. The
  // last answer closes the panel, so look for it in the native queue.
  await page.clock.runFor(251);
  await page.mouse.click(x, y);
  await expect(panel(page)).toHaveCount(0);
  await expect(queued).toBeVisible();
});
