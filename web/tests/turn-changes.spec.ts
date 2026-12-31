import AxeBuilder from "@axe-core/playwright";
import processInventory from "../../contracts/v1/examples/process-inventory.json" with {
  type: "json",
};
import workers from "../../contracts/v1/examples/spinoffs.json" with {
  type: "json",
};
import { hostOrigin } from "../test-ports.mjs";
import { editorFile } from "./editor-path";
import { expect, type Locator, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// Muutokset (turn-changes) against the synthetic host: the
// daemon serves a seeded native session (test/browser-host's turn-changes
// history) and its block reads, and the browser computes the turn's changes
// from the tool calls. Same-UID synthetic evidence: it proves the history
// and block-read path and the card's behaviour, not Linux user isolation.
const agent = "pi:11111111-1111-4111-8111-111111111111";
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
  // Jari reviews the screenshots; 1x evidence was blurry.
  deviceScaleFactor: 2,
});

const evidence = "../issues/turn-changes-summary/evidence";
const capture = !!process.env.OH_VISUAL_CAPTURE;

async function open(
  page: Page,
  preferences: Record<string, unknown>,
  signedIn = false,
  mode = "turn-changes",
): Promise<void> {
  expect(
    (await page.request.get(`/fixture/history?mode=${mode}`)).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  if (!signedIn) {
    await page
      .getByRole("button")
      .and(page.getByTestId("github-sign-in"))
      .click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
  }
  const session = await (await page.request.get("/auth/session")).json();
  for (const data of Object.entries(preferences).map(([k, v]) => ({
    [k]: v,
  })))
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers: {
            Origin: new URL(page.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data,
        })
      ).ok(),
    ).toBe(true);
  await page.goto(`/agents/${agent}`);
  if (mode !== "turn-changes") return;
  // Both turns' final replies are on screen.
  await expect(
    page.locator('[data-testid="stage-reply"][data-reply-role="final"]'),
  ).toHaveCount(2);
}

const turns = (page: Page) =>
  page.locator('.ah-feed > li[data-kind="assistant"]');
const card = (page: Page) =>
  page.getByRole("region").and(page.getByTestId("turn-changes"));

/** Space between a turn card and the turn row above it, in CSS pixels. */
function gapAbove(el: Locator): Promise<number> {
  return el.evaluate((card) => {
    const above = card.previousElementSibling;
    if (!above) return Number.NaN;
    return (
      card.getBoundingClientRect().top - above.getBoundingClientRect().bottom
    );
  });
}

async function shot(page: Page, name: string) {
  if (!capture) return;
  await page.screenshot({ path: `${evidence}/${name}.png` });
}

test("@turn-changes is available without an experimental choice", async ({
  page,
}) => {
  await open(page, {});
  await expect(turns(page)).toHaveCount(2);
  await expect(page.getByTestId("turn-changes")).toHaveCount(1);
});

