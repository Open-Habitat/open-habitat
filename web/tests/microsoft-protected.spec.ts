import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// The gateway's routes, session and callback are real; the companion and
// Microsoft are the host's fixture. OH_CAPTURE_DIR keeps pictures of the
// states for a person to look at.
const captures = process.env.OH_CAPTURE_DIR;
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
  ...(captures ? { deviceScaleFactor: 2 } : {}),
});
const id = (page: Page, name = "") =>
  page.getByTestId(`microsoft-protected${name}`);
const world = async (page: Page, set: string, value = "") =>
  expect(
    (
      await page.request.get("/fixture/microsoft-protected", {
        params: { set, value },
      })
    ).status(),
  ).toBe(204);

async function open(page: Page, on = true) {
  // Microsoft's page: the person is sent there and comes straight back.
  await page.route("https://login.microsoftonline.com/**", async (route) => {
    const sent = new URL(route.request().url()).searchParams;
    const back = new URL(sent.get("redirect_uri") ?? "");
    back.search = new URLSearchParams({
      code: "synthetic-code",
      state: sent.get("state") ?? "",
      session_state: "synthetic",
    }).toString();
    await route.fulfill({
      status: 302,
      headers: { location: back.toString() },
    });
  });
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  if (on) await experiment(page, true);
  await page.goto("/settings/agent-data");
}

async function experiment(page: Page, on: boolean) {
  const session = await (await page.request.get("/auth/session")).json();
  const reply = await page.request.put("/api/v1/account/preferences", {
    headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf },
    data: { experimental: { "microsoft-protected": on } },
  });
  expect(reply.ok()).toBe(true);
}

async function connect(page: Page) {
  await id(page, "-connect").click();
  await id(page, "-continue").click();
  await expect(id(page, "-card")).toBeVisible();
}

test("off by default: no section and nothing asked of the companion", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/account/microsoft/")) asked.push(r.url());
  });
  await open(page, false);
  await expect(page.getByTestId("integration-tile-google")).toBeVisible();
  await expect(id(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("site ceiling pauses a protected login without removing it", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  const path = "/api/v1/server/site-rules";
  const session = await (await page.request.get("/auth/session")).json();
  const set = async (value: "off" | "read") => {
    const state = await (await page.request.get(path)).json();
    const change = await page.request.put(path, {
      headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf },
      data: {
        revision: state.revision,
        for: "everyone",
        id: "microsoft.max_level",
        value,
      },
    });
    expect(change.ok()).toBe(true);
    await id(page, "-refresh").click();
  };
  await set("off");
  await expect(id(page, "-limit")).toBeVisible();
  await expect(id(page, "-card")).toHaveAttribute("data-state", "paused");
  await expect(id(page, "-agent")).toHaveCount(0);
  await expect(id(page, "-disconnect")).toBeEnabled();
  await set("read");
  await expect(id(page, "-card")).toHaveAttribute("data-state", "ready");
  await expect(id(page, "-agent")).toBeEnabled();
});

