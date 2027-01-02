import { writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, TestInfo } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { apiReply } from "./api-reply";
import { pressHeaderRow } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
answeringTaskfleet(test);
const conversationNow = (page: Page) =>
  new URL(page.url()).searchParams.get("conversation");
const line = (page: Page) => page.getByTestId("next-waiting");
async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId("send").click();
}
async function sendSettled(page: Page, text: string) {
  const id = conversationNow(page)?.replace(/^pi:/, "");
  if (!id) throw new Error("missing conversation identity");
  const accepted = apiReply(page, "POST", `/api/v1/conversations/${id}/send`);
  await send(page, text);
  const sendReply = await accepted;
  expect(sendReply.ok()).toBe(true);
  const command = sendReply.request().postDataJSON().command_id;
  expect(command).toEqual(expect.any(String));
  // Empty conversations also occupy Your turn and offer Not now. Require
  // this prompt's rendered reply and the completed state of its send.
  const reply = page
    .locator('.ah-feed > li[data-kind="assistant"][data-away-entry]')
    .filter({ hasText: text });
  await expect(reply).toHaveCount(1, { timeout: 25000 });
  await expect
    .poll(
      async () => {
        const response = await page.request.get(
          `/api/v1/conversations/${id}/status`,
        );
        expect(response.ok()).toBe(true);
        return response.json();
      },
      { timeout: 25000 },
    )
    .toMatchObject({
      command_id: command,
      run_active: false,
      turn_settled: { state: "settled" },
    });
}
async function create(page: Page) {
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
  return page.url();
}
async function setup(page: Page, writer: Page, count = 2) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await writer.goto(`${hostOrigin}/workspaces`);
  await writer.getByTestId("github-sign-in").click();
  await writer
    .getByRole("link")
    .and(writer.locator('a[href*="code=42"]'))
    .click();
  const hrefs: string[] = [];
  for (let i = 0; i < count; i++) {
    hrefs.push(await create(writer));
    await sendSettled(writer, `reply ${i}`);
    await expect(
      page.getByTestId("rail-yours").getByTestId("agent-link"),
    ).toHaveCount(i + 1, { timeout: 25000 });
  }
  await page.bringToFront();
  const here = await create(page);
  return { here, hrefs };
}
// The replies are written on another machine: a tab of this browser that
// shows a reply as it ends has seen it for the whole browser.
async function elsewhere(browser: Browser) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 900 },
  });
  return context.newPage();
}
// A status the spec rewrites comes with no event of its own, so nothing
// reads it again; the person's own check (Tiedot › Tarkista) does.
async function recheck(page: Page) {
  await pressHeaderRow(page, "details");
  await page.getByTestId("details-recheck").click();
  await pressHeaderRow(page, "details");
}
async function hold(page: Page) {
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
}
async function archiveOther(page: Page, href: string) {
  const id = new URL(href).searchParams.get("conversation");
  const row = page.getByRole("navigation").getByTestId(`agent-item-${id}`);
  await row.hover();
  await row.getByTestId("rail-archive-conversation").click();
  await expect(row).toHaveCount(0);
}

test("@open-send-layout the sent bubble stays put through native history and dock arrival", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const writer = await elsewhere(browser);
  await setup(page, writer, 1);
  await sendSettled(page, "Earlier message");
  // Reopen an existing thread: a conversation created in this view is
  // top-aligned and can hide a following-view movement while still short.
  await page.reload();
  await expect(page.getByTestId("stage-reply").last()).toBeVisible();
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await hold(page);
  let dispatch!: () => void;
  let accept!: () => void;
  const beforePost = new Promise<void>((resolve) => {
    dispatch = resolve;
  });
  const beforeReply = new Promise<void>((resolve) => {
    accept = resolve;
  });
  await page.route("**/api/v1/conversations/*/send", async (route) => {
    await beforePost;
    const response = await route.fetch();
    await beforeReply;
    await route.fulfill({ response });
  });
  const text = "Hold before replying";
  const bubble = page.getByTestId("message").filter({ hasText: text });
  const trace = await page.evaluateHandle((text) => {
    const positions: number[] = [];
    let raf = 0;
    const frame = () => {
      const message = Array.from(
        document.querySelectorAll('[data-testid="user-content"]'),
      )
        .find((node) => node.textContent === text)
        ?.closest('[data-testid="message"]');
      if (message) {
        const top = message.getBoundingClientRect().top;
        if (Math.abs(top - (positions.at(-1) ?? Infinity)) >= 2)
          positions.push(top);
      }
      raf = requestAnimationFrame(frame);
    };
    frame();
    return () => {
      cancelAnimationFrame(raf);
      return positions;
    };
  }, text);
  const painted = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
  try {
    await send(page, text);
    await expect(bubble).toBeVisible();
    await expect(page.getByTestId("turn-progress")).toHaveCount(0);
    await expect(line(page)).toHaveCount(0);
    await painted();
    dispatch();
    await expect(page.getByTestId("turn-progress")).toBeVisible();
    await expect(bubble).not.toHaveAttribute("data-delivery", /.+/);
    await painted();
    const beforeDock = await bubble.evaluate(
      (el) => el.getBoundingClientRect().top,
    );
    accept();
    await expect(line(page)).toBeVisible();
    await painted();
    const afterDock = await bubble.evaluate(
      (el) => el.getBoundingClientRect().top,
    );
    const positions = await trace.evaluate((stop) => stop());
    // The first sample is the optimistic bubble's initial position; at
    // most one visible move may follow during its hand-off to native rows.
    expect(positions.length, JSON.stringify(positions)).toBeLessThanOrEqual(2);
    expect(positions.length).toBeGreaterThan(0);
    expect(Math.abs(afterDock - beforeDock)).toBeLessThan(2);
  } finally {
    dispatch();
    accept();
    await trace.evaluate((stop) => stop()).catch(() => {});
    await writer.context().close();
  }
});