test("@turn-changes a refresh first shows the formatted tail with its Changes row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 650 });
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  const field = page.getByTestId("message-input");
  const send = page.getByTestId("send").and(page.locator('[data-mode="send"]'));
  const reply = page
    .locator('[data-testid="stage-reply"][data-reply-role="final"]')
    .last();
  const phrase = "Kerro lopuksi tiedosto";
  for (const prompt of ["kirjoita tiedosto eka", phrase]) {
    await field.fill(prompt);
    await send.click();
    await expect(reply).toContainText(prompt, { timeout: 20_000 });
    await expect(send).toBeVisible();
  }
  await expect(card(page)).toBeInViewport();

  // Backend jitter and wall-clock scheduling must not spend the opening
  // budget while the test is arranging which reads complete within it.
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 60_000));
  let releaseReads!: () => void;
  const heldReads = new Promise<void>((resolve) => {
    releaseReads = resolve;
  });
  let failMarkdown = false;
  let releaseMarkdown!: () => void;
  const heldMarkdown = new Promise<void>((resolve) => {
    releaseMarkdown = resolve;
  });
  await page.route(/\/assets\/MarkdownRenderer-[^/]+\.js$/, async (route) => {
    if (failMarkdown) {
      await heldMarkdown;
      await route.abort();
      return;
    }
    await heldReads;
    await route.continue();
  });
  await page.route(/\/rewind\?turn=/, async (route) => {
    await heldReads;
    await route.continue();
  });
  await page.addInitScript(() => {
    type Paint = {
      at: number;
      formatted: boolean;
      changes: boolean;
      gap: number;
    };
    const capture = {
      composer: null as number | null,
      history: null as number | null,
      tail: null as Paint | null,
      settled: null as Paint | null,
      maxGap: 0,
    };
    Object.assign(window, { reloadPaint: capture });
    const sample = () => {
      const composer = document.querySelector(".ah-cbox");
      const box = composer?.getBoundingClientRect();
      if (capture.composer === null && box?.height)
        capture.composer = performance.now();
      const reply = Array.from(
        document.querySelectorAll(
          '[data-testid="stage-reply"][data-reply-role="final"]',
        ),
      ).at(-1);
      if (reply && box) {
        capture.history ??= performance.now();
        if (getComputedStyle(reply).visibility === "visible") {
          const stream = reply.closest<HTMLElement>(".ah-conversation-stream");
          const paint = {
            at: performance.now(),
            formatted: !!reply.querySelector(".ah-markdown p"),
            changes: !!stream?.querySelector('[data-testid="turn-changes"]'),
            gap: box.top - reply.getBoundingClientRect().bottom,
          };
          capture.tail ??= paint;
          capture.maxGap = Math.max(capture.maxGap, paint.gap);
          if (
            paint.formatted &&
            paint.changes &&
            !Number.parseFloat(
              stream?.style.getPropertyValue("--ah-stream-hold") ?? "",
            )
          )
            capture.settled ??= paint;
        }
      }
      if (!capture.settled) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  const measurement = () =>
    page.evaluate(() => Reflect.get(window, "reloadPaint"));
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(reply).toBeAttached();
    await page.clock.runFor(32);
    expect((await measurement()).tail).toBeNull();
  } finally {
    releaseReads();
  }
  // Wait for render and all card inputs (including tool-block reads), not
  // just the intercepted responses. The opening clock is still paused.
  await expect(reply.locator(".ah-markdown p").first()).toBeAttached();
  await expect(page.getByTestId("turn-changes").first()).toBeAttached();
  await page.clock.runFor(64);
  const promptLoad = await measurement();
  console.log("Reload with delayed reads:", JSON.stringify(promptLoad));
  expect(promptLoad).toMatchObject({
    composer: expect.any(Number),
    tail: { formatted: true, changes: true },
    settled: { gap: expect.any(Number) },
  });
  expect(promptLoad.composer).toBeLessThanOrEqual(promptLoad.tail.at);
  await expect(reply).toContainText(phrase);
  expect(promptLoad.maxGap).toBeCloseTo(promptLoad.settled.gap, 0);

  // Do not wait for a connection that cannot serve the Markdown chunk.
  failMarkdown = true;
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(reply).toBeAttached();
    await page.clock.runFor(400);
    const slowLoad = await measurement();
    console.log("Reload with a stalled renderer:", JSON.stringify(slowLoad));
    expect(slowLoad.tail).toMatchObject({ formatted: false });
    expect(slowLoad.tail.at - slowLoad.history).toBeLessThan(450);
    await expect(reply).toContainText(phrase);
    const failed = page.waitForEvent("requestfailed", {
      predicate: (req) =>
        /\/assets\/MarkdownRenderer-[^/]+\.js$/.test(req.url()),
    });
    releaseMarkdown();
    await failed;
    await expect(reply).toBeVisible();
    await expect(field).toBeEditable();
  } finally {
    releaseMarkdown();
  }
});

