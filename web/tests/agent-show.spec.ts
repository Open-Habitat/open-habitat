import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { dropFiles, pressHeaderRow } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const offerId = "41414141-4444-4444-8444-414141414141";
const browserOffer = {
  id: offerId,
  target: "server-browser",
  prompt: "synthetic-prompt",
};

async function open(page: Page, language: string) {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers,
        data: { language },
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post("/api/v1/pi/models", {
        headers,
        data: {
          provider: "openai-codex",
          model: "gpt-6.1-sol",
          thinking: "high",
        },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/workspaces");
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const _small = (page.viewportSize()?.width ?? 1440) < 400;
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
}

async function deferredOffer(
  page: Page,
  target: "attach-file" | "server-browser-button" = "attach-file",
) {
  await page.unroute("**/show-history");
  await page.unroute("**/show-presence");
  await page.route("**/show-history", async (route) => {
    const body = route.request().postDataJSON();
    await route.fulfill({
      json: {
        schema_version: 1,
        offers: [
          {
            id: offerId,
            target,
            prompt: body.prompts.at(-1),
          },
        ],
      },
    });
  });
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: null } }),
  );
  const field = page.getByTestId("message-input");
  await field.fill("Where can I show that?");
  await page.getByTestId("send").click();
  const show = page.getByTestId("agent-show-button");
  await expect(show).toBeVisible();
  return { field, show };
}

for (const language of ["fi", "en"] as const) {
  for (const width of [1440, 390]) {
    test(`a deferred Show remains on the reply (${language}, ${width})`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, language);
      await page.route("**/show-history", async (route) => {
        const body = route.request().postDataJSON();
        await route.fulfill({
          json: {
            schema_version: 1,
            offers: [
              {
                id: offerId,
                target: "attach-file",
                prompt: body.prompts.at(-1),
              },
            ],
          },
        });
      });
      await page.route("**/show-presence", (route) =>
        route.fulfill({ json: { schema_version: 1, offer: null } }),
      );
      const field = page.getByTestId("message-input");
      await field.fill("Where can I attach a file?");
      await page.getByTestId("send").click();
      const show = page.getByTestId("agent-show-button");
      await expect(show).toBeVisible();
      await expect(page.locator(".ah-pin")).toHaveCount(0);
      await show.click();
      await expect(page.locator(".ah-pin")).toBeVisible();
      await expect(page.getByTestId("closing-frame")).toHaveCount(0);
      const place = page.getByTestId("agent-show-place");
      await expect(place).toBeVisible();
      await expect(place.locator('i[aria-hidden="true"]')).toHaveText(
        /^[→↘↓↙←↖↑↗]$/,
      );
      await page.screenshot({
        path: testInfo.outputPath(`show-${language}-${width}.png`),
      });
      await page.reload();
      await expect(show).toBeVisible();
      await expect(page.locator(".ah-pin")).toHaveCount(0);
      await pressHeaderRow(page, "explain");
      await show.hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "B14",
      );
      await page.screenshot({
        path: testInfo.outputPath(`explain-${language}-${width}.png`),
      });
    });
  }
}

test("a fresh active window shows the Browser without starting it or taking control", async ({
  page,
}) => {
  await open(page, "en");
  await page.bringToFront();
  await expect(page.getByTestId("place-browser")).toBeVisible();
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: browserOffer } }),
  );
  const field = page.getByTestId("message-input");
  await field.fill("Show the Browser beside this conversation.");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("browser-panel-start")).toBeVisible();
  await expect(page).toHaveURL(/conversation=pi:/);
  expect(
    await (await page.request.get("/fixture/browser?input=1")).json(),
  ).toMatchObject({ running: false, pointer_events: 0, key_events: 0 });
});

