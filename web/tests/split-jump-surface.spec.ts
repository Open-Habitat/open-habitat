import { mkdirSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const captures = process.env.OH_SPLIT_JUMP_CAPTURES;

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
  reducedMotion: "reduce",
  deviceScaleFactor: 2,
});

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
}

async function readPosition(page: Page, id: string) {
  const response = await page.request.get("/api/v1/account/read-positions");
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as {
    positions: {
      conversation_id: string;
      read_position: Record<string, unknown>;
    }[];
  };
  return body.positions.find((entry) => entry.conversation_id === id)
    ?.read_position;
}

async function expectReplyTextBehind(page: Page) {
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const control = document.querySelector(".ah-conversation-split");
        const feed = document.querySelector(".ah-feed");
        const viewport = document.querySelector(".ah-conversation-stream");
        if (!control || !feed || !viewport)
          return { behind: false, reason: "missing split" };
        const box = control.getBoundingClientRect();
        if (!box.width || !box.height)
          return { behind: false, reason: "hidden split" };
        const overlaps = (rect: DOMRect) =>
          rect.width > 0 &&
          rect.height > 0 &&
          Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 1 &&
          Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1;
        const replyRects = () => {
          const found: { rect: DOMRect; text: string }[] = [];
          const walker = document.createTreeWalker(feed, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.textContent?.trim()) continue;
            if (!node.parentElement?.closest(".ah-message-reply .ah-prose"))
              continue;
            range.selectNodeContents(node);
            for (const rect of range.getClientRects())
              if (rect.width > 0 && rect.height > 0)
                found.push({
                  rect,
                  text: node.textContent.trim().slice(0, 40),
                });
          }
          return found;
        };
        const hits = replyRects().filter(({ rect }) => overlaps(rect));
        if (hits.length)
          return {
            behind: true,
            hits: hits.slice(0, 3).map(({ text }) => text),
          };
        const prose = [
          ...feed.querySelectorAll<HTMLElement>(".ah-message-reply .ah-prose"),
        ].sort(
          (a, b) =>
            b.getBoundingClientRect().height - a.getBoundingClientRect().height,
        )[0];
        if (!prose) return { behind: false, reason: "no reply prose" };
        const walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!node.textContent?.trim()) continue;
          range.selectNodeContents(node);
          const rect = [...range.getClientRects()].find(
            (candidate) => candidate.width > 0 && candidate.height > 0,
          );
          if (rect) {
            viewport.scrollTop += rect.top - (box.top + 4);
            return { behind: false, adjusted: true };
          }
        }
        return { behind: false, reason: "no reply text" };
      }),
    )
    .toMatchObject({ behind: true });
}

async function ground(locator: Locator) {
  return locator.evaluate((node) => {
    const split = node.closest(".ah-conversation-split");
    if (!split) throw new Error("split ancestor not found");
    let transparent = 1;
    const layers: { background: string; alpha: number; element: string }[] = [];
    let current: Element | null = node;
    while (current) {
      const background = getComputedStyle(current).backgroundColor;
      const match = background.match(/^rgba?\(([^)]+)\)$/);
      if (!match) throw new Error(`Unexpected background ${background}`);
      const parts = match[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      const alpha = parts.length > 3 ? parts[3] : 1;
      transparent *= 1 - alpha;
      layers.push({
        background,
        alpha,
        element:
          typeof current.className === "string"
            ? current.className
            : current.tagName,
      });
      if (current === split) break;
      current = current.parentElement;
    }
    if (current !== split) throw new Error("split ancestor not reached");
    return {
      alpha: 1 - transparent,
      background: getComputedStyle(node).backgroundColor,
      layers,
    };
  });
}

test("the split jump control keeps an opaque ground over a reply in every theme", async ({
  page,
}) => {
  test.setTimeout(120000);
  if (captures) mkdirSync(captures, { recursive: true });
  await signIn(page);
  const agent = await startEmptyConversation(page);
  const id = agent.replace(/^pi:/, "");
  const readURL = `/api/v1/account/read-positions/${id}`;
  const field = page.getByTestId("message-input");
  const send = page.getByTestId("send").and(page.locator('[data-mode="send"]'));
  const sendText = async (text: string, marker: string) => {
    await field.fill(text);
    await send.click();
    await expect(field).toHaveValue("");
    await expect(page.locator(".ah-turn-reply").last()).toContainText(marker, {
      timeout: 20000,
    });
  };
  await sendText("Ensimmäinen viesti.", "Ensimmäinen viesti.");
  await expect
    .poll(async () => (await readPosition(page, id))?.checkpoint)
    .toBeTruthy();
  const saved = await readPosition(page, id);
  if (!saved?.checkpoint) throw new Error("no saved checkpoint");
  const long = Array.from(
    { length: 10 },
    (_, i) => `Synteettinen vastausrivi ${i}: teksti kulkee painikkeen taakse.`,
  ).join("\n\n");
  await sendText(long, "Synteettinen vastausrivi 0");
  await sendText(`Toinen pitkä vastaus.\n\n${long}`, "Toinen pitkä vastaus.");
  const current = await readPosition(page, id);
  if (!current) throw new Error("no current read position");
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const reset = await page.request.put(readURL, {
    headers: { Origin: new URL(page.url()).origin, "X-Agent-Host-CSRF": csrf },
    data: {
      base_rev: current.rev,
      base_put_back: current.put_back,
      ...(current.generation ? { base_generation: current.generation } : {}),
      checkpoint: saved.checkpoint,
      reply_seen: saved.reply_seen ?? saved.checkpoint,
      ...(saved.seen ? { seen: saved.seen } : {}),
    },
  });
  expect(reset.ok()).toBe(true);
  expect((await reset.json()).applied).toBe(true);
  const url = new URL(page.url());
  const live = `${url.pathname}${url.search}`;
  const split = page.locator(".ah-conversation-split");
  const stream = page.locator(".ah-conversation-stream");
  await page.clock.install();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["light", "dark", "contrast"] as const) {
      await page.evaluate(
        (choice) => localStorage.setItem("nah:theme", choice),
        theme,
      );
      await page.goto(live);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await stream.hover();
      await page.mouse.wheel(0, -1000);
      await expect(split).toBeVisible({ timeout: 20000 });
      await expectReplyTextBehind(page);
      const halves = await split.locator('[data-ah-primitive="button"]').all();
      expect(halves).toHaveLength(2);
      for (const half of halves) {
        await page.mouse.move(0, 0);
        const rest = await ground(half);
        expect(
          rest.alpha,
          `${width}px ${theme} rest: ${JSON.stringify(rest.layers)}`,
        ).toBe(1);
        await half.hover();
        const hover = await ground(half);
        expect(
          hover.alpha,
          `${width}px ${theme} hover: ${JSON.stringify(hover.layers)}`,
        ).toBe(1);
        expect(hover.background, `${width}px ${theme} hover state`).not.toBe(
          rest.background,
        );
      }
      await page.mouse.move(0, 0);
      if (captures && (theme === "light" || theme === "dark"))
        await page.screenshot({
          path: `${captures}/split-jump-${width}-${theme}.png`,
        });
    }
  }
});
