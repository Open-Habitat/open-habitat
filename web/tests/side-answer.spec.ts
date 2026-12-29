import { mkdirSync, writeFileSync } from "node:fs";
import { hostOrigin } from "../test-ports.mjs";
import { experimentLanded } from "./experiment-catalog";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// A side answer (ADR 0055) through the real gateway and daemon against the
// synthetic Pi. The feature is off by default; when on, one question beside a
// running turn receives a private companion reply outside the prompt queue.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
test.skip(
  !experimentLanded("side-answer"),
  "@proto-conversation-branch: side answers are withheld until sign-in is safe",
);
test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

async function headers(page: Page) {
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf as string,
  };
}

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function enableSideAnswer(page: Page, on: boolean) {
  const response = await page.request.put("/api/v1/account/preferences", {
    headers: await headers(page),
    data: { experimental: { "side-answer": on } },
  });
  expect(response.ok()).toBe(true);
}

async function openConversation(page: Page) {
  await page.goto("/workspaces");
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const model = await page.request.post("/api/v1/pi/models", {
    headers: await headers(page),
    data: { provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high" },
  });
  expect(model.ok()).toBe(true);
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId("send").click();
}

const answerText = "Sivuvastaus: 58 vastaajaa 412:sta.";

async function whileOriginalHeld(page: Page, exercise: () => Promise<void>) {
  const scenario = "/fixture/scenario?value=";
  expect((await page.request.get(`${scenario}pi-visual-hold`)).status()).toBe(
    204,
  );
  try {
    await exercise();
  } finally {
    expect((await page.request.get(`${scenario}ready`)).status()).toBe(204);
  }
}

test("side answer is off by default and leaves the field unchanged", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page);
  await openConversation(page);
  await send(page, "synthetic long working first");
  await expect(page.getByTestId("composer-stop")).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByTestId("side-ask")).toHaveCount(0);
  const field = page.getByTestId("message-input");
  await field.fill("/sivu");
  await expect(page.getByTestId("composer-command-sivu")).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`side answer asks, waits, carries, closes and reopens (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await enableSideAnswer(page, true);
    await page.reload();
    await openConversation(page);
    await send(page, "synthetic long working first");
    const field = page.getByTestId("message-input");
    await expect(page.getByTestId("side-ask")).toBeVisible({ timeout: 20000 });
    await page.getByTestId("side-ask").click();
    await expect(page.getByTestId("aside-hint")).toBeVisible();
    await expect(page.getByTestId("composer-mode")).toBeHidden();
    await send(page, "synthetic side slow question");
    await expect(page.getByTestId("side-card")).toBeVisible();
    await expect(page.getByTestId("side-card")).toContainText(
      "synthetic side slow question",
    );
    await expect(page.getByTestId("side-card")).toContainText(
      "Etsii vastausta",
    );
    await expect(page.getByTestId("side-card")).toContainText(answerText, {
      timeout: 20000,
    });
    // The running turn was untouched.
    await expect(page.locator(".ah-agent-header")).toContainText(
      "Työskentelee",
    );
    await page.getByTestId("side-close").click();
    await expect(page.getByTestId("side-card")).toHaveCount(0);
    await expect(page.getByTestId("side-reopen")).toBeVisible();
    await page.getByTestId("side-reopen").click();
    await expect(page.getByTestId("side-card")).toContainText(answerText);
    await page.getByTestId("side-to-draft").click();
    await expect(field).toHaveValue(
      `Ota huomioon: ”${answerText.replace(/\*\*/g, "")}”`,
    );
    // The next message clears the answer.
    await send(page, "seuraava viesti");
    await expect(page.getByTestId("side-card")).toHaveCount(0);
    await expect(page.getByTestId("side-reopen")).toHaveCount(0);
  });
}

test("a side question starting with ! stays a question", async ({ page }) => {
  test.setTimeout(120000);
  await signIn(page);
  for (const data of [
    { language: "fi" },
    { experimental: { "side-answer": true } },
  ]) {
    const saved = await page.request.put("/api/v1/account/preferences", {
      headers: await headers(page),
      data,
    });
    expect(saved.ok()).toBe(true);
  }
  await page.reload();
  await openConversation(page);
  await send(page, "synthetic long working bang");
  await expect(page.getByTestId("side-ask")).toBeVisible({ timeout: 20000 });
  await page.getByTestId("side-ask").click();
  const field = page.getByTestId("message-input");
  await field.fill("!touch side-probe");
  expect(field).toHaveValue("!touch side-probe");
  await field.press("Enter");
  await expect(page.getByTestId("side-card")).toBeVisible();
  await expect(page.getByTestId("side-card")).toContainText(
    "!touch side-probe",
  );
  await expect(page.getByTestId("side-card")).toContainText(answerText, {
    timeout: 20000,
  });
});

test("carrying a side answer keeps an unfinished draft before it", async ({
  page,
}) => {
  test.setTimeout(120000);
  await signIn(page);
  for (const data of [
    { language: "fi" },
    { experimental: { "side-answer": true } },
  ]) {
    const saved = await page.request.put("/api/v1/account/preferences", {
      headers: await headers(page),
      data,
    });
    expect(saved.ok()).toBe(true);
  }
  await page.reload();
  await openConversation(page);
  await send(page, "synthetic long working draft");
  await expect(page.getByTestId("side-ask")).toBeVisible({ timeout: 20000 });
  await page.getByTestId("side-ask").click();
  const field = page.getByTestId("message-input");
  await field.fill("synthetic side fast question");
  await field.press("Enter");
  await expect(page.getByTestId("side-card")).toContainText(answerText, {
    timeout: 20000,
  });
  await field.fill("Oma kesken oleva viesti");
  await page.getByTestId("side-to-draft").click();
  await expect(field).toHaveValue(
    `Oma kesken oleva viesti\n\nOta huomioon: ”${answerText.replace(/\*\*/g, "")}”`,
  );
});

for (const language of ["fi", "en-US"]) {
  test(`side answer /command and failure in ${language}`, async ({ page }) => {
    test.setTimeout(120000);
    await signIn(page);
    for (const data of [
      { language },
      { experimental: { "side-answer": true } },
    ]) {
      const saved = await page.request.put("/api/v1/account/preferences", {
        headers: await headers(page),
        data,
      });
      expect(saved.ok()).toBe(true);
    }
    await page.reload();
    await openConversation(page);
    await send(page, "synthetic long working second");
    const field = page.getByTestId("message-input");
    await expect(page.getByTestId("side-ask")).toBeVisible({ timeout: 20000 });
    await field.fill(language === "fi" ? "/sivu" : "/aside");
    await expect(
      page.getByTestId(
        language === "fi" ? "composer-command-sivu" : "composer-command-aside",
      ),
    ).toBeVisible();
    await field.press("Enter");
    await expect(page.getByTestId("aside-hint")).toBeVisible();
    await field.fill("synthetic side failure question");
    await page.reload();
    await expect(page.getByTestId("aside-hint")).toBeVisible();
    await expect(field).toHaveValue("synthetic side failure question");
    await expect(page.getByTestId("send")).toBeEnabled();
    await field.press("Enter");
    const card = page.getByTestId("side-card");
    await expect(card).toBeVisible({ timeout: 20000 });
    await expect(card).toContainText("synthetic side failure question");
    await expect(card.getByTestId("side-retry")).toBeVisible({
      timeout: 20000,
    });
    // A failed answer keeps the question and the retry.
    await expect(card).toContainText(
      language === "fi" ? "Vastausta ei saatu" : "No answer was received",
    );
    await card.getByTestId("side-retry").click();
    await expect(card.getByTestId("side-retry")).toBeVisible({
      timeout: 20000,
    });
  });
}

for (const width of [1440, 390]) {
  test(`side answer stays visible when the original asks its own question (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await enableSideAnswer(page, true);
    await page.reload();
    await openConversation(page);
    await whileOriginalHeld(page, async () => {
      await send(page, "synthetic permission later");
      const field = page.getByTestId("message-input");
      await expect(page.getByTestId("side-ask")).toBeVisible({
        timeout: 20000,
      });
      await page.getByTestId("side-ask").click();
      await field.fill("synthetic side fast question");
      await field.press("Enter");
      await expect(page.getByTestId("side-card")).toContainText(answerText, {
        timeout: 20000,
      });
    });
    await expect(page.getByTestId("permission-question")).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByTestId("side-card")).toBeVisible();
    await expect(page.getByTestId("side-card")).toContainText(answerText);
  });
}

