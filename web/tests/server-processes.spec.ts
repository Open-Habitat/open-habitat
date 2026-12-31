import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 900 },
});

async function state(page: Page, name: string) {
  expect(
    (
      await page.request.get(`/fixture/server-processes?state=${name}`)
    ).status(),
  ).toBe(204);
}

async function enter(page: Page, code: "42" | "43") {
  await page.getByTestId("github-sign-in").click();
  await page.locator(`a[href*="code=${code}"]`).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function pictures(page: Page, name: string, anchor: string) {
  if (process.env.OH_CENSUS_PICTURES !== "1") return;
  const out = join(homedir(), ".local/state/oh-conductor/proto/server-all");
  await mkdir(out, { recursive: true });
  for (const width of name === "account-open" ? [1280] : [1280, 390]) {
    await page.setViewportSize({
      width,
      height:
        name === "accounts" && width === 390 ? 1120 : width === 390 ? 844 : 960,
    });
    for (const theme of name === "account-open"
      ? (["light"] as const)
      : (["light", "dark"] as const)) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.getByTestId(anchor).scrollIntoViewIfNeeded();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(out, `${name}-${width}-${theme}.png`),
      });
    }
  }
}

test("@census compares two busy accounts in one table and keeps named own work separate", async ({
  page,
}) => {
  await state(page, "accounts");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    const base = JSON.parse(
      readFileSync(
        new URL("../../contracts/v1/examples/snapshot.json", import.meta.url),
        "utf8",
      ),
    ).agents[0];
    await route.fulfill({
      response,
      json: {
        ...data,
        agents: [
          ...data.agents,
          ...["Kuvien käsittely", "Mittauskooste"].map((display, i) => ({
            ...base,
            agent_id: `pi:a1a1a1a1-0000-4000-8000-00000000000${i + 1}`,
            workspace_id: data.workspaces[0].workspace_id,
            title: { source: "first_message_fallback", display },
          })),
        ],
      },
    });
  });
  await page.route("**/api/v1/account/resources", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.groups[0].processes[1].stop_target = `${"A".repeat(26)}.${"a".repeat(64)}`;
    await route.fulfill({ response, json: data });
  });
  await page.goto("/server");
  const panel = page.getByTestId("server-process-census");
  const accounts = panel.getByTestId("server-process-account");
  const programs = panel.getByTestId("server-process-program");
  await expect(panel.getByRole("table")).toHaveCount(1);
  await expect(accounts).toHaveCount(3);
  await expect(accounts.first()).toContainText("@bob"); // Largest first, by memory; use the known handle.
  await expect(
    panel.getByRole("columnheader", { name: "Järjestä: Muisti" }),
  ).toHaveAttribute("aria-sort", "descending");
  await expect(programs).toHaveCount(0);
  const expand = accounts.first().getByRole("button");
  await expand.focus();
  await expand.press("Enter");
  await expect(expand).toHaveAttribute("aria-expanded", "true");
  await expect(
    panel.getByRole("rowheader", { name: "bash · 36" }),
  ).toBeVisible();
  await expect(programs).toHaveCount(7);
  await expect(panel.getByRole("button", { name: /Pysäytä/ })).toHaveCount(0);
  await expect(programs.first()).toContainText("node · 40");
  await pictures(page, "account-open", "server-process-census");
  await expand.click();
  await panel.getByRole("button", { name: "Järjestä: Tili" }).click();
  await expect(accounts.first()).toContainText("Alice Example");
  await panel.getByRole("button", { name: "Järjestä: Muisti" }).click();
  await panel.getByRole("searchbox").fill("rustc");
  await expect(accounts).toHaveCount(1);
  await expect(accounts.first()).toContainText("Alice Example");
  await panel.getByRole("searchbox").fill("");
  await panel.getByRole("searchbox").blur();
  await expect(accounts).toHaveCount(3);
  await page.getByTestId("own-work-grouping").selectOption("conversations");
  await expect(page.getByTestId("own-work")).toContainText("Kuvien käsittely");
  await pictures(page, "accounts", "server-process-census");
  await panel.getByRole("button", { name: "Siirry omiin töihin" }).click();
  await expect(page.getByRole("heading", { name: "Omat työt" })).toBeFocused();
  await page
    .getByTestId("own-work-row-3412")
    .getByTestId("own-work-open-process")
    .click();
  await expect(page.getByTestId("own-work-stop")).toBeVisible();
});

