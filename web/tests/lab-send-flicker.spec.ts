import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });
for (const width of [1440, 390]) {
  for (const scenario of ["pi-deltas", "pi-typed", "pi-slow-start"]) {
    test(`send trace ${width} ${scenario}`, async ({ page, context }, info) => {
      test.setTimeout(80000);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.request.get("/fixture/conversations-reset");
      expect(
        (
          await page.request.get(`/fixture/scenario?value=${scenario}`)
        ).status(),
      ).toBe(204);
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await openWorkspacePage(page, "aurinkokello");
      // Throttle actual response chunks, including the journal, independently of
      // the seeded per-path API jitter in the host.
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 85,
        downloadThroughput: 80000,
        uploadThroughput: 80000,
      });
      await startEmptyConversation(page);
      await expect(page).toHaveURL(/conversation=pi:/);
      await page.setViewportSize({ width, height: width === 390 ? 760 : 900 });
      const input = page.getByTestId("message-input");
      await expect(input).toBeEnabled();
      const trace = await page.evaluateHandle(() => {
        const start = performance.now();
        const rows: unknown[] = [];
        const disappeared: string[] = [];
        const stopRemovedAt: number[] = [];
        let turnSeen = false;
        let firstTurnEndedAt: number | undefined;
        const t = () => Math.round(performance.now() - start);
        const noteTurn = (at: number) => {
          const active = !!(
            document.querySelector('[data-testid="send"][data-mode="steer"]') ||
            document.querySelector('[data-testid="composer-mode"]')
          );
          const progress = document.querySelector(
            '[data-testid="agent-turn"] [data-testid="turn-progress"]',
          );
          const final = document.querySelector(
            '[data-testid="stage-reply"][data-reply-role="final"]',
          );
          if (active || progress) turnSeen = true;
          if (firstTurnEndedAt === undefined && turnSeen && !active)
            firstTurnEndedAt = at;
          if (firstTurnEndedAt === undefined && final) {
            turnSeen = true;
            firstTurnEndedAt = at;
          }
        };
        const root = ".ah-conversation-frame";
        const tracked =
          '[data-testid],button,[role="status"],[aria-live],.ah-cbox,.ah-composer-stack';
        const label = (n: Element) =>
          n.getAttribute("data-testid") ?? n.getAttribute("class") ?? n.tagName;
        const related = (n: Node) =>
          n instanceof Element
            ? [n, ...n.querySelectorAll(tracked)]
                .filter((e) => e.matches(tracked))
                .map(label)
            : [];
        const record = (records: MutationRecord[]) => {
          const at = t();
          noteTurn(at);
          const changes = records.flatMap<unknown[]>((r) => {
            if (!(r.target instanceof Element) || !r.target.closest(root))
              return [];
            if (r.type === "attributes" && r.attributeName)
              return [
                [
                  label(r.target),
                  r.attributeName,
                  r.oldValue,
                  r.target.getAttribute(r.attributeName),
                ],
              ];
            const added = [...r.addedNodes].flatMap(related);
            const removed = [...r.removedNodes].flatMap(related);
            for (const control of removed) {
              if (control === "composer-stop") stopRemovedAt.push(at);
              if (
                control === "composer-stop" ||
                control === "conversation-rename"
              )
                disappeared.push(control);
            }
            return added.length || removed.length
              ? [[label(r.target), { added, removed }]]
              : [];
          });
          if (changes.length) rows.push([at, "DOM", changes]);
        };
        const mo = new MutationObserver(record);
        // Observe the parent as well, so replacing the frame does not blind the probe.
        mo.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeOldValue: true,
          attributeFilter: [
            "class",
            "style",
            "hidden",
            "disabled",
            "data-mode",
            "aria-hidden",
            "aria-expanded",
            "data-state",
          ],
        });
        type Shift = PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
          sources: {
            node: Element | null;
            previousRect: DOMRectReadOnly;
            currentRect: DOMRectReadOnly;
          }[];
        };
        const shifts = (entries: PerformanceEntry[]) => {
          for (const {
            startTime,
            value,
            hadRecentInput,
            sources,
          } of entries as Shift[]) {
            rows.push([
              Math.round(startTime - start),
              "shift",
              value,
              hadRecentInput,
              sources.map(({ node, previousRect, currentRect }) => [
                node instanceof Element ? label(node) : "detached",
                previousRect.toJSON(),
                currentRect.toJSON(),
              ]),
            ]);
          }
        };
        const po = new PerformanceObserver((list) => shifts(list.getEntries()));
        po.observe({ type: "layout-shift" });
        let raf = 0;
        let previous = "";
        const frame = () => {
          const at = t();
          noteTurn(at);
          const counts: Record<string, number> = {};
          for (const el of document.querySelectorAll(root))
            for (const n of el.querySelectorAll(tracked)) {
              if (
                !n.checkVisibility({
                  opacityProperty: true,
                  visibilityProperty: true,
                })
              )
                continue;
              const key =
                label(n) +
                (n.hasAttribute("data-mode")
                  ? `:${n.getAttribute("data-mode")}`
                  : "");
              counts[key] = (counts[key] ?? 0) + 1;
            }
          const state = JSON.stringify(counts);
          if (state !== previous) rows.push([at, "visible", counts]);
          previous = state;
          raf = requestAnimationFrame(frame);
        };
        const mark = (ev: KeyboardEvent) => {
          if (ev.key === "Enter") rows.push([t(), "send", ev.altKey]);
        };
        document.addEventListener("keydown", mark, true);
        frame();
        return () => {
          record(mo.takeRecords());
          mo.disconnect();
          shifts(po.takeRecords());
          po.disconnect();
          cancelAnimationFrame(raf);
          document.removeEventListener("keydown", mark, true);
          noteTurn(t());
          return {
            rows,
            disappeared,
            stopRemovedAt,
            firstTurnEndedAt,
          };
        };
      });
      let disappeared: string[];
      let stopRemovedAt: number[];
      let firstTurnEndedAt: number | undefined;
      try {
        await input.fill("Synthetic first message");
        await input.press("Enter");
        await expect(input).toHaveValue("");
        if (scenario !== "pi-slow-start") {
          await expect(page.getByTestId("composer-mode")).toBeVisible();
        } else {
          await expect(page.getByTestId("composer-stop")).toBeVisible();
        }
        for (const n of [2, 3]) {
          await input.fill(`Synthetic message ${n}`);
          await input.press(
            scenario === "pi-slow-start" ? "Enter" : "Alt+Enter",
          );
          await expect(input).toHaveValue("");
        }
        // This is the measurement window, not a wait for an assertion to become true.
        await page.waitForTimeout(3000);
      } finally {
        const traceResult = await trace.evaluate((stop) => stop());
        disappeared = traceResult.disappeared;
        stopRemovedAt = traceResult.stopRemovedAt;
        firstTurnEndedAt = traceResult.firstTurnEndedAt;
        await info.attach("send-layout-trace", {
          body: JSON.stringify(traceResult),
          contentType: "application/json",
        });
      }
      // These controls may be disabled during a recheck, but must not be torn
      // out and rebuilt. Stop may leave once the first turn has ended; a turn
      // that finishes inside the measurement window is not a flicker.
      if (scenario === "pi-slow-start") {
        expect(
          stopRemovedAt.filter(
            (at) => firstTurnEndedAt === undefined || at < firstTurnEndedAt,
          ),
        ).toEqual([]);
        expect(
          disappeared.filter((control) => control !== "composer-stop"),
        ).toEqual([]);
      }
    });
  }
}