for (const locale of ["fi-FI", "en-US"] as const)
  for (const width of [1280, 390])
    test.describe(`${locale} at ${width}px`, () => {
      test.use({ locale, viewport: { width, height: 900 } });

      async function look(page: Page, name: string, whole = false) {
        const box = whole ? page.locator(".ah-dialog") : id(page);
        await expect(box).toBeVisible();
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <=
              document.documentElement.clientWidth,
          ),
          `${name} fits the width`,
        ).toBe(true);
        const a11y = await new AxeBuilder({ page })
          .include(whole ? ".ah-dialog" : '[data-testid="microsoft-protected"]')
          .analyze();
        expect(a11y.violations, name).toEqual([]);
        if (!captures) return;
        const dir = `${captures}/${locale}-${width}`;
        mkdirSync(dir, { recursive: true });
        if (whole) await page.screenshot({ path: `${dir}/${name}.png` });
        else await box.screenshot({ path: `${dir}/${name}.png` });
      }

      test("connect, allow, take away and disconnect", async ({ page }) => {
        await open(page);
        await expect(id(page, "-connect")).toBeVisible();
        await look(page, "01-not-connected");
        await id(page, "-connect").click();
        await look(page, "02-connect", true);
        await id(page, "-continue").click();
        // Back from Microsoft, on the section and without its query.
        await expect(id(page, "-connected")).toBeVisible();
        expect(new URL(page.url()).search).toBe("");
        expect(new URL(page.url()).hash).toBe("#protected-microsoft");
        await expect(id(page)).toBeFocused();
        await expect(id(page, "-service-files")).toHaveAttribute(
          "data-mark",
          "blocked",
        );
        await look(page, "03-connected");
        await id(page, "-choose").click();
        await look(page, "04-window-blocked", true);
        const box = id(page, "-allow-read").getByRole("checkbox");
        await expect(box).not.toBeChecked();
        // Only what is enforced today is offered.
        await expect(
          page.locator('[data-testid^="microsoft-protected-switch-"]'),
        ).toHaveCount(5);
        await id(page, "-allow-read").click();
        await expect(box).toBeChecked();
        await expect(id(page, "-switch-files_read")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await look(page, "05-window-allowed", true);
        await id(page, "-done").click();
        await expect(id(page, "-agent")).toContainText("4/5");
        await id(page, "-service-files").click();
        await look(page, "06-allowed");
        await page.reload();
        await expect(id(page, "-service-files")).toHaveAttribute(
          "data-mark",
          "allowed",
        );
        await id(page, "-agent").click();
        // The example this was made for: read files, write a draft.
        await id(page, "-switch-mail_drafts").click();
        await expect(id(page, "-switch-mail_drafts")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await look(page, "08-window-all", true);
        // Names off takes contents along, mail off its drafts.
        await id(page, "-switch-files_read").click();
        await expect(id(page, "-switch-files_content")).toHaveAttribute(
          "aria-pressed",
          "false",
        );
        await expect(box).not.toBeChecked();
        await id(page, "-switch-mail_read").click();
        await expect(id(page, "-switch-mail_drafts")).toHaveAttribute(
          "aria-pressed",
          "false",
        );
        await id(page, "-switch-calendar_read").click();
        await expect(id(page, "-switch-calendar_read")).toHaveAttribute(
          "aria-pressed",
          "false",
        );
        await id(page, "-done").click();
        await expect(id(page, "-agent")).toContainText("0/5");
        await id(page, "-disconnect").click();
        await look(page, "07-disconnect", true);
        await id(page, "-disconnect-confirm").click();
        await expect(id(page, "-card")).toHaveCount(0);
        await expect(id(page, "-connect")).toBeVisible();
      });

      test("Explain identifies calendar reading without turning it on", async ({
        page,
      }) => {
        const explainWidth = width === 390 ? width : 1440;
        await page.setViewportSize({ width: explainWidth, height: 900 });
        await open(page);
        await connect(page);
        const session = await (await page.request.get("/auth/session")).json();
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: {
                Origin: hostOrigin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data: { experimental: { "explain-mode": true } },
            })
          ).ok(),
        ).toBe(true);
        await page.reload();
        if (width === 390) await page.getByTestId("navigation-open").click();
        await page.getByTestId("account-menu-trigger").click();
        await page.getByTestId("menu-explain").click();
        await expect(page.getByTestId("explain-bar")).toBeVisible();
        if (width === 390)
          await page
            .getByTestId("close-navigation")
            .filter({ visible: true })
            .click();
        await id(page, "-choose").click();
        const calendar = id(page, "-switch-calendar_read");
        await calendar.hover();
        const card = page.getByTestId("explain-card");
        await expect(card).toHaveAttribute("data-card", "MS14");
        await expect(card).toContainText(
          /yksityiset tapahtumat|private events/,
        );
        const requests: string[] = [];
        page.on("request", (r) => {
          if (r.url().endsWith("/account/microsoft/allow"))
            requests.push(r.url());
        });
        await calendar.click();
        await expect(card).toHaveAttribute("data-card", "MS14");
        await expect(calendar).toHaveAttribute("aria-pressed", "false");
        expect(requests).toEqual([]);
        if (captures) {
          const dir = `${captures}/${locale}-${explainWidth}`;
          mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: `${dir}/calendar-explain.png` });
        }
      });

      test("each trouble says one thing to do", async ({ page }) => {
        await world(page, "apps", "none");
        await open(page);
        await expect(id(page, "-no-application")).toBeVisible();
        await expect(id(page, "-connect")).toHaveCount(0);
        await expect(id(page, "-unchanged")).toHaveCount(0);
        await id(page, "-check").click();
        await expect(id(page, "-unchanged")).toBeVisible();
        await look(page, "10-no-application");
        await world(page, "apps", "one");
        await id(page, "-check").click();
        await connect(page);
        for (const [name, state, action] of [
          ["11-sign-in-again", "sign_in_required", "-sign-in-again"],
          ["12-unsaved", "blocked", "-choose-again"],
        ]) {
          await world(page, "state", state);
          await id(page, "-refresh").click();
          await expect(id(page, "-problem").getByRole("button")).toHaveCount(1);
          await expect(id(page, action)).toBeVisible();
          // What changed shows by itself; the same state again is said.
          await expect(id(page, "-unchanged")).toHaveCount(0);
          await id(page, "-refresh").click();
          await expect(
            id(page, "-card").getByTestId("microsoft-protected-unchanged"),
          ).toBeVisible();
          await look(page, name);
        }
        await world(page, "state", "ready");
        for (const [name, apps, action] of [
          ["13-withdrawn", "none", "-disconnect"],
          ["14-application-replaced", "replaced", "-sign-in-again"],
        ]) {
          await world(page, "apps", apps);
          await id(page, "-refresh").click();
          await expect(id(page, "-problem").getByRole("button")).toHaveCount(1);
          await expect(id(page, action)).toHaveCount(1);
          await look(page, name);
        }
        await world(page, "apps", "one");
        await world(page, "state", "unreadable");
        await id(page, "-refresh").click();
        await expect(id(page, "-disconnect")).toHaveCount(1);
        await expect(id(page, "-agent")).toHaveCount(0);
        await look(page, "15-unreadable");
      });

      test("an unfinished sign-in is named once and can be tried again", async ({
        page,
      }) => {
        await open(page);
        await world(page, "reason", "account_mismatch");
        await id(page, "-connect").click();
        await id(page, "-continue").click();
        await expect(id(page, "-sign-in")).toHaveAttribute(
          "data-outcome",
          "account_mismatch",
        );
        await expect(id(page, "-connect")).toHaveCount(0);
        await look(page, "20-sign-in-failed");
        await id(page, "-sign-in-retry").click();
        await id(page, "-continue").click();
        await expect(id(page, "-card")).toBeVisible();
        await expect(id(page, "-sign-in")).toHaveCount(0);
      });
    });

