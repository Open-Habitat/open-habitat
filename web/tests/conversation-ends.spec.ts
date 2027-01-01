import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { archiveFromHeader } from "./archive-proof";
import { pressHeaderRow } from "./conversation-view";
import { expect, test } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const id = "11111111-1111-4111-8111-111111111111";
const url = `/agents/pi:${id}`;
const readURL = `/api/v1/account/read-positions/${id}`;
const checkpoint = "search149-reply";
const tail = "search159-reply";
const firstMessage = "Retkioppaan suunnittelu";
const stream = (page: Page) => page.getByTestId("conversation-stream");
const field = (page: Page) => page.getByTestId("message-input");
const unread = (page: Page) => page.locator("[data-away-unread]");
const next = (page: Page) => page.getByTestId("jump-new-since-away");
const end = (page: Page) => page.getByTestId("jump-to-end");
const undo = (page: Page) => page.getByTestId("undo-read-through");
const gap = (page: Page) =>
  stream(page).evaluate(
    (el) => el.scrollHeight - el.clientHeight - el.scrollTop,
  );
const top = (page: Page) => stream(page).evaluate((el) => el.scrollTop);

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
  reducedMotion: "reduce",
});

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
}

async function seedReadPosition(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=search")).status(),
  ).toBe(204);
  await signIn(page);
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const response = await page.request.put(readURL, {
    headers: { Origin: new URL(page.url()).origin, "X-Agent-Host-CSRF": csrf },
    data: { base_rev: 0, base_put_back: 0, checkpoint, reply_seen: checkpoint },
  });
  expect((await response.json()).applied).toBe(true);
}

async function open(page: Page) {
  await page.goto(url);
  await expect(end(page)).toBeVisible();
  await expect(next(page)).toContainText("Seuraava lukematon");
  await expect(stream(page)).not.toHaveAttribute("data-positioning-history");
}

async function readPosition(page: Page) {
  const response = await page.request.get("/api/v1/account/read-positions");
  expect(response.ok()).toBe(true);
  return (await response.json()).positions.find(
    (row: { conversation_id: string }) => row.conversation_id === id,
  )?.read_position;
}

function capturePlace(page: Page) {
  return stream(page).evaluate((viewport) => {
    const top = viewport.getBoundingClientRect().top;
    for (const row of viewport.querySelectorAll<HTMLElement>(
      "[data-away-entry]",
    )) {
      const rect = row.getBoundingClientRect();
      if (rect.bottom > top)
        return {
          key: row.dataset.awayEntry,
          offset: Math.round(rect.top - top),
        };
    }
  });
}

test("split control marks the shared position and Undo restores the scroll anchor and marks", async ({
  page,
  browser,
}) => {
  await seedReadPosition(page);
  const other = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    locale: "fi-FI",
  });
  try {
    const reader = await other.newPage();
    await signIn(reader);
    await open(reader);
    await open(page);
    const prior = await capturePlace(page);
    expect(prior).toBeDefined();
    await expect(end(page)).toHaveAccessibleName(
      "Loppuun ja merkitse luetuksi",
    );
    await expect(page.locator(".ah-conversation-split")).toContainText(
      "Loppuun",
    );
    await end(page).click();
    await expect(undo(page)).toBeFocused();
    await expect.poll(() => gap(page)).toBeLessThan(2);
    await expect(unread(page)).toHaveCount(0);
    await expect(unread(reader)).toHaveCount(0);
    expect((await readPosition(reader)).checkpoint).toBe(tail);
    // Undo must be available without leaving the conversation.
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await readPosition(page)).put_back).toBe(1);
    await expect(unread(page).first()).toBeAttached();
    await expect.poll(() => capturePlace(page)).toEqual(prior);
    await expect(unread(reader).first()).toBeAttached();
    const restored = await readPosition(reader);
    expect(restored.checkpoint).not.toBe(tail);
    expect(restored.reply_seen).not.toBe(tail);
  } finally {
    await other.close();
  }
});