test("@turn-changes a finished turn's changes open in place, file by file and on the timeline", async ({
  page,
}) => {
  await open(page, { experimental: { "turn-changes": true } });
  // Only the second turn changed files; the first only listed them.
  await expect(card(page)).toHaveCount(1);
  const turn = turns(page).nth(1);
  const changes = turn.getByTestId("turn-changes");
  await expect(changes).toBeVisible();
  // The line follows the turn's final reply.
  const reply = turn.locator(
    '[data-testid="stage-reply"][data-reply-role="final"]',
  );
  expect(
    await changes.evaluate(
      (el, r) =>
        !!r &&
        !!(r.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
      await reply.elementHandle(),
    ),
  ).toBe(true);
  // A card keeps the feed's gap from the reply, not the turn's row gap.
  expect(await gapAbove(changes)).toBeCloseTo(8, 0);
  const toggle = changes
    .getByRole("button")
    .and(page.getByTestId("turn-changes-toggle"));
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // +4 −2 in haku.ts (two edits, one by its absolute path), +6 in the
  // written korkeus.ts; the git rm has no counts and the failed edit none.
  await expect(changes.locator(".ah-tc-meta .ah-tc-add")).toHaveText("+10");
  await expect(changes.locator(".ah-tc-meta .ah-tc-del")).toHaveText("−2");
  await expect(changes.getByTestId("turn-changes-file")).toHaveCount(0);

  // In place: the list opens inside the turn, under the reply.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const rows = changes.getByTestId("turn-changes-file");
  await expect(rows).toHaveCount(3);
  expect(
    await changes
      .locator(".ah-tc-list > li")
      .evaluateAll((items) => items.map((li) => li.getAttribute("data-path"))),
  ).toEqual(["src/haku.ts", "src/korkeus.ts", "src/vanha.ts"]);
  // In place: the list is below the reply, not elsewhere on the page.
  const [listBox, replyBox] = await Promise.all([
    changes.locator(".ah-tc-list").boundingBox(),
    reply.boundingBox(),
  ]);
  expect(listBox?.y ?? 0).toBeGreaterThan(
    (replyBox?.y ?? 0) + (replyBox?.height ?? 0),
  );
  expect(
    (await new AxeBuilder({ page }).include(".ah-turn-changes").analyze())
      .violations,
  ).toEqual([]);

  // A file opens its whole change; the editor opens at its first changed line.
  await rows.nth(0).click();
  const diff = changes.getByTestId("turn-changes-diff");
  await expect(diff).toHaveCount(1);
  await expect(diff.locator(".ah-diff-add")).toHaveCount(4);
  await expect(diff.locator(".ah-diff-remove")).toHaveCount(2);
  await diff
    .getByRole("button")
    .and(page.getByTestId("turn-changes-open-editor"))
    .click();
  await expect(editorFile(page)).toHaveAttribute("data-path", "src/haku.ts");
});

test("@turn-changes the timeline replaces the list and a mark opens that change", async ({
  page,
}) => {
  await open(page, { experimental: { "turn-changes": true } });
  const changes = turns(page).nth(1).getByTestId("turn-changes");
  const timeline = changes
    .getByRole("button")
    .and(page.getByTestId("turn-changes-timeline-toggle"));
  // From the collapsed line straight to the timeline.
  await timeline.click();
  await expect(timeline).toHaveAttribute("aria-pressed", "true");
  await expect(changes.getByTestId("turn-changes-file")).toHaveCount(0);
  await expect(changes.getByTestId("turn-changes-timeline-row")).toHaveCount(3);
  const marks = changes.getByTestId("turn-changes-mark");
  expect(
    await marks.evaluateAll((all) =>
      all.map((m) => m.getAttribute("data-tool")),
    ),
  ).toEqual(["edit", "edit", "write", "bash"]);
  expect(
    (await new AxeBuilder({ page }).include(".ah-turn-changes").analyze())
      .violations,
  ).toEqual([]);
  // The second edit of haku.ts, as its own tool card showed it.
  await marks.nth(1).click();
  const detail = changes.getByTestId("turn-changes-detail");
  await expect(detail).toBeVisible();
  await expect(detail.locator(".ah-diff-add")).toHaveCount(3);
  await expect(detail.locator(".ah-diff-remove")).toHaveCount(1);
  await timeline.click();
  await expect(changes.getByTestId("turn-changes-file")).toHaveCount(3);
});

test("@turn-changes on a phone the card fits the width and the timeline keeps its icon", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { experimental: { "turn-changes": true } });
  const changes = turns(page).nth(1).getByTestId("turn-changes");
  await changes.scrollIntoViewIfNeeded();
  const timeline = changes.getByTestId("turn-changes-timeline-toggle");
  await expect(timeline).toBeVisible();
  const box = await changes.boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(390);
  await changes.getByTestId("turn-changes-toggle").click();
  await changes.getByTestId("turn-changes-file").nth(0).click();
  await expect(changes.getByTestId("turn-changes-diff")).toBeVisible();
  // The phone opens files in its own editor, as file links do.
  const editor = await changes
    .getByTestId("turn-changes-open-editor")
    .boundingBox();
  expect((editor?.x ?? 0) + (editor?.width ?? 0)).toBeLessThanOrEqual(390);
  await timeline.click();
  await expect(changes.getByTestId("turn-changes-timeline-row")).toHaveCount(3);
});