test("a choice the host did not confirm is never shown as made", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  await id(page, "-choose").click();
  const box = id(page, "-allow-read").getByRole("checkbox");
  for (const fail of ["stale-allow", "allow"]) {
    await world(page, "fail", fail);
    await id(page, "-allow-read").click();
    await expect(id(page, "-window-error")).toBeVisible();
    await expect(box).not.toBeChecked();
  }
  await world(page, "fail");
  await id(page, "-allow-read").click();
  await expect(box).toBeChecked();
  await expect(id(page, "-window-error")).toHaveCount(0);
});

test("a change whose fate cannot be read leaves no choice on the page", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  await id(page, "-choose").click();
  await page.route("**/account/microsoft/status", (route) => route.abort());
  await world(page, "fail", "stale-allow");
  await id(page, "-allow-read").click();
  await expect(id(page, "-unread")).toBeVisible();
  await expect(id(page, "-window")).toHaveCount(0);
  await expect(id(page, "-card")).toHaveCount(0);
  await page.unroute("**/account/microsoft/status");
  await id(page, "-retry").click();
  await expect(id(page, "-agent")).toContainText("0/5");
});

test("allowing nothing can be saved after a choice was not stored", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  await world(page, "state", "blocked");
  await id(page, "-refresh").click();
  await id(page, "-choose-again").click();
  const sent = page.waitForRequest((r) =>
    r.url().endsWith("/account/microsoft/allow"),
  );
  await id(page, "-done").click();
  expect((await sent).postDataJSON().allowed).toEqual([]);
  await expect(id(page, "-problem")).toHaveCount(0);
  await id(page, "-done").click();
  await expect(id(page, "-window")).toHaveCount(0);
});