// Use a compact synthetic roster so the live polling, missing readings and
// responsive layout are exercised without tying the case to proc fixtures.
async function liveRoster(page: Page) {
  await state(page, "accounts");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.clock.install();
  const key = (n: number) => String(n).padStart(22, "a");
  let first = 410,
    second = 380;
  let revision = 0;
  const labels = [
    "Atlas Demo",
    "Beacon Demo",
    "Cider Demo",
    "Delta Demo",
    "Elm Demo",
    "Fern Demo",
    "Grove Demo",
    null,
    null,
    null,
  ];
  await page.route("**/api/v1/server/processes", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        state: "complete",
        sampled_at: new Date().toISOString(),
        next: null,
        accounts: labels.map((label, i) => {
          const memory =
            [first, second, 2350, 110, 97, 13, 0, 2, 0.4, 76][i] * 1_000_000;
          const disk = i < 6 ? i * 120_000 : null;
          return {
            key: key(i),
            kind: i === 9 ? "service" : i >= 7 ? "unbound" : "account",
            label,
            pss_bytes: i < 7 ? memory : null,
            cpu_bp: i % 4 === 3 ? null : i * 2100,
            disk_bytes_per_second: null,
            work_count: i < 7 ? i : null,
            rows: [
              {
                key: key(100 + ++revision),
                program: i === 9 ? "open-habitat" : "node",
                age_seconds: 10,
                pss_bytes: i < 7 ? memory : null,
                rss_bytes: memory,
                cpu_bp: i % 4 === 3 ? null : i * 2100,
                disk_bytes_per_second: disk,
                work_kind: "unknown",
                work_key: null,
              },
            ],
          };
        }),
      },
    }),
  );
  await page.goto("/server");
  const panel = page.getByTestId("server-process-census");
  const rows = panel.getByTestId("server-process-account");
  await expect(rows).toHaveCount(10);
  return {
    panel,
    rows,
    async update(a: number, b: number) {
      first = a;
      second = b;
      await page.clock.runFor(5500);
      await expect(rows.filter({ hasText: "Beacon Demo" })).toContainText(
        `${b} Mt`,
      );
    },
  };
}

test("@census keeps live rows still under focus, the pointer and an open account", async ({
  page,
}) => {
  const { panel, rows, update } = await liveRoster(page);
  const atlas = rows.getByRole("button", { name: "Atlas Demo" });
  await expect(rows.nth(1)).toContainText("Atlas Demo");
  await update(385, 420); // Crossing by 35 MB does not move a row, even when idle.
  await expect(rows.nth(1)).toContainText("Atlas Demo");
  await atlas.focus();
  const focusedAt = await atlas.boundingBox();
  await update(310, 460);
  await expect(atlas).toBeFocused();
  expect(await atlas.boundingBox()).toEqual(focusedAt);
  await atlas.blur();
  await expect(rows.nth(1)).toContainText("Beacon Demo");

  await atlas.hover();
  await update(640, 470);
  await expect(rows.nth(1)).toContainText("Beacon Demo");
  await page.mouse.move(0, 0);
  await expect(rows.nth(1)).toContainText("Atlas Demo");

  await atlas.press("Enter");
  await expect(atlas).toHaveAttribute("aria-expanded", "true");
  await atlas.blur();
  await update(310, 480);
  await expect(rows.nth(1)).toContainText("Atlas Demo");
  await expect(panel.getByTestId("server-process-program")).toContainText(
    "310 Mt",
  );
  await panel.getByRole("button", { name: "Järjestä: Muisti" }).click();
  await expect(rows.first()).toContainText("Grove Demo");
  await expect(rows.last()).toContainText("Palvelujen ohjelmat");
  await page.reload();
  await expect(rows.nth(1)).toContainText("Beacon Demo");
});

test.describe("touch roster", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 900 } });
  test("@census mobile reads small memory, missing readings and service groups", async ({
    page,
  }) => {
    const { panel, rows, update } = await liveRoster(page);
    await expect(rows.filter({ hasText: "Grove Demo" })).toContainText("0 Mt");
    await expect(rows.filter({ hasText: "Muu tili" }).last()).toContainText(
      "<1 Mt",
    );
    await expect(
      panel.getByRole("rowheader", { name: "Järjestelmäpalvelut" }),
    ).toBeVisible();
    await expect(
      panel.getByText("Se ei tarkoita nollaa.", { exact: false }),
    ).toBeVisible();
    await expect(
      panel.getByText("Linux-tilejä", { exact: false }),
    ).toBeVisible();
    const out = process.env.OH_CENSUS_ROSTER_PICTURES;
    if (out) {
      await mkdir(out, { recursive: true });
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of ["light", "dark"] as const) {
          await page.emulateMedia({ colorScheme: theme });
          await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            theme,
          );
          await panel.evaluate((node) =>
            node.scrollIntoView({ block: "start" }),
          );
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({
            path: join(out, `roster-${width}-${theme}.png`),
            scale: "css",
          });
        }
      }
    }
    const disk = rows.nth(1).locator(".srv-io-cell");
    await disk.tap();
    await update(310, 460);
    await expect(rows.nth(1)).toContainText("Atlas Demo");
    await panel.getByRole("heading").tap();
    await expect(rows.nth(1)).toContainText("Beacon Demo");
  });
});

test("@census off tells the operator how to enable it and keeps own work", async ({
  page,
}) => {
  await state(page, "off");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  const panel = page.getByTestId("server-process-census");
  await expect(panel).toContainText("Muiden töitä ei lueta täällä");
  await expect(panel.getByTestId("server-process-account")).toHaveCount(0);
  await expect(page.getByTestId("own-work")).toBeVisible();
  await pictures(page, "off", "server-process-census");
});