const sizes = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

function tracePosition(
  page: Page,
  marker: { text: string; bubble?: boolean; replyText?: string },
) {
  return page.evaluateHandle(({ text, bubble, replyText }) => {
    const frames: {
      top: number;
      offer: boolean;
      bottom: number;
      viewportTop: number;
      scroll: number;
      work: number;
      workAfterReply: boolean;
      reply: number | undefined;
      transcript: number;
      queued: boolean;
      wakeChip: boolean;
      retained: number;
    }[] = [];
    let raf = 0;
    let afterPaint = 0;
    const sample = () => {
      const selector = bubble
        ? '[data-testid="user-content"]'
        : '[data-testid="stage-reply"] p';
      const match = [...document.querySelectorAll(selector)].findLast(
        (el) => el.textContent === text,
      );
      const target = bubble ? match?.closest('[data-testid="message"]') : match;
      const feed = target?.closest(".ah-conversation-stream");
      if (target && feed) {
        const work = feed
          .querySelector(".ah-turn-working")
          ?.getBoundingClientRect();
        const replyNode = [
          ...feed.querySelectorAll('[data-testid="stage-reply"] p'),
        ].at(-1);
        const reply = replyNode?.getBoundingClientRect();
        const viewport = feed.getBoundingClientRect();
        frames.push({
          top: target.getBoundingClientRect().top,
          offer: !!document.querySelector('[data-testid="next-waiting"]'),
          bottom: viewport.bottom,
          viewportTop: viewport.top,
          scroll: feed.scrollTop,
          work: work?.height ?? 0,
          workAfterReply: !!(
            work &&
            work.height > 0 &&
            reply &&
            reply.height > 0 &&
            work.top >= reply.bottom &&
            (replyText === undefined || replyNode?.textContent === replyText)
          ),
          reply: reply?.top,
          transcript:
            feed.querySelector(".ah-feed")?.getBoundingClientRect().height ?? 0,
          queued: !!document.querySelector('[data-testid="composer-queue"]'),
          wakeChip: !!document.querySelector('[data-testid="wake-chip"]'),
          retained:
            (Number.parseFloat(
              (feed as HTMLElement).style.getPropertyValue(
                "--ah-reading-space",
              ),
            ) || 0) +
            (Number.parseFloat(
              feed
                .querySelector<HTMLElement>(
                  '[style*="--ah-reading-inline-space"]',
                )
                ?.style.getPropertyValue("--ah-reading-inline-space") ?? "",
            ) || 0),
        });
      }
    };
    const step = () => {
      // ResizeObserver corrects layout after rAF callbacks and before paint.
      // A task posted by rAF sees that frame, not its provisional layout.
      afterPaint = window.setTimeout(sample, 0);
      raf = requestAnimationFrame(step);
    };
    sample();
    raf = requestAnimationFrame(step);
    return (stop = true) => {
      if (stop) {
        cancelAnimationFrame(raf);
        clearTimeout(afterPaint);
        sample();
      }
      return frames;
    };
  }, marker);
}

async function recordFrames(info: TestInfo, label: string, frames: unknown) {
  const path = info.outputPath(`${label.replaceAll(" ", "-")}.json`);
  await writeFile(path, JSON.stringify(frames));
  await info.attach(label, { path, contentType: "application/json" });
}

function largestFall(frames: { top: number }[]) {
  return Math.max(
    0,
    ...frames.slice(1).map((frame, i) => frame.top - frames[i].top),
  );
}

const positionPrompt = (profile: string) =>
  `Synthetic position check: ${profile}`;
const positionReply = (profile: string) => `Route report: ${profile}.`;

async function finish(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await expect(line(page)).toHaveCount(0);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  // Cover the native hand-off and the expiry of the independent tail
  // rebuild hold, not just the first frame without the offer.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 750)));
}

for (const viewport of sizes) {
  test(`@waiting-finish the sent bubble does not fall when the offer closes (${viewport.width})`, async ({
    page,
    browser,
  }, info) => {
    test.setTimeout(90000);
    const writer = await elsewhere(browser);
    try {
      await setup(page, writer, 1);
      await sendSettled(page, "Earlier message");
      await page.setViewportSize(viewport);
      await page.reload();
      await expect(page.getByTestId("stage-reply").last()).toBeVisible();
      await hold(page);
      const prompt = positionPrompt("one line");
      await send(page, prompt);
      const phoneWaiting = page.getByTestId("phone-waiting");
      await expect(line(page)).toHaveAttribute("data-waiting", "1");
      if (viewport.width === 390) {
        await expect(line(page)).toBeHidden();
        await expect(phoneWaiting).toBeVisible();
      } else await expect(line(page)).toBeVisible();
      await expect(
        page.getByText(positionReply("one line"), { exact: true }),
      ).toBeVisible();

      const trace = await tracePosition(page, { text: prompt, bubble: true });
      await finish(page);
      const frames = await trace.evaluate((stop) => stop());
      await recordFrames(info, "finish-frames", frames);
      expect(frames.some((frame) => frame.offer)).toBe(true);
      expect(frames.at(-1)?.offer).toBe(false);
      const baseline = frames[0];
      if (viewport.width === 390) await expect(phoneWaiting).toBeVisible();
      else expect(frames.at(-1)?.bottom).toBeGreaterThan(baseline.bottom + 35);
      expect(largestFall(frames)).toBeLessThan(2);
    } finally {
      await writer.context().close();
    }
  });
}

