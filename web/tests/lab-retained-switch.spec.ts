import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

const test = createHostTest(true);
test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

const writableTail = "Viimeisin synteettinen vastaus.";
const railLink = (page: Page, id: string) =>
  page.locator(`.ah-rail a[data-testid="agent-link"][href$="${id}"]`);
const feed = (page: Page) => page.locator(".ah-feed");
const send = (page: Page) =>
  page.getByTestId("send").and(page.locator('[data-mode="send"]'));
async function signIn(page: Page) {
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
}

async function createConversation(page: Page, prompt: string) {
  await openWorkspacePage(page, "aurinkokello");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi/);
  await page.getByTestId("message-input").fill(prompt);
  await send(page).click();
  await expect(page.locator('[data-reply-role="final"]').first()).toBeVisible();
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("missing fixture conversation id");
  return id;
}

async function seedWritable(page: Page) {
  const id = await createConversation(page, "Writable synthetic history");
  // The fake Pi's final native write must precede the extra fixture rows.
  await expect
    .poll(async () => {
      const response = await page.request.get(
        `/api/v1/agents/${id}/history?messages=100`,
      );
      return response.ok() && (await response.text()).includes("Kysyit:");
    })
    .toBe(true);
  expect(
    (
      await page.request.get(
        `/fixture/history?mode=conductor&id=${encodeURIComponent(id)}`,
      )
    ).status(),
  ).toBe(204);
  await page.reload();
  await expect(feed(page)).toContainText(writableTail);
  return id;
}

test("@retained-switch-benchmark retained rail switch timings", async ({
  page,
}, info) => {
  const profileDir = process.env.OH_SWITCH_PROFILE;
  test.skip(!profileDir, "opt-in switch timing capture");
  test.setTimeout(120_000);
  expect(
    (await page.request.get("/fixture/history?mode=switch-benchmark")).status(),
  ).toBe(204);
  await signIn(page);
  const id = await seedWritable(page);
  const input = page.getByTestId("message-input");
  const readOnlyTail = "Switch benchmark #01 reply 1199.";
  const writable = railLink(page, id);
  const readonly = railLink(page, "pi:33333333-3333-4333-8333-000000000001");
  await expect(input).toBeEditable();
  const writableTitle = await page.locator(".ah-agent-header h1").innerText();
  await readonly.click();
  await expect(feed(page)).toContainText(readOnlyTail);
  const readonlyTitle = await page.locator(".ah-agent-header h1").innerText();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Profiler.enable");
  for (const rate of [1, 4]) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await cdp.send("Profiler.start");
    for (let i = 0; i < 3; i++) {
      for (const [link, title, text, editable] of [
        [writable, writableTitle, writableTail, true],
        [readonly, readonlyTitle, readOnlyTail, false],
      ] as const) {
        await link.evaluate(
          (a, { title, text, editable }) => {
            a.addEventListener(
              "click",
              (event) => {
                const w = window as Window & {
                  switchTiming?: Record<string, number>;
                };
                const start = performance.now();
                const m: Record<string, number> = {
                  queue: Math.round(start - event.timeStamp),
                };
                w.switchTiming = m;
                function frame() {
                  const ms = Math.round(performance.now() - start);
                  if (a.matches('[aria-current="page"]')) m.rail ??= ms;
                  if (
                    document
                      .querySelector(".ah-agent-header h1")
                      ?.textContent?.trim() === title.trim()
                  )
                    m.title ??= ms;
                  if (
                    m.title != null &&
                    document.querySelector(
                      '[data-testid="message-input"]:enabled:not([readonly])',
                    )
                  )
                    m.input ??= ms;
                  if (
                    document
                      .querySelector(".ah-feed")
                      ?.textContent?.includes(text)
                  )
                    m.tail ??= ms;
                  if (
                    m.rail != null &&
                    m.title != null &&
                    m.tail != null &&
                    (!editable || m.input != null)
                  )
                    m.done = ms;
                  else requestAnimationFrame(frame);
                }
                requestAnimationFrame(frame);
              },
              { once: true, capture: true },
            );
          },
          { title, text, editable },
        );
        await link.click();
        await page.waitForFunction(
          () =>
            (window as Window & { switchTiming?: Record<string, number> })
              .switchTiming?.done != null,
        );
        console.log(
          rate,
          editable ? "writable" : "readonly",
          await page.evaluate(
            () =>
              (window as Window & { switchTiming?: Record<string, number> })
                .switchTiming,
          ),
        );
      }
    }
    const { profile } = await cdp.send("Profiler.stop");
    await writeFile(
      `${profileDir}/rail-${info.repeatEachIndex}-${rate}.json`,
      JSON.stringify(profile),
    );
  }
});

