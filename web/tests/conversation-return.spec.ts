import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

// Returning to a conversation opens it where the reader left it: the same
// native row at the same height, not the end. A conversation left at its end
// keeps opening at the end and following; a search hit wins over the place.
const long = "pi:11111111-1111-4111-8111-111111111111";
const other = "pi:33333333-3333-4333-8333-000000000002";
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

async function signIn(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=search")).status(),
  ).toBe(204);
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  if ((page.viewportSize()?.width ?? 1440) <= 800)
    await expect(page.getByTestId("navigation-open")).toBeVisible();
  else
    await expect(page.getByTestId("workspace-navigation")).toContainText(
      "Alice",
    );
}

async function positionOf(page: Page, agent = long) {
  const id = agent.replace(/^pi:/, "");
  const list = (await (
    await page.request.get("/api/v1/account/read-positions")
  ).json()) as {
    positions: {
      conversation_id: string;
      read_position: Record<string, unknown>;
    }[];
  };
  return list.positions.find((entry) => entry.conversation_id === id)
    ?.read_position;
}
async function setPosition(
  page: Page,
  agent: string,
  fields: Record<string, unknown>,
) {
  const session = (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
  const current = await positionOf(page, agent);
  const response = await page.request.put(
    `/api/v1/account/read-positions/${agent.replace(/^pi:/, "")}`,
    {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: {
        base_rev: current?.rev ?? 0,
        base_put_back: current?.put_back ?? 0,
        ...(current?.generation ? { base_generation: current.generation } : {}),
        ...fields,
      },
    },
  );
  expect(response.ok()).toBeTruthy();
  return response.json();
}
const touch = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown")));

const switcherKey = (page: Page) =>
  page.keyboard.press(process.platform === "darwin" ? "Meta+K" : "Control+K");
const stream = (page: Page) => page.locator(".ah-conversation-stream");
const gap = (page: Page) =>
  stream(page).evaluate(
    (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
  );

/** ⌘K with an empty query offers the previous conversation; Enter opens it. */
async function back(page: Page, previous: string) {
  await switcherKey(page);
  await expect(page.getByTestId(`switcher-row-c-${previous}`)).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("Enter");
}

/** The first native row and its offset; a new date or unread divider is
 * not a change of reading place. */
const place = (page: Page) =>
  stream(page).evaluate((el) => {
    const top = el.getBoundingClientRect().top;
    for (const row of el.querySelectorAll<HTMLElement>(
      ".ah-feed > li[data-away-entry]",
    )) {
      const box = row.getBoundingClientRect();
      const key = row.dataset.awayEntry;
      if (key && box.bottom > top)
        return { key, offset: Math.round(box.top - top) };
    }
    return undefined;
  });

async function expectPlace(
  page: Page,
  left: { key: string; offset: number } | undefined,
) {
  if (!left) throw new Error("no place was left");
  await expect
    .poll(async () => {
      const now = await place(page);
      return now?.key === left.key && Math.abs(now.offset - left.offset) < 3;
    })
    .toBe(true);
}

/** Reader input, so following stops as it does for a person. */
async function readBack(page: Page, distance: number) {
  await stream(page).hover();
  await page.mouse.wheel(0, -distance);
  await expect.poll(() => gap(page)).toBeGreaterThan(distance / 2);
  // Let the wheel's scroll settle before reading the place.
  let before = "";
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await place(page));
        const same = now === before;
        before = now;
        return same;
      },
      { intervals: [250] },
    )
    .toBe(true);
  return place(page);
}

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`@conversation-return a history left mid-way reopens at the same rows (${viewport.name})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await signIn(page);
    await page.goto(`/agents/${long}`);
    await expect(page.locator(".ah-feed")).toContainText(
      "Synteettinen vastaus 159.",
    );
    await expect.poll(() => gap(page)).toBeLessThan(2);
    const left = await readBack(page, 1500);
    // Another conversation in the same tab, then back without a reload.
    if (viewport.name === "desktop") {
      await switcherKey(page);
      await page.getByTestId("switcher-input").fill("Arkistoitava 2");
      await page.getByTestId(`switcher-row-c-${other}`).click();
      await expect(page).toHaveURL(new RegExp(`/agents/${other}$`));
      await expect(page.locator(".ah-feed")).toContainText("Arkistoitava 2");
      await back(page, long);
    } else {
      await page.evaluate((href) => {
        history.pushState({}, "", href);
        dispatchEvent(new PopStateEvent("popstate"));
      }, `/agents/${other}`);
      await expect(page).toHaveURL(new RegExp(`/agents/${other}$`));
      await expect(page.locator(".ah-feed")).toContainText("Arkistoitava 2");
      await page.goBack();
    }
    await expect(page).toHaveURL(new RegExp(`/agents/${long}$`));
    await expectPlace(page, left);
  });
}

test("@conversation-return a known worker's late details do not move read-only history", async ({
  page,
}) => {
  expect(
    (
      await page.request.get(
        `/fixture/taskfleet?parent=${other.slice(3)}&workspace=ordinary-dir&status=running`,
      )
    ).status(),
  ).toBe(204);
  await signIn(page);
  const workers = `**/api/v1/agents/${other}/spinoffs`;
  const processes = `**/api/v1/conversations/${other.slice(3)}/processes`;
  let releaseWorkers!: () => void;
  let releaseProcesses!: () => void;
  const workerGate = new Promise<void>((resolve) => {
    releaseWorkers = resolve;
  });
  const processGate = new Promise<void>((resolve) => {
    releaseProcesses = resolve;
  });
  await page.route(workers, async (route) => {
    await workerGate;
    await route.continue();
  });
  // The process chip would otherwise reserve the same row independently.
  await page.route(processes, async (route) => {
    await processGate;
    await route.continue();
  });
  try {
    await page.getByTestId(`agent-item-${other}`).getByRole("link").click();
    await expect(stream(page).locator(".ah-feed")).toContainText(
      "Arkistoitava 2",
    );
    const worker = page.getByTestId("background-spinoffs");
    await expect(worker).toHaveCount(0);
    const before = await stream(page).boundingBox();
    expect(before).not.toBeNull();
    releaseWorkers();
    await expect(worker).toBeVisible();
    expect(await stream(page).boundingBox()).toEqual(before);
  } finally {
    releaseWorkers();
    releaseProcesses();
  }
});

async function openReturnBatch(page: Page, readOlder = false) {
  await signIn(page);
  await setPosition(page, long, {
    checkpoint: "search159-reply",
    reply_seen: "search159-reply",
  });
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await expect.poll(() => gap(page)).toBeLessThan(2);
  const left = readOlder ? await readBack(page, 1000) : undefined;
  await page.goto(`/agents/${other}`);
  expect(
    (await page.request.get("/fixture/history?mode=search-return")).status(),
  ).toBe(204);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-conversation-stream")).toBeVisible();
  await touch(page);
  await expect(page.getByTestId("new-since-away-divider")).toBeAttached();
  return left;
}

for (const phone of [false, true]) {
  test(`@since-away returns ${phone ? "on a phone to the old place" : "to the start of a long batch"}`, async ({
    page,
  }) => {
    if (phone) await page.setViewportSize({ width: 390, height: 844 });
    const left = await openReturnBatch(page, phone);
    const divider = page.getByTestId("new-since-away-divider");
    const jump = page
      .getByRole("button")
      .and(page.getByTestId("jump-new-since-away"));
    await expect(divider).toBeAttached();
    if (phone) {
      await expectPlace(page, left);
      await expect(divider).not.toBeInViewport();
      await jump.click();
    }
    await expect(divider).toBeInViewport();
    const first = page
      .locator("[data-away-entry]")
      .filter({ hasText: "New synthetic reply 0." });
    await expect(first).toHaveAttribute("data-kind", "user");
    const bounds = await divider.boundingBox();
    const row = await first.boundingBox();
    const feed = await page.locator(".ah-feed").boundingBox();
    if (!bounds || !row || !feed) throw new Error("missing return geometry");
    expect(bounds.width).toBeGreaterThanOrEqual(feed.width - 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(row.y + 1);
    await expect.poll(() => gap(page)).toBeGreaterThan(500);
    await page.clock.install();
    // The own-message bubble may already fit above the fold at this width.
    // First settle whatever the reader can already see.
    await page.clock.runFor(1100);
    const unread = page.locator("[data-away-unread]");
    const pending = await unread.count();
    expect(pending).toBeGreaterThan(0);
    for (let count = pending; count > 0; count--) {
      const row = unread.first();
      await row.evaluate((el) => el.scrollIntoView({ block: "end" }));
      await page.clock.runFor(1100);
      await expect(unread).toHaveCount(count - 1);
    }
    await expect(divider).toBeAttached();
    await expect(jump).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".ah-feed")).toContainText(
      "New synthetic reply 5.",
    );
    await expect(divider).toHaveCount(0);
  });
}

for (const toTail of [false, true]) {
  test(`@since-away does not recount a row read after a gap (${toTail ? "left at the tail" : "left mid-batch"})`, async ({
    page,
  }) => {
    await page.clock.install();
    await openReturnBatch(page);
    const savedRow = (number: number) =>
      page
        .locator("[data-away-entry]")
        .filter({ hasText: `New synthetic reply ${number}.` });
    const read = savedRow(toTail ? 5 : 3);
    const skipped = savedRow(toTail ? 2 : 4);
    await expect(read).toHaveAttribute("data-away-unread", "");
    if (toTail) {
      await stream(page).hover();
      await page.mouse.wheel(0, 100000);
      await expect.poll(() => gap(page)).toBeLessThan(2);
    } else {
      await read.evaluate((el) => el.scrollIntoView({ block: "end" }));
      await expect.poll(() => gap(page)).toBeGreaterThan(500);
    }
    await page.clock.runFor(1100);
    await expect(read).not.toHaveAttribute("data-away-unread", "");
    await expect(skipped).toHaveAttribute("data-away-unread", "");
    // Leave the read row offscreen in the held case, so a broken reload
    // cannot make the mark disappear again by immediately re-reading it.
    if (!toTail) {
      await stream(page).hover();
      await page.mouse.wheel(0, -1800);
      await expect(read).not.toBeInViewport();
    }
    await page.reload();
    await expect(page.getByTestId("new-since-away-divider")).toBeAttached();
    if (toTail) await expect.poll(() => gap(page)).toBeLessThan(2);
    await expect(read).not.toHaveAttribute("data-away-unread", "");
    await expect(skipped).toHaveAttribute("data-away-unread", "");
  });
}

test("@since-away counts and jumps only to unread row ends below the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.clock.install();
  await openReturnBatch(page);
  const row = (number: number) =>
    page
      .locator("[data-away-entry]")
      .filter({ hasText: `New synthetic reply ${number}.` });
  const jump = page.getByTestId("jump-new-since-away");
  const feed = stream(page);
  const top = () => feed.evaluate((el) => el.scrollTop);
  const offset = (number: number, edge: "top" | "bottom") =>
    row(number).evaluate((el, edge) => {
      const viewport = el.closest(".ah-conversation-stream");
      if (!viewport) throw new Error("missing conversation stream");
      return (
        el.getBoundingClientRect()[edge] -
        viewport.getBoundingClientRect()[edge]
      );
    }, edge);
  const pressDownTo = async (number: number, edge: "top" | "bottom") => {
    const before = await top();
    const destination = before + (await offset(number, edge));
    expect(destination).toBeGreaterThan(before + 1);
    const probe = await feed.evaluateHandle((el) => {
      const positions: number[] = [];
      const record = () => positions.push(el.scrollTop);
      el.addEventListener("scroll", record);
      return {
        finish() {
          el.removeEventListener("scroll", record);
          return positions;
        },
      };
    });
    await jump.click();
    await expect
      .poll(async () => Math.abs((await top()) - destination))
      .toBeLessThanOrEqual(1);
    await page.clock.runFor(1100);
    const positions = await probe.evaluate((probe) => probe.finish());
    await probe.dispose();
    expect(positions.length).toBeGreaterThan(0);
    for (const position of [...positions, await top()])
      expect(Math.abs(position - destination)).toBeLessThanOrEqual(1);
  };

  // Wait for the reply layout before positioning between unread gaps.
  await expect(row(5).locator("p").last()).toHaveText(
    "A synthetic paragraph to fill the viewport.",
  );
  await expect(jump).toBeVisible();
  await row(4).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await feed.hover();
  const up = Math.round(await offset(3, "bottom")) + 40;
  expect(up).toBeLessThan(0);
  await page.mouse.wheel(0, up);
  await expect.poll(() => offset(3, "bottom")).toBeLessThanOrEqual(1);
  await expect(row(1)).not.toBeInViewport();
  await expect(row(1)).toHaveAttribute("data-away-unread", "");
  await expect(jump).toHaveAccessibleName(/ · 2$/);
  await pressDownTo(4, "top");
  // Its top is visible, but this tall reply's end is still below the fold.
  expect(await offset(4, "bottom")).toBeGreaterThan(1);
  await expect(jump).toHaveAccessibleName(/ · 2$/);
  await pressDownTo(4, "bottom");
  await expect(row(4)).not.toHaveAttribute("data-away-unread", "");
  await expect(jump).toHaveAccessibleName(/ · 1$/);
  await pressDownTo(5, "top");
  await expect(row(1)).toHaveAttribute("data-away-unread", "");

  await page.setViewportSize({ width: 1440, height: 1500 });
  await stream(page).hover();
  await page.mouse.wheel(0, 100000);
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await page.clock.runFor(1100);
  await page.mouse.wheel(0, -6);
  await expect.poll(() => gap(page)).toBeGreaterThan(2);
  await expect(row(5)).toBeInViewport({ ratio: 1 });
  await expect(row(1)).toHaveAttribute("data-away-unread", "");
  await expect(jump).toHaveCount(0);
});

test("@since-away keeps a return batch reachable when older history groups orphan results", async ({
  page,
}) => {
  const seed = async (mode: string) => {
    expect(
      (await page.request.get(`/fixture/history?mode=${mode}`)).status(),
    ).toBe(204);
  };
  const progress = () => positionOf(page, long);
  const row = (key: string) => page.locator(`[data-away-entry="${key}"]`);
  const unread = page.locator("[data-away-unread]");
  const divider = page.getByTestId("new-since-away-divider");
  const jump = page.getByTestId("jump-new-since-away");
  const top = () => stream(page).evaluate((el) => el.scrollTop);

  await signIn(page);
  await seed("regroup-before");
  await page.goto(`/agents/${long}`);
  await expect(
    page.locator(".ah-feed [data-away-entry]").first(),
  ).toBeAttached();
  await touch(page);
  await expect
    .poll(async () => (await progress())?.checkpoint)
    .toBe("result-checkpoint");
  await page.goto(`/agents/${other}`);
  await seed("regroup-return");
  // A shown startup splash has a minimum display timer. Let startup and
  // history load on real time, but keep the tab logically hidden so the
  // return batch doesn't start its reading dwell before we pause the clock.
  await page.addInitScript(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
  });
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synthetic last message.",
  );
  await expect(divider).toHaveCount(0);
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new KeyboardEvent("keydown"));
  });
  await expect(row("result-first")).toHaveAttribute("data-away-unread", "");
  await expect(row("result-second")).toHaveAttribute("data-away-unread", "");
  await expect(divider).toHaveText("Uutta, kun olit poissa · 5/5 lukematta");
  await expect(jump).toBeVisible();
  await page.getByTestId("older-history").click();
  await expect(row("result-first")).toHaveCount(0);
  await expect(row("result-second")).toHaveCount(0);
  const turn = row("return-call");
  await expect(turn).toHaveAttribute("data-away-unread", "");
  await expect(divider.locator("+ li")).toHaveAttribute(
    "data-away-entry",
    "return-call",
  );

  await stream(page).evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(turn).not.toBeInViewport();
  await expect(jump).toHaveAccessibleName(/ · 4$/);
  await expect(divider).toHaveText("Uutta, kun olit poissa · 5/5 lukematta");
  await page.clock.runFor(1100);
  await expect(unread).toHaveCount(4);
  expect(await progress()).toMatchObject({ checkpoint: "result-checkpoint" });
  expect((await progress())?.seen ?? []).toEqual([]);

  const before = await top();
  await jump.click();
  await expect.poll(top).toBeGreaterThan(before);
  await expect(turn).toBeInViewport();
  await turn.evaluate((el) => el.scrollIntoView({ block: "end" }));
  await page.clock.runFor(250);
  await expect(turn).toHaveAttribute("data-away-unread", "");
  await page.clock.runFor(1000);
  await expect(turn).not.toHaveAttribute("data-away-unread", "");
  await expect(row("interleaved")).toHaveAttribute("data-away-unread", "");
  await expect(unread).toHaveCount(3);
  await expect(divider).toHaveText("Uutta, kun olit poissa · 3/5 lukematta");
  await expect(jump).toHaveAccessibleName(/ · 3$/);
  expect(await progress()).toMatchObject({
    checkpoint: "result-checkpoint",
    seen: [["return-call", "result-second"]],
  });
});

test("@since-away forms the return batch after history loaded in a hidden tab", async ({
  page,
}) => {
  await openReturnBatch(page);
  await page.addInitScript(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
  });
  await page.reload();
  await expect(page.locator(".ah-feed")).toContainText(
    "New synthetic reply 5.",
  );
  const divider = page.getByTestId("new-since-away-divider");
  await expect(divider).toHaveCount(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(divider).toBeAttached();
});

test("@conversation-return a place in an older page is read back after a reload", async ({
  page,
}) => {
  await signIn(page);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  const rows = await page.locator(".ah-feed > li").count();
  await stream(page).hover();
  await page.mouse.wheel(0, -100000);
  await expect.poll(() => stream(page).evaluate((el) => el.scrollTop)).toBe(0);
  await page.getByTestId("older-history").click();
  await expect
    .poll(() => page.locator(".ah-feed > li").count())
    .toBeGreaterThan(rows);
  // Read into the older page, a little below its own top.
  await page.mouse.wheel(0, 600);
  const left = await readBack(page, 200);
  // A reload keeps this tab's places; the tail page no longer holds this
  // row, so the opening reads back to it.
  await page.reload();
  await expectPlace(page, left);
});

test("@open-send-layout opening pages to a saved place does not follow intermediate tails", async ({
  page,
}) => {
  await signIn(page);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await expect.poll(() => gap(page)).toBeLessThan(2);
  const left = await readBack(page, 9000);
  if (!left) throw new Error("no place was left");
  await page.goto(`/agents/${other}`);
  expect(
    (await page.request.get("/fixture/history?mode=search-return")).status(),
  ).toBe(204);
  const paint = () =>
    page.evaluate(
      () =>
        new Promise<void>((done) => {
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        }),
    );
  let reachedPlace!: () => void;
  const placeDelivered = new Promise<void>((done) => {
    reachedPlace = done;
  });
  let olderPages = 0;
  await page.route(`**/api/v1/agents/${long}/history?*`, async (route) => {
    const url = new URL(route.request().url());
    const older = url.searchParams.has("before");
    url.searchParams.set("messages", older ? "8" : "16");
    const response = await route.fetch({ url: url.href });
    expect(response.ok()).toBe(true);
    const { entries } = (await response.json()) as {
      entries: { entry_key: string }[];
    };
    if (older) {
      // The next cursor is requested from a committed view of the previous
      // page. Give that view a paint before delivering the older rows.
      await paint();
      olderPages++;
    }
    await route.fulfill({ response });
    if (entries.some((entry) => entry.entry_key === left.key)) reachedPlace();
  });
  await page.addInitScript(() => {
    const positions: number[] = [];
    const painted: number[] = [];
    Object.assign(window, { openingTrace: { positions, painted } });
    const sampleTop = (values: number[], top: number) => {
      if (Math.abs(top - (values.at(-1) ?? Infinity)) >= 2) values.push(top);
    };
    const sample = () => {
      const feed = document.querySelector<HTMLElement>(
        ".ah-conversation-stream",
      );
      const timeline = feed?.querySelector(".ah-feed");
      if (feed && timeline?.querySelector('li[data-kind="user"]')) {
        sampleTop(positions, feed.scrollTop);
        if (getComputedStyle(timeline).visibility === "visible")
          sampleTop(painted, feed.scrollTop);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.goto(`/agents/${long}`);
  await expect(page.getByTestId("new-since-away-divider")).toBeAttached();
  // Check placement after the anchor's page is delivered, not while the
  // reader is still seeking through newer pages.
  await placeDelivered;
  // Older pages can fill the space above the anchor. The original row must
  // keep its offset, even if it is no longer the first native row in view.
  await expect
    .poll(() =>
      stream(page).evaluate((viewport, expected) => {
        const row = viewport.querySelector(
          `.ah-feed > li[data-away-entry="${CSS.escape(expected.key)}"]`,
        );
        if (!row) return false;
        const view = viewport.getBoundingClientRect();
        const box = row.getBoundingClientRect();
        return (
          box.bottom > view.top &&
          box.top < view.bottom &&
          Math.abs(box.top - view.top - expected.offset) < 3
        );
      }, left),
    )
    .toBe(true);
  await paint();
  expect(olderPages).toBeGreaterThan(0);
  const { positions, painted } = await page.evaluate(
    () =>
      (
        window as typeof window & {
          openingTrace: { positions: number[]; painted: number[] };
        }
      ).openingTrace,
  );
  expect(positions.length, JSON.stringify(positions)).toBeLessThanOrEqual(2);
  expect(painted).toHaveLength(1);
});

test("@conversation-return a controlled conversation keeps its place, and its end keeps following", async ({
  page,
}) => {
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const send = async (text: string) => {
    await page.getByTestId("message-input").fill(text);
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page.getByTestId("message-input")).toBeEnabled({
      timeout: 20000,
    });
  };
  // Follow the reply to this prompt, not the previous turn or a reserved row.
  const replied = async (before: number, prompt: string) => {
    await expect
      .poll(() => page.locator(".ah-turn-reply").count(), { timeout: 20000 })
      .toBeGreaterThan(before);
    await expect(page.locator(".ah-turn-reply").last()).toContainText(
      `Selvä. Kysyit: "${prompt}`,
      { timeout: 20000 },
    );
    await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  };
  await send(
    `Paluun tarkistus\n\n${"Pitkä synteettinen kappale.\n\n".repeat(30)}`,
  );
  await replied(0, "Paluun tarkistus");
  const first = await page.locator(".ah-turn-reply").count();
  await send(
    `Toinen viesti\n\n${"Lisää synteettistä tekstiä.\n\n".repeat(30)}`,
  );
  await replied(first, "Toinen viesti");
  const conversation = new URL(page.url()).searchParams.get("conversation");
  if (!conversation) throw new Error("missing conversation identity");
  const away = async () => {
    await switcherKey(page);
    await page.getByTestId("switcher-input").fill("Arkistoitava 2");
    await page.getByTestId(`switcher-row-c-${other}`).click();
    await expect(page).toHaveURL(new RegExp(`/agents/${other}$`));
    await expect(page.locator(".ah-feed")).toContainText("Arkistoitava 2");
    await back(page, conversation);
    await expect(page).toHaveURL(/conversation=pi/);
  };
  // Left mid-history: back at the same rows. The floating action may be
  // the unread jump rather than the latest jump if the reply was skipped.
  const left = await readBack(page, 900);
  await away();
  await expectPlace(page, left);
  await expect(
    page.getByTestId(/^(jump-latest|jump-new-since-away)$/),
  ).toBeVisible();
  // Left at the end: back at the end, and a new reply is followed.
  await stream(page).hover();
  await page.mouse.wheel(0, 100000);
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await away();
  await expect.poll(() => gap(page)).toBeLessThan(2);
  const second = await page.locator(".ah-turn-reply").count();
  await send(`Kolmas viesti\n\n${"Vielä tekstiä.\n\n".repeat(30)}`);
  await replied(second, "Kolmas viesti");
  await expect.poll(() => gap(page)).toBeLessThan(2);
  await expect(
    page.locator('.ah-feed > li[data-kind="assistant"]').last(),
  ).not.toHaveAttribute("data-away-unread", "", { timeout: 4000 });

  // Deliver the same late recap to a reader in the middle and a fresh tab
  // following the tail. No history or composer change accompanies it.
  const through = await page
    .locator('.ah-feed > li[data-kind="assistant"][data-away-entry]')
    .last()
    .getAttribute("data-away-entry");
  if (!through) throw new Error("missing native reply");
  const reading = await readBack(page, 1000);
  // The fresh tab follows the tail of a conversation read to the end.
  const native = await (
    await page.request.get(`/api/v1/agents/${conversation}/history`)
  ).json();
  const last = native.entries.at(-1).entry_key as string;
  await setPosition(page, conversation, { checkpoint: last, reply_seen: last });
  let deliverRecap!: () => void;
  const recapReady = new Promise<void>((resolve) => {
    deliverRecap = resolve;
  });
  await page.context().route("**/api/v1/agents/*/recap", async (route) => {
    await recapReady;
    await route.fulfill({
      json: {
        schema_version: 1,
        latest_message: through,
        latest_message_at: null,
        recap: {
          through,
          trigger: "manual",
          generated_at: 1750000000000,
          recap: "A synthetic recap of a long reply. ".repeat(36),
          next: "",
        },
      },
    });
  });
  const url = page.url();
  const following = await page.context().newPage();
  try {
    // Establish the new reader at the prepared checkpoint before letting the
    // old page open again with its tab-local position.
    await following.goto(url);
    await expect(following.locator(".ah-turn-reply").last()).toBeVisible();
    await expect.poll(() => gap(following)).toBeLessThan(2);
    await page.reload();
    await expectPlace(page, reading);
    deliverRecap();
    const card = page.getByTestId("recap-card");
    await expect(card).toBeAttached();
    await expect(card).not.toBeInViewport();
    await expectPlace(page, reading);
    await expect(following.getByTestId("recap-card")).toBeInViewport();
    await expect.poll(() => gap(following)).toBeLessThan(2);
  } finally {
    deliverRecap();
    await following.close();
  }
});