// The phone has a persistent waiting row above the composer, not the
// transient footer this test measures. Its stable position is checked above.
for (const viewport of sizes.filter((size) => size.width !== 390)) {
  test(`@waiting-tail-checks the reading place, queue, and composer after an offer (${viewport.width})`, async ({
    page,
    browser,
  }, info) => {
    test.setTimeout(120000);
    const writer = await elsewhere(browser);
    const feed = page.locator(".ah-conversation-stream");
    const reply = (text: string) =>
      page.getByText(text, { exact: true }).last();
    const input = page.getByTestId("message-input");
    const gap = (text: string) =>
      reply(text).evaluate((el) => {
        const feed = el.closest(".ah-conversation-stream");
        if (!feed) throw new Error("Reply is outside the scrolling transcript");
        return (
          feed.getBoundingClientRect().bottom -
          el.getBoundingClientRect().bottom
        );
      });
    const attach = async (
      label: string,
      marker: Parameters<typeof tracePosition>[1],
      end = () => finish(page),
    ) => {
      const trace = await tracePosition(page, marker);
      await end();
      const frames = await trace.evaluate((stop) => stop());
      await recordFrames(info, label, frames);
      expect(frames.length).toBeGreaterThan(1);
      return frames;
    };
    try {
      const { hrefs } = await setup(page, writer, 1);
      await sendSettled(page, "Earlier message");
      await page.setViewportSize(viewport);
      await page.reload();
      await expect(page.getByTestId("stage-reply").last()).toBeVisible();

      await hold(page);
      await send(page, positionPrompt("long answer"));
      const ending = positionReply("long answer");
      await expect(reply(ending)).toBeInViewport();
      await expect(line(page)).toBeVisible();
      const long = await attach("long-answer", { text: ending });
      expect(long[0].scroll).toBeGreaterThan(100);
      expect(long.at(-1)?.bottom).toBeGreaterThan(long[0].bottom + 35);
      expect(Math.max(...long.map((f) => f.top - long[0].top))).toBeLessThan(2);
      const heldGap = await gap(ending);

      // The next visit does not restore the transient space.
      await page.reload();
      await expect(reply(ending)).toBeInViewport();
      await expect.poll(() => gap(ending)).toBeLessThan(heldGap - 35);
      const normalGap = await gap(ending);

      // A following reader can resize the composer and the phone viewport
      // normally. The existing offer is hidden while there is a draft.
      await hold(page);
      const started = Date.now();
      await send(page, positionPrompt("six seconds"));
      const short = positionReply("six seconds");
      await expect(reply(short)).toBeInViewport();
      await expect(line(page)).toBeVisible();
      const inputHeight = (await input.boundingBox())?.height ?? 0;
      const resizing = await tracePosition(page, { text: short });
      await input.fill("Walk past the bridge.\n".repeat(7));
      await expect(line(page)).toHaveCount(0);
      await expect
        .poll(async () => (await input.boundingBox())?.height)
        .toBeGreaterThan(inputHeight + 20);
      if (viewport.width === 390) {
        // Headless Chromium has no OS keyboard. Shrink the content viewport
        // with the field focused, as interactive-widget=resizes-content does.
        await expect(input).toBeFocused();
        await page.setViewportSize({ ...viewport, height: 540 });
        await expect(reply(short)).toBeInViewport();
        await page.setViewportSize(viewport);
      }
      await input.fill("");
      await expect(line(page)).toBeVisible();
      await expect
        .poll(async () => (await input.boundingBox())?.height)
        .toBe(inputHeight);
      const resized = await resizing.evaluate((stop) => stop());
      await recordFrames(info, "composer-and-viewport", resized);
      expect(resized.at(-1)?.top).toBeCloseTo(resized[0].top, 0);
      const timed = await attach(
        "six-second-answer",
        { text: short },
        async () => {
          await new Promise((resolve) =>
            setTimeout(resolve, Math.max(0, 6000 - (Date.now() - started))),
          );
          await finish(page);
        },
      );
      expect(Math.max(...timed.map((f) => f.top - timed[0].top))).toBeLessThan(
        2,
      );
      const shortGap = await gap(short);
      const box = await feed.boundingBox();
      if (!box) throw new Error("Conversation feed is missing");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.wheel(0, 130);
      await expect.poll(() => gap(short)).toBeLessThan(shortGap - 35);
      expect(Math.abs((await gap(short)) - normalGap)).toBeLessThan(2);

      await hold(page);
      await send(page, positionPrompt("long before queued message"));
      await expect(line(page)).toBeVisible();
      await send(page, "Check the bridge next");
      await expect(page.getByTestId("composer-queue")).toContainText(
        "Check the bridge next",
      );
      await feed.hover();
      await page.mouse.wheel(0, -8000);
      const older = page
        .getByTestId("message")
        .filter({ hasText: "Earlier message" })
        .first();
      await expect(older).toBeInViewport();
      const up = await attach(
        "scrolled-up-with-queue",
        { text: "Earlier message", bubble: true },
        async () => {
          await finish(page);
          await expect(page.getByTestId("composer-queue")).toHaveCount(0);
          await expect(
            page.getByText('Selvä. Kysyit: "Check the bridge next".', {
              exact: true,
            }),
          ).toBeVisible();
        },
      );
      expect(
        Math.max(...up.map((f) => Math.abs(f.top - up[0].top))),
      ).toBeLessThan(2);

      // In an otherwise identical idle turn, no other conversation is on
      // offer. Its completion must not manufacture a blank row.
      await page.setViewportSize(sizes[0]);
      await archiveOther(page, hrefs[0]);
      await page.setViewportSize(viewport);
      await page.getByTestId("jump-latest").click();
      for (const profile of [
        "one line alone",
        "six seconds alone",
        "long alone",
      ]) {
        await hold(page);
        const start = Date.now();
        const prompt = positionPrompt(profile);
        await send(page, prompt);
        const text = positionReply(profile);
        await expect(reply(text)).toBeInViewport();
        const directBubble =
          profile === "one line alone"
            ? await tracePosition(page, { text: prompt, bubble: true })
            : undefined;
        const alone = await attach(profile, { text }, async () => {
          if (profile === "six seconds alone")
            await new Promise((resolve) =>
              setTimeout(resolve, Math.max(0, 6000 - (Date.now() - start))),
            );
          await finish(page);
        });
        expect(alone.every((f) => !f.offer)).toBe(true);
        expect(
          Math.max(...alone.map((f) => f.top - alone[0].top)),
        ).toBeLessThan(2);
        expect(Math.abs((await gap(text)) - normalGap)).toBeLessThan(2);
        if (directBubble) {
          const frames = await directBubble.evaluate((stop) => stop());
          await recordFrames(info, "direct-bubble-without-offer", frames);
          expect(frames[0].work).toBeGreaterThan(0);
          expect(frames.at(-1)?.work).toBe(0);
          expect(
            frames.every((f) => !f.offer && f.bottom === frames[0].bottom),
          ).toBe(true);
          expect(
            Math.max(...frames.map((f) => Math.abs(f.top - frames[0].top))),
          ).toBeLessThan(2);
          expect(
            Math.max(...alone.map((f) => Math.abs(f.top - alone[0].top))),
          ).toBeLessThan(2);
        }
      }
    } finally {
      await writer.context().close();
    }
  });
}