for (const width of [1440, 390]) {
  test(`side answer stays open when the original finishes (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await enableSideAnswer(page, true);
    await page.reload();
    await openConversation(page);
    await whileOriginalHeld(page, async () => {
      await send(page, "hidas original finishes");
      const field = page.getByTestId("message-input");
      await expect(page.getByTestId("side-ask")).toBeVisible({
        timeout: 20000,
      });
      await page.getByTestId("side-ask").click();
      await field.fill("synthetic side fast question");
      await field.press("Enter");
      await expect(page.getByTestId("side-card")).toContainText(answerText, {
        timeout: 20000,
      });
    });
    const finished = page.getByText('Kysyit: "hidas original finishes"').last();
    await expect(finished).toBeVisible({ timeout: 20000 });
    await expect(finished).toBeInViewport({ ratio: 0.1 });
    await expect(page.getByTestId("side-card")).toBeVisible();
    await expect(page.getByTestId("side-card")).toContainText(answerText);
  });
}

test("side answer says when it rests on the latest part of the conversation", async ({
  page,
}) => {
  test.setTimeout(120000);
  await signIn(page);
  await enableSideAnswer(page, true);
  await page.reload();
  await openConversation(page);
  await send(page, "synthetic long history seed");
  await expect(
    page.getByText("Synthetic long history seeded.").last(),
  ).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  await whileOriginalHeld(page, async () => {
    await send(page, "hidas original finishes");
    const field = page.getByTestId("message-input");
    await expect(page.getByTestId("side-ask")).toBeVisible({ timeout: 20000 });
    await expect(field).toHaveValue("");
    await page.getByTestId("side-ask").click();
    await expect(page.getByTestId("aside-hint")).toBeVisible();
    const question = "synthetic side fast question";
    await field.fill(question);

    // Lose status while restoring a side draft. Neither Enter nor the
    // button may send that text to the main conversation or its queue.
    const mainPosts: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        /\/(send|steer|follow_up)$/.test(request.url())
      )
        mainPosts.push(request.postData() ?? "");
    });
    const statusPath = "**/api/v1/conversations/*/status";
    await page.route(statusPath, (route) => route.fulfill({ status: 503 }));
    await page.reload();
    await expect(field).toHaveValue(question);
    await expect(page.getByTestId("aside-hint")).toBeVisible();
    await field.press("Enter");
    await expect(field).toHaveValue(question);

    await page.unroute(statusPath);
    await page.reload();
    await expect(page.getByTestId("aside-hint")).toBeVisible();
    await page.getByTestId("send").click();
    await expect(page.getByTestId("side-card")).toContainText(answerText, {
      timeout: 20000,
    });
    await expect(page.getByTestId("side-limited")).toBeVisible();
    expect(mainPosts.filter((body) => body.includes(question))).toEqual([]);
  });
});

test("side answer explanation covers its controls", async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await enableSideAnswer(page, true);
  await page.request.put("/api/v1/account/preferences", {
    headers: await headers(page),
    data: { experimental: { "explain-mode": true } },
  });
  await page.reload();
  await openConversation(page);
  await send(page, "synthetic long working explain");
  await expect(page.getByTestId("side-ask")).toBeVisible({ timeout: 20000 });
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-explain").click();
  const card = page.getByTestId("explain-card");
  await page.getByTestId("side-ask").hover();
  await expect(card).toHaveAttribute("data-card", "SK01");
  await page.getByTestId("side-ask").click();
  await expect(page.getByTestId("aside-hint")).toBeVisible();
  await page.getByTestId("side-cancel").hover();
  await expect(card).toHaveAttribute("data-card", "SK07");
});

test("side answer screenshots", async ({ page }) => {
  const dir = process.env.OH_SIDE_ANSWER_SHOTS;
  if (!dir) return;
  test.setTimeout(180000);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const metrics: Record<string, unknown> = {};
  const measure = async (name: string, selectors: string[]) => {
    void name;
    return page.evaluate((selectors) => {
      const box = (sel: string) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const c = getComputedStyle(el);
        return {
          x: Math.round(r.x * 100) / 100,
          y: Math.round(r.y * 100) / 100,
          width: Math.round(r.width * 100) / 100,
          height: Math.round(r.height * 100) / 100,
          display: c.display,
          padding: c.padding,
          gap: c.gap,
          borderBottom: c.borderBottom,
          borderRadius: c.borderRadius,
          background: c.backgroundColor,
          fontSize: c.fontSize,
          color: c.color,
          maxHeight: c.maxHeight,
          overflowY: c.overflowY,
        };
      };
      return Object.fromEntries(selectors.map((sel) => [sel, box(sel)]));
    }, selectors);
  };
  await signIn(page);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of ["fi", "en-US"]) {
      for (const data of [
        { language },
        { experimental: { "side-answer": true } },
      ]) {
        const saved = await page.request.put("/api/v1/account/preferences", {
          headers: await headers(page),
          data,
        });
        expect(saved.ok()).toBe(true);
      }
      await page.reload();
      await openConversation(page);
      await send(page, `synthetic long working shot ${width} ${language}`);
      await expect(page.getByTestId("side-ask")).toBeVisible({
        timeout: 20000,
      });
      const tag = `${width}-${language}`;
      metrics[`${tag}-ask`] = await measure(`${tag}-ask`, [
        '[data-testid="side-ask"]',
        ".ah-side-ask",
        ".ah-cbox",
      ]);
      await page.getByTestId("side-ask").click();
      await expect(page.getByTestId("aside-hint")).toBeVisible();
      await page.screenshot({ path: `${dir}/asking-${tag}.png` });
      metrics[`${tag}-hint`] = await measure(`${tag}-hint`, [
        ".ah-side-hint",
        ".ah-side-hint > span",
        ".ah-side-hint > svg",
        ".ah-cbox",
      ]);
      const field = page.getByTestId("message-input");
      await field.fill("synthetic side question for the shot");
      await field.press("Enter");
      await expect(page.getByTestId("side-card")).toContainText(
        "Sivuvastaus: 58 vastaajaa 412:sta.",
        { timeout: 20000 },
      );
      await page.screenshot({ path: `${dir}/answer-${tag}.png` });
      metrics[`${tag}-card`] = await measure(`${tag}-card`, [
        '[data-testid="side-card"]',
        ".ah-side-card > header",
        ".ah-side-card-body",
        ".ah-side-q",
        ".ah-side-card > footer",
        ".ah-side-sees",
      ]);
      await page.getByTestId("side-close").click();
      await expect(page.getByTestId("side-reopen")).toBeVisible();
      await page.screenshot({ path: `${dir}/closed-${tag}.png` });
      metrics[`${tag}-closed`] = await measure(`${tag}-closed`, [
        ".ah-side-closed",
        ".ah-side-link",
      ]);
    }
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of ["fi", "en-US"]) {
      for (const data of [
        { language },
        { experimental: { "side-answer": true } },
      ]) {
        const saved = await page.request.put("/api/v1/account/preferences", {
          headers: await headers(page),
          data,
        });
        expect(saved.ok()).toBe(true);
      }
      await page.reload();
      await openConversation(page);
      await send(page, `synthetic long history seed ${width} ${language}`);
      await expect(
        page.getByText("Synthetic long history seeded.").last(),
      ).toBeVisible({ timeout: 20000 });
      await send(
        page,
        `synthetic long working shot limited ${width} ${language}`,
      );
      await expect(page.getByTestId("side-ask")).toBeVisible({
        timeout: 20000,
      });
      await page.getByTestId("side-ask").click();
      const field = page.getByTestId("message-input");
      await field.fill("synthetic side fast question");
      await field.press("Enter");
      await expect(page.getByTestId("side-limited")).toBeVisible({
        timeout: 20000,
      });
      const tag = `${width}-${language}-limited`;
      await page.screenshot({ path: `${dir}/limited-${tag}.png` });
      metrics[`${tag}-card`] = await measure(`${tag}-card`, [
        '[data-testid="side-card"]',
        '[data-testid="side-limited"]',
        ".ah-side-sees",
      ]);
    }
  }
  writeFileSync(`${dir}/metrics.json`, JSON.stringify(metrics, null, 2));
});
