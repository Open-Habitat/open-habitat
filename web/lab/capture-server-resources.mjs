// Screenshots for issues/memory-pressure-visible, slice 1 (the Palvelin page).
// Run the synthetic lab first (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/capture-server-resources.mjs
// Writes device-scale-2 PNGs (and their inert HTML twins) outside git under
// ~/.local/state/oh-conductor/proto/server-state-1/.
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { openLab, origin, snapshot } from "./session.mjs";

const out = join(homedir(), ".local/state/oh-conductor/proto/server-state-1");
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

async function fixture(page, state) {
  const response = await page.request.get(
    `${origin}/fixture/server-resources?state=${state}`,
  );
  if (response.status() !== 204)
    throw new Error(`fixture ${state}: ${response.status()}`);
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

const pages = [
  ["ordinary-day", "normal", "ok"],
  ["memory-low", "falling_memory", "ok"],
  ["disk-low", "full_disk", "ok"],
  ["waiting-processor", "waiting_processor", "ok"],
  ["missing-reading", "missing_memory", "ok"],
  ["503", "unavailable", "unavailable"],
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
      for (const [name, state, outcome] of pages) {
        await fixture(page, state);
        await page.goto(`${origin}/server`);
        await page.waitForFunction(
          (wanted) =>
            document
              .querySelector('[data-testid="server-resources-page"]')
              ?.getAttribute("data-state") === wanted,
          outcome,
        );
        await theme(page, scheme);
        await shot(page, `${width}-${scheme}-${name}`);
      }

      // Silence: a real reply first, then no reply for fifteen seconds.
      const silent = await context.newPage();
      try {
        await silent.clock.install();
        await fixture(silent, "normal");
        await silent.goto(`${origin}/server`);
        await silent.waitForFunction(
          () =>
            document
              .querySelector('[data-testid="server-resources-page"]')
              ?.getAttribute("data-state") === "ok",
        );
        await fixture(silent, "silence");
        await silent.clock.runFor(20000);
        await silent.waitForFunction(
          () =>
            document
              .querySelector('[data-testid="server-resources-page"]')
              ?.getAttribute("data-state") === "silent",
        );
        await theme(silent, scheme);
        await shot(silent, `${width}-${scheme}-silence`);
      } finally {
        await silent.close();
      }

      // Advice beside the message field on a conversation with an unsent draft.
      await fixture(page, "falling_memory");
      const state = await (
        await page.request.get(`${origin}/api/v1/snapshot`)
      ).json();
      const workspace =
        state.workspaces.find((w) => w.name === "aurinkokello") ??
        state.workspaces[0];
      const session = await (
        await page.request.get(`${origin}/auth/session`)
      ).json();
      const created = await page.request.post(
        `${origin}/api/v1/conversations`,
        {
          headers: {
            Origin: origin,
            "Content-Type": "application/json",
            "X-Agent-Host-CSRF": session.csrf,
          },
          data: { workspace_id: workspace.workspace_id },
        },
      );
      if (!created.ok())
        throw new Error(`create conversation: ${created.status()}`);
      const { agent_id } = await created.json();
      await page.goto(
        `${origin}/workspaces/${workspace.workspace_id}?conversation=${encodeURIComponent(agent_id)}`,
      );
      await page.getByTestId("message-input").waitFor();
      await page.getByTestId("message-input").fill("Jätä vielä");
      await page.getByTestId("server-advice").waitFor();
      await theme(page, scheme);
      await shot(page, `${width}-${scheme}-advice-message-field`);

      if (width === 390) {
        await fixture(page, "falling_memory");
        await page.goto(`${origin}/workspaces`);
        await page.getByTestId("place-server").waitFor({ state: "attached" });
        await page
          .getByTestId("place-server")
          .locator(".alarm-dot")
          .waitFor({ state: "attached" });
        await page.getByTestId("navigation-open").click();
        await page.getByTestId("place-server").waitFor();
        await theme(page, scheme);
        await shot(page, `${width}-${scheme}-phone-menu`);
      }
    } finally {
      await context.close();
      await browser.close();
    }
  }
}