const settlementProfiles = [
  "one line alone",
  "tool rows",
  "stopped",
  "error",
  "queued",
  "wake",
] as const;
for (const { viewport, profile } of sizes.flatMap((viewport) =>
  settlementProfiles.map((profile) => ({ viewport, profile })),
)) {
  if (
    viewport.width === 390 &&
    (profile === "tool rows" || profile === "stopped")
  )
    continue;
  test(`@settlement-frames ${profile} (${viewport.width})`, async ({
    page,
    browser,
  }, info) => {
    test.setTimeout(90000);
    const writer = await elsewhere(browser);
    try {
      await setup(page, writer, 0);
      await sendSettled(page, "Earlier message");
      await page.setViewportSize(viewport);
      await page.reload();
      await expect(page.getByTestId("stage-reply").last()).toBeVisible();
      await hold(page);
      const prompt = positionPrompt(profile);
      // The chip names wakes still to come, so it goes when a fresh snapshot
      // says this one was delivered, early in the turn it began. Keep that
      // snapshot from the page until the probe has measured the chip.
      let showDelivery = () => {};
      if (profile === "wake") {
        const due = Date.now() + 3000;
        const wake = new URLSearchParams({
          id: conversationNow(page) ?? "",
          at: new Date(due).toISOString(),
          note: prompt,
        });
        expect((await page.request.get(`/fixture/wake?${wake}`)).ok()).toBe(
          true,
        );
        await expect(page.getByTestId("wake-chip")).toBeVisible();
        const probed = new Promise<void>((resolve) => {
          showDelivery = resolve;
        });
        await page.route("**/api/v1/snapshot", async (route) => {
          await probed;
          await route.continue();
        });
        await expect
          .poll(
            async () =>
              (await (await page.request.get("/fixture/due-wakes")).json())
                .fired,
          )
          .toBe(1);
      } else {
        await send(page, prompt);
      }
      await expect(
        page.getByText(positionReply(profile), { exact: true }),
      ).toBeInViewport();
      await expect(page.getByTestId("turn-progress")).toBeVisible();
      if (profile === "queued") {
        // Observe the server's queue from the original reader, without this
        // tab's local grace period masking the delivery order.
        await writer.goto(page.url());
        await expect(writer.getByTestId("composer-stop")).toBeVisible();
        await send(writer, "Check the bridge next");
        await page.bringToFront();
        await expect(page.getByTestId("composer-queue")).toContainText(
          "Check the bridge next",
        );
      }
      const trace = await tracePosition(page, {
        text: profile === "wake" ? "Earlier message" : prompt,
        bubble: true,
        replyText: profile === "error" ? positionReply(profile) : undefined,
      });
      if (profile === "wake") {
        // The turn is still held, so this is the chip's own departure; the
        // same probe then goes on through the turn's settlement.
        showDelivery();
        await expect
          .poll(
            () =>
              trace.evaluate((collect) => {
                const frames = collect(false);
                const shown = frames.findIndex((f) => f.wakeChip);
                return (
                  shown >= 0 &&
                  frames.slice(shown).some((f) => !f.wakeChip && f.work > 0)
                );
              }),
            { message: "the chip leaves while the woken turn works" },
          )
          .toBe(true);
      }
      if (profile === "stopped") {
        await page.getByTestId("composer-stop").click();
        await expect(page.getByTestId("turn-stopped")).toBeVisible();
      }
      if (profile === "error") {
        // Release the provider failure, but not the run's settlement, until
        // the frame probe has measured the extra strip below the reply.
        expect((await page.request.get("/fixture/pi-visual-fail")).ok()).toBe(
          true,
        );
        await expect
          .poll(
            () =>
              trace.evaluate((collect) =>
                collect(false).some((f) => f.workAfterReply),
              ),
            { message: "the frame probe sees the work strip below the reply" },
          )
          .toBe(true);
      }
      await finish(page);
      if (profile === "tool rows")
        await expect(
          page
            .locator(
              '[data-testid="history-stage-toggle"][data-tool-count="1"]',
            )
            .last(),
        ).toBeVisible();
      if (profile === "error")
        await expect(
          page.locator('[data-reply-role="failed"]').last(),
        ).toBeVisible();
      if (profile === "queued") {
        await expect(page.getByTestId("composer-queue")).toHaveCount(0);
        await expect(
          page.getByText('Selvä. Kysyit: "Check the bridge next".', {
            exact: true,
          }),
        ).toBeVisible();
      }
      const frames = await trace.evaluate((stop) => stop());
      await recordFrames(info, profile, frames);
      expect(frames.length).toBeGreaterThan(1);
      expect(frames[0].work).toBeGreaterThan(0);
      expect(frames.at(-1)?.work).toBe(0);
      expect(frames.every((f) => !f.offer)).toBe(true);
      if (profile === "one line alone") {
        expect(frames[0].scroll).toBe(0);
        expect(frames.every((f) => f.bottom === frames[0].bottom)).toBe(true);
        expect(
          Math.max(...frames.map((f) => Math.abs(f.top - frames[0].top))),
        ).toBeLessThan(2);
      }
      if (profile === "error") expect(frames[0].workAfterReply).toBe(false);
      if (profile === "wake" || profile === "queued") {
        const field = profile === "wake" ? "wakeChip" : "queued";
        expect(frames.some((f) => f[field])).toBe(true);
        expect(frames.at(-1)?.[field]).toBe(false);
      }
      if (profile !== "stopped" && profile !== "tool rows") {
        expect(largestFall(frames)).toBeLessThan(2);
      }
    } finally {
      await writer.context().close();
    }
  });
}