test("an automatic Browser preview stays read-only even when the person controls the server browser", async ({
  page,
}) => {
  await open(page, "en");
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
  expect(
    (await page.request.post("/api/v1/browser/start", { headers })).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post("/api/v1/browser/control", {
        headers,
        data: { control: "person" },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  await expect(page.getByTestId("place-browser")).toBeVisible();
  const field = page.getByTestId("message-input");
  await field.fill("Show the Browser beside this conversation.");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeHidden();
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: browserOffer } }),
  );
  await field.click();
  const viewer = page.getByTestId("browser-viewer");
  await expect(viewer).toHaveAttribute("data-phase", "connected");
  await expect(viewer).toHaveAttribute("data-view-only", "true");
  await expect(field).toBeFocused();
  await page.keyboard.type("Keep typing here");
  await expect(field).toHaveValue("Keep typing here");
  expect(
    await (await page.request.get("/fixture/browser?input=1")).json(),
  ).toMatchObject({ running: true, pointer_events: 0, key_events: 0 });
  await viewer.locator("canvas").click();
  await expect(viewer).not.toHaveAttribute("data-view-only", "true");
});

test("a window that left the conversation ignores a late live offer", async ({
  page,
}) => {
  await open(page, "en");
  await page.bringToFront();
  await expect(page.getByTestId("place-browser")).toBeVisible();
  let release!: () => void;
  const held = new Promise<void>((done) => {
    release = done;
  });
  let arrive!: () => void;
  const arrived = new Promise<void>((done) => {
    arrive = done;
  });
  let finish!: () => void;
  const finished = new Promise<void>((done) => {
    finish = done;
  });
  await page.route("**/show-presence", async (route) => {
    arrive();
    await held;
    try {
      await route.fulfill({ json: { schema_version: 1, offer: browserOffer } });
    } catch (error) {
      if (!route.request().failure()) throw error;
    } finally {
      finish();
    }
  });
  await page
    .getByTestId("message-input")
    .fill("Show the Browser beside this conversation.");
  await page.getByTestId("send").click();
  await arrived;
  await page.goto("/workspaces");
  await expect(page).not.toHaveURL(/conversation=pi:/);
  release();
  await finished;
  await expect(page.getByTestId("browser-panel-start")).toHaveCount(0);
});

test("the reply's place line follows the control on resize and scroll and drops its arrow when hidden", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "fi");
  await deferredOffer(page, "server-browser-button");
  const place = page.getByTestId("agent-show-place");
  await expect(place).toBeVisible();
  const first = await place.textContent();
  expect(first).toBeTruthy();
  await expect(place.locator('i[aria-hidden="true"]')).toHaveText(
    /^[→↘↓↙←↖↑↗]$/,
  );
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(
      '[data-testid="place-browser"]',
    );
    if (!el) throw new Error("missing browser place");
    const keep = window as unknown as {
      __keepRect?: typeof el.getBoundingClientRect;
    };
    keep.__keepRect = el.getBoundingClientRect;
    el.getBoundingClientRect = () =>
      new DOMRect(window.innerWidth - 120, window.innerHeight - 100, 80, 30);
    document.dispatchEvent(new Event("scroll"));
  });
  await expect.poll(async () => place.textContent()).not.toBe(first);
  const second = await place.textContent();
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(
      '[data-testid="place-browser"]',
    );
    if (!el) throw new Error("missing browser place");
    const keep = window as unknown as {
      __keepRect?: typeof el.getBoundingClientRect;
    };
    if (keep.__keepRect) el.getBoundingClientRect = keep.__keepRect;
    window.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => place.textContent()).not.toBe(second);
  const restored = await place.textContent();
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(
      '[data-testid="place-browser"]',
    );
    if (!el) throw new Error("missing browser place");
    el.getBoundingClientRect = () =>
      new DOMRect(window.innerWidth - 120, -100, 80, 30);
    window.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => place.textContent()).not.toBe(restored);
  await expect(place.locator("i")).toHaveCount(0);
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(
      '[data-testid="place-browser"]',
    );
    if (!el) throw new Error("missing browser place");
    const keep = window as unknown as {
      __keepRect?: typeof el.getBoundingClientRect;
    };
    if (keep.__keepRect) el.getBoundingClientRect = keep.__keepRect;
    window.dispatchEvent(new Event("resize"));
  });
});

