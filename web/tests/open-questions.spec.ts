import { workerHostPort } from "../test-ports.mjs";
import { openHeaderPanel, pressHeaderRow } from "./conversation-view";
import { createHostTest, expect, type Page } from "./worker-host";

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
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
    const file = await offerFile();
    const viewResponse = await page.request.get(
      `/fixture/view?target=${encodeURIComponent(conversation())}`,
    );
    expect(viewResponse.ok()).toBe(true);
    const view = (await viewResponse.json()).view_id;
    await send(page, `Fixture: ask about backups ${view} ${file} ${other}`);
    await notice(page).click();
    // The feature is off by default, even for an enriched native record.
    await expect(panel(page)).toContainText("May I delete");
    await expect(panel(page).getByTestId("open-question-details")).toHaveCount(
      0,
    );
    await expect(panel(page).getByTestId("open-question-web-link")).toHaveCount(
      0,
    );
    const session = await (await page.request.get("/auth/session")).json();
    const saved = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { experimental: { "open-question-pages": true } },
    });
    expect(saved.ok()).toBe(true);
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
    await expect(questionPage.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(
      questionPage.locator("strong").filter({ hasText: "two archives" }),
    ).toBeVisible();
    await questionPage.getByTestId("open-question-prepared").click();
    await expect(questionPage).toContainText("Copies of the sample catalog.");
    await expect(
      questionPage.getByTestId("open-question-choice").first(),
    ).toHaveAttribute("data-recommended", "true");
    await info.attach(`question-page-${width}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    if (width === 1440) {
      await page.request.get("/fixture/scenario?value=pi-visual-hold");
      await page
        .getByTestId("message-input")
        .fill("Compare the archive sizes.");
      await page.getByTestId("send").click();
      await expect(
        questionPage
          .getByRole("status")
          .filter({ hasText: /finishes its current turn/ }),
      ).toBeVisible();
      await expect(
        questionPage.getByTestId("open-question-choice").first(),
      ).toBeDisabled();
      await page.request.get("/fixture/scenario?value=ready");
      await expect(
        questionPage.getByTestId("open-question-choice").first(),
      ).toBeEnabled();
    }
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
    await info.attach(`answer-explain-${width}`, {
      body: await page.screenshot(),
      contentType: "image/png",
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

test("an escalated worker ask stays hidden while the agent's own questions show", async ({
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
  await expect(notice(page)).toHaveCount(0);
  await pill.click();
  const row = page.getByTestId("spinoff-ui-test-ok");
  const state = row.locator(".ah-bg-word");
  await expect(state).toHaveText(
    /odottaa pääagenttia|waiting for the main agent/,
  );
  await expect(state).toHaveAttribute("data-tone", "muted");
  await expect(row).not.toContainText(question);
  await row.click();
  const view = page.locator(".ah-worker-frame");
  await expect(view).toContainText("Kesäajan vaihde puuttuu testeistä.");
  await expect(view).not.toContainText(question);
  await expect(view.getByTestId("worker-parent-ask")).toHaveCount(0);
  await page.getByTestId("parent-top").click();

  await send(page, "Fixture: open two questions");
  await expect(notice(page)).toContainText(/2 (avointa|open)/);
  await notice(page).click();
  await expect(panel(page)).toContainText("What budget should we use?");
  await expect(panel(page)).not.toContainText(question);
  await expect(panel(page).locator('[data-source="agent"]')).toHaveCount(2);
  await expect(panel(page).getByTestId("open-question-jump")).toHaveCount(0);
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