for (const viewport of sizes) {
  test(`@settlement-frames an unregistered row closes (${viewport.width})`, async ({
    page,
    browser,
  }, info) => {
    test.setTimeout(90000);
    const writer = await elsewhere(browser);
    try {
      await setup(page, writer, 1);
      await page.setViewportSize(viewport);
      // Name the still-empty conversation. Its generated title can arrive
      // during settlement and wrap on a phone, moving the whole viewport.
      // This witness measures a footer closure under a stable header.
      await pressHeaderRow(page, "rename");
      const name = page.getByTestId("conversation-name-field");
      await name.fill("Route");
      await name.press("Enter");
      await expect(page.getByTestId("workspace-title")).toHaveText("Route");
      await hold(page);
      const prompt = positionPrompt("first answer");
      const reply = positionReply("first answer");
      await send(page, prompt);
      await expect(page.getByText(reply, { exact: true })).toBeVisible();
      await expect(line(page)).toHaveAttribute("data-waiting", "1");
      const first = await tracePosition(page, { text: prompt, bubble: true });
      await finish(page);
      const topAligned = await first.evaluate((stop) => stop());
      await recordFrames(info, "first-exchange", topAligned);
      const baseline = topAligned[0];
      expect(baseline.offer).toBe(true);
      expect(topAligned.at(-1)?.offer).toBe(false);
      if (viewport.width !== 390) {
        expect(topAligned.at(-1)?.bottom).toBeGreaterThan(baseline.bottom + 35);
      }
      expect(
        topAligned.every((f) => f.viewportTop === baseline.viewportTop),
      ).toBe(true);
      // A spacer may retain the released height; the reading place cannot move.
      expect(topAligned.every((f) => f.scroll === baseline.scroll)).toBe(true);
      expect(largestFall(topAligned)).toBeLessThan(2);

      await page.reload();
      await expect(
        page.getByTestId("stage-reply").filter({ hasText: reply }).locator("p"),
      ).toBeVisible();
      await expect(page.getByTestId("conversation-stream")).not.toHaveAttribute(
        "data-positioning-history",
        "",
      );
      await expect(page.getByTestId("message-input")).toBeEnabled();
      // Neither row is in React, has a known test ID, nor emits an app event.
      // Removing two together must use their net geometry only once.
      const mountRows = () =>
        page.evaluateHandle(async () => {
          const stack = document.querySelector(".ah-composer-stack");
          if (!stack) throw new Error("Missing composer stack");
          const rows = [18, 30].map((height) => {
            const row = document.createElement("button");
            row.textContent = "Synthetic row";
            row.style.height = `${height}px`;
            row.style.flex = "none";
            stack.prepend(row);
            return row;
          });
          const remove = () => {
            for (const row of rows) row.remove();
          };
          rows[0].addEventListener("click", remove);
          await new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          );
          return remove;
        });
      const marker = { text: reply };
      const autoClose = async () => {
        const close = await mountRows();
        await expect(page.getByText("Synthetic row")).toHaveCount(2);
        const trace = await tracePosition(page, marker);
        // DOM removal is visible to the locator before ResizeObserver can
        // retain space. Remove during a rendering update and collect just
        // after that update, not in an unrelated Playwright task.
        const frames = await close.evaluate(
          (remove, stop) =>
            new Promise<ReturnType<typeof stop>>((resolve) => {
              requestAnimationFrame(() => {
                remove();
                setTimeout(() => resolve(stop()), 0);
              });
            }),
          trace,
        );
        await expect(page.getByText("Synthetic row")).toHaveCount(0);
        return frames;
      };
      const frames = await autoClose();
      await recordFrames(info, "unregistered-row", frames);
      const closed = frames.at(-1);
      if (!closed) throw new Error("Missing closure frame");
      const lost = closed.bottom - frames[0].bottom;
      expect(lost).toBeGreaterThan(48);
      expect(closed.retained).toBeCloseTo(lost, 0);
      expect(largestFall(frames)).toBeLessThan(2);

      await mountRows();
      const manual = await tracePosition(page, marker);
      await page.getByText("Synthetic row").last().click();
      await expect(page.getByText("Synthetic row")).toHaveCount(0);
      const action = await manual.evaluate((stop) => stop());
      expect(action[0].retained).toBe(0);
      const manualClose = action.at(-1);
      if (!manualClose) throw new Error("Missing manual closure frame");
      expect(manualClose.retained).toBe(0);
      expect(manualClose.top - action[0].top).toBeCloseTo(lost, 0);

      // Negative control: the same automatic closure without the spacer's
      // layout effect must visibly drop the already-rendered answer.
      await page.addStyleTag({
        content:
          ".ah-conversation-stream::after { padding-bottom: 0 !important; }",
      });
      const unprotected = await autoClose();
      await recordFrames(info, "unregistered-row-without-space", unprotected);
      expect(largestFall(unprotected)).toBeCloseTo(lost, 0);
    } finally {
      await writer.context().close();
    }
  });
}