// A turn's diff is a reply's code block (Jari 17.11.2026): the same box and
// control rail, so a line wider than the conversation wraps on request
// instead of being cut off; and a turn that changed one file opens straight
// to that file's diff. The host serves a session whose only turn edits one
// file with a very long line.
const oneEvidence = process.env.OH_VISUAL_CAPTURE_DIR;

async function openOne(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=turn-changes-one")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { experimental: { "turn-changes": true } },
      })
    ).ok(),
  ).toBe(true);
  await page.goto(`/agents/${agent}`);
  const changes = card(page);
  await expect(changes).toHaveCount(1);
  return changes;
}

for (const [width, height, device] of [
  [1440, 900, "desktop"],
  [390, 844, "phone"],
] as const)
  test(`@turn-changes on a ${device} one changed file opens to its diff, which wraps on request`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const changes = await openOne(page);
    await changes.scrollIntoViewIfNeeded();
    await changes.getByTestId("turn-changes-toggle").click();
    // The only file is open at once; its row still folds it away.
    const row = changes.getByTestId("turn-changes-file");
    await expect(row).toHaveAttribute("aria-expanded", "true");
    const diff = changes.getByTestId("turn-changes-diff");
    await expect(diff.locator(".ah-diff-add")).toHaveCount(1);
    await expect(diff.locator(".ah-diff-remove")).toHaveCount(1);

    // The copy control is on the code block's rail, inside the card.
    const block = diff.locator(".ah-bash-window");
    const copy = block.getByTestId("output-copy");
    await expect(copy).toBeVisible();
    const [blockBox, copyBox, cardBox] = await Promise.all([
      block.boundingBox(),
      copy.boundingBox(),
      changes.boundingBox(),
    ]);
    expect(copyBox && blockBox && cardBox).toBeTruthy();
    if (!copyBox || !blockBox || !cardBox) return;
    expect(copyBox.x + copyBox.width).toBeLessThanOrEqual(
      blockBox.x + blockBox.width + 0.5,
    );
    expect(blockBox.x + blockBox.width).toBeLessThanOrEqual(
      cardBox.x + cardBox.width + 0.5,
    );

    // The long line overflows, so the wrap toggle is offered; wrapped, the
    // whole line is in view and the rows keep their diff colouring.
    const viewport = block.locator(".ah-output-viewport");
    const fits = () =>
      viewport.evaluate((pre) => pre.scrollWidth <= pre.clientWidth + 1);
    expect(await fits()).toBe(false);
    if (oneEvidence)
      await page.screenshot({ path: `${oneEvidence}/${device}-nowrap.png` });
    const wrap = block.getByTestId("output-wrap");
    await expect(wrap).toHaveAttribute("aria-pressed", "false");
    await wrap.click();
    // The toggle stays on the rail so wrap can be undone.
    await expect(wrap).toBeVisible();
    await expect(wrap).toHaveAttribute("aria-pressed", "true");
    await expect.poll(fits).toBe(true);
    const added = viewport.locator(".ah-diff-add");
    const line = await added.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      lineHeight: parseFloat(getComputedStyle(el).lineHeight),
      background: getComputedStyle(el).backgroundColor,
    }));
    expect(line.height).toBeGreaterThan(line.lineHeight * 1.5);
    expect(line.background).not.toBe("rgba(0, 0, 0, 0)");
    if (oneEvidence) {
      await page.screenshot({ path: `${oneEvidence}/${device}-wrap.png` });
      await page.emulateMedia({ colorScheme: "dark" });
      await page.screenshot({ path: `${oneEvidence}/${device}-wrap-dark.png` });
      await page.emulateMedia({ colorScheme: "light" });
    }
    expect(
      (await new AxeBuilder({ page }).include(".ah-turn-changes").analyze())
        .violations,
    ).toEqual([]);

    await row.click();
    await expect(diff).toHaveCount(0);
  });