test("@browser-wait the shown-place frame points to the still-waiting strip button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 844 });
  await open(page, "fi");
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.post("/api/v1/browser/start", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
      })
    ).ok(),
  ).toBe(true);
  expect(
    (await page.request.get("/fixture/browser?request=Sign+in")).ok(),
  ).toBe(true);
  const button = page.getByTestId("place-browser");
  await expect(button).toHaveAttribute("data-state", "ask", { timeout: 15000 });
  const { show } = await deferredOffer(page, "server-browser-button");
  await show.click();
  await expect(page.locator(".ah-pin")).toBeVisible();
  await expect(button.locator(".window-mark[data-wait]")).toBeVisible();
  await expect(page.getByTestId("browser-view")).toHaveCount(0);
  if (process.env.OH_BROWSER_FLAG_CAPTURE)
    await page.screenshot({
      path: `${process.env.OH_BROWSER_FLAG_CAPTURE}/900-light-shown.png`,
    });
});

test.describe("motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the closing frame plays once for an offer, and a key, a press or an ordinary click ends it without being swallowed", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "fi");
    const { field, show } = await deferredOffer(page, "server-browser-button");
    const frame = page.getByTestId("closing-frame");

    await show.click();
    await expect(frame).toBeVisible();
    await expect(frame.locator(".ah-closing-strip")).toHaveCount(4);
    await expect(frame.locator(".ah-closing-shade")).toHaveCount(1);
    expect(
      await page.evaluate(() => {
        const target = document.querySelector<HTMLElement>(
          '[data-testid="place-browser"]',
        );
        const layer = document.querySelector<HTMLElement>(".ah-closing-frame");
        if (!target || !layer) throw new Error("missing frame or control");
        const r = target.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        return {
          hit: !!hit && target.contains(hit),
          pointer: getComputedStyle(layer).pointerEvents,
          layout: getComputedStyle(layer).position,
        };
      }),
    ).toEqual({ hit: true, pointer: "none", layout: "fixed" });

    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { __seenKeys?: string[] }).__seenKeys = seen;
      window.addEventListener("keydown", (event) => seen.push(event.key));
    });
    await page.keyboard.press("a");
    await expect(frame).toHaveCount(0);
    expect(
      await page.evaluate(
        () => (window as unknown as { __seenKeys?: string[] }).__seenKeys,
      ),
    ).toEqual(["a"]);

    // The pin can be pressed from the first moment; a press during motion
    // reaches the control and is not swallowed.
    await page.getByTestId("pin-close").click();
    await expect(page.getByTestId("pin")).toHaveCount(0);
    await show.click();
    await expect(frame).toBeVisible();
    await field.click();
    await expect(frame).toHaveCount(0);
    await expect(field).toBeFocused();
    await expect(page.getByTestId("pin")).toBeVisible();

    // A frame that finishes on its own is not replayed by a later placement.
    await page.getByTestId("pin-close").click();
    await expect(page.getByTestId("pin")).toHaveCount(0);
    await show.click();
    await expect(frame).toBeVisible();
    await expect(frame).toHaveCount(0, { timeout: 3000 });
    await page.waitForTimeout(450);
    await expect(frame).toHaveCount(0);
  });
});