test("@retained-switch a rapid rail return keeps the draft, focus and reading place with their own chat", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page);
  const shortPrompt = "Short synthetic history";
  const shortId = await createConversation(page, shortPrompt);
  const heavyId = await seedWritable(page);
  const heavy = railLink(page, heavyId);
  const short = railLink(page, shortId);
  const input = page.getByTestId("message-input");
  const stream = page.getByTestId("conversation-stream");
  const bottomGap = () =>
    stream.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
  const readingPlace = () =>
    stream.evaluate((el) => {
      const top = el.getBoundingClientRect().top;
      for (const row of el.querySelectorAll(".ah-feed > li")) {
        const box = row.getBoundingClientRect();
        if (box.bottom > top)
          return {
            text: row.textContent?.slice(0, 100),
            offset: box.top - top,
          };
      }
    });
  // Seed the reading place only after the lazy renderer has resolved. This
  // synthetic history can open at the unread divider rather than the tail.
  await expect(stream.locator(".ah-markdown").first()).toBeVisible();
  await expect(stream.locator(".ah-markdown[style]")).toHaveCount(0);
  await stream.hover();
  await page.mouse.wheel(0, 100000);
  await expect.poll(bottomGap).toBeLessThan(2);
  await page.mouse.wheel(0, -1600);
  await expect.poll(bottomGap).toBeGreaterThan(1000);
  await input.fill("Heavy draft");
  const saved = await readingPlace();
  expect(saved).toBeDefined();
  const heavyTitle = await page.getByTestId("workspace-title").innerText();
  await short.click();
  await expect(feed(page)).toContainText(shortPrompt);
  await expect(input).toHaveValue("");
  await input.fill("Short draft");
  const heavyHref = await heavy.getAttribute("href");
  const shortHref = await short.getAttribute("href");
  if (!heavyHref || !shortHref) throw new Error("missing rail links");
  // Drive the return from a frame, rather than waiting for Playwright's next
  // action to reach the page after the expensive transcript has mounted.
  const openHeavy = (returnToShort: boolean) =>
    page.evaluate(
      ({ heavyHref, shortHref, heavyTitle, writableTail, shortPrompt }) => {
        const link = (href: string) =>
          document.querySelector<HTMLAnchorElement>(
            `.ah-rail a[href="${CSS.escape(href)}"]`,
          );
        link(heavyHref)?.click();
        const field = () =>
          document.querySelector<HTMLTextAreaElement>(
            '[data-testid="message-input"]:enabled:not([readonly])',
          );
        const start = performance.now();
        return new Promise<{ draft: string; tail: boolean; old: boolean }>(
          (resolve, reject) => {
            function frame() {
              if (performance.now() - start > 10000)
                return reject(new Error("No editable opening frame"));
              const editor = field();
              if (
                !link(heavyHref)?.matches('[aria-current="page"]') ||
                document
                  .querySelector(".ah-agent-header h1")
                  ?.textContent?.trim() !== heavyTitle.trim() ||
                !editor
              ) {
                requestAnimationFrame(frame);
                return;
              }
              const text =
                document.querySelector(".ah-feed")?.textContent ?? "";
              const draft = editor.value;
              if (
                Array.from(document.querySelectorAll(".ah-timeline > p")).some(
                  (p) => p.checkVisibility({ checkVisibilityCSS: true }),
                )
              )
                return reject(
                  new Error("Loading line shown in first retained shell frame"),
                );
              editor.focus();
              if (shortHref) {
                // Use the native setter so React observes the input event as typing.
                Object.getOwnPropertyDescriptor(
                  HTMLTextAreaElement.prototype,
                  "value",
                )?.set?.call(editor, `${draft} edited`);
                editor.dispatchEvent(
                  new InputEvent("input", { bubbles: true }),
                );
                link(shortHref)?.click();
              } else {
                editor.setSelectionRange(3, 3);
              }
              resolve({
                draft,
                tail: text.includes(writableTail),
                old: text.includes(shortPrompt),
              });
            }
            requestAnimationFrame(frame);
          },
        );
      },
      {
        heavyHref,
        shortHref: returnToShort ? shortHref : undefined,
        heavyTitle,
        writableTail,
        shortPrompt,
      },
    );
  expect(await openHeavy(true)).toEqual({
    draft: "Heavy draft",
    tail: false,
    old: false,
  });
  await expect(short).toHaveAttribute("aria-current", "page");
  await expect(input).toHaveValue("Short draft");
  await expect(feed(page)).toContainText(shortPrompt);
  await expect(feed(page)).not.toContainText(writableTail);

  // An empty worker read must not take space away from a retained chat
  // while it waits, then move the field and the reading area on arrival.
  const workerList = `**/api/v1/agents/${heavyId}/spinoffs**`;
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const workerRequest = page.waitForRequest(workerList);
  await page.route(workerList, async (route) => {
    await held;
    await route.continue();
  });
  try {
    expect(await openHeavy(false)).toEqual({
      draft: "Heavy draft edited",
      tail: false,
      old: false,
    });
    await workerRequest;
    await expect(feed(page)).toContainText(writableTail);
    const before = await stream.boundingBox();
    const reply = page.waitForResponse(workerList);
    release();
    await (await reply).finished();
    await expect(page.locator(".ah-bg-strip")).toHaveCount(0);
    expect(await stream.boundingBox()).toEqual(before);
  } finally {
    release();
    await page.unroute(workerList);
  }
  await expect(feed(page)).not.toContainText(shortPrompt);
  await expect(input).toBeFocused();
  expect(
    await input.evaluate((field: HTMLTextAreaElement) => field.selectionStart),
  ).toBe(3);
  await expect
    .poll(async () => {
      const shown = await readingPlace();
      return (
        !!shown &&
        !!saved &&
        shown.text === saved.text &&
        Math.abs(shown.offset - saved.offset) < 3
      );
    })
    .toBe(true);

  const requests: { path: string; message: string }[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.endsWith("/send"))
      requests.push({ path, message: request.postDataJSON().message });
  });
  await send(page).click();
  await expect(input).toHaveValue("");
  expect(requests).toEqual([
    {
      path: `/api/v1/conversations/${heavyId.replace(/^pi:/, "")}/send`,
      message: "Heavy draft edited",
    },
  ]);
  await short.click();
  await expect(input).toHaveValue("Short draft");
  await expect(feed(page)).not.toContainText("Heavy draft edited");
});