test("a terminal-started history pages all the way back and offers Stop", async ({
  page,
}) => {
  await seedReadPosition(page);
  await open(page);
  let requests = 0;
  let release!: () => void;
  const blocked = new Promise<void>((done) => {
    release = done;
  });
  await page.route(/\/history\?.*before=/, async (route) => {
    if (++requests === 1) await blocked;
    await route.continue();
  });
  const initial = await capturePlace(page);
  await stream(page).focus();
  await page.keyboard.press("Control+Home");
  const stop = page.getByTestId("stop-finding-beginning");
  await expect(stop).toBeVisible();
  await expect.poll(() => requests).toBe(1);
  await stop.click();
  release();
  await expect(stop).toHaveCount(0);
  await expect.poll(() => capturePlace(page)).toEqual(initial);
  const first = stream(page).getByText(firstMessage, { exact: true });
  await expect(first).toHaveCount(0);
  await stream(page).focus();
  await page.keyboard.press("Control+Home");
  await expect.poll(() => top(page)).toBeLessThan(2);
  await expect(first).toBeInViewport();
  await page.keyboard.press("Control+End");
  await expect(undo(page)).toBeVisible();
  await expect.poll(() => gap(page)).toBeLessThan(2);
});

test("an empty composer jumps; a filled composer first moves the caret", async ({
  page,
}) => {
  await signIn(page);
  await startEmptyConversation(page);
  await expect(field(page)).toBeEnabled();
  await field(page).fill("Show a synthetic reply.");
  await page.getByTestId("send").click();
  await expect(page.locator(".ah-turn-reply").last()).toContainText(
    "Show a synthetic reply.",
    { timeout: 20000 },
  );
  await page.addStyleTag({
    content: ".ah-feed > li[data-kind=user] { min-height: 1200px }",
  });
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await field(page).focus();
  await page.keyboard.press("Control+Home");
  await expect.poll(() => top(page)).toBeLessThan(2);
  const draft = "The draft stays where I left it.";
  await field(page).fill(draft);
  const caret = () =>
    field(page).evaluate((el) => (el as HTMLTextAreaElement).selectionStart);
  await field(page).evaluate((el) =>
    (el as HTMLTextAreaElement).setSelectionRange(0, 0),
  );
  await page.keyboard.press("Control+End");
  expect(await caret()).toBe(draft.length);
  expect(await top(page)).toBeLessThan(2);
  await page.keyboard.press("Control+End");
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue(draft);
});

test("an archived conversation keeps the end keys", async ({ page }) => {
  expect(
    (await page.request.get("/fixture/taskfleet?status=empty")).status(),
  ).toBe(204);
  await signIn(page);
  const agent = await startEmptyConversation(page);
  await field(page).fill("A transcript to archive.");
  await page.getByTestId("send").click();
  await expect(page.locator(".ah-turn-reply").last()).toContainText(
    "A transcript to archive.",
    { timeout: 20000 },
  );
  await archiveFromHeader(page);
  await page.goto(`/agents/${agent}`);
  await expect(page.getByTestId("archived-foot")).toBeVisible();
  await expect(stream(page)).not.toHaveAttribute("data-positioning-history");
  await page.addStyleTag({
    content: ".ah-feed > li[data-kind=user] { min-height: 1200px }",
  });
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await stream(page).focus();
  await page.keyboard.press("Control+Home");
  await expect.poll(() => top(page)).toBeLessThan(2);
  await page.keyboard.press("Control+End");
  await expect.poll(() => gap(page)).toBeLessThan(2);
});

test("a refused write keeps its marks and explains the failure at the jump", async ({
  page,
}) => {
  await seedReadPosition(page);
  await open(page);
  await page.route(`**${readURL}`, async (route) => {
    if (route.request().method() === "PUT")
      await route.fulfill({ status: 422 });
    else await route.continue();
  });
  const before = await unread(page).count();
  await end(page).click();
  await expect(
    page.getByText("Luetuksi merkitsemistä ei voitu vahvistaa."),
  ).toBeVisible();
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await expect(undo(page)).toHaveCount(0);
  expect(await unread(page).count()).toBe(before);
  expect((await readPosition(page)).checkpoint).toBe(checkpoint);
});