// Review screenshots for Jari: light and dark, Finnish and English, desktop
// and phone. Runs only with OH_VISUAL_CAPTURE.
test("@turn-changes evidence screenshots", async ({ page }) => {
  test.skip(!capture, "screenshots only with OH_VISUAL_CAPTURE");
  test.setTimeout(180000);
  let signedIn = false;
  for (const language of ["fi", "en"] as const)
    for (const scheme of ["light", "dark"] as const)
      for (const [width, height, device] of [
        [1440, 900, "desktop"],
        [390, 844, "phone"],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({
          colorScheme: scheme,
          reducedMotion: "reduce",
        });
        await open(
          page,
          { experimental: { "turn-changes": true }, language },
          signedIn,
        );
        signedIn = true;
        const changes = turns(page).nth(1).getByTestId("turn-changes");
        await changes.scrollIntoViewIfNeeded();
        const name = `${device}-${scheme}-${language}`;
        await shot(page, `${name}-1-collapsed`);
        await changes.getByTestId("turn-changes-toggle").click();
        await changes.getByTestId("turn-changes-file").nth(0).click();
        await changes.getByTestId("turn-changes-diff").scrollIntoViewIfNeeded();
        await shot(page, `${name}-2-file`);
        await changes.getByTestId("turn-changes-timeline-toggle").click();
        await changes.getByTestId("turn-changes-mark").nth(1).click();
        await changes
          .getByTestId("turn-changes-detail")
          .scrollIntoViewIfNeeded();
        await shot(page, `${name}-3-timeline`);
      }
});

// Jari 17.11.2026: the card showed only under the newest reply. Every turn
// that changed files shows its card, on the first page, on the older pages
// read on scroll-up and after a warm return; a turn that changed nothing
// shows none. The fixture's turn n writes src/t<n>.ts with n+1 lines when n
// is even and only lists files when n is odd.
test("@turn-changes every editing turn shows its card, older pages and a warm return too", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(
    page,
    { experimental: { "turn-changes": true } },
    false,
    "turn-changes-many",
  );
  const total = 140;
  const reply = (n: number) =>
    turns(page).filter({
      has: page
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .getByText(`Vastaus ${n}.`, { exact: true }),
    });
  await expect(reply(total - 1)).toHaveCount(1);
  const stream = page.locator(".ah-conversation-stream");
  // Scroll up as a reader, reading the older pages, until the first turn.
  const older = page.getByRole("button").and(page.getByTestId("older-history"));
  await stream.hover();
  await expect(async () => {
    await page.mouse.wheel(0, -4000);
    if (await older.isVisible()) await older.click();
    await expect(reply(0)).toHaveCount(1, { timeout: 500 });
  }).toPass({ timeout: 60_000 });
  const check = async (n: number) => {
    const turn = reply(n);
    await turn.scrollIntoViewIfNeeded();
    if (n % 2) {
      // The reads of a turn that changed nothing end with no card.
      await expect(turn.getByTestId("turn-changes")).toHaveCount(0);
      return;
    }
    await expect(turn.getByTestId("turn-changes")).toBeVisible();
    await expect(turn.locator(".ah-tc-meta .ah-tc-add")).toHaveText(
      `+${n + 1}`,
    );
  };
  for (let n = 0; n < total; n++) await check(n);
  // A warm return: away to the workspace in the app and back.
  await page
    .locator(".ah-agent-header")
    .getByRole("link", { name: "ordinary-dir" })
    .click();
  await expect(page).not.toHaveURL(/\/agents\//);
  await page.goBack();
  await expect(page).toHaveURL(/\/agents\//);
  await expect(reply(total - 1)).toHaveCount(1);
  for (const n of [total - 1, total - 2, total - 4, total - 10, total - 30])
    await check(n);
});

// The same in a conversation that goes on live: turns that were not on
// screen when it was opened are read after later turns have changed the
// native file, and every turn's card stays after the next turns.
test("@turn-changes every live turn that changed files keeps its card", async ({
  page,
}) => {
  test.setTimeout(120_000);
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { experimental: { "turn-changes": true } },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  // Long replies ("pitkä") keep the earlier turns off screen.
  const prompts = [
    "kirjoita tiedosto alku pitkä",
    "kerro mitä teit pitkä",
    "kirjoita tiedosto keski pitkä",
    "kirjoita tiedosto loppu",
    "kirjoita tiedosto vielä",
  ];
  const turn = (prompt: string) =>
    turns(page).filter({
      has: page
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .getByText(`Kysyit: "${prompt}"`),
    });
  const check = async (prompt: string) => {
    const name = /kirjoita tiedosto (\S+)/.exec(prompt)?.[1];
    await turn(prompt).scrollIntoViewIfNeeded();
    const changes = turn(prompt).getByTestId("turn-changes");
    if (!name) {
      await expect(changes).toHaveCount(0);
      return;
    }
    await expect(changes).toBeVisible();
    await expect(changes.locator(".ah-tc-meta")).toContainText(`${name}.ts`);
  };
  const send = async (prompt: string) => {
    const input = page.getByTestId("message-input");
    await expect(input).toBeEnabled();
    await input.fill(prompt);
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(turn(prompt)).toHaveCount(1, { timeout: 30_000 });
    await expect(
      page.getByTestId("send").and(page.locator('[data-mode="send"]')),
    ).toBeVisible();
  };
  for (const [i, prompt] of prompts.slice(0, 3).entries()) {
    await send(prompt);
    for (const earlier of prompts.slice(0, i + 1)) await check(earlier);
  }
  // Opened again cold, at the newest turn: the earlier ones are read only
  // when scrolled to, after newer turns have been saved.
  await page.reload();
  await expect(turn(prompts[2])).toHaveCount(1);
  await send(prompts[3]);
  await send(prompts[4]);
  for (const prompt of prompts.toReversed()) await check(prompt);
});

for (const width of [1440, 390]) {
  test(`@turn-changes delayed turn actions keep the open reply in place (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.request.get("/fixture/scenario?value=ready");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "ordinary-dir");
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const prompt = "kirjoita tiedosto geometria pitkä";
    await page.getByTestId("message-input").fill(prompt);
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    const card = page.getByTestId("turn-changes");
    await expect(card).toHaveCount(1, { timeout: 30_000 });
    const id = new URL(page.url()).searchParams.get("conversation");
    if (!id) throw new Error("Missing conversation id");
    let releaseChanges!: () => void;
    let releaseWorkers!: () => void;
    const readChanges = new Promise<void>((resolve) => {
      releaseChanges = resolve;
    });
    const readWorkers = new Promise<void>((resolve) => {
      releaseWorkers = resolve;
    });
    await page.route(
      `**/api/v1/conversations/${id.slice(3)}/rewind?turn=*`,
      async (route) => {
        await readChanges;
        await route.continue();
      },
    );
    await page.route(
      `**/api/v1/conversations/${id.slice(3)}/processes`,
      (route) =>
        route.fulfill({
          json: { ...processInventory, processes: [], interrupted: [] },
        }),
    );
    await page.route(`**/api/v1/agents/${id}/spinoffs`, async (route) => {
      await readWorkers;
      await route.fulfill({
        json: {
          ...workers,
          parent_id: id,
          runs: [workers.runs[0]],
          transcripts: [],
          model_refusals: [],
        },
      });
    });
    try {
      await page.setViewportSize({ width, height: 900 });
      await page.reload();
      const feed = page.getByTestId("conversation-stream");
      const reply = feed
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .last();
      const branch = page.getByTestId("background-spinoffs");
      await expect(reply).toContainText(prompt);
      await expect(card).toHaveCount(0);
      await expect(branch).toHaveCount(0);
      const geometry = () =>
        feed.evaluate((el) => {
          const reply = el.querySelector(
            '[data-testid="stage-reply"][data-reply-role="final"]',
          );
          return {
            y: reply?.getBoundingClientRect().bottom,
            gap: el.scrollHeight - el.scrollTop - el.clientHeight,
            hold:
              Number.parseFloat(
                el.style.getPropertyValue("--ah-stream-hold"),
              ) || 0,
          };
        });
      // Let the existing live-tail hold clear on opening, independently of
      // the two reads, and take the baseline only after the end has stayed
      // still longer than the hold's own release window. A late row repaint can
      // start another hold after the first check; reading the baseline during it
      // would mistake the hold's release for a shift from the delayed actions.
      let quietSince = 0;
      await expect
        .poll(async () => {
          const { gap, hold } = await geometry();
          if (gap >= 2 || hold >= 2) {
            quietSince = 0;
            return false;
          }
          quietSince ||= Date.now();
          return Date.now() - quietSince >= 500;
        })
        .toBe(true);
      const before = await geometry();
      const stable = async () => {
        await expect
          .poll(async () =>
            Math.abs(((await geometry()).y ?? 0) - (before.y ?? 0)),
          )
          .toBeLessThan(1);
        expect((await geometry()).gap).toBeLessThan(2);
      };
      releaseChanges();
      await expect(card).toBeInViewport();
      await stable();
      releaseWorkers();
      await expect(branch).toBeInViewport();
      await stable();
      await branch.click();
      await expect(page.getByRole("tabpanel")).toBeVisible();
    } finally {
      releaseChanges();
      releaseWorkers();
    }
  });
}

const lateGeometry = (page: Page) =>
  page.locator(".ah-conversation-stream").evaluate((el) => {
    const replies = el.querySelectorAll(
      '[data-testid="stage-reply"][data-reply-role="final"]',
    );
    const reply = replies[replies.length - 1];
    const box = reply?.getBoundingClientRect();
    const stream = el.getBoundingClientRect();
    const turns = el.querySelectorAll('.ah-feed > li[data-kind="assistant"]');
    const lastTurn = turns[turns.length - 1];
    return {
      y: box?.top,
      bottom: box?.bottom,
      gap: el.scrollHeight - el.scrollTop - el.clientHeight,
      tailSpace: box ? stream.bottom - box.bottom : null,
      cards: el.querySelectorAll('[data-testid="turn-changes"]').length,
      reserved: el.querySelectorAll(".ah-tc-reserved").length,
      lastCard: !!lastTurn?.querySelector('[data-testid="turn-changes"]'),
    };
  });

async function holdChanges(page: Page) {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  let pending = 0;
  let idle: (() => void) | undefined;
  await page.route("**/rewind?turn=*", async (route) => {
    requests++;
    pending++;
    await held;
    try {
      const response = await route.fetch();
      await route.fulfill({ response });
    } finally {
      pending--;
      if (pending === 0) {
        idle?.();
        idle = undefined;
      }
    }
  });
  return {
    release: () => release(),
    requests: () => requests,
    idle: () =>
      pending === 0
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            idle = resolve;
          }),
  };
}

for (const width of [1440, 1024, 390]) {
  for (const place of ["end", "middle"] as const) {
    test(`@turn-changes late Changes cards keep the last reply in place (${width}px, ${place})`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      await page.request.get("/fixture/scenario?value=ready");
      await page.goto("/workspaces");
      await page
        .getByRole("button")
        .and(page.getByTestId("github-sign-in"))
        .click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await openWorkspacePage(page, "ordinary-dir");
      await startEmptyConversation(page);
      const field = page.getByTestId("message-input");
      const send = page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'));
      const reply = page
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .last();
      const prompts = [
        "kirjoita tiedosto eka",
        "kirjoita tiedosto toka",
        "kirjoita tiedosto kolmas",
        "kirjoita tiedosto loppu pitkä",
      ];
      for (const prompt of prompts) {
        await field.fill(prompt);
        await send.click();
        await expect(reply).toContainText(prompt, { timeout: 20_000 });
        await expect(send).toBeVisible();
      }
      const lastTurn = page
        .locator('.ah-feed > li[data-kind="assistant"]')
        .last();
      await expect(lastTurn.getByTestId("turn-changes")).toBeVisible();
      const stream = page.locator(".ah-conversation-stream");
      const held = await holdChanges(page);
      try {
        await page.reload({ waitUntil: "domcontentloaded" });
        // The reply is on screen while the Changes data is still held.
        await expect(reply).toBeVisible();
        // Hold the data back for several seconds before letting it arrive.
        await page.waitForTimeout(3000);
        expect(held.requests()).toBeGreaterThan(0);
        if (place === "middle") {
          await stream.evaluate((el) => {
            const users = el.querySelectorAll(
              '.ah-feed > li[data-kind="user"]',
            );
            const user = users[users.length - 1];
            if (!user) throw new Error("missing last user message");
            const top = el.getBoundingClientRect().top;
            const y = user.getBoundingClientRect().top - top;
            el.dispatchEvent(
              new WheelEvent("wheel", { deltaY: -1, bubbles: true }),
            );
            el.scrollTop += y + 20;
            el.dispatchEvent(new Event("scroll"));
          });
          await expect
            .poll(async () => (await lateGeometry(page)).gap)
            .toBeGreaterThan(120);
          await page.waitForTimeout(150);
        }
        const before = await lateGeometry(page);
        if (place === "middle") expect(before.gap).toBeGreaterThan(120);
        else expect(before.gap).toBeLessThan(2);
        await page.evaluate(() => {
          const stream = document.querySelector<HTMLElement>(
            ".ah-conversation-stream",
          );
          const replies = stream?.querySelectorAll<HTMLElement>(
            '[data-testid="stage-reply"][data-reply-role="final"]',
          );
          const reply = replies?.[replies.length - 1];
          if (!stream || !reply) throw new Error("missing reply");
          const sample = {
            min: reply.getBoundingClientRect().top,
            max: reply.getBoundingClientRect().top,
          };
          const read = () => {
            const top = reply.getBoundingClientRect().top;
            sample.min = Math.min(sample.min, top);
            sample.max = Math.max(sample.max, top);
          };
          // ResizeObserver runs after layout and the app's own observers, so
          // this samples the geometry that will be painted.
          const observer = new ResizeObserver(read);
          observer.observe(stream);
          observer.observe(reply);
          Object.assign(window, {
            lateReplyTop: { sample, observer },
          });
        });
        held.release();
        await held.idle();
        await expect
          .poll(async () => (await lateGeometry(page)).cards)
          .toBeGreaterThan(before.cards);
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        const after = await lateGeometry(page);
        const sampled = await page.evaluate(() => {
          const state = (
            window as unknown as {
              lateReplyTop: {
                sample: { min: number; max: number };
                observer: ResizeObserver;
              };
            }
          ).lateReplyTop;
          state.observer.disconnect();
          return state.sample;
        });
        expect(Math.abs((after.y ?? 0) - (before.y ?? 0))).toBeLessThan(1);
        expect(sampled.max - sampled.min).toBeLessThan(1);
        if (place === "end") {
          expect(after.lastCard).toBe(true);
          expect(after.gap).toBeLessThan(2);
        } else expect(after.gap).toBeGreaterThan(120);
      } finally {
        held.release();
      }
    });
  }
}

for (const width of [1440, 1024, 390]) {
  test(`@turn-changes a turn without changes leaves no gap while its data is late (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 900 });
    await open(page, {}, false, "turn-changes-many");
    await expect(
      page
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .last(),
    ).toContainText("Vastaus 139.");
    const held = await holdChanges(page);
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      const reply = page
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .last();
      await expect(reply).toBeVisible();
      await page.waitForTimeout(3000);
      expect(held.requests()).toBeGreaterThan(0);
      const before = await lateGeometry(page);
      expect(before.reserved).toBe(0);
      expect(before.cards).toBe(0);
      expect(before.gap).toBeLessThan(2);
      held.release();
      await held.idle();
      await expect
        .poll(async () => (await lateGeometry(page)).cards)
        .toBeGreaterThan(0);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      const after = await lateGeometry(page);
      expect(after.lastCard).toBe(false);
      expect(after.reserved).toBe(0);
      expect(after.gap).toBeLessThan(2);
      expect(Math.abs((after.y ?? 0) - (before.y ?? 0))).toBeLessThan(1);
      expect(
        Math.abs((after.tailSpace ?? 0) - (before.tailSpace ?? 0)),
      ).toBeLessThan(1);
    } finally {
      held.release();
    }
  });
}
