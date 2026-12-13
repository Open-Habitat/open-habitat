import AxeBuilder from "@axe-core/playwright";
import type { Browser } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { pressHeaderRow } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";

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
  const accepted = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith(`/conversations/${id}/send`) &&
      response.ok(),
  );
  await send(page, text);
  await accepted;
  // Empty conversations also occupy Your turn and offer Not now. Neither
  // proves that this send's reply has arrived and can be dismissed.
  await expect
    .poll(
      async () => {
        const response = await page.request.get(
          `/api/v1/conversations/${id}/status`,
        );
        return (await response.json()).turn_settled?.state;
      },
      { timeout: 25000 },
    )
    .toBe("settled");
}
async function create(page: Page) {
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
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
  await page.getByTestId("conversation-recheck").click();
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
      if (!nextBox || !workBox || !queueBox || !inputBox)
        throw new Error("Composer stack must be visible");
      expect(queueBox.y + queueBox.height).toBeLessThanOrEqual(workBox.y);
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
  await expect
    .poll(async () => (await line(page).boundingBox())?.width ?? 1000, {
      timeout: 15000,
    })
    .toBeLessThanOrEqual(390);
  await page.getByTestId("next-open").click();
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
