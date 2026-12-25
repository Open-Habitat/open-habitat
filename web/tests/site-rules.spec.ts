import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(true);
const path = "/api/v1/server/site-rules";
const rules = (page: Page) => page.getByTestId("site-rules-page");
const nav = (page: Page) => page.getByTestId("settings-saannot");

async function login(page: Page, name: "Alice" | "Bob" = "Alice") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function csrfHeaders(page: Page) {
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

async function selectExperiment(page: Page) {
  await page.goto("/settings/experimental");
  const control = page
    .getByTestId("experimental-site-rules-choice")
    .getByTestId("segment-on");
  await control.click();
  await expect(control).toHaveAttribute("aria-pressed", "true");
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", width === 1440 ? "en-US" : "en-GB"]) {
    test.describe(`${locale} · ${width}px`, () => {
      test.use({
        baseURL: labOrigin,
        ignoreHTTPSErrors: true,
        viewport: { width, height: 900 },
        locale,
        reducedMotion: "reduce",
      });
      test("@cloud-ceilings Google and Dropbox offer different limits, preview the pause and restore defaults", async ({
        page,
      }) => {
        await login(page);
        await selectExperiment(page);
        await page.goto("/settings/rules");
        const google = page.getByTestId("rule-google");
        const dropbox = page.getByTestId("rule-dropbox");
        await expect(google.getByTestId("segment-app_folder")).toHaveCount(0);
        await expect(google.getByTestId("segment-full")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(dropbox.getByTestId("segment-app_folder")).toBeVisible();
        await dropbox.getByTestId("segment-read").click();
        await expect(dropbox.getByTestId("rule-preview")).toContainText(
          locale === "fi-FI"
            ? "ilman viimeistä lähetystä"
            : "without a final upload",
        );
        await dropbox.getByTestId("rule-save").click();
        await expect(dropbox.getByTestId("segment-read")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await dropbox.getByTestId("segment-app_folder").click();
        await dropbox.getByTestId("rule-save").click();
        await expect(dropbox.getByTestId("segment-app_folder")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await google.getByTestId("segment-off").click();
        await google.getByTestId("rule-save").click();
        await expect(google.getByTestId("segment-off")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await page.reload();
        await expect(dropbox.getByTestId("segment-app_folder")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await google.getByTestId("rule-reset").click();
        await google.getByTestId("rule-save").click();
        await expect(google.getByTestId("segment-full")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      });

      test("@site-tool-rules browser and page reader can be changed independently", async ({
        page,
      }) => {
        await login(page);
        await selectExperiment(page);
        const headers = await csrfHeaders(page);
        if (width < 800)
          await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/workspaces");
        const running = await page.request.post("/api/v1/browser/start", {
          headers,
        });
        expect((await running.json()).state).toBe("running");
        await page
          .getByRole("button")
          .and(page.getByTestId("browser-rail-row"))
          .click();
        await expect(page.getByTestId("browser-viewer")).toBeAttached();
        if (width < 800) await page.setViewportSize({ width, height: 900 });
        const settings = await page.context().newPage();
        await settings.goto(new URL("/settings/rules", page.url()).href);
        const browser = settings.getByTestId("rule-server-browser");
        const reader = settings.getByTestId("rule-read-page");
        await browser.getByTestId("segment-nosave").click();
        await expect(browser.getByTestId("rule-preview")).toContainText(
          locale === "fi-FI" ? "istunto alkaa tyhjänä" : "session starts clean",
        );
        await browser.getByTestId("rule-cancel").click();
        await reader.getByTestId("segment-false").click();
        await expect(reader.getByTestId("rule-preview")).toContainText(
          locale === "fi-FI"
            ? "ennen sivun hakemista"
            : "before it fetches the page",
        );
        await reader.getByTestId("rule-save").click();
        await expect(reader.getByTestId("segment-false")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        expect(
          (await (await page.request.get("/api/v1/browser")).json()).state,
        ).toBe("running");
        await browser.getByTestId("segment-off").click();
        await browser.getByTestId("rule-save").click();
        await expect(browser.getByTestId("segment-off")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await page.bringToFront();
        await expect(
          page.getByTestId("browser-panel-unavailable"),
        ).toContainText(
          locale === "fi-FI"
            ? "Ylläpitäjä on poistanut"
            : "administrator has turned off",
        );
        await expect(page.getByTestId("browser-viewer")).toHaveCount(0);
        const refused = await page.request.post("/api/v1/browser/start", {
          headers,
        });
        expect(refused.status()).toBe(403);
        // Turning the rule off stops the running browser; wait until that
        // policy pass has reached the host before restoring the rule.
        await expect
          .poll(
            async () => {
              const response = await page.request.get(
                "/fixture/browser?input=1",
              );
              return (await response.json()).running;
            },
            { timeout: 15_000 },
          )
          .toBe(false);
        await browser.getByTestId("rule-reset").click();
        await browser.getByTestId("rule-save").click();
        await expect(browser.getByTestId("segment-full")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(reader.getByTestId("segment-false")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect
          .poll(async () => {
            const response = await page.request.get("/api/v1/browser");
            return (await response.json()).rule;
          })
          .toBeUndefined();
        const start = page.getByTestId("browser-panel-start");
        await expect(start).toBeVisible({ timeout: 15_000 });
        await start.click();
        await expect(page.getByTestId("browser-viewer")).toBeAttached();
        await settings.close();
      });

      test("rules navigation, lock, inline preview, cancel, save and reset", async ({
        page,
      }) => {
        await login(page);
        await page.goto("/settings/server");
        await expect(page.getByTestId("server-section-links")).toBeVisible();
        await expect(nav(page)).toHaveCount(0);
        await selectExperiment(page);
        await page.goto("/settings/users");
        await expect(nav(page)).toBeVisible();
        await nav(page).focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/settings\/rules$/);
        await expect(page.getByTestId("settings-section-saannot")).toHaveText(
          locale === "fi-FI" ? "Säännöt" : "Rules",
        );
        const editor = page.getByTestId("rule-editor");
        const offers = page.getByTestId("rule-files");
        await expect(editor).toContainText("site.json");
        await expect(editor.getByRole("button")).toHaveCount(0);
        await expect(page.getByTestId("rule-schedules")).toBeVisible();
        await expect(page.getByTestId("rule-links")).toBeVisible();
        await expect(
          rules(page).getByRole("heading", { level: 3 }),
        ).toHaveCount(4);
        await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await offers.getByTestId("segment-1073741824").click();
        const preview = offers.getByTestId("rule-preview");
        await expect(preview).toContainText("512 MiB → 1 GiB");
        await preview.getByTestId("rule-cancel").click();
        await expect(preview).toHaveCount(0);
        await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await offers.getByTestId("segment-1073741824").click();
        await preview.getByTestId("rule-save").click();
        await expect(offers.getByTestId("rule-reset")).toBeVisible();
        await page.reload();
        await expect(offers.getByTestId("segment-1073741824")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await offers.getByTestId("rule-reset").click();
        await expect(preview).toContainText(
          locale === "fi-FI"
            ? "Ei tiedetä, kuinka moneen muutos vaikuttaa."
            : "We don't know how many will be affected.",
        );
        await expect(preview).toContainText(
          locale === "fi-FI"
            ? "Raja koskee uusia tiedostotarjouksia."
            : "The limit applies to new file offers.",
        );
        await page.emulateMedia({ colorScheme: "dark" });
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          "dark",
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-testid="site-rules-page"]')
              .analyze()
          ).violations,
        ).toEqual([]);
        await preview.getByTestId("rule-save").click();
        await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        if (width === 390) {
          await page.getByTestId("settings-own-back").click();
          await expect(page).toHaveURL(/\/settings$/);
        } else {
          await page.goBack();
          await expect(page).toHaveURL(/\/settings\/users$/);
          await page.goForward();
          await expect(rules(page)).toBeVisible();
        }
      });

      test("AI services: a paused subscription stays, its next turn is refused, and lifting the rule resumes it", async ({
        page,
      }, info) => {
        // Settings asks the native credential helper on each visit.
        test.setTimeout(120_000);
        await login(page);
        await selectExperiment(page);
        const headers = await csrfHeaders(page);
        const create = async (provider: string, model: string) => {
          const snapshot = await (
            await page.request.get("/api/v1/snapshot")
          ).json();
          return page.request.post("/api/v1/conversations", {
            headers,
            data: {
              workspace_id: snapshot.workspaces[0].workspace_id,
              provider,
              model,
            },
          });
        };
        const made = await create("claude-bridge", "claude-example");
        expect(made.ok()).toBe(true);
        const { agent_id, workspace_id } = await made.json();
        const conversation = `/workspaces/${workspace_id}?conversation=${encodeURIComponent(agent_id)}`;
        await page.goto(conversation);
        await page.getByTestId("message-input").fill("First question");
        await page.getByTestId("send").click();
        await expect(
          page
            .getByTestId("user-content")
            .filter({ hasText: /^First question$/ }),
        ).toBeVisible();
        await page.goto("/settings/rules");
        const routes = page.getByTestId("rule-ai-routes");
        const preview = routes.getByTestId("rule-preview");
        await routes.getByTestId("segment-chosen").click();
        await expect(preview.getByTestId("rule-save")).toBeEnabled();
        for (const id of ["claude-bridge", "anthropic"]) {
          await routes.getByTestId(`rule-route-${id}`).click();
          await expect(routes.getByTestId(`rule-route-${id}`)).toHaveAttribute(
            "aria-pressed",
            "false",
          );
        }
        await expect(preview.getByTestId("rule-save")).toBeEnabled();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-testid="site-rules-page"]')
              .analyze()
          ).violations,
        ).toEqual([]);
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("rules-ai.png") });
        await preview.getByTestId("rule-save").click();
        await expect(page.getByTestId("site-rules-notice")).toBeVisible();

        await page.goto(conversation);
        const field = page.getByTestId("message-input");
        await field.fill("Second question");
        await page.getByTestId("send").click();
        // The alternative is the host's data, not wording.
        await expect(page.locator("#main")).toContainText(
          "openai-codex/gpt-6-luna",
        );
        await expect(field).toHaveValue("Second question");
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("refused.png") });
        expect((await create("claude-bridge", "claude-example")).status()).toBe(
          409,
        );
        expect((await create("openai-codex", "gpt-6-luna")).ok()).toBe(true);

        await page.goto("/settings/rules");
        await routes.getByTestId("rule-reset").click();
        await routes.getByTestId("rule-save").click();
        await expect(routes.getByTestId("segment-all")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        expect((await create("claude-bridge", "claude-example")).ok()).toBe(
          true,
        );
      });

      test("personal API keys off keeps the saved key, marked as paused and removable", async ({
        page,
      }, info) => {
        // Settings asks the native credential helper on each visit.
        test.setTimeout(120_000);
        await login(page);
        await selectExperiment(page);
        const headers = await csrfHeaders(page);
        expect(
          (
            await page.request.post("/api/v1/pi/credentials", {
              headers,
              data: { provider: "openai", key: `sk-${"o".repeat(40)}` },
            })
          ).ok(),
        ).toBe(true);
        await page.goto("/settings/rules");
        const keys = page.getByTestId("rule-own-keys");
        await keys.getByTestId("segment-false").click();
        await keys.getByTestId("rule-save").click();
        await expect(keys.getByTestId("rule-reset")).toBeVisible();
        await page.goto("/settings/ai");
        const row = page.getByTestId("api-key-row-openai");
        await expect(row).toBeVisible({ timeout: 30_000 });
        await expect(row.getByTestId("api-key-desc")).toHaveAttribute(
          "data-paused",
          "own_key",
        );
        await expect(row.getByTestId("api-key-add")).toHaveCount(0);
        await expect(row.getByTestId("api-key-remove-open")).toBeEnabled();
        await expect(page.getByTestId("ai-quick-anthropic")).toHaveCount(0);
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("ai-paused.png") });
        await page.goto("/settings/rules");
        await keys.getByTestId("rule-reset").click();
        await keys.getByTestId("rule-save").click();
        await expect(keys.getByTestId("rule-reset")).toHaveCount(0);
        await page.goto("/settings/ai");
        await expect(row).toBeVisible({ timeout: 30_000 });
        await expect(row.locator("[data-paused]")).toHaveCount(0);
      });

      test("mail accounts off pauses a connected account, offers no new one and restores it", async ({
        page,
      }, info) => {
        // Settings asks the native credential helper on each visit.
        test.setTimeout(120_000);
        await login(page);
        await selectExperiment(page);
        const headers = await csrfHeaders(page);
        expect(
          (
            await page.request.post("/api/v1/integrations/accounts", {
              headers,
              data: {
                action: "connect",
                provider: "imap",
                address: "person@example.test",
                server: "imap.example.test",
                port: 993,
                security: "tls",
                username: "person@example.test",
                password: "synthetic-password",
              },
            })
          ).ok(),
        ).toBe(true);
        const mail = page.getByTestId("rule-mail");
        const account = page.getByTestId("integration-account-imap");
        await page.goto("/settings/rules");
        await mail.getByTestId("segment-false").click();
        await mail.getByTestId("rule-save").click();
        await expect(mail.getByTestId("rule-reset")).toBeVisible();
        await page.goto("/settings/agent-data");
        await expect(account.locator('[data-state="paused"]')).toBeVisible();
        await expect(
          account.getByTestId("integration-account-unavailable"),
        ).toBeVisible();
        await expect(
          account.getByTestId("integration-remove-open"),
        ).toBeEnabled();
        await expect(
          page
            .getByTestId("integration-tile-apple")
            .getByTestId("integration-connect-open"),
        ).toHaveCount(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("mail-paused.png") });
        await page.goto("/settings/rules");
        await mail.getByTestId("rule-reset").click();
        await mail.getByTestId("rule-save").click();
        await expect(mail.getByTestId("rule-reset")).toHaveCount(0);
        await page.goto("/settings/agent-data");
        await expect(account.locator('[data-state="ok"]')).toBeVisible();
      });

      test("own machines show the remote grant warning and allow cleanup while paused", async ({
        page,
        browser,
      }, info) => {
        await login(page);
        await selectExperiment(page);
        const context = await browser.newContext({
          baseURL: labOrigin,
          ignoreHTTPSErrors: true,
          viewport: { width, height: 900 },
          locale,
        });
        const bob = await context.newPage();
        try {
          await login(bob, "Bob");
          const headers = await csrfHeaders(bob);
          const action = (data: object) =>
            bob.request.post("/api/v1/own-machines", { headers, data });
          expect((await action({ action: "connect" })).ok()).toBe(true);
          for (const command of [
            "do=approve",
            "do=machine&address=100.88.14.53&mode=ok",
          ]) {
            expect(
              (
                await bob.request.get(
                  `/fixture/own-machines?user=bob&${command}`,
                )
              ).status(),
            ).toBe(204);
          }
          const target = { peer: "alice-macbook", user: "demo" };
          expect(
            (await action({ action: "grant", ...target, days: 0 })).ok(),
          ).toBe(true);
          const { check } = await (
            await action({ action: "check", ...target })
          ).json();
          expect(check.result).toBe("ok");
          const saved = await action({
            action: "save",
            ...target,
            expires: "",
            host_key: check.host_key,
          });
          expect(saved.ok()).toBe(true);
          await bob.goto("/settings/machines");
          const machine = bob.getByTestId("own-machine");
          await expect(machine).toBeVisible();
          await expect(bob.getByTestId("own-machines-add")).toBeVisible();
          await page.goto("/settings/rules");
          const rule = page.getByTestId("rule-own-machines");
          await rule.getByTestId("segment-false").click();
          await expect(rule.getByTestId("rule-preview")).toContainText(
            locale === "fi-FI"
              ? "SSH-avainrivi ei poistu"
              : "SSH key entry on each remote machine is not removed",
          );
          await rule.getByTestId("rule-save").click();
          await expect(rule.getByTestId("rule-reset")).toBeVisible();
          const refused = await action({ action: "connect" });
          expect(refused.status()).toBe(409);
          expect((await refused.json()).error.code).toBe("capability_off");
          await bob.reload();
          await expect(
            bob.getByTestId("own-machines-site-paused"),
          ).toBeVisible();
          await expect(bob.getByTestId("own-machines-add")).toHaveCount(0);
          await expect(machine).toHaveAttribute("data-state", "site_paused");
          await expect(
            machine.getByTestId("own-machine-cut").locator("code"),
          ).toContainText("authorized_keys");
          if (process.env.OH_VISUAL_CAPTURE === "1")
            await bob.screenshot({
              path: info.outputPath("machine-paused.png"),
            });
          await machine.getByTestId("own-machine-remove").click();
          await bob.getByTestId("own-machine-remove-yes").click();
          await expect(machine).toHaveCount(0);
          await expect(
            bob.getByTestId("own-machine-removed").locator("code"),
          ).toContainText("authorized_keys");
          await rule.getByTestId("rule-reset").click();
          await rule.getByTestId("rule-save").click();
          await expect(rule.getByTestId("rule-reset")).toHaveCount(0);
          await bob.reload();
          await expect(bob.getByTestId("own-machines-add")).toBeVisible();
          await expect(machine).toHaveCount(0);
        } finally {
          await context.close();
        }
      });

      test("Microsoft shows the full ladder, previews a pause and restores Full", async ({
        page,
      }) => {
        await login(page);
        await selectExperiment(page);
        await page.goto("/settings/rules");
        const row = page.getByTestId("rule-microsoft");
        for (const level of ["full", "nosend", "drafts", "read", "off"]) {
          await expect(row.getByTestId(`segment-${level}`)).toBeVisible();
        }
        await expect(row.getByTestId("segment-full")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await row.getByTestId("segment-read").click();
        const preview = row.getByTestId("rule-preview");
        await expect(preview).toContainText(
          locale === "fi-FI"
            ? "ilman viimeistä lähetystä"
            : "without a final upload",
        );
        await expect(preview).toContainText(
          locale === "fi-FI" ? "Ei tiedetä" : "We don't know how many",
        );
        await preview.getByTestId("rule-save").click();
        await expect(row.getByTestId("segment-read")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await row.getByTestId("segment-off").click();
        await preview.getByTestId("rule-save").click();
        await expect(row.getByTestId("segment-off")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await row.getByTestId("rule-reset").click();
        await preview.getByTestId("rule-save").click();
        await expect(row.getByTestId("rule-reset")).toHaveCount(0);
        await expect(row.getByTestId("segment-full")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
      });

      test("Explain describes the rules route and holds back Save", async ({
        page,
      }, info) => {
        await login(page);
        await selectExperiment(page);
        await page.getByTestId("settings-close").click();
        const menu = page.getByTestId("account-menu-trigger");
        const openMenu = async () => {
          if (width === 390 && !(await menu.isVisible()))
            await page.locator("#main").getByTestId("navigation-open").click();
          await menu.click();
        };
        await openMenu();
        await page.getByTestId("menu-explain").click();
        await expect(page.getByTestId("explain-bar")).toBeVisible();
        await openMenu();
        await page.getByTestId("menu-administration").click();
        await nav(page).hover();
        await expect(page.getByTestId("explain-card")).toHaveAttribute(
          "data-card",
          "RU01",
        );
        await nav(page).click();
        const offers = page.getByTestId("rule-files");
        await offers.getByTestId("segment-1073741824").click();
        const save = offers.getByTestId("rule-save");
        await expect(save).toBeEnabled();
        await save.hover();
        await expect(page.getByTestId("explain-card")).toHaveAttribute(
          "data-card",
          "RU04",
        );
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("rules-explain.png") });
        await save.press("Enter");
        await expect(save).toBeVisible();
        const state = await (await page.request.get(path)).json();
        expect(
          state.rows.find(
            (row: { id: string }) => row.id === "file_offers.max_bytes",
          ).value,
        ).toBe(536870912);
        await page.getByTestId("explain-stop").click();
        await save.click();
        await expect(offers.getByTestId("rule-reset")).toBeVisible();
      });
    });
  }
}

