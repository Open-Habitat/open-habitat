import type { Browser, Request } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// The attention sound on the device in use: the same person has Habitat
// open on two devices, here two
// browser contexts with their own storage, signed in as the same synthetic
// person. The real daemon decides which tab plays. Headless Chromium has no
// ears, so each page's own record of what it started is what is read.
const options = {
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  locale: "fi-FI",
  timezoneId: "Europe/Helsinki",
  reducedMotion: "reduce" as const,
};
test.use(options);

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
}
async function headers(page: Page) {
  const s = await (await page.request.get("/auth/session")).json();
  return { Origin: new URL(page.url()).origin, "X-Agent-Host-CSRF": s.csrf };
}
async function prefer(page: Page, data: object) {
  const put = await page.request.put("/api/v1/account/preferences", {
    headers: await headers(page),
    data,
  });
  expect(put.status()).toBe(200);
}
const plays = (page: Page) =>
  page.evaluate(() => (window.__ohSoundPlays ?? []).map((p) => p.id));

/** Resolves when the daemon has accepted a report of this page's whose idle
 * time matches. The daemon compares what every tab last told it, so a reply
 * that arrives while a report is still on its way is judged by the one before
 * it. Start waiting before the input or the clock step that sends it. */
const reported = (page: Page, matches: (idle: number | undefined) => boolean) =>
  page.waitForResponse((response) => {
    const request = response.request();
    if (
      request.method() !== "PUT" ||
      new URL(response.url()).pathname !== "/api/v1/account/active-device" ||
      !response.ok()
    )
      return false;
    const idle = request.postDataJSON().idle_ms;
    return matches(typeof idle === "number" ? idle : undefined);
  });
const fiveMinutes = 5 * 60_000;

/** Input on this page that the daemon knows of. */
async function touch(page: Page) {
  const heard = reported(
    page,
    (idle) => idle !== undefined && idle < fiveMinutes,
  );
  await page.keyboard.press("Shift");
  await heard;
}

/** Follows a page's reads of the rail; the returned wait resolves once none
 * has been on its way for longer than the second between two refreshes. A
 * clock step past a read's deadline would abort it: the page then takes the
 * connection for lost, and the reply after it for old news without a sound. */
function railReads(page: Page) {
  const open = new Set<Request>();
  let last = Date.now();
  const rail = (request: Request) =>
    ["/api/v1/snapshot", "/auth/session"].includes(
      new URL(request.url()).pathname,
    );
  const end = (request: Request) => {
    if (open.delete(request)) last = Date.now();
  };
  page.on("request", (request) => {
    if (rail(request)) open.add(request);
  });
  page.on("requestfinished", end);
  page.on("requestfailed", end);
  return () =>
    expect
      .poll(() => open.size === 0 && Date.now() - last > 1500, {
        timeout: 25000,
      })
      .toBe(true);
}

/** Two devices of one person, both on the rail with nothing selected, past
 * the settle window, with a conversation of theirs running. Returns the
 * conversation's id. */
async function twoDevices(browser: Browser, page: Page, feature: boolean) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.clock.install();
  await signIn(page);
  // Sounds are off by default; this person turned them on.
  await prefer(page, { sound: { enabled: true } });
  await prefer(page, { sound: { night: false } });
  if (!feature)
    await prefer(page, { experimental: { "sounds-active-device": false } });
  const other = await browser.newContext(options);
  const laptop = await other.newPage();
  const laptopRead = railReads(laptop);
  await laptop.clock.install();
  await signIn(laptop);

  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const agent = new URL(page.url()).searchParams.get("conversation") ?? "";
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.getByTestId("message-input").fill("työ");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  // Neither device has the conversation in view when its reply arrives.
  await page.goto("/workspaces");
  for (const device of [page, laptop]) {
    await expect(
      device
        .getByTestId("workspace-navigation")
        .getByTestId("rail-running")
        .getByTestId(`agent-item-${agent}`),
    ).toBeVisible({ timeout: 25000 });
    await device.clock.fastForward(5000);
  }
  return { laptop, laptopRead, agent, close: () => other.close() };
}

async function reply(devices: Page[], agent: string) {
  await devices[0].request.get("/fixture/scenario?value=ready");
  for (const device of devices)
    await expect(
      device
        .getByTestId("workspace-navigation")
        .getByTestId("rail-yours")
        .getByTestId(`agent-item-${agent}`),
    ).toBeVisible({ timeout: 25000 });
}

test("@attention-sound only the device with the latest input plays", async ({
  browser,
  page,
}) => {
  const { laptop, agent, close } = await twoDevices(browser, page, true);
  // Input on the desktop, then, well past the tie margin, on the laptop.
  await touch(page);
  await page.waitForTimeout(1500);
  await touch(laptop);
  await reply([page, laptop], agent);
  await expect.poll(() => plays(laptop), { timeout: 10000 }).toHaveLength(1);
  // The desktop asked too and was told to stay quiet.
  await page.waitForTimeout(1000);
  expect(await plays(page)).toEqual([]);
  await close();
});

test("@attention-sound the device used last keeps the sound after an hour without input", async ({
  browser,
  page,
}) => {
  const pageRead = railReads(page);
  const { laptop, laptopRead, agent, close } = await twoDevices(
    browser,
    page,
    true,
  );
  // Input on the desktop, then on the laptop, then an hour of nothing. The
  // fake clock moves the pages' time, not the daemon's: each page's
  // heartbeat says how long it has been idle.
  await touch(page);
  await page.waitForTimeout(2000);
  await touch(laptop);
  const hour = 60 * 60_000;
  for (const [device, read, matches] of [
    [
      page,
      pageRead,
      (idle: number | undefined) => idle !== undefined && idle > hour,
    ],
    [
      laptop,
      laptopRead,
      (idle: number | undefined) => idle !== undefined && idle > hour,
    ],
  ] as const) {
    await read();
    const idle = reported(device, matches);
    await device.clock.fastForward("01:01:00");
    await idle;
  }
  await reply([page, laptop], agent);
  await expect.poll(() => plays(laptop), { timeout: 10000 }).toHaveLength(1);
  await page.waitForTimeout(1000);
  expect(await plays(page)).toEqual([]);
  await close();
});

test("@attention-sound a retired off choice still plays only on the active device", async ({
  browser,
  page,
}) => {
  const { laptop, agent, close } = await twoDevices(browser, page, false);
  await touch(page);
  await page.waitForTimeout(1500);
  await touch(laptop);
  await reply([page, laptop], agent);
  await expect.poll(() => plays(laptop), { timeout: 10000 }).toHaveLength(1);
  await page.waitForTimeout(1000);
  expect(await plays(page)).toEqual([]);
  await close();
});
