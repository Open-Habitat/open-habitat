import { writeFileSync } from "node:fs";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

type Shift = PerformanceEntry & {
  value: number;
  hadRecentInput: boolean;
  sources: {
    node?: Element;
    previousRect: DOMRectReadOnly;
    currentRect: DOMRectReadOnly;
  }[];
};
type Frame = {
  t: number;
  route: string;
  composer: number[] | null;
  timeline: number[] | null;
  users: (number[] | null)[];
  empty: boolean;
  loading: boolean;
  stack: number[] | null;
  stackParts: string[];
  bar: number[] | null;
  strip: number[] | null;
  progress: number[] | null;
  mode: string | null;
  /** The turn's final reply is drawn. */
  replied: boolean;
  /** Agent turns drawn. */
  turns: number;
};
type Measurement = {
  frames: Frame[];
  shifts: {
    t: number;
    value: number;
    recentInput: boolean;
    sources: { node: string; previous: number[]; current: number[] }[];
  }[];
  mounts: number;
  bars: Record<string, number>;
  removed: { t: number; what: string }[];
  stop: () => void;
};
declare global {
  interface Window {
    firstMessageMeasurement: Measurement;
  }
}

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });
const layouts = [
  { phase: "creating", workspace: "aurinkokello", folded: true, suffix: "" },
  {
    phase: "creating",
    workspace: "muistiinpanot",
    folded: false,
    suffix: " without start page",
  },
  { phase: "opened", workspace: "aurinkokello", folded: false, suffix: "" },
  { phase: "loading", workspace: "aurinkokello", folded: false, suffix: "" },
] as const;
for (const width of [1440, 390]) {
  for (const { phase, workspace, folded, suffix } of layouts) {
    if (phase === "loading" && width !== 390) continue;
    test(`first message layout ${width} ${phase}${suffix}`, async ({
      page,
    }, info) => {
      // Navigation uses the desktop rail; the entire send runs at the target width.
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.request.get("/fixture/conversations-reset");
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await openWorkspacePage(page, workspace);
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/api/v1/conversations", async (route) => {
        if (route.request().method() === "POST") await held;
        await route.continue();
      });
      try {
        await page.setViewportSize({ width, height: 900 });
        if (phase === "opened") {
          release();
          await startEmptyConversation(page);
          await expect(page).toHaveURL(/conversation=pi:/);
          // The loading shell accepts input too, but this case exercises
          // the ready send, not a message kept while opening the view.
          await expect(
            page.locator('.ah-conversation-frame[data-view="opened"]'),
          ).toBeVisible();
        } else if (phase === "loading") {
          await page.route(
            "**/api/v1/conversations/*/status",
            async (route) => {
              await held;
              await route.continue().catch(() => {});
            },
          );
          await page.unroute("**/api/v1/conversations");
          await startEmptyConversation(page);
          await expect(
            page.locator('.ah-conversation-frame[data-view="loading"]'),
          ).toBeVisible();
        } else {
          await page.getByTestId("conversation-start").click();
          await expect(page).toHaveURL(/conversation=new$/);
        }
        const input = page.getByTestId("message-input");
        await input.fill("Synthetic first message");
        if (folded)
          await expect(page.getByTestId("new-start-line")).toBeVisible();
        else if (phase === "creating")
          await expect(page.getByTestId("new-start-line")).toHaveCount(0);
        await expect(
          page.getByTestId("send").and(page.locator('[data-mode="send"]')),
        ).toBeEnabled();
        await page.evaluate(() => {
          const start = performance.now();
          const m: Measurement = {
            frames: [],
            shifts: [],
            mounts: 0,
            bars: {},
            removed: [],
            stop: () => {},
          };
          window.firstMessageMeasurement = m;
          const rectValues = (r: DOMRectReadOnly) => [
            r.x,
            r.y,
            r.width,
            r.height,
          ];
          const recordShifts = (entries: PerformanceEntry[]) => {
            for (const entry of entries) {
              const e = entry as Shift;
              m.shifts.push({
                t: e.startTime - start,
                value: e.value,
                recentInput: e.hadRecentInput,
                sources: e.sources.map((s) => ({
                  node:
                    s.node?.getAttribute?.("data-testid") ??
                    s.node?.getAttribute?.("class") ??
                    s.node?.nodeName ??
                    "detached",
                  previous: rectValues(s.previousRect),
                  current: rectValues(s.currentRect),
                })),
              });
            }
          };
          const shifts = new PerformanceObserver((list) =>
            recordShifts(list.getEntries()),
          );
          shifts.observe({ type: "layout-shift" });
          const seen = new WeakSet<Element>();
          const visibleUsers = () =>
            [
              ...document.querySelectorAll('[data-testid="user-content"]'),
            ].filter(
              (node) =>
                getComputedStyle(node).visibility === "visible" &&
                node.getClientRects().length > 0,
            );
          const countMounts = () => {
            for (const node of visibleUsers()) {
              if (!seen.has(node)) {
                seen.add(node);
                m.mounts++;
              }
            }
          };
          // The bars below the message: the composer and its stack, the
          // Stop/Send control, the background strip and the activity line.
          const bars = {
            stack: ".ah-composer-stack",
            composer: ".ah-composer",
            box: ".ah-cbox",
            send: '[data-testid="send"]',
            strip: '[data-testid="background-work"]',
            reservedWorkerRow: '.ah-bg-strip[aria-hidden="true"]',
            progress: '[data-testid="turn-progress"]',
          };
          const barSeen = new WeakSet<Element>();
          const countBars = (count: boolean) => {
            for (const [name, selector] of Object.entries(bars)) {
              m.bars[name] ??= 0;
              for (const node of document.querySelectorAll(selector))
                if (!barSeen.has(node)) {
                  barSeen.add(node);
                  if (count) m.bars[name]++;
                }
            }
          };
          countBars(false);
          // Mutation observation also catches replacements between animation frames.
          const mutations = new MutationObserver((records) => {
            const t = performance.now() - start;
            for (const r of records)
              for (const n of r.removedNodes)
                if (
                  n instanceof Element &&
                  (n.matches(Object.values(bars).join(",")) ||
                    n.querySelector(Object.values(bars).join(",")))
                )
                  m.removed.push({
                    t,
                    what:
                      n.getAttribute("data-testid") ??
                      n.getAttribute("class") ??
                      n.nodeName,
                  });
            countMounts();
            countBars(true);
          });
          mutations.observe(
            document.querySelector(".ah-conversation-frame") as Element,
            { childList: true, subtree: true },
          );
          let raf = 0;
          let previous = "";
          const rect = (e: Element | null) => {
            if (!e) return null;
            const r = e.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height];
          };
          const frame = () => {
            countMounts();
            const state = {
              route: location.search,
              composer: rect(document.querySelector(".ah-cbox")),
              timeline: rect(document.querySelector(".ah-timeline")),
              users: visibleUsers().map(rect),
              empty: !!document.querySelector(
                '[data-testid="conversation-empty"]',
              ),
              loading: !!document.querySelector(
                '[data-testid="conversation-loading"]',
              ),
              stack: rect(document.querySelector(".ah-composer-stack")),
              stackParts: Array.from(
                document.querySelectorAll(
                  '.ah-composer-stack > *, .ah-notice-stack [data-testid], .ah-bg-strip[aria-hidden="true"]',
                ),
              )
                .filter((node) => node.getBoundingClientRect().height > 0)
                .map(
                  (node) => node.getAttribute("data-testid") ?? node.className,
                ),
              bar: rect(document.querySelector(".ah-composer")),
              strip: rect(
                document.querySelector('[data-testid="background-work"]'),
              ),
              progress: rect(
                document.querySelector('[data-testid="turn-progress"]'),
              ),
              mode:
                document
                  .querySelector('[data-testid="send"]')
                  ?.getAttribute("data-mode") ?? null,
              replied: !!document.querySelector(
                '[data-testid="stage-reply"][data-reply-role="final"]',
              ),
              turns: document.querySelectorAll('[data-testid="agent-turn"]')
                .length,
            };
            const json = JSON.stringify(state);
            if (json !== previous)
              m.frames.push({ t: performance.now() - start, ...state });
            previous = json;
            raf = requestAnimationFrame(frame);
          };
          frame();
          m.stop = () => {
            cancelAnimationFrame(raf);
            frame();
            cancelAnimationFrame(raf);
            recordShifts(shifts.takeRecords());
            shifts.disconnect();
            mutations.disconnect();
          };
        });
        const frame = await page
          .locator(".ah-conversation-frame")
          .elementHandle();
        const stream = await page
          .getByTestId("conversation-stream")
          .elementHandle();
        const field = await input.elementHandle();
        await input.press("Enter");
        if (phase === "loading") {
          // The history-positioning layer can hide the kept row. Record any
          // painted frame rather than treating an invisible row as a jump.
          await expect(page.getByTestId("waiting-message")).toBeAttached();
          await page.evaluate(
            () =>
              new Promise<void>((ready) => {
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => ready()),
                );
              }),
          );
          release();
        } else if (phase === "creating") {
          await expect(page.getByTestId("waiting-message")).toBeVisible();
          release();
        }
        // Include the native-history takeover and first readable reply, not
        // merely the earlier working indicator.
        await expect(page.getByTestId("stage-reply").last()).toBeVisible({
          timeout: 20000,
        });
        // ...and the rest of that first turn, so the bars below the message
        // are watched until the composer offers Send again.
        await expect(
          page.getByTestId("send").and(page.locator('[data-mode="send"]')),
        ).toBeVisible({ timeout: 20000 });
        await page.waitForTimeout(1000);
        const measurement = await page.evaluate(() => {
          const m = window.firstMessageMeasurement;
          m.stop();
          return {
            frames: m.frames,
            shifts: m.shifts,
            mounts: m.mounts,
            bars: m.bars,
            removed: m.removed,
          };
        });
        writeFileSync(
          info.outputPath("measurement.json"),
          JSON.stringify(measurement, null, 2),
        );
        await info.attach("measurement", {
          body: JSON.stringify(measurement),
          contentType: "application/json",
        });
        await snapshot(page, info.outputPath("first-reply"), { labOrigin });
        expect(await frame?.evaluate((e) => e.isConnected)).toBe(true);
        expect(await stream?.evaluate((e) => e.isConnected)).toBe(true);
        expect(await field?.evaluate((e) => e.isConnected)).toBe(true);
        expect(measurement.mounts).toBe(1);
        if (phase === "loading") {
          const firstVisible = measurement.frames.findIndex(
            (f) => f.users.length,
          );
          expect(firstVisible).toBeGreaterThan(0);
          const openingYs = measurement.frames
            .slice(0, firstVisible + 1)
            .map((f) => f.timeline?.[1] ?? -1);
          expect(Math.max(...openingYs) - Math.min(...openingYs)).toBeLessThan(
            1,
          );
          const userYs = measurement.frames.flatMap((f) =>
            f.users.map((r) => r?.[1] ?? -1),
          );
          expect(Math.max(...userYs) - Math.min(...userYs)).toBeLessThan(1);
          await expect(page.getByTestId("user-content")).toHaveCount(1);
          return;
        }
        const first = measurement.frames.findIndex((f) => f.users.length > 0);
        expect(first).toBeGreaterThanOrEqual(0);
        const sent = measurement.frames.slice(first);
        expect(
          sent.every((f) => f.users.length === 1 && !f.empty && !f.loading),
        ).toBe(true);
        if (phase === "creating") {
          // The empty start page (or its folded line, or nothing in a workspace
          // without one) holds the timeline where the first message appears,
          // so the send step does not move the reading area at any width.
          const timelineYs = measurement.frames
            .slice(0, first + 1)
            .map((f) => f.timeline?.[1] ?? -1);
          expect(
            Math.max(...timelineYs) - Math.min(...timelineYs),
          ).toBeLessThan(1);
        }
        const ys = sent.map((f) => f.users[0]?.[1] ?? -1);
        expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1);
        const fieldYs = measurement.frames.map((f) => f.composer?.[1] ?? -1);
        expect(Math.max(...fieldYs) - Math.min(...fieldYs)).toBeLessThan(1);
        // The bars below the message never remount.
        expect(measurement.bars).toMatchObject({
          stack: 0,
          composer: 0,
          box: 0,
          send: 0,
        });
        if (phase === "creating") {
          // The first worker read must not grow the stack with a blank row
          // when a conversation is still taking over from the creation view.
          expect(measurement.bars.reservedWorkerRow).toBe(0);
        }
        // The turn's activity line does not drop away while the turn runs:
        // once shown it stays until Stop turns back into Send, and goes in
        // the same frame.
        const shown = measurement.frames.findIndex((f) => f.progress);
        // Under load the saved final reply can be read before any status
        // says the run is active, or before any streamed part drew the turn:
        // the turn is then drawn finished, and a status lagging behind it
        // does not revive it (the turn-end hold holds only a turn drawn
        // running), so it has no activity line. A turn drawn unfinished
        // while the status says it runs always has one.
        const drawnRunning = measurement.frames.some(
          (f) => f.turns > 0 && !f.replied && f.mode === "steer",
        );
        if (drawnRunning) expect(shown).toBeGreaterThanOrEqual(0);
        else expect(shown).toBe(-1);
        if (shown >= 0)
          expect(
            measurement.frames
              .slice(shown)
              .every((f) => !!f.progress === (f.mode === "steer")),
          ).toBe(true);
        // Stricter than web-vital CLS: count shifts even during the 500ms
        // recent-input exemption, where the original flicker often hid.
        const shift = measurement.shifts.reduce((sum, s) => sum + s.value, 0);
        expect(shift).toBeLessThan(0.05);
        console.log(
          JSON.stringify({
            width,
            phase,
            workspace,
            mounts: measurement.mounts,
            bars: measurement.bars,
            shift,
          }),
        );
      } finally {
        release();
      }
    });
  }
}
