import { writeFile } from "node:fs/promises";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(true);
const agent = (i: number) =>
  `pi:33333333-3333-4333-8333-${String(i).padStart(12, "0")}`;

const title = (i: number) => `Switch benchmark #0${i}`;

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

test("@switch-benchmark in-app cold open and retained return", async ({
  page,
}, info) => {
  test.skip(!process.env.OH_SWITCH_PROFILE, "opt-in switch timing capture");
  test.setTimeout(60_000);
  expect(
    (await page.request.get("/fixture/history?mode=switch-benchmark")).status(),
  ).toBe(204);
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
  await page.keyboard.press("Control+K");
  await page.getByTestId("switcher-input").fill(title(1));
  await page.getByTestId(`switcher-row-c-${agent(1)}`).click();
  await expect(page.locator(".ah-feed")).toContainText(
    `${title(1)} reply 1199.`,
    { timeout: 15_000 },
  );
  const cdp = process.env.OH_SWITCH_PROFILE
    ? await page.context().newCDPSession(page)
    : undefined;
  await cdp?.send("Profiler.enable");
  await cdp?.send("Profiler.start");
  for (const [phase, i] of [
    ["cold", 2],
    ["warm", 1],
    ["warm", 2],
    ["warm", 1],
  ] as const) {
    await page.keyboard.press("Control+K");
    const row = page.getByTestId(`switcher-row-c-${agent(i)}`);
    // Search for the unvisited target; retained targets are recents.
    if (phase === "cold") {
      await page.getByTestId("switcher-input").fill(title(i));
    }
    await expect(row).toBeVisible();
    const measurement = page.evaluate(
      ({ id, route, title }) =>
        new Promise<{
          start: number;
          shell: number;
          history: number;
        }>((resolve) => {
          const target = document.querySelector(`[data-testid="${id}"]`);
          target?.addEventListener(
            "click",
            () => {
              const start = performance.now();
              let shell = 0;
              let history = 0;
              function frame() {
                if (location.pathname.endsWith(route)) {
                  if (
                    !shell &&
                    document
                      .querySelector(".ah-agent-header")
                      ?.textContent?.includes(title)
                  )
                    shell = performance.now();
                  if (
                    !history &&
                    document
                      .querySelector(".ah-feed")
                      ?.textContent?.includes(`${title} reply 1199.`)
                  )
                    history = performance.now();
                }
                if (shell && history)
                  requestAnimationFrame(() =>
                    resolve({ start, shell, history }),
                  );
                else requestAnimationFrame(frame);
              }
              requestAnimationFrame(frame);
            },
            { capture: true, once: true },
          );
        }),
      { id: `switcher-row-c-${agent(i)}`, route: agent(i), title: title(i) },
    );
    await row.click();
    const { start, shell, history } = await measurement;
    // Leave room for non-gating requests to complete; not part of paint timing.
    await page.waitForTimeout(1000);
    const requests = await page.evaluate(
      (start) =>
        (
          performance.getEntriesByType(
            "resource",
          ) as PerformanceResourceTiming[]
        )
          .filter(
            (r) =>
              r.startTime >= start &&
              new URL(r.name).pathname.startsWith("/api/"),
          )
          .map((r) => ({
            path: new URL(r.name).pathname + new URL(r.name).search,
            start: Math.round(r.startTime - start),
            ms: Math.round(r.duration),
            status: r.responseStatus,
            bytes: r.decodedBodySize,
          })),
      start,
    );
    console.log(
      "SWITCH",
      JSON.stringify({
        phase,
        i,
        shell: Math.round(shell - start),
        history: Math.round(history - start),
        requests,
      }),
    );
  }
  if (cdp) {
    const profile = await cdp.send("Profiler.stop");
    await writeFile(
      `${process.env.OH_SWITCH_PROFILE}/switch-${info.repeatEachIndex}.json`,
      JSON.stringify(profile),
    );
  }
});
