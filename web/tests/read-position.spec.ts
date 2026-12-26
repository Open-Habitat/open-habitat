import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// Read state across devices (ADR 0054): what was read is shared, where a
// window stands is its own, and only a window the person used reads.
const long = "pi:11111111-1111-4111-8111-111111111111";
const conversationId = long.slice(3);
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});

async function seed(page: Page, mode = "search") {
  expect(
    (await page.request.get(`/fixture/history?mode=${mode}`)).status(),
  ).toBe(204);
}
async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
}
async function positions(page: Page) {
  const response = await page.request.get("/api/v1/account/read-positions");
  if (!response.ok())
    throw new Error(
      `read positions ${response.status()}: ${await response.text()}`,
    );
  return (
    (await response.json()) as {
      positions: {
        conversation_id: string;
        read_position: Record<string, unknown>;
      }[];
    }
  ).positions;
}
async function positionOf(page: Page) {
  return (await positions(page)).find(
    (entry) => entry.conversation_id === conversationId,
  )?.read_position;
}
const stream = (page: Page) => page.locator(".ah-conversation-stream");
const gap = (page: Page) =>
  stream(page).evaluate(
    (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
  );
const place = (page: Page) =>
  stream(page).evaluate((el) => {
    const top = el.getBoundingClientRect().top;
    for (const row of el.querySelectorAll<HTMLElement>(".ah-feed > li")) {
      const box = row.getBoundingClientRect();
      if (box.bottom > top)
        return {
          text: (row.textContent ?? "").replace(/\s+/g, " ").slice(0, 80),
          offset: Math.round(box.top - top),
        };
    }
    return undefined;
  });
async function expectPlace(
  page: Page,
  left: { text: string; offset: number } | undefined,
) {
  if (!left) throw new Error("no place");
  await expect
    .poll(async () => {
      const now = await place(page);
      return now?.text === left.text && Math.abs(now.offset - left.offset) < 3;
    })
    .toBe(true);
}
const unread = (page: Page) => page.locator("[data-away-unread]");

test("@read-position a window stays put and one button goes to what was read elsewhere", async ({
  browser,
  page,
}) => {
  test.setTimeout(60000);
  await seed(page);
  await signIn(page);
  const other = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const laptop = await other.newPage();
  try {
    await signIn(laptop);
    await page.goto(`/agents/${long}`);
    await expect(page.locator(".ah-feed")).toContainText(
      "Synteettinen vastaus 159.",
    );
    await page.keyboard.press("Shift");
    await expect
      .poll(async () => (await positionOf(page))?.checkpoint)
      .toBe("search159-reply");
    await stream(page).hover();
    await page.mouse.wheel(0, -1500);
    await expect.poll(() => gap(page)).toBeGreaterThan(500);
    const left = await place(page);
    await seed(page, "search-return");
    await page.reload();
    await expect(page.locator(".ah-feed")).toContainText(
      "New synthetic reply 5.",
    );
    await expectPlace(page, left);
    await expect(unread(page).first()).toBeAttached();

    // The other computer reads all six new messages.
    await laptop.goto(`/agents/${long}`);
    await expect(laptop.locator(".ah-feed")).toContainText(
      "New synthetic reply 5.",
    );
    await expect(unread(laptop).first()).toBeAttached();
    await laptop.keyboard.press("Shift");
    for (let guard = 0; guard < 12; guard++) {
      const count = await unread(laptop).count();
      if (!count) break;
      const row = unread(laptop).first();
      await row.evaluate((el) => el.scrollIntoView({ block: "end" }));
      await expect
        .poll(() => unread(laptop).count(), { timeout: 4000 })
        .toBeLessThan(count);
    }
    await expect(unread(laptop)).toHaveCount(0);
    await expect
      .poll(async () => (await positionOf(laptop))?.checkpoint)
      .toBe("return005");

    // The open window did not move, and its one button now leads to the end.
    await expectPlace(page, left);
    const jump = page.getByTestId("jump-new-since-away");
    await expect(jump).toBeVisible();
    await jump.click();
    await expect.poll(() => gap(page)).toBeLessThan(3);
  } finally {
    await other.close();
  }
});

test("@read-position a window nobody used reads nothing until its next use", async ({
  page,
}) => {
  test.setTimeout(60000);
  await seed(page);
  await signIn(page);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await page.keyboard.press("Shift");
  await expect
    .poll(async () => (await positionOf(page))?.checkpoint)
    .toBe("search159-reply");
  await page.goto("/workspaces");
  const idle = await page.context().newPage();
  try {
    await idle.goto(`/agents/${long}`);
    await expect(idle.locator(".ah-feed")).toContainText(
      "Synteettinen vastaus 159.",
    );
    await seed(idle, "search-return");
    await idle.reload();
    await expect(idle.locator(".ah-feed")).toContainText(
      "New synthetic reply 5.",
    );
    // Move to the new rows without any input on this window.
    await stream(idle).evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(unread(idle).first()).toBeAttached();
    await idle.waitForTimeout(1500);
    expect((await positionOf(idle))?.checkpoint).toBe("search159-reply");
    expect((await positionOf(idle))?.seen).toBeUndefined();

    // Its next use counts what is on screen.
    await idle.keyboard.press("Shift");
    await expect
      .poll(async () => {
        const position = await positionOf(idle);
        return (
          position?.checkpoint !== "search159-reply" ||
          ((position?.seen as unknown[] | undefined)?.length ?? 0) > 0
        );
      })
      .toBe(true);
  } finally {
    await idle.close();
  }
});

test("@read-position old local state keeps an already read conversation read", async ({
  page,
}) => {
  await seed(page);
  await signIn(page);
  const identity = (
    (await (await page.request.get("/auth/session")).json()) as {
      web_identity_id: string;
    }
  ).web_identity_id;
  await page.evaluate(
    ({ identity, long }) => {
      localStorage.setItem(
        `oh.replies.seen.${identity}`,
        JSON.stringify({
          horizon: Date.parse("2026-11-01T13:00:00Z"),
          seen: [[long, "search159-reply"]],
        }),
      );
      sessionStorage.setItem(
        `nah:since-away:${JSON.stringify([identity, long])}`,
        JSON.stringify({ checkpoint: "search159-reply", seen: [] }),
      );
    },
    { identity, long },
  );
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await expect(page.getByTestId("new-since-away-divider")).toHaveCount(0);
  await expect(unread(page)).toHaveCount(0);
  await page.keyboard.press("Shift");
  await expect
    .poll(async () => (await positionOf(page))?.checkpoint)
    .toBe("search159-reply");
  await expect
    .poll(async () => (await positionOf(page))?.reply_seen)
    .toBe("search159-reply");
});

test("@read-position old local state keeps what was unread here unread", async ({
  page,
}) => {
  await seed(page);
  await signIn(page);
  const identity = (
    (await (await page.request.get("/auth/session")).json()) as {
      web_identity_id: string;
    }
  ).web_identity_id;
  await page.evaluate(
    ({ identity, long }) => {
      localStorage.setItem(
        `oh.replies.seen.${identity}`,
        JSON.stringify({
          horizon: Date.parse("2026-11-01T13:00:00Z"),
          seen: [[long, "search158-reply"]],
        }),
      );
      sessionStorage.setItem(
        `nah:since-away:${JSON.stringify([identity, long])}`,
        JSON.stringify({ checkpoint: "search158-reply", seen: [] }),
      );
    },
    { identity, long },
  );
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await expect(page.getByTestId("new-since-away-divider")).toBeAttached();
  await expect(unread(page).first()).toBeAttached();
  const baseline = page.waitForRequest(
    (request) =>
      request.method() === "PUT" &&
      new URL(request.url()).pathname ===
        `/api/v1/account/read-positions/${conversationId}`,
  );
  await page.keyboard.press("Shift");
  // The first shared record is seeded from the old browser's unread place;
  // the next use may then read rows whose dwell is already complete.
  expect((await baseline).postDataJSON()).toMatchObject({
    checkpoint: "search158-reply",
    reply_seen: "search158-reply",
  });
});

test("@read-position put back makes a message and newer ones unread everywhere", async ({
  browser,
  page,
}) => {
  test.setTimeout(60000);
  await seed(page);
  await signIn(page);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await page.keyboard.press("Shift");
  await expect
    .poll(async () => (await positionOf(page))?.checkpoint)
    .toBe("search159-reply");
  const other = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const laptop = await other.newPage();
  try {
    await signIn(laptop);
    await laptop.goto(`/agents/${long}`);
    await expect(laptop.locator(".ah-feed")).toContainText(
      "Synteettinen vastaus 159.",
    );
    const dots = laptop.getByTestId("message-mark-unread");
    await expect(dots.last()).toBeVisible();
    await dots.last().click();
    await expect.poll(async () => (await positionOf(laptop))?.put_back).toBe(1);
    const target = page.locator('[data-away-entry="search159-reply"]');
    await expect(target).toHaveAttribute("data-away-unread", "");
    await expect(
      laptop.locator('[data-away-entry="search159-reply"]'),
    ).toHaveAttribute("data-away-unread", "");
    await laptop.reload();
    await expect(
      laptop.locator('[data-away-entry="search159-reply"]'),
    ).toHaveAttribute("data-away-unread", "");
    expect((await positionOf(laptop))?.put_back).toBe(1);
  } finally {
    await other.close();
  }
});

test("@read-position a put-back holds its rows and reply mark until the next use", async ({
  page,
}) => {
  test.setTimeout(60000);
  await seed(page);
  await signIn(page);
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await page.keyboard.press("Shift");
  await expect
    .poll(async () => (await positionOf(page))?.checkpoint)
    .toBe("search159-reply");

  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let resetStarted = false;
  await page.route("**/api/v1/account/read-positions/*", async (route) => {
    if (route.request().method() === "PUT") {
      resetStarted = true;
      await gate;
    }
    await route.continue();
  });
  await page.getByTestId("message-mark-unread").last().click();
  await expect.poll(() => resetStarted).toBe(true);
  // The reset stays in flight past the row dwell. No input after the press.
  await page.waitForTimeout(2500);
  release();
  await expect.poll(async () => (await positionOf(page))?.put_back).toBe(1);
  await page.waitForTimeout(2000);
  const final = await positionOf(page);
  expect(final?.checkpoint).not.toBe("search159-reply");
  expect(final?.reply_seen).not.toBe("search159-reply");
});