test("@conversation-return a search hit wins over the remembered place", async ({
  page,
}) => {
  await signIn(page);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  const left = await readBack(page, 900);
  await switcherKey(page);
  await page.getByTestId("switcher-input").fill("Arkistoitava 2");
  await page.getByTestId(`switcher-row-c-${other}`).click();
  await expect(page).toHaveURL(new RegExp(`/agents/${other}$`));
  await expect(page.locator(".ah-feed")).toContainText("Arkistoitava 2");
  // The hit lies two pages back, far from the place left.
  await switcherKey(page);
  await page.getByTestId("switcher-input").fill("kartta");
  await expect(page.getByTestId(`switcher-row-c-${long}`)).toBeVisible();
  await page.keyboard.press("Enter");
  const target = page.locator(".ah-search-target");
  await expect(target).toBeInViewport();
  await expect(page.getByTestId("jump-band")).toBeVisible();
  await expect(target).toBeInViewport();
  expect((await place(page))?.key).not.toBe(left?.key);
});

test("@since-away writing is not reading: typing and sending keep the unseen marks", async ({
  page,
}) => {
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const input = page.getByTestId("message-input");
  const sendButton = page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'));
  const send = async (text: string) => {
    await input.fill(text);
    await sendButton.click();
    await expect(input).toBeEnabled({ timeout: 20000 });
  };
  for (const title of ["Ensimmäinen", "Toinen", "Kolmas"])
    await send(`${title}\n\n${"Pitkä synteettinen kappale.\n\n".repeat(60)}`);
  await expect(page.locator(".ah-turn-reply").last()).toContainText(
    "Selvä. Kysyit:",
    { timeout: 20000 },
  );
  // Pretend the person last saw the first row: the rest is new since then.
  const first = await page
    .locator("[data-away-entry]")
    .first()
    .getAttribute("data-away-entry");
  expect(first).toBeTruthy();
  const conversationURL = page.url();
  const agent = new URL(conversationURL).searchParams.get("conversation");
  if (!agent) throw new Error("missing conversation");
  // Take the reader out of the conversation before seeding the checkpoint.
  // A concurrent dwell write can make the fixture's PUT a successful HTTP
  // response with applied:false; that is not the checkpoint we asked for.
  await page.goto("/workspaces");
  expect(
    await setPosition(page, agent, { checkpoint: first as string }),
  ).toMatchObject({
    applied: true,
    read_position: { checkpoint: first },
  });
  // Simulate a window with no prior reading end. The previous document can
  // save its end until it leaves, so clear it before the new app boots.
  await page.addInitScript(() => {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("nah:read-end:")) sessionStorage.removeItem(key);
  });
  await page.clock.install();
  await page.goto(conversationURL);
  const divider = page.getByTestId("new-since-away-divider");
  const jump = page.getByTestId("jump-new-since-away");
  await expect(divider).toBeAttached();
  await expect(divider).toBeInViewport();
  // Rows whose end is on screen are read after a second; let that settle.
  await page.clock.runFor(1100);
  const unread = await page.locator("[data-away-unread]").count();
  expect(unread).toBeGreaterThan(0);
  const top = () => stream(page).evaluate((el) => el.scrollTop);
  const before = await top();
  await input.click();
  await page.keyboard.type("Kirjoitan jotain");
  await page.clock.runFor(1100);
  expect(await top()).toBe(before);
  await expect(divider).toBeAttached();
  await expect(page.locator("[data-away-unread]")).toHaveCount(unread);
  await expect(jump).toBeAttached();
  // A send does not carry a reader away from the rows above: the view stays
  // as a read-back view does, the marks and "Seuraava lukematon" stay, and
  // the person's own message is a jump to the latest away.
  const replies = await page.locator(".ah-turn-reply").count();
  await sendButton.click();
  await expect(input).toBeEnabled({ timeout: 20000 });
  await expect
    .poll(() => page.locator(".ah-turn-reply").count(), { timeout: 20000 })
    .toBeGreaterThan(replies);
  expect(await top()).toBe(before);
  await expect(divider).toBeAttached();
  expect(await page.locator("[data-away-unread]").count()).toBeGreaterThan(0);
  await expect(jump).toBeAttached();
  await jump.click();
  await expect(page.locator("[data-away-unread]").first()).toBeInViewport();
});
