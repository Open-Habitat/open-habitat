import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false);
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
  reducedMotion: "no-preference",
});

test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

const button = (page: Page, id: string) =>
  page.getByRole("button").and(page.getByTestId(id));

async function startBrowser(page: Page) {
  await button(page, "place-browser").click();
  await expect(page.getByTestId("browser-view")).toBeVisible();
  await button(page, "browser-close").click();
  await expect(page.getByTestId("browser-view")).toHaveCount(0);
}

const waitRequest = (page: Page, text: string) =>
  page.request.get(
    `/fixture/browser?request=${encodeURIComponent(text)}&window=0`,
  );

test("the waiting timeline runs once, another request keeps it, and the way back turns from the visible frame", async ({
  page,
}) => {
  test.setTimeout(60000);
  await signIn(page);
  await startBrowser(page);
  const place = button(page, "place-browser");
  await page.evaluate(() => {
    const w = window as unknown as { __waitPaused?: boolean };
    w.__waitPaused = false;
    const pause = () => {
      if (w.__waitPaused) return;
      const animations = document
        .getAnimations()
        .filter((a) => a.id?.startsWith("wait-"));
      if (!animations.length) return;
      w.__waitPaused = true;
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = 0;
      }
    };
    const observer = new MutationObserver(pause);
    for (const el of document.querySelectorAll('[data-testid="place-browser"]'))
      observer.observe(el, {
        attributes: true,
        attributeFilter: ["data-state"],
      });
  });
  await waitRequest(page, "Vahvista kirjautuminen");
  await expect(place).toHaveAttribute("data-state", "ask", { timeout: 10000 });

  const look = (ms: number) =>
    page.evaluate((ms) => {
      for (const a of document.getAnimations())
        if (a.id?.startsWith("wait-")) {
          a.pause();
          a.currentTime = ms;
        }
      const b = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="place-browser"]',
        ),
      ].find((el) => el.offsetWidth);
      if (!b) throw new Error("missing browser place");
      const y = (selector: string) => {
        const node =
          selector === "name"
            ? (b.querySelector(".wait-name") ?? b.querySelector(".ah-nsp-name"))
            : b.querySelector(selector);
        if (!node) throw new Error(`missing ${selector}`);
        return node.getBoundingClientRect().y;
      };
      return {
        clocks: document.getAnimations().filter((a) => a.id === "wait-clock")
          .length,
        duration: document
          .getAnimations()
          .find((a) => a.id === "wait-clock")
          ?.effect?.getTiming().duration,
        letters: [...b.querySelectorAll(".wait-word .letter")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
        carets: [...b.querySelectorAll(".wait-word .caret")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
        pic: y(".ah-nsp-pic"),
        name: y("name"),
        ground: getComputedStyle(b, "::before").backgroundColor,
      };
    }, ms);

  const start = await look(0);
  expect(start.clocks).toBe(1);
  expect(start.duration).toBe(2220);
  expect(start.letters).toMatch(/^0+$/);
  const coloured = await look(300);
  expect(coloured.ground).not.toBe(start.ground);
  expect((await look(1000)).letters).toMatch(/^0+$/);

  await page.evaluate(() => {
    (window as unknown as { __waitClock?: Animation }).__waitClock = document
      .getAnimations()
      .find((animation) => animation.id === "wait-clock");
  });
  const replaced = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const el = document.querySelector(
          '[data-testid="browser-wait-announcement"]',
        );
        if (!el) throw new Error("missing announcement");
        const first = el.firstElementChild;
        const observer = new MutationObserver(() => {
          if (el.firstElementChild && el.firstElementChild !== first) {
            observer.disconnect();
            resolve(true);
          }
        });
        observer.observe(el, { childList: true, subtree: true });
        setTimeout(() => {
          observer.disconnect();
          resolve(false);
        }, 6000);
      }),
  );
  await waitRequest(page, "Toinen pyyntö");
  expect(await replaced).toBe(true);
  expect(
    await page.evaluate(() => {
      const clock = (window as unknown as { __waitClock: Animation })
        .__waitClock;
      return {
        same: document.getAnimations().includes(clock),
        time: clock.currentTime,
        clocks: document.getAnimations().filter((a) => a.id === "wait-clock")
          .length,
      };
    }),
  ).toEqual({ same: true, time: 1000, clocks: 1 });

  const beforeReturn = await look(1150);
  await page.evaluate(() => {
    const w = window as unknown as { __waitFrozen?: boolean };
    w.__waitFrozen = false;
    const b = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="place-browser"]',
      ),
    ].find((el) => el.offsetWidth);
    if (!b) throw new Error("missing browser place");
    const observer = new MutationObserver(() => {
      if (w.__waitFrozen) return;
      const animations = document
        .getAnimations()
        .filter((a) => a.id?.startsWith("wait-"));
      if (!animations.length) return;
      w.__waitFrozen = true;
      for (const animation of animations) animation.pause();
      observer.disconnect();
    });
    observer.observe(b, {
      attributes: true,
      attributeFilter: ["data-state"],
    });
  });
  expect((await page.request.get("/fixture/browser?clear=1")).status()).toBe(
    204,
  );
  await expect(place).not.toHaveAttribute("data-state", "ask", {
    timeout: 10000,
  });
  await expect
    .poll(() =>
      page.evaluate(
        () => !!(window as unknown as { __waitFrozen?: boolean }).__waitFrozen,
      ),
    )
    .toBe(true);
  const turned = await page.evaluate(() => {
    const b = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="place-browser"]',
      ),
    ].find((el) => el.offsetWidth);
    if (!b) throw new Error("missing browser place");
    const y = (selector: string) => {
      const node =
        selector === "name"
          ? (b.querySelector(".wait-name") ?? b.querySelector(".ah-nsp-name"))
          : b.querySelector(selector);
      if (!node) throw new Error(`missing ${selector}`);
      return node.getBoundingClientRect().y;
    };
    const clock = document.getAnimations().find((a) => a.id === "wait-clock");
    return {
      time: Number(clock?.currentTime),
      duration: clock?.effect?.getTiming().duration,
      letters: [...b.querySelectorAll(".wait-word .letter")]
        .map((n) => getComputedStyle(n).opacity)
        .join(""),
      carets: [...b.querySelectorAll(".wait-word .caret")]
        .map((n) => getComputedStyle(n).opacity)
        .join(""),
      pic: y(".ah-nsp-pic"),
      name: y("name"),
    };
  });
  expect(turned.duration).toBe(640);
  expect(turned.time).toBeGreaterThan(250);
  expect(turned.time).toBeLessThan(360);
  expect(turned.letters).toBe(beforeReturn.letters);
  expect(turned.carets).toBe(beforeReturn.carets);
  expect(Math.abs(turned.pic - beforeReturn.pic)).toBeLessThan(0.8);
  expect(Math.abs(turned.name - beforeReturn.name)).toBeLessThan(0.8);
});