test("@next-waiting-row acceptance opens, live list empties and reopens, finish closes permanently", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const writer = await elsewhere(browser);
  const { hrefs } = await setup(page, writer, 2);
  await hold(page);
  // Delay only the POST reply: running alone must not open the window.
  let accept!: () => void;
  const gate = new Promise<void>((resolve) => {
    accept = resolve;
  });
  await page.route("**/api/v1/conversations/*/send", async (route) => {
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  await send(page, "held turn");
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await expect(line(page)).toHaveCount(0);
  accept();
  await expect(line(page)).toHaveAttribute("data-waiting", "2");
  // A host invalidation briefly hides this freshness-dependent row while
  // status is reread. Axe's asynchronous scan must observe a mounted row,
  // not assume the preceding assertion freezes it for the whole scan.
  await expect(async () => {
    await expect(line(page)).toHaveAttribute("data-waiting", "2");
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="next-waiting"]')
          .analyze()
      ).violations,
    ).toEqual([]);
  }).toPass({ timeout: 15000 });
  const currentURL = page.url();
  const input = page.getByTestId("message-input");
  for (const draft of ["next thought", " "]) {
    await input.fill(draft);
    await expect(line(page)).toHaveCount(0);
    await expect(page).toHaveURL(currentURL);
    await expect(input).toHaveValue(draft);
    await input.fill("");
    await expect(line(page)).toHaveAttribute("data-waiting", "2");
  }
  // Queued messages precede the chips; next-waiting is closest to the field.
  await send(page, "Keep the change focused");
  const queue = page.getByTestId("composer-queue");
  await expect(queue).toBeVisible();
  // The strip between them is there only while the conversation has
  // background facts to show. A pending wake is one: its chip sits in the
  // strip, as the agent's own wake command during this turn would put it.
  const wakeAt = new Date(Date.now() + 2 * 864e5)
    .toISOString()
    .replace(/\.\d+Z$/, "Z");
  await expect
    .poll(
      async () =>
        (
          await page.request.get(
            `/fixture/wake?id=${encodeURIComponent(conversationNow(page) ?? "")}&at=${encodeURIComponent(wakeAt)}&note=${encodeURIComponent("Synthetic wake")}`,
          )
        ).status(),
      { timeout: 15000 },
    )
    .toBe(204);
  await expect(page.locator(".ah-bg-strip")).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(async () => {
      const nextBox = await line(page).boundingBox();
      const workBox = await page.locator(".ah-bg-strip").boundingBox();
      const queueBox = await queue.boundingBox();
      const inputBox = await input.boundingBox();
      if (!workBox || !queueBox || !inputBox)
        throw new Error("Composer stack must be visible");
      expect(queueBox.y + queueBox.height).toBeLessThanOrEqual(workBox.y);
      if (width === 390) {
        await expect(page.getByTestId("phone-waiting")).toBeVisible();
        await expect(line(page)).toBeHidden();
        expect(workBox.y + workBox.height).toBeLessThanOrEqual(inputBox.y);
        return;
      }
      if (!nextBox) throw new Error("Desktop waiting offer must be visible");
      expect(workBox.y + workBox.height).toBeLessThanOrEqual(nextBox.y);
      expect(nextBox.y + nextBox.height).toBeLessThanOrEqual(inputBox.y);
      expect(workBox.y - queueBox.y - queueBox.height).toBeCloseTo(9, 0);
      expect(nextBox.y - workBox.y - workBox.height).toBeCloseTo(9, 0);
      expect(nextBox.x).toBeCloseTo(queueBox.x, 0);
      expect(nextBox.width).toBeCloseTo(queueBox.width, 0);
    }).toPass({ timeout: 15000 });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await archiveOther(page, hrefs[0]);
  await expect(line(page)).toHaveAttribute("data-waiting", "1");
  await archiveOther(page, hrefs[1]);
  await expect(line(page)).toHaveCount(0);
  // Keep this turn active in its validated status while the fixture releases
  // the writer. This tests the UI transition, not a second native Pi mode.
  let keepWorking = true;
  await page.route("**/api/v1/conversations/*/status", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (keepWorking) {
      body.run_active = true;
      body.turn_settled = null;
    }
    await route.fulfill({ response, json: body });
  });
  await writer.goto(`${hostOrigin}/workspaces`);
  const another = await create(writer);
  await page.request.get("/fixture/scenario?value=ready");
  await send(writer, "new reply");
  await expect(line(page)).toHaveAttribute("data-waiting", "1", {
    timeout: 25000,
  });
  keepWorking = false;
  await recheck(page);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect(line(page)).toHaveCount(0);
  await hold(page);
  await send(page, "next turn");
  await expect(line(page)).toHaveAttribute("data-waiting", "1");
  await page.setViewportSize({ width: 390, height: 844 });
  const phoneWaiting = page.getByTestId("phone-waiting");
  await expect(phoneWaiting).toBeVisible();
  await expect(line(page)).toBeHidden();
  const waitingBox = await phoneWaiting.boundingBox();
  expect(waitingBox?.width).toBeLessThanOrEqual(390);
  const target = new URL(another).searchParams.get("conversation");
  await page.getByTestId("phone-waiting-toggle").click();
  await page.getByTestId(`phone-waiting-${target}`).click();
  await expect
    .poll(() => conversationNow(page))
    .toBe(new URL(another).searchParams.get("conversation"));
  await expect(line(page)).toHaveCount(0);
  await expect(page.getByTestId("next-queue")).toHaveCount(0);
  await writer.context().close();
});

