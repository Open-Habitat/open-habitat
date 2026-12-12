import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { openedConversation, pressHeaderRow } from "./conversation-view";
import { expect, test } from "./worker-host";

const prefill = "First line\n</textarea><img src=x>";
const title = "Edit <script>plan</script>";
const questionPath = "**/api/v1/conversations/*/question";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

async function openQuestion(
  page: Page,
  {
    explainLanguage,
    truncated = false,
  }: { explainLanguage?: "fi" | "en-US"; truncated?: boolean } = {},
) {
  let pending = true;
  await page.route("**/api/v1/conversations/*/status", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.pending_question = pending
      ? {
          request_id: "edit-demo",
          question_kind: "editor",
          prompt: title,
          choices: [],
          editor: { prefill, truncated },
        }
      : null;
    await route.fulfill({ response, json: body });
  });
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
  const question = page.getByTestId("agent-question");
  const editor = question
    .getByRole("textbox")
    .and(page.getByTestId("question-editor"));
  await expect(editor).toHaveValue(prefill);
  return {
    question,
    editor,
    retire: () => {
      pending = false;
    },
  };
}

for (const shortcut of ["Control+Enter", "Meta+Enter"]) {
  test(`editor preserves lines and answers once with ${shortcut}`, async ({
    page,
  }) => {
    const { editor, question, retire } = await openQuestion(page);
    await expect(question).toContainText(title);
    await expect(question.locator("script, img")).toHaveCount(0);
    const writes: unknown[] = [];
    await page.route(questionPath, async (route) => {
      writes.push(route.request().postDataJSON());
      retire();
      await route.fulfill({
        json: {
          schema_version: 1,
          request_id: "edit-demo",
          state: "uncertain",
        },
      });
    });
    await editor.fill("Changed first line");
    await editor.press("End");
    await editor.press("Enter");
    await editor.pressSequentially("Changed second line");
    await expect(editor).toHaveValue("Changed first line\nChanged second line");
    expect(writes).toEqual([]);
    await editor.press(shortcut);
    await expect(question).toHaveCount(0);
    expect(writes).toEqual([
      {
        request_id: "edit-demo",
        action: "answer",
        value: "Changed first line\nChanged second line",
      },
    ]);
  });
}

test("Escape cancels the editor without returning the unsent draft", async ({
  page,
}) => {
  const { editor, question, retire } = await openQuestion(page);
  const writes: unknown[] = [];
  await page.route(questionPath, async (route) => {
    writes.push(route.request().postDataJSON());
    retire();
    await route.fulfill({
      json: { schema_version: 1, request_id: "edit-demo", state: "uncertain" },
    });
  });
  await editor.fill("Keep this out of the reply");
  await editor.press("Escape");
  await expect(question).toHaveCount(0);
  expect(writes).toEqual([{ request_id: "edit-demo", action: "cancel" }]);
});

test("an incomplete prefill can be read or cancelled but not sent", async ({
  page,
}) => {
  const { editor, question, retire } = await openQuestion(page, {
    truncated: true,
  });
  const writes: unknown[] = [];
  await page.route(questionPath, async (route) => {
    writes.push(route.request().postDataJSON());
    retire();
    await route.fulfill({
      json: { schema_version: 1, request_id: "edit-demo", state: "uncertain" },
    });
  });
  await expect(editor).not.toBeEditable();
  await expect(question.getByTestId("question-answer")).toHaveCount(0);
  await editor.press("Control+Enter");
  await question.getByTestId("question-cancel").click();
  await expect(question).toHaveCount(0);
  expect(writes).toEqual([{ request_id: "edit-demo", action: "cancel" }]);
});

test("an editor answer racing native settlement retires without retry", async ({
  page,
}) => {
  const { editor, question, retire } = await openQuestion(page);
  let finish!: () => void;
  const settle = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let writes = 0;
  await page.route(questionPath, async (route) => {
    writes++;
    await settle;
    await route.fulfill({ status: 409, json: { code: "control_uncertain" } });
  });
  await editor.press("Control+Enter");
  try {
    await expect.poll(() => writes).toBe(1);
    await expect(question.getByRole("button")).toHaveCount(0);
    retire(); // The authoritative status no longer carries this question.
  } finally {
    finish();
  }
  await expect(question).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("message-input")).toBeVisible();
  await expect(question).toHaveCount(0);
  expect(writes).toBe(1);
});

for (const language of ["fi", "en-US"] as const) {
  test(`Explain maps the editor and withholds its answer (${language})`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const { editor, question } = await openQuestion(page, {
      explainLanguage: language,
    });
    await openedConversation(page);
    const card = page.getByTestId("explain-card");
    const sent: unknown[] = [];
    await page.route(questionPath, async (route) => {
      sent.push(route.request().postDataJSON());
      await route.fulfill({ status: 409, json: { code: "control_uncertain" } });
    });
    await pressHeaderRow(page, "explain");
    // Point away from the initial situation card, which covers the editor.
    await page.getByTestId("account-menu-trigger").hover();
    await expect(page.getByTestId("explain-state-card")).toHaveCount(0);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await editor.hover();
      await expect(card).toHaveAttribute("data-card", "V46");
      await expect(card).toBeInViewport();
      const output = process.env.OH_EDITOR_EVIDENCE;
      if (output && info.repeatEachIndex === 0) {
        const path = join(output, `${language}-${width}`);
        await page.screenshot({ path: `${path}.png` });
        await writeFile(`${path}.html`, await page.content());
      }
      await editor.press("Control+Enter");
      await expect(page.locator(".ah-explain-toast")).toBeVisible();
      await expect(editor).toHaveValue(prefill);
      for (const [action, id] of [
        ["answer", "V47"],
        ["cancel", "V48"],
      ]) {
        const button = question.getByTestId(`question-${action}`);
        await button.hover();
        await expect(card).toHaveAttribute("data-card", id);
        await button.press("Enter");
        await expect(editor).toBeVisible();
      }
    }
    expect(sent).toEqual([]);
  });
}

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("fits the editor and can send an empty answer by touch", async ({
    page,
  }) => {
    const { editor, question, retire } = await openQuestion(page);
    await editor.scrollIntoViewIfNeeded();
    const field = await editor.boundingBox();
    expect(field?.x).toBeGreaterThanOrEqual(0);
    expect(field && field.x + field.width).toBeLessThanOrEqual(390);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="agent-question"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    const writes: unknown[] = [];
    await page.route(questionPath, async (route) => {
      writes.push(route.request().postDataJSON());
      retire();
      await route.fulfill({
        json: {
          schema_version: 1,
          request_id: "edit-demo",
          state: "uncertain",
        },
      });
    });
    await editor.fill("");
    await question.getByTestId("question-answer").tap();
    await expect(question).toHaveCount(0);
    expect(writes).toEqual([
      { request_id: "edit-demo", action: "answer", value: "" },
    ]);
  });
});