test("a wait present on load and reduced motion show the finished state without movement", async ({
  page,
}) => {
  test.setTimeout(60000);
  await signIn(page);
  await startBrowser(page);
  const place = button(page, "place-browser");
  await waitRequest(page, "Vahvista kirjautuminen");
  await expect(place).toHaveAttribute("data-state", "ask", { timeout: 10000 });
  await page.evaluate(() => {
    for (const animation of document.getAnimations())
      if (animation.id?.startsWith("wait-")) animation.finish();
  });
  await page.reload();
  await expect(place).toHaveAttribute("data-state", "ask", { timeout: 10000 });
  await page.waitForTimeout(100);
  expect(
    await page.evaluate(() => {
      const b = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="place-browser"]',
        ),
      ].find((el) => el.offsetWidth);
      if (!b) throw new Error("missing browser place");
      return {
        animations: document
          .getAnimations()
          .filter((a) => a.id?.startsWith("wait-")).length,
        letters: [...b.querySelectorAll(".wait-word .letter")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
        carets: [...b.querySelectorAll(".wait-word .caret")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
        said: b.getAttribute("aria-label"),
        announcement: document.querySelector(
          '[data-testid="browser-wait-announcement"]',
        )?.textContent,
      };
    }),
  ).toEqual({
    animations: 0,
    letters: "1111111",
    carets: "00000000",
    said: "Oma selain odottaa sinua",
    announcement: "Oma selain odottaa sinua",
  });

  const waitingWord = await page.evaluate(() => {
    const b = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="place-browser"]',
      ),
    ].find((el) => el.offsetWidth);
    if (!b) throw new Error("missing browser place");
    const word = b.querySelector<HTMLElement>(".wait-word");
    if (!word) throw new Error("missing waiting word");
    const r = word.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  await page.evaluate(() => {
    const w = window as unknown as { __waitFrozen?: boolean };
    w.__waitFrozen = false;
    const b = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="place-browser"]',
      ),
    ].find((el) => el.offsetWidth);
    if (!b) throw new Error("missing browser place");
    const observer = new MutationObserver(() => {
      if (w.__waitFrozen) return;
      const animations = document
        .getAnimations()
        .filter((a) => a.id?.startsWith("wait-"));
      if (!animations.length) return;
      w.__waitFrozen = true;
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = 0;
      }
      observer.disconnect();
    });
    observer.observe(b, {
      attributes: true,
      attributeFilter: ["data-state"],
    });
  });
  expect((await page.request.get("/fixture/browser?clear=1")).status()).toBe(
    204,
  );
  await expect(place).not.toHaveAttribute("data-state", "ask", {
    timeout: 10000,
  });
  await expect
    .poll(() =>
      page.evaluate(
        () => !!(window as unknown as { __waitFrozen?: boolean }).__waitFrozen,
      ),
    )
    .toBe(true);
  const returningWord = await page.evaluate(() => {
    const b = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="place-browser"]',
      ),
    ].find((el) => el.offsetWidth);
    if (!b) throw new Error("missing browser place");
    const word = b.querySelector<HTMLElement>(".wait-word");
    if (!word) throw new Error("missing waiting word");
    const r = word.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  expect(Math.abs(returningWord.x - waitingWord.x)).toBeLessThan(0.8);
  expect(Math.abs(returningWord.y - waitingWord.y)).toBeLessThan(0.8);
  expect(Math.abs(returningWord.width - waitingWord.width)).toBeLessThan(0.8);
  expect(Math.abs(returningWord.height - waitingWord.height)).toBeLessThan(0.8);
  await page.evaluate(() => {
    for (const animation of document.getAnimations())
      if (animation.id?.startsWith("wait-")) animation.finish();
  });
  await page.waitForTimeout(60);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await waitRequest(page, "Vahvista uudelleen");
  await expect(place).toHaveAttribute("data-state", "ask", { timeout: 10000 });
  await page.waitForTimeout(80);
  expect(
    await page.evaluate(() => {
      const b = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="place-browser"]',
        ),
      ].find((el) => el.offsetWidth);
      if (!b) throw new Error("missing browser place");
      return {
        animations: document
          .getAnimations()
          .filter((a) => a.id?.startsWith("wait-")).length,
        letters: [...b.querySelectorAll(".wait-word .letter")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
        carets: [...b.querySelectorAll(".wait-word .caret")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
      };
    }),
  ).toEqual({ animations: 0, letters: "1111111", carets: "00000000" });
});