test("what came with a later version is off and marked new until chosen", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  await world(page, "upgraded");
  await id(page, "-refresh").click();
  await expect(id(page, "-agent")).toContainText("1/5");
  await id(page, "-agent").click();
  const fresh = page.locator('[data-testid^="microsoft-protected-new-"]');
  await expect(fresh).toHaveCount(4);
  await expect(id(page, "-new-calendar_read")).toBeVisible();
  await expect(id(page, "-switch-calendar_read")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(id(page, "-new-files_read")).toHaveCount(0);
  if (captures) await page.screenshot({ path: `${captures}/new.png` });
  await id(page, "-switch-files_content").click();
  await expect(fresh).toHaveCount(0);
  await expect(id(page, "-switch-mail_read")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("a permission Microsoft did not grant cannot be allowed", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  await world(page, "ungranted");
  await id(page, "-refresh").click();
  await id(page, "-agent").click();
  await expect(id(page, "-switch-mail_read")).toBeDisabled();
  await expect(id(page, "-switch-mail_drafts")).toBeDisabled();
  await expect(id(page, "-allow-change")).toHaveCount(0);
  // Everything that was granted can still be allowed at once.
  const sent = page.waitForRequest((r) =>
    r.url().endsWith("/account/microsoft/allow"),
  );
  await id(page, "-allow-read").click();
  expect((await sent).postDataJSON().allowed).toEqual([
    "files_read",
    "files_content",
  ]);
  await expect(id(page, "-allow-read").getByRole("checkbox")).toBeChecked();
  if (captures) await page.screenshot({ path: `${captures}/ungranted.png` });
  // After the administrator adds it, a new sign-in brings it.
  await id(page, "-sign-in-grant").click();
  await expect(id(page, "-card")).toBeVisible();
  await id(page, "-agent").click();
  await expect(id(page, "-switch-mail_read")).toBeEnabled();
});

test("missing calendar consent leaves file and mail access on", async ({
  page,
}) => {
  await open(page);
  await connect(page);
  await world(page, "calendar-ungranted");
  await id(page, "-refresh").click();
  await expect(id(page, "-service-calendar")).toHaveAttribute(
    "data-mark",
    "notGranted",
  );
  await expect(id(page, "-service-files")).toHaveAttribute(
    "data-mark",
    "allowed",
  );
  await expect(id(page, "-service-mail")).toHaveAttribute(
    "data-mark",
    "allowed",
  );
  await id(page, "-agent").click();
  await expect(id(page, "-switch-calendar_read")).toBeDisabled();
  await expect(id(page, "-ungranted")).toContainText(
    /kalenterin lukuoikeutta|calendar read access/,
  );
});

test("with several organisations the person picks one", async ({ page }) => {
  await world(page, "apps", "two");
  await open(page);
  await id(page, "-connect").click();
  const sent = page.waitForRequest((r) =>
    r.url().endsWith("/account/microsoft/connect"),
  );
  await page.getByRole("radio").nth(1).click({ force: true });
  await id(page, "-continue").click();
  expect((await sent).postDataJSON()).toEqual({
    tenant_id: "11111111-2222-4333-8444-666666666666",
  });
  await expect(id(page, "-card")).toContainText("Example Partners");
  // The other one can still be added; after that there is none left to add.
  await id(page, "-connect").click();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await id(page, "-continue").click();
  await expect(id(page, "-card")).toHaveCount(2);
  await expect(id(page, "-connect")).toHaveCount(0);
});

for (const width of [1280, 390])
  test(`a blocked call in the conversation leads to the setting at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.request.get("/fixture/history?mode=tool-outcomes");
    await open(page);
    await page.goto("/agents/pi:11111111-1111-4111-8111-111111111111");
    const turn = page.getByTestId("agent-turn");
    const stage = turn.getByTestId("history-stage-toggle");
    await expect(stage).toBeVisible();
    if ((await stage.getAttribute("aria-expanded")) === "false")
      await stage.click();
    const row = turn.locator('[data-service-status="blocked"]');
    await expect(row).toHaveCount(1);
    await expect(turn.getByTestId("tool-outcome-settings")).toHaveCount(3);
    if (captures) {
      mkdirSync(captures, { recursive: true });
      await row.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${captures}/conversation-${width}.png` });
    }
    await row.getByTestId("tool-outcome-settings").click();
    await expect(id(page)).toBeFocused();
  });
