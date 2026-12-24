import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false, {
  BROWSER_HOST_EDITOR: "1",
  BROWSER_HOST_EDITOR_RULES: "1",
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_LINKS: "1",
});
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const origin = `https://app.oh.localhost:${port}`;
const rules = "/api/v1/server/site-rules";
test.use({
  baseURL: origin,
  ignoreHTTPSErrors: true,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
});

async function login(page: Page, person: "Alice" | "Bob") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link", { name: person, exact: true }).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const { csrf } = await (await page.request.get("/auth/session")).json();
  return { Origin: new URL(page.url()).origin, "X-Agent-Host-CSRF": csrf };
}

for (const width of [1440, 390]) {
  const locale = width === 1440 ? "en-US" : "en-GB";
  const viewport = { width, height: 900 };
  test.describe(`${width}px`, () => {
    test.use({ viewport, locale });

    test("an administrator pauses capabilities without offering unavailable choices to another person", async ({
      page,
      browser,
    }) => {
      test.setTimeout(120_000);
      const admin = await login(page, "Alice");
      const edit = async (id: string, value?: unknown) => {
        const { revision } = await (await page.request.get(rules)).json();
        const reply = await page.request.fetch(rules, {
          method: value === undefined ? "DELETE" : "PUT",
          headers: admin,
          data: { revision, for: "everyone", id, value },
        });
        expect(reply.ok(), `${id}: ${await reply.text()}`).toBe(true);
      };
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers: admin,
            data: { experimental: { "site-rules": true } },
          })
        ).ok(),
      ).toBe(true);
      await page.goto("/settings/rules");
      await expect(page.getByTestId("site-rules-page")).toBeVisible();
      const mail = page.getByTestId("rule-mail");
      await mail.getByTestId("segment-false").focus();
      await page.keyboard.press("Space");
      await mail.getByTestId("rule-save").click();
      await expect(mail.getByTestId("rule-reset")).toBeVisible();

      const context = await browser.newContext({
        baseURL: origin,
        viewport,
        locale,
        ignoreHTTPSErrors: true,
      });
      try {
        const person = await context.newPage();
        const headers = await login(person, "Bob");
        expect((await person.request.get(rules)).status()).toBe(403);
        for (const experiment of ["line-review", "multiplayer"]) {
          const preference = await person.request.put(
            "/api/v1/account/preferences",
            {
              headers,
              data: { experimental: { [experiment]: true } },
            },
          );
          expect(preference.ok(), await preference.text()).toBe(true);
        }

        // The fit between a Microsoft application and a rule is exercised by
        // the native-handler tests. Display the different effective cloud
        // catalog states without performing real OAuth sign-ins here.
        await person.route("**/api/v1/integrations", async (route) => {
          const response = await route.fetch();
          const list = await response.json();
          const cloud = [
            {
              id: "google",
              available: false,
              unavailable_reason: "site_rule",
              cloud_max_level: "read",
              login: "pasted_redirect",
              services: ["drive"],
            },
            {
              id: "dropbox",
              available: false,
              unavailable_reason: "app_credentials_required",
              login: "pasted_redirect",
              services: ["dropbox"],
            },
          ];
          list.providers = [
            ...list.providers.filter(
              (p: { id: string }) => !cloud.some((c) => c.id === p.id),
            ),
            ...cloud,
          ];
          await route.fulfill({ response, json: list });
        });

        for (const [id, value] of Object.entries({
          "ai.providers": [],
          "ai.own_keys": false,
          public_links: 0,
          shared_conversations: "off",
          experiments: [],
          "microsoft.max_level": "off",
          "google.max_level": "read",
          "dropbox.max_level": "app_folder",
          server_browser: "off",
          read_page: false,
          editor: false,
          own_machines: false,
          scheduled_runs: 0,
        })) {
          await edit(id, value);
        }
        await person.goto("/settings/agent-data");
        for (const id of ["apple", "google", "microsoft"]) {
          const tile = person.getByTestId(`integration-tile-${id}`);
          await expect(
            tile.getByTestId("integration-provider-unavailable"),
          ).toBeVisible();
          await expect(
            tile.getByTestId("integration-connect-open"),
          ).toHaveCount(0);
        }
        const dropbox = person.getByTestId("integration-tile-dropbox");
        await expect(
          dropbox.getByTestId("integration-connect-open"),
        ).toBeDisabled();
        await expect(
          dropbox.getByTestId("integration-provider-unavailable"),
        ).not.toContainText(/paused|limited/i);

        await person.goto("/settings/experimental");
        await expect(
          person.getByTestId("experimental-line-review-paused"),
        ).toBeVisible();
        await expect(person.getByTestId("experimental-site-rules")).toHaveCount(
          0,
        );

        await person.goto("/settings/editor");
        await expect(person.getByTestId("editor-settings")).toContainText(
          "administrator has turned off workspace VS Code",
        );
        await expect(
          person
            .getByTestId("editor-choice")
            .getByRole("button", { name: "VS Code" }),
        ).toHaveCount(0);
        await expect(
          person
            .getByTestId("editor-choice")
            .getByRole("button", { name: "CodeMirror 6" }),
        ).toBeVisible();
        await expect(person.getByTestId("browser-rail-row")).toHaveCount(0);
        const refused = await person.request.post("/api/v1/browser/start", {
          headers,
        });
        expect(await refused.json()).toMatchObject({
          error: {
            code: "capability_off",
            message: expect.stringContaining("administrator"),
          },
        });

        await person.goto("/settings/machines");
        await expect(
          person.getByTestId("own-machines-site-paused"),
        ).toBeVisible();
        await expect(person.getByTestId("own-machines-add")).toHaveCount(0);
        await person.goto("/schedules");
        await expect(person.getByTestId("schedules-off")).toContainText(
          "administrator",
        );
        await expect(person.getByTestId("schedules-empty")).toHaveCount(0);

        await person.goto("/workspaces?pi_sign_in");
        await expect(
          person.getByTestId("onboarding-no-ai-choices"),
        ).toContainText("administrator has paused all AI services");
        await expect(person.getByTestId("ai-options")).toHaveCount(0);
        expect(
          await person.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);

        for (const id of [
          "ai.providers",
          "ai.own_keys",
          "experiments",
          "editor",
          "own_machines",
          "scheduled_runs",
        ])
          await edit(id);
        await person.getByTestId("onboarding-retry-ai-offer").click();
        await expect(person.getByTestId("ai-options")).toBeVisible();
        await edit("editor.extensions", "builtin");
        await person.goto("/settings/editor");
        await expect(
          person.getByTestId("editor-builtin-extensions"),
        ).toContainText("next time VS Code starts");
        await edit("editor.extensions");
        await person.reload();
        await expect(
          person
            .getByTestId("editor-choice")
            .getByRole("button", { name: "VS Code" }),
        ).toBeVisible();
        await expect(
          person.getByTestId("editor-builtin-extensions"),
        ).toHaveCount(0);
        await person.goto("/settings/experimental");
        await expect(
          person
            .getByTestId("experimental-line-review-choice")
            .getByTestId("segment-on"),
        ).toHaveAttribute("aria-pressed", "true");
        await person.goto("/schedules");
        await expect(person.getByTestId("schedules-off")).toHaveCount(0);
        await expect(person.getByTestId("schedules-empty")).toBeVisible();
        const { workspaces } = await (
          await person.request.get("/api/v1/snapshot")
        ).json();
        const workspace = workspaces.find(
          (w: { name: string }) => w.name === "ordinary-dir",
        );
        await person.goto(`/workspaces/${workspace.workspace_id}`);
        await expect(
          person.getByTestId("start-multiplayer-unavailable"),
        ).toContainText("administrator");
        await expect(person.getByTestId("start-multiplayer")).toHaveCount(0);
        await edit("shared_conversations");
        await person.reload();
        await expect(person.getByTestId("start-multiplayer")).toBeVisible();
      } finally {
        await context.close();
      }
    });
  });
}