test("@census captures the chosen round for comparison", async ({ page }) => {
  const round = new URL(
    "../../design-system/prototypes/dist/2026-12-28-server-resources-3/offline.html",
    import.meta.url,
  );
  test.skip(
    process.env.OH_CENSUS_PICTURES !== "1" || !existsSync(round),
    "optional local prototype comparison",
  );
  await page.setViewportSize({ width: 1280, height: 960 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto(
    `${round.href}?v=1&open&full&at=other&role=admin#ah-theme=light`,
  );
  await page.waitForFunction(() => "resources" in window);
  await page.evaluate(async () => {
    const prototype = (
      window as unknown as {
        resources: {
          show: (config: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).resources;
    await prototype.show({
      v: 1,
      open: true,
      at: "other",
      admin: true,
      group: "accounts",
      direct: true,
      sort: "memory",
      asc: false,
      live: false,
    });
    await document.fonts.ready;
  });
  await page.screenshot({
    path: join(
      homedir(),
      ".local/state/oh-conductor/proto/server-all/round-reference-1280-light.png",
    ),
  });
});

test("@census captures the three-account example", async ({ page }) => {
  await state(page, "three");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  await expect(page.getByTestId("server-process-account")).toHaveCount(4);
  await pictures(page, "three-accounts", "server-process-census");
});

test("@census an ordinary account sees the disclosure but never reads the table", async ({
  page,
}) => {
  let reads = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/v1/server/processes") reads++;
  });
  await state(page, "accounts");
  await page.goto("/workspaces");
  const notice = page.getByTestId("server-process-disclosure");
  await expect(notice).toContainText("montako työtä on käynnissä");
  await pictures(page, "sign-in-disclosure", "server-process-disclosure");
  await enter(page, "43");
  await page.goto("/settings/account");
  await expect(
    notice.getByRole("heading", { name: "Mitä ylläpitäjä näkee" }),
  ).toBeVisible();
  await expect(notice).toContainText(
    "ei näe otsikoita, komentoja, tiedostoja tai viestejä",
  );
  await pictures(page, "account-disclosure", "server-process-disclosure");
  await page.goto("/server");
  await expect(page.getByTestId("server-resources-page")).toHaveCount(0);
  expect(reads).toBe(0);
  expect((await page.request.get("/api/v1/server/processes")).status()).toBe(
    403,
  );
});

test("@census reader outage does not hide own work or gauges", async ({
  page,
}) => {
  await state(page, "unavailable");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  await expect(page.getByTestId("server-process-census")).toContainText(
    "Muiden ohjelmia ei voida juuri nyt lukea",
  );
  await expect(page.getByTestId("server-process-account")).toHaveCount(0);
  await expect(page.getByTestId("own-work")).toBeVisible();
  await expect(page.getByTestId("server-memory")).toBeVisible();
});

for (const language of ["fi", "en-US"] as const) {
  test(`@census explains the read-only controls in ${language}`, async ({
    page,
  }) => {
    await state(page, "accounts");
    await page.goto("/workspaces");
    await enter(page, "42");
    const session = await (await page.request.get("/auth/session")).json();
    for (const data of [
      { language },
      { experimental: { "explain-mode": true } },
    ]) {
      const saved = await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data,
      });
      expect(saved.ok()).toBe(true);
    }
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/server");
      const tools = page.getByTestId("server-process-tools");
      await expect(tools).toBeVisible();
      await tools.scrollIntoViewIfNeeded();
      await page.keyboard.press("?");
      await tools.hover({ position: { x: 4, y: 4 } });
      const card = page.getByTestId("explain-card");
      await expect(card).toHaveAttribute("data-card", "J33");
      await expect(card).toContainText(
        language === "fi" ? "Muiden töitä voi vain katsoa" : "cannot stop it",
      );
      await expect(card).toBeInViewport({ ratio: 1 });
      if (process.env.OH_CENSUS_PICTURES === "1") {
        const out = join(
          homedir(),
          ".local/state/oh-conductor/proto/server-all",
        );
        await mkdir(out, { recursive: true });
        await card.screenshot({
          path: join(out, `explain-${language}-${width}.png`),
        });
      }
    }
  });
}

test("@census role loss clears visible rows and stops polls", async ({
  page,
}) => {
  let lost = false;
  let requests = 0;
  await state(page, "accounts");
  await page.clock.install();
  await page.route("**/api/v1/server", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), administrator: !lost },
    });
  });
  await page.route("**/api/v1/server/processes", async (route) => {
    requests++;
    if (!lost) await route.continue();
    else
      await route.fulfill({
        status: 403,
        json: { schema_version: 1, error: { code: "admin_required" } },
      });
  });
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  await expect(page.getByTestId("server-process-account")).toHaveCount(3);
  lost = true;
  await page.clock.runFor(6000);
  await expect(page.getByTestId("server-process-account")).toHaveCount(0);
  await expect(page.getByTestId("place-server")).toHaveCount(0);
  const settled = requests;
  await page.clock.runFor(15000);
  expect(requests).toBe(settled);
});