test.describe("rules conflicts and access", () => {
  test.use({
    baseURL: labOrigin,
    ignoreHTTPSErrors: true,
    locale: "en-US",
    reducedMotion: "reduce",
  });
  test("@cloud-ceilings a paused Dropbox account shows its separate-root choice without a final upload", async ({
    page,
  }) => {
    await login(page);
    // The catalog's rule enforcement is exercised separately against the
    // native entry. This projection keeps the browser from needing OAuth.
    await page.route("**/api/v1/integrations", (route) =>
      route.fulfill({
        json: {
          schema_version: 1,
          providers: [
            {
              id: "dropbox",
              available: true,
              login: "pasted_redirect",
              services: ["dropbox"],
              cloud_max_level: "app_folder",
              levels: [
                { id: "full", available: false, reason: "site_rule" },
                { id: "app_folder", available: true },
                { id: "read", available: false, reason: "site_rule" },
              ],
            },
          ],
          accounts: [
            {
              provider: "dropbox",
              address: "dbid:Synthetic_Account",
              email: "folder@example.test",
              level: "full",
              checked_at: "2026-12-01T10:00:00Z",
              services: [
                {
                  id: "dropbox",
                  access: "full",
                  state: "paused",
                  failure: "cloud_site_rule",
                  directory: "~/cloud/dropbox/dbid:Synthetic_Account",
                },
              ],
            },
          ],
          skill: "none",
        },
      }),
    );
    await page.goto("/settings/agent-data");
    const card = page.getByTestId("integration-account-dropbox");
    await expect(card.getByTestId("integration-cloud-paused")).toContainText(
      "App folder only",
    );
    await expect(card.getByTestId("integration-remove-open")).toBeVisible();
    await expect(card.getByTestId("integration-reauth")).toHaveCount(0);
    await card.getByTestId("integration-change-level").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByTestId("integration-level-read")).toHaveCount(0);
    await expect(dialog.getByTestId("integration-level-full")).toHaveCount(0);
    await expect(dialog.getByTestId("integration-level-limit")).toContainText(
      "The administrator has limited access",
    );
    await expect(dialog).toContainText(
      "will not upload local changes before switching",
    );
    await expect(dialog).toContainText("synchronizes into its own folder");
    await expect(dialog).toContainText(
      "stays in place, but it no longer synchronizes",
    );
    await expect(dialog.getByTestId("integration-continue")).toBeEnabled();
  });

  test("a competing change discards stale confirmation and reloads the applied value", async ({
    page,
  }) => {
    await login(page);
    await selectExperiment(page);
    await page.goto("/settings/rules");
    const offers = page.getByTestId("rule-files");
    await offers.getByTestId("segment-1073741824").click();
    const save = offers.getByTestId("rule-save");
    await expect(save).toBeEnabled();
    const state = await (await page.request.get(path)).json();
    const headers = await csrfHeaders(page);
    expect(
      (
        await page.request.put(path, {
          headers,
          data: {
            revision: state.revision,
            for: "everyone",
            id: "file_offers.max_bytes",
            value: 2147483648,
          },
        })
      ).ok(),
    ).toBe(true);
    await save.click();
    await expect(page.getByTestId("site-rules-notice")).toContainText(
      "The rules changed.",
    );
    await expect(offers.getByTestId("segment-2147483648")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(save).toHaveCount(0);
    await offers.getByTestId("rule-reset").click();
    await offers.getByTestId("rule-save").click();
    await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  test("a transient rules read failure offers a retry without showing editable defaults", async ({
    page,
  }) => {
    await login(page);
    await selectExperiment(page);
    await page.route(`**${path}`, (route) => route.fulfill({ status: 503 }), {
      times: 1,
    });
    await page.goto("/settings/rules");
    await expect(rules(page).getByRole("alert")).toContainText(
      "Couldn't read the rules.",
    );
    await expect(page.getByTestId("rule-files")).toHaveCount(0);
    await page.getByTestId("rules-reload").click();
    await expect(page.getByTestId("rule-files")).toBeVisible();
  });

  test("a non-administrator has no rules experiment, page or API", async ({
    page,
  }) => {
    await login(page, "Bob");
    await page.goto("/settings/experimental");
    await expect(page.getByTestId("experimental-features")).toBeVisible();
    await expect(page.getByTestId("experimental-site-rules")).toHaveCount(0);
    await page.goto("/settings/rules");
    await expect(page).toHaveURL(/\/settings$/);
    await expect(rules(page)).toHaveCount(0);
    expect((await page.request.get(path)).status()).toBe(403);
  });
});