test.describe("an automatic offer", () => {
  test.use({ reducedMotion: "no-preference" });

  test("plays the closing frame when the person is not writing, and shows the ready note when writing", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "en");
    await page.bringToFront();
    await page.unroute("**/show-history");
    await page.route("**/show-history", (route) =>
      route.fulfill({
        json: { schema_version: 1, offers: [] },
      }),
    );
    const field = page.getByTestId("message-input");
    await field.fill("Show where the browser button is.");
    let deliver = true;
    let sent = false;
    const live = {
      id: offerId,
      target: "server-browser-button",
      prompt: "synthetic-prompt",
    };
    await page.unroute("**/show-presence");
    await page.route("**/show-presence", (route) => {
      const offer = deliver && !sent ? live : null;
      if (offer) sent = true;
      return route.fulfill({
        json: { schema_version: 1, offer },
      });
    });
    await page.evaluate(() => {
      const w = window as unknown as { __frames?: number };
      w.__frames = 0;
      new MutationObserver(() => {
        if (
          document.querySelector(".ah-closing-frame") &&
          !(window as unknown as { __frameOpen?: boolean }).__frameOpen
        ) {
          (window as unknown as { __frameOpen?: boolean }).__frameOpen = true;
          w.__frames = (w.__frames ?? 0) + 1;
        }
        if (!document.querySelector(".ah-closing-frame"))
          (window as unknown as { __frameOpen?: boolean }).__frameOpen = false;
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.getByTestId("send").click();
    await expect(page.getByTestId("pin")).toBeVisible({ timeout: 10000 });
    expect(
      await page.evaluate(
        () => (window as unknown as { __frames?: number }).__frames,
      ),
    ).toBe(1);
    await expect(page.getByTestId("closing-frame")).toHaveCount(0, {
      timeout: 3000,
    });
    deliver = false;
    await page.getByTestId("pin-close").click();
    await expect(page.getByTestId("pin")).toHaveCount(0);
    await page.waitForTimeout(2000);
    await field.fill("I am already writing another message.");
    sent = false;
    deliver = true;
    await expect(page.getByTestId("pin")).toBeVisible({ timeout: 10000 });
    expect(
      await page.evaluate(
        () => (window as unknown as { __frames?: number }).__frames,
      ),
    ).toBe(1);
    await expect(page.getByTestId("closing-frame")).toHaveCount(0);
  });
});

const sizes = [
  { width: 390, height: 844, target: "attach-file" as const },
  { width: 1440, height: 900, target: "server-browser-button" as const },
  { width: 2560, height: 1440, target: "server-browser-button" as const },
];

test.describe("the closing frame under load", () => {
  test.use({ reducedMotion: "no-preference" });

  for (const theme of ["light", "dark"] as const) {
    for (const { width, height, target } of sizes) {
      test(`a press in the middle of the motion ends it and reaches the control (${theme}, ${width})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: "no-preference",
        });
        await open(page, "fi");
        const { show } = await deferredOffer(page, target);
        await page.evaluate(() => {
          const seen: boolean[] = [];
          (
            window as unknown as { __pressSawFrame?: boolean[] }
          ).__pressSawFrame = seen;
          window.addEventListener(
            "pointerdown",
            (event) => {
              if (
                event.target instanceof Element &&
                event.target.closest('[data-testid="agent-show-button"]')
              )
                return;
              seen.push(document.querySelector(".ah-closing-frame") !== null);
            },
            true,
          );
        });
        await pauseFrame(page);
        await show.click();
        await page.waitForFunction(
          () =>
            !!(window as unknown as { __pausedFrame?: boolean }).__pausedFrame,
        );
        await setFrameTime(page, 0.5);
        const frame = page.getByTestId("closing-frame");
        await expect(frame).toBeVisible();
        const selector =
          target === "server-browser-button"
            ? '[data-testid="place-browser"]'
            : `[data-testid="${target}"]`;
        expect(
          await page.evaluate((sel) => {
            const targetEl = document.querySelector<HTMLElement>(sel);
            if (!targetEl) return false;
            const r = targetEl.getBoundingClientRect();
            const hit = document.elementFromPoint(
              r.left + r.width / 2,
              r.top + r.height / 2,
            );
            return !!hit && targetEl.contains(hit);
          }, selector),
        ).toBe(true);
        await page.getByTestId("pin-close").click();
        await expect(frame).toHaveCount(0);
        await expect(page.getByTestId("pin")).toHaveCount(0);
        expect(
          await page.evaluate(
            () =>
              (window as unknown as { __pressSawFrame?: boolean[] })
                .__pressSawFrame,
          ),
        ).toEqual([true]);
      });
    }
  }
});

const frameDir = process.env.OH_SHOW_FRAMES;
const capture = frameDir ? test : test.skip;

async function pauseFrame(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as {
      __pausedFrame?: boolean;
      __frameObserver?: MutationObserver;
    };
    w.__pausedFrame = false;
    w.__frameObserver?.disconnect();
    const pause = () => {
      const stage = document.querySelector<HTMLElement>(".ah-closing-frame");
      if (!stage || w.__pausedFrame) return;
      const animations = stage.getAnimations({ subtree: true });
      if (!animations.length) return;
      for (const animation of animations) animation.pause();
      w.__pausedFrame = true;
    };
    const observer = new MutationObserver(pause);
    observer.observe(document.body, { childList: true, subtree: true });
    w.__frameObserver = observer;
  });
}

async function setFrameTime(page: Page, ratio: number) {
  await page.evaluate((at) => {
    const stage = document.querySelector<HTMLElement>(".ah-closing-frame");
    if (!stage) return;
    for (const animation of stage.getAnimations({ subtree: true })) {
      const timing = (animation.effect as KeyframeEffect).getTiming();
      const duration = Number(timing.duration ?? 0);
      animation.pause();
      animation.currentTime = duration * at;
    }
  }, ratio);
}

test.describe("closing frame frames", () => {
  test.use({ reducedMotion: "no-preference" });

  for (const theme of ["light", "dark"] as const) {
    for (const { width, height, target } of sizes) {
      capture(`saves frames (${theme}, ${width})`, async ({ page }) => {
        test.setTimeout(120000);
        if (!frameDir) return;
        mkdirSync(frameDir, { recursive: true });
        await page.setViewportSize({ width, height });
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: "no-preference",
        });
        await open(page, "fi");
        const { show } = await deferredOffer(page, target);
        const label = `${width}-${theme}`;
        await page.screenshot({
          path: join(frameDir, `${label}-reply.png`),
        });
        await pauseFrame(page);
        await show.click();
        await page.waitForFunction(
          () =>
            !!(window as unknown as { __pausedFrame?: boolean }).__pausedFrame,
        );
        const stage = page.locator(".ah-closing-frame");
        const info = await page.evaluate(() => {
          const node = document.querySelector<HTMLElement>(".ah-closing-frame");
          if (!node) return null;
          const animations = node.getAnimations({ subtree: true });
          const timing = (animations[0].effect as KeyframeEffect).getTiming();
          const place = document.querySelector(
            '[data-testid="agent-show-place"]',
          );
          return {
            near: node.dataset.near,
            duration: timing.duration,
            strips: node.querySelectorAll(".ah-closing-strip").length,
            shade: getComputedStyle(
              node.querySelector<HTMLElement>(".ah-closing-shade") ?? node,
            ).opacity,
            place: place?.textContent,
          };
        });
        writeFileSync(
          join(frameDir, `${label}.json`),
          JSON.stringify(info, null, 2),
        );
        await expect(stage).toBeVisible();
        await expect(stage.locator(".ah-closing-strip")).toHaveCount(4);
        for (const [name, ratio] of [
          ["start", 0],
          ["quarter", 0.25],
          ["middle", 0.5],
          ["three-quarter", 0.75],
          ["end", 1],
        ] as const) {
          await setFrameTime(page, ratio);
          await page.screenshot({
            path: join(frameDir, `${label}-${name}.png`),
          });
        }
        await page.evaluate(() => {
          const w = window as unknown as { __frameObserver?: MutationObserver };
          w.__frameObserver?.disconnect();
        });
        await page.keyboard.press("a");
        await expect(stage).toHaveCount(0);
        await page.screenshot({ path: join(frameDir, `${label}-after.png`) });
        await page.getByTestId("pin-close").click();
        await expect(page.getByTestId("pin")).toHaveCount(0);
      });
    }
  }

  for (const tag of ["fi", "en-US", "en-GB", "zh-CN", "zh-TW", "ja"]) {
    capture(`saves the reply line in ${tag}`, async ({ page }) => {
      test.setTimeout(120000);
      if (!frameDir) return;
      mkdirSync(frameDir, { recursive: true });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({
        colorScheme: "light",
        reducedMotion: "no-preference",
      });
      await open(page, tag);
      await expect(page.locator("html")).toHaveAttribute("lang", tag);
      const { show } = await deferredOffer(page, "server-browser-button");
      await pauseFrame(page);
      await show.click();
      await page.waitForFunction(
        () =>
          !!(window as unknown as { __pausedFrame?: boolean }).__pausedFrame,
      );
      await setFrameTime(page, 0.5);
      await page.screenshot({
        path: join(frameDir, `lang-${tag}-middle.png`),
      });
      const info = await page.evaluate(() => {
        const place = document.querySelector(
          '[data-testid="agent-show-place"]',
        );
        return {
          lang: document.documentElement.lang,
          arrow: place?.querySelector("i")?.textContent,
          text: place?.textContent,
        };
      });
      writeFileSync(
        join(frameDir, `lang-${tag}.json`),
        JSON.stringify(info, null, 2),
      );
      await page.evaluate(() => {
        const w = window as unknown as { __frameObserver?: MutationObserver };
        w.__frameObserver?.disconnect();
      });
      await page.keyboard.press("a");
      await expect(page.getByTestId("closing-frame")).toHaveCount(0);
      await page.getByTestId("pin-close").click();
      await expect(page.getByTestId("pin")).toHaveCount(0);
    });
  }
});

const sample = {
  name: "example.txt",
  mimeType: "text/plain",
  buffer: Buffer.from("An example for the guide."),
};
const label = {
  1: "Attach a file",
  2: "Write your question",
  3: "Send the message",
};

async function offerAttachmentGuide(page: Page) {
  let prompt: string | undefined;
  await page.route("**/show-history", async (route) => {
    const body = route.request().postDataJSON();
    expect(body.tasks).toBe(true);
    prompt ??= body.prompts.at(-1);
    await route.fulfill({
      json: {
        schema_version: 1,
        offers: body.prompts.includes(prompt)
          ? [{ id: offerId, target: "send-attachment", prompt }]
          : [],
      },
    });
  });
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: null } }),
  );
  await page
    .getByTestId("message-input")
    .fill("How do I send a question with a file?");
  await page.getByTestId("send").click();
  const button = page.getByTestId("agent-guide-button");
  await expect(button).toBeVisible();
  await expect(page.getByTestId("send")).toHaveAttribute("data-mode", "send");
  return button;
}

async function step(page: Page, n: keyof typeof label, target: string) {
  const pin = page.getByTestId("pin-box");
  await expect(pin).toHaveCount(1);
  await expect(pin).toHaveAccessibleName(label[n]);
  await expect(pin).toContainText(`Step ${n} of 3`);
  await expect(page.getByTestId(target)).toHaveAttribute("aria-details", /.+/);
  expect(await page.getByTestId(target).getAttribute("aria-details")).toBe(
    await pin.getAttribute("id"),
  );
  await page.getByTestId(target).click({ trial: true });
  const note = await pin.boundingBox();
  const field = await page.getByTestId("message-input").boundingBox();
  if (!note || !field)
    throw new Error("The guide or message field is not visible");
  expect(
    note.y + note.height <= field.y ||
      note.y >= field.y + field.height ||
      note.x + note.width <= field.x ||
      note.x >= field.x + field.width,
  ).toBe(true);
}

for (const width of [1440, 390]) {
  test(`attachment guidance follows the accepted message (${width})`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "en");
    const button = await offerAttachmentGuide(page);
    if (width === 1440) {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.evaluate(() => {
        document.body.dataset.testGuideFrames = "";
        new MutationObserver((changes) => {
          for (const change of changes) {
            for (const node of change.addedNodes) {
              if (
                node instanceof HTMLElement &&
                node.dataset.testid === "closing-frame"
              )
                document.body.dataset.testGuideFrames +=
                  node.dataset.near === "true" ? "n" : "f";
            }
          }
        }).observe(document.body, { childList: true });
      });
    }
    const capture = async (name: string) => {
      const dir = process.env.OH_CAPTURE_DIR;
      if (dir) mkdirSync(dir, { recursive: true });
      await page.screenshot({
        path: dir
          ? join(dir, `${width}-${name}.png`)
          : testInfo.outputPath(`${name}.png`),
      });
    };
    await button.focus();
    await button.press("Enter");
    await step(page, 1, "attach-file");
    await expect(button).toBeFocused();
    if (width === 1440)
      await expect(page.locator("body")).toHaveAttribute(
        "data-test-guide-frames",
        "",
      );
    await capture("1-attach");
    const choose = page.waitForEvent("filechooser");
    await page.getByTestId("attach-file").click();
    const picker = await choose;
    await expect(page.getByTestId("pin")).toHaveCount(0);
    await picker.element().dispatchEvent("cancel");
    await step(page, 1, "attach-file");
    const chooseAgain = page.waitForEvent("filechooser");
    await page.getByTestId("attach-file").click();
    await (await chooseAgain).setFiles(sample);
    await step(page, 2, "message-input");
    const field = page.getByTestId("message-input");
    await expect(field).toBeFocused();
    if (width === 1440)
      await expect(page.locator("body")).toHaveAttribute(
        "data-test-guide-frames",
        "n",
      );
    await expect(page.getByTestId("closing-frame")).toHaveCount(0);
    await capture("2-question");
    await field.fill("What does this example say?");
    await step(page, 3, "send");
    await expect(field).toBeFocused();
    if (width === 1440)
      await expect(page.locator("body")).toHaveAttribute(
        "data-test-guide-frames",
        "nn",
      );
    await expect(page.getByTestId("closing-frame")).toHaveCount(0);
    await capture("3-send");
    await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
    let release!: () => void;
    const wait = new Promise<void>((ready) => {
      release = ready;
    });
    let posts = 0;
    await page.route("**/send", async (route) => {
      posts++;
      await wait;
      await route.continue();
    });
    await field.press("Enter");
    try {
      await expect(page.getByTestId("agent-guide-waiting")).toContainText(
        "Waiting for confirmation",
      );
      await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page.getByTestId("agent-guide-done")).toHaveText(
      "Your message was sent with the attachment.",
    );
    await expect(page.getByTestId("pin")).toHaveCount(0);
    await expect(button).toHaveCount(0);
    expect(posts).toBe(1);
    const offer = page.locator(
      '[data-testid="agent-show-offer"]:has([data-testid="agent-guide-done"])',
    );
    await offer.scrollIntoViewIfNeeded();
    await expect
      .poll(async () => {
        const title = await offer
          .locator(":scope > span")
          .first()
          .boundingBox();
        const result = await offer
          .getByTestId("agent-guide-done")
          .boundingBox();
        return !!title && !!result && result.y >= title.y + title.height - 1;
      })
      .toBe(true);
    await capture("4-confirmed");
  });
}

test("attachment guidance resumes from a dropped file and does not finish at a refusal", async ({
  page,
}) => {
  await open(page, "en");
  const button = await offerAttachmentGuide(page);
  await button.click();
  await step(page, 1, "attach-file");
  await dropFiles(page, [
    { name: sample.name, type: sample.mimeType, bytes: sample.buffer },
  ]);
  const field = page.getByTestId("message-input");
  await step(page, 2, "message-input");
  await field.fill("Keep this question");
  await step(page, 3, "send");
  await field.press("Escape");
  await expect(page.getByTestId("pin")).toHaveCount(0);
  await expect(field).toHaveValue("Keep this question");
  await expect(
    page.locator(".ah-composer").getByTestId("attachment-chip"),
  ).toHaveCount(1);
  await button.click();
  await step(page, 3, "send");
  await page.route("**/send", (route) =>
    route.fulfill({
      status: 409,
      json: { error: { code: "read_only_history" } },
    }),
  );
  await page.getByTestId("send").click();
  await expect(page.getByTestId("agent-guide-waiting")).toContainText(
    "this conversation can only be read now",
  );
  await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
  await expect(page.getByTestId("pin")).toHaveCount(0);
  await page.reload();
  await expect(button).toBeVisible();
  await expect(page.getByTestId("pin")).toHaveCount(0);
});
