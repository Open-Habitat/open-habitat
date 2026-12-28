// Screenshots for issues/memory-pressure-visible, slice 2 (the own-work table).
// Run the synthetic lab first (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/capture-server-state-2.mjs
// Writes device-scale-2 PNGs and their inert HTML twins outside git under
// ~/.local/state/oh-conductor/proto/server-state-2/.
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { openLab, origin, snapshot } from "./session.mjs";

const out = join(homedir(), ".local/state/oh-conductor/proto/server-state-2");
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
      body: JSON.stringify({
        experimental: { "server-resources": true },
      }),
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

const states = [
  { name: "ordinary-day", server: "normal", account: "normal" },
  {
    name: "memory-low-two-jobs",
    server: "falling_memory",
    account: "normal",
  },
  { name: "unassociated", server: "normal", account: "unassociated" },
  { name: "incomplete", server: "normal", account: "incomplete_sweep" },
  {
    name: "daemon-not-answering",
    server: "normal",
    account: "daemon_not_answering",
  },
  { name: "hundreds", server: "normal", account: "hundreds" },
];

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

      for (const state of states) {
        await fixture(page, "server-resources", state.server);
        await fixture(page, "account-resources", state.account);
        await page.goto(`${origin}/server`);
        await page.locator('[data-testid="server-resources-page"]').waitFor();
        await page
          .locator('[data-testid="server-resources-page"][data-state="ok"]')
          .waitFor();
        if (state.account === "daemon_not_answering") {
          await page
            .locator('[data-testid="own-work"][data-state="unavailable"]')
            .waitFor();
        } else {
          await page.locator('[data-testid="own-work-table"]').waitFor();
        }
        if (state.name === "ordinary-day") await page.waitForTimeout(2200);
        await theme(page, scheme);
        await shot(page, `${width}-${scheme}-${state.name}`);
      }

      // Grouped conversations, plain processes and a search.
      await fixture(page, "server-resources", "normal");
      await fixture(page, "account-resources", "normal");
      await page.goto(`${origin}/server`);
      await page.locator('[data-testid="own-work-table"]').waitFor();
      await page.waitForTimeout(2200);
      await theme(page, scheme);
      await shot(page, `${width}-${scheme}-plain`);
      await page.getByTestId("own-work-grouping").selectOption("conversations");
      await page.waitForTimeout(100);
      await shot(page, `${width}-${scheme}-grouped`);
      await page.getByTestId("own-work-grouping").selectOption("processes");
      await page.getByTestId("own-work-search").fill("magick");
      await page.waitForTimeout(100);
      await shot(page, `${width}-${scheme}-search`);

      if (width === 390) {
        // Phone: grouped rows and the menu button carrying the waiting count.
        await page.getByTestId("own-work-search").fill("");
        await page
          .getByTestId("own-work-grouping")
          .selectOption("conversations");
        const snapshot = await (
          await page.request.get(`${origin}/api/v1/snapshot`)
        ).json();
        const id = snapshot.agents.find(
          (agent) => agent.archive !== "archived",
        )?.agent_id;
        if (id) {
          const session = await (
            await page.request.get(`${origin}/auth/session`)
          ).json();
          await page.request.post(
            `${origin}/api/v1/conversations/${encodeURIComponent(id.slice(3))}/turn`,
            {
              headers: {
                Origin: origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data: { mark: "raised" },
            },
          );
          await page.reload();
          await page.locator('[data-testid="own-work-table"]').waitFor();
          await theme(page, scheme);
          await shot(page, `${width}-${scheme}-phone`);
        }
      }
    } finally {
      await context.close();
      await browser.close();
    }
  }
}