test("@rail-keyboard composer shortcuts traverse all visible sections and Shift cycles waiting conversations", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const writer = await elsewhere(browser);
  await page.request.get("/fixture/conversations-reset");
  const { here } = await setup(page, writer);
  const quietId = new URL(here).searchParams.get("conversation");
  await sendSettled(page, "completed quiet turn");
  const nav = page.getByTestId("workspace-navigation");
  // The ready scenario also carries one legacy read-only history. Archive it
  // so every destination here has a composer; its exclusion is exercised too.
  const legacy = nav.getByTestId(
    "agent-item-pi:11111111-1111-4111-8111-111111111111",
  );
  await legacy.getByTestId("rail-archive-conversation").click();
  await expect(legacy).toHaveCount(0);
  const quietRow = nav.getByTestId(`agent-item-${quietId}`);
  // The host can settle before the rail consumes the reply snapshot.
  await expect(quietRow.getByTestId("rail-mark")).toHaveAttribute(
    "data-state",
    "read",
    { timeout: 30000 },
  );
  await expect(quietRow.getByTestId("rail-not-now-conversation")).toBeVisible({
    timeout: 30000,
  });
  await quietRow.getByTestId("rail-not-now-conversation").click();
  await expect(
    nav.getByTestId("rail-quiet").getByTestId(`agent-item-${quietId}`),
  ).toBeVisible({ timeout: 30000 });
  await create(page);
  await hold(page);
  await send(page, "keep working");
  await expect(
    nav.getByTestId("rail-running").getByTestId("agent-link"),
  ).toHaveCount(1);
  await expect(
    nav.getByTestId("rail-yours").getByTestId("agent-link"),
  ).toHaveCount(2);
  const links = nav.getByTestId("agent-link");
  const hrefs = await links.evaluateAll((els) =>
    els.map((el) => el.getAttribute("href") ?? ""),
  );
  expect(hrefs).toHaveLength(4);
  await links.first().click();
  await expect(links.first()).toHaveAttribute("aria-current", "page");
  const input = page.getByTestId("message-input");
  await input.fill("draft stays here");
  const currentId = () => new URL(page.url()).searchParams.get("conversation");
  const id = (href: string) =>
    new URL(href, hostOrigin).searchParams.get("conversation");
  for (const href of hrefs.slice(1)) {
    await input.focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect.poll(currentId).toBe(id(href));
    await expect(input).toBeFocused();
  }
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(currentId).toBe(id(hrefs[3]));
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect.poll(currentId).toBe(id(hrefs[0]));
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("draft stays here");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect.poll(currentId).toBe(id(hrefs[1]));
  await page.keyboard.press("Alt+ArrowUp");
  await expect.poll(currentId).toBe(id(hrefs[0]));
  await expect(input).toBeFocused();
  await links.first().focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(currentId).toBe(id(hrefs[1]));
  await expect(input).toBeFocused();
  await writer.context().close();
});

