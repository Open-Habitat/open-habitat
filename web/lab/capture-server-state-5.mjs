// Screenshots for issues/memory-pressure-visible, slice 5 (Historia).
// Run the synthetic lab first (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/capture-server-state-5.mjs
// Writes device-scale-2 PNGs and their inert HTML twins outside git under
// ~/.local/state/oh-conductor/proto/server-state-5/.
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { openLab, origin, snapshot } from "./session.mjs";

const out = join(homedir(), ".local/state/oh-conductor/proto/server-state-5");
await mkdir(out, { recursive: true });

async function enableResources(page) {
  const result = await page.evaluate(async () => {
    const session = await (await fetch("/auth/session")).json();
    const response = await fetch("/api/v1/account/preferences", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Agent-Host-CSRF": session.csrf,
      },
      body: JSON.stringify({ experimental: { "server-resources": true } }),
    });
    return response.status;
  });
  if (result !== 200) throw new Error(`enable server-resources: ${result}`);
}

async function fixture(page, path, state) {
  const response = await page.request.get(
    `${origin}/fixture/${path}?state=${state}`,
  );
  if (response.status() !== 204)
    throw new Error(`fixture ${path} ${state}: ${response.status()}`);
}

async function theme(page, name) {
  await page.emulateMedia({ colorScheme: name, reducedMotion: "reduce" });
  await page.waitForFunction(
    (wanted) => document.documentElement.dataset.theme === wanted,
    name,
  );
}

async function shot(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await snapshot(page, join(out, name), {
    labOrigin: new URL(page.url()).origin,
  });
  console.log(join(out, `${name}.png`));
}

async function openHistory(page, { server, history, day = false }) {
  await fixture(page, "server-resources", server);
  await fixture(page, "server-resources-history", history);
  await page.goto(`${origin}/server`);
  const pageView = page.locator('[data-testid="server-resources-page"]');
  await pageView.waitFor();
  await pageView.and(page.locator('[data-state="ok"]')).waitFor();
  await page.getByTestId("server-history-toggle").click();
  const view = page.getByTestId("server-history");
  await view.waitFor();
  if (day) {
    await page
      .getByTestId("server-history-range")
      .getByTestId("segment-day")
      .click();
    await page
      .locator('[data-testid="server-history"][data-range="day"]')
      .waitFor();
  }
  return view;
}

for (const width of [1280, 390]) {
  const height = width === 390 ? 844 : 900;
  for (const scheme of ["light", "dark"]) {
    const { browser, context, page } = await openLab({
      width,
      height,
      deviceScaleFactor: 2,
    });
    try {
      await enableResources(page);
      await page.reload();
      await theme(page, scheme);

      if (width === 390) {
        await openHistory(page, {
          server: "normal",
          history: "slowdown_gap",
        });
        await page.getByTestId("server-history-card").waitFor();
        await theme(page, scheme);
        await shot(page, `phone-${scheme}-hour`);

        await openHistory(page, {
          server: "normal",
          history: "slowdown_gap",
          day: true,
        });
        await page.getByTestId("server-history-gap-0").click();
        await page.getByTestId("server-history-gap-event-0").waitFor();
        await theme(page, scheme);
        await shot(page, `phone-${scheme}-gap`);
        continue;
      }

      // Hour and day with their warning, gap and reading events.
      await openHistory(page, { server: "normal", history: "slowdown_gap" });
      await page.getByTestId("server-history-card").waitFor();
      await page.getByTestId("server-history-events").waitFor();
      await theme(page, scheme);
      await shot(page, `hour-${scheme}`);

      await openHistory(page, {
        server: "normal",
        history: "slowdown_gap",
        day: true,
      });
      await page.getByTestId("server-history-card").waitFor();
      await page.getByTestId("server-history-events").waitFor();
      await theme(page, scheme);
      await shot(page, `day-${scheme}`);

      // A moment read in the past, with its figures.
      await openHistory(page, { server: "normal", history: "slowdown_gap" });
      await page.getByTestId("server-history-time").evaluate((el) => {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        ).set;
        setter.call(el, "600");
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="server-history-moment"]')
            ?.textContent?.startsWith("Klo") ?? false,
      );
      await theme(page, scheme);
      await shot(page, `moment-read-${scheme}`);

      // A past warning pressed.
      await openHistory(page, { server: "normal", history: "slowdown_gap" });
      await page.getByTestId("server-history-warning-0").click();
      await page
        .locator('[data-testid="server-history-warning-0"][data-selected]')
        .waitFor();
      await theme(page, scheme);
      await shot(page, `warning-${scheme}`);

      // The gap pressed.
      await openHistory(page, {
        server: "normal",
        history: "slowdown_gap",
        day: true,
      });
      await page.getByTestId("server-history-gap-0").click();
      await page
        .locator('[data-testid="server-history-gap-event-0"][data-selected]')
        .waitFor();
      await theme(page, scheme);
      await shot(page, `gap-${scheme}`);

      // Nothing measured and collection off.
      await openHistory(page, {
        server: "normal",
        history: "nothing_measured",
      });
      await page.getByTestId("server-history-empty").waitFor();
      await theme(page, scheme);
      await shot(page, `nothing-measured-${scheme}`);

      await openHistory(page, {
        server: "normal",
        history: "collection_off",
      });
      await page.getByTestId("server-history-collection-off").waitFor();
      await theme(page, scheme);
      await shot(page, `collecting-off-${scheme}`);
    } finally {
      await context.close();
      await browser.close();
    }
  }
}