test("Mac key map leaves other text, menus, editor and VoiceOver modifiers alone", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "platform", { value: "MacIntel" }),
  );
  await seedReadPosition(page);
  await open(page);
  await expect(stream(page)).toHaveAttribute(
    "aria-keyshortcuts",
    "Meta+ArrowUp Meta+ArrowDown",
  );
  await expect(end(page)).toHaveAttribute("title", /⌘↓/);
  const ignored = await stream(page).evaluate((el) => {
    const dispatch = (target: EventTarget, options = {}) =>
      target.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          code: "ArrowDown",
          metaKey: true,
          bubbles: true,
          cancelable: true,
          ...options,
        }),
      );
    const outsider = document.createElement("textarea");
    const menu = document.createElement("div");
    const editor = document.createElement("div");
    menu.setAttribute("role", "menu");
    editor.className = "cm-editor";
    const results = [outsider, menu, editor].map((node) => {
      el.append(node);
      const leftAlone = dispatch(node);
      node.remove();
      return leftAlone;
    });
    return [...results, dispatch(el, { ctrlKey: true, altKey: true })];
  });
  expect(ignored).toEqual([true, true, true, true]);
  await expect(undo(page)).toHaveCount(0);
  await stream(page).focus();
  await page.keyboard.press("Meta+ArrowDown");
  await expect(undo(page)).toBeVisible();
});

for (const language of ["fi", "en-US"] as const) {
  test(`Explain mode names the two actions and waits before marking (${language})`, async ({
    page,
  }) => {
    await seedReadPosition(page);
    const { csrf } = await (await page.request.get("/auth/session")).json();
    const preferences = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": csrf,
      },
      data: { language },
    });
    expect(preferences.ok()).toBe(true);
    await page.goto(url);
    await expect(end(page)).toBeVisible();
    await pressHeaderRow(page, "explain", "keyboard");
    await expect(page.getByTestId("explain-bar")).toBeVisible();
    const card = page.getByTestId("explain-card");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await next(page).hover();
      await expect(card).toHaveAttribute("data-card", "K36");
      await expect(card).toContainText(
        language === "fi" ? "Seuraava lukematon" : "Next unread",
      );
      if (process.env.OH_ENDS_CAPTURES)
        await page.screenshot({
          path: `${process.env.OH_ENDS_CAPTURES}/explain-next-${width}-${language}.png`,
        });
      await end(page).hover();
      await expect(card).toHaveAttribute("data-card", "K42");
      await expect(card).toContainText(
        language === "fi" ? "Loppuun" : "To the end",
      );
      const box = await card.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= width + 1).toBe(true);
      if (process.env.OH_ENDS_CAPTURES)
        await page.screenshot({
          path: `${process.env.OH_ENDS_CAPTURES}/explain-${width}-${language}.png`,
        });
    }
    const box = await end(page).boundingBox();
    if (!box) throw new Error("end button not laid out");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(undo(page)).toHaveCount(0);
    expect((await readPosition(page)).checkpoint).not.toBe(tail);
  });
}

test("split and Undo at 390, 900 and 1280 pixels in light and dark", async ({
  page,
}) => {
  const capture = process.env.OH_ENDS_CAPTURES;
  await seedReadPosition(page);
  await open(page);
  for (const width of [390, 900, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        colorScheme,
      );
      await expect(end(page)).toBeVisible();
      const main = await next(page).boundingBox();
      const secondary = await end(page).boundingBox();
      if (!main || !secondary) throw new Error("split control not laid out");
      expect(main.width).toBeGreaterThan(secondary.width);
      expect(secondary.width).toBeGreaterThanOrEqual(44);
      expect(main.height).toBe(secondary.height);
      expect(Math.abs(main.x + main.width - secondary.x)).toBeLessThan(2);
      expect(secondary.x + secondary.width).toBeLessThanOrEqual(width);
      if (capture)
        await page.screenshot({
          path: `${capture}/split-${width}-${colorScheme}.png`,
        });
      await end(page).click();
      await expect(undo(page)).toBeVisible();
      if (capture)
        await page.screenshot({
          path: `${capture}/undo-${width}-${colorScheme}.png`,
        });
      await undo(page).click();
      await expect(end(page)).toBeVisible();
    }
  }
});