test("@next-waiting-row returning to a working conversation opens a window, but a later external send does not", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const writer = await elsewhere(browser);
  const { here } = await setup(page, writer);
  await hold(page);
  await send(page, "own turn");
  await expect(line(page)).toHaveAttribute("data-waiting", "2");
  const firstHref = await page
    .getByTestId("rail-yours")
    .getByTestId("agent-link")
    .first()
    .getAttribute("href");
  const firstId = new URL(firstHref ?? "", hostOrigin).searchParams.get(
    "conversation",
  );
  await page.getByTestId("message-input").focus();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect.poll(() => conversationNow(page)).toBe(firstId);
  await expect(line(page)).toHaveCount(0);
  await send(page, "answer here");
  await expect(line(page)).toHaveAttribute("data-waiting", "1");
  const hereId = new URL(here).searchParams.get("conversation");
  await page
    .getByRole("navigation")
    .getByTestId(`agent-item-${hereId}`)
    .getByTestId("agent-link")
    .click();
  await expect.poll(() => page.url()).toBe(here);
  await expect(line(page)).toHaveAttribute("data-waiting", "1");
  await page.reload();
  await expect(page.getByTestId("message-input")).toBeVisible();
  await expect(line(page)).toHaveAttribute("data-waiting", "1");
  await page.request.get("/fixture/scenario?value=ready");
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  // A fresh unread reply after reload makes the no-window assertion
  // independent of how the rail restores its attention memory.
  await writer.goto(`${hostOrigin}/workspaces`);
  await create(writer);
  await send(writer, "waiting after reload");
  await expect(
    page.getByTestId("rail-yours").getByTestId("agent-link").first(),
  ).toBeVisible({ timeout: 25000 });
  await writer.goto(here);
  await expect(writer.getByTestId("message-input")).toBeEnabled();
  await hold(page);
  await send(writer, "external turn");
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await expect(line(page)).toHaveCount(0);
  await writer.context().close();
});

test("@next-waiting-row question, failed send and archive close the window", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const writer = await elsewhere(browser);
  await setup(page, writer);
  await hold(page);
  await send(page, "own turn");
  await expect(line(page)).toHaveAttribute("data-waiting", "2");
  let asks = true;
  await page.route("**/api/v1/conversations/*/status", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (asks)
      body.pending_question = {
        request_id: "q",
        question_kind: "unknown",
        prompt: "question",
        choices: [],
      };
    await route.fulfill({ response, json: body });
  });
  await recheck(page);
  await expect(page.getByTestId("agent-question")).toBeVisible();
  await expect(line(page)).toHaveCount(0);
  asks = false;
  await recheck(page);
  await expect(page.getByTestId("agent-question")).toHaveCount(0);
  await expect(line(page)).toHaveCount(0);
  // A queued message is also a person's send; a refusal closes that window.
  await send(page, "queued");
  await expect(line(page)).toBeVisible();
  await page.route("**/api/v1/conversations/*/steer", (route) =>
    route.fulfill({ status: 409, body: "" }),
  );
  await send(page, "fails");
  await expect(line(page)).toHaveCount(0);
  await page.unrouteAll({ behavior: "wait" });
  await page.request.get("/fixture/scenario?value=ready");
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  await hold(page);
  await send(page, "archive this");
  await expect(line(page)).toBeVisible();
  // Archive is refused while Pi works, so the turn ends first; waiting out
  // the 90 s hold instead made this the suite's slowest case. The window's
  // own archived clause is pinned in src/app/nextWaiting.test.tsx.
  await page.request.get("/fixture/scenario?value=ready");
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  await pressHeaderRow(page, "archive");
  await expect(page.getByTestId("archive-notice")).toBeVisible();
  await expect(line(page)).toHaveCount(0);
  await writer.context().close();
});

test("@next-waiting-row a send with nobody waiting opens an empty window, reload observes the working turn", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const writer = await elsewhere(browser);
  await setup(page, writer, 0);
  await hold(page);
  await send(page, "empty window");
  await expect(line(page)).toHaveCount(0);
  await page.route("**/api/v1/conversations/*/status", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.run_active = true;
    body.turn_settled = null;
    await route.fulfill({ response, json: body });
  });
  await page.request.get("/fixture/scenario?value=ready");
  await writer.goto(`${hostOrigin}/workspaces`);
  await create(writer);
  await send(writer, "first waiting reply");
  await expect(line(page)).toHaveAttribute("data-waiting", "1", {
    timeout: 25000,
  });
  await page.reload();
  await expect(page.getByTestId("message-input")).toBeVisible();
  await writer.goto(`${hostOrigin}/workspaces`);
  await create(writer);
  await send(writer, "another waiting reply after reload");
  await expect(line(page)).toBeVisible({ timeout: 25000 });
  await writer.context().close();
});
