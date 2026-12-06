import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

for (const provider of ["atlassian", "trello"] as const) {
  for (const language of ["fi", "en-US"]) {
    for (const width of [390, 1440]) {
      test(`${provider}: access first, administrator help on refusal (${language}, ${width}px)`, async ({
        page,
        context,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await context.route("https://auth.atlassian.com/**", (route) =>
          route.fulfill({ body: "Synthetic consent" }),
        );
        await page.goto("/settings");
        await page.getByTestId("github-sign-in").click();
        await page
          .getByRole("link")
          .and(page.locator('a[href*="code=42"]'))
          .click();
        await page.goto("/settings/agent-data");
        const session = await (await page.request.get("/auth/session")).json();
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: {
                Origin: new URL(page.url()).origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data: { language },
            })
          ).ok(),
        ).toBe(true);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await page
          .getByTestId(`integration-tile-${provider}`)
          .getByTestId("integration-connect-open")
          .click();
        const dialog = page.getByRole("dialog");
        const help = dialog.getByTestId(`${provider}-approval-help`);
        const request = dialog.getByTestId(`${provider}-approval-text`);
        const guidance = dialog.getByTestId("integration-redirect-expected");
        const input = dialog.getByTestId("integration-redirect-input");
        const read = dialog.getByTestId("integration-level-read");
        const write = dialog.getByTestId("integration-level-full");
        const finnish = language === "fi";
        await expect(read.getByRole("radio")).toBeChecked();
        await expect(read).toContainText(
          finnish ? /laajempaa lupaa|myöntää enemmän/ : /broader|grant more/i,
        );
        await expect(write).toContainText(
          provider === "atlassian" ? "Confluence" : "Planner",
        );
        await write.click();
        await expect(write.getByRole("radio")).toBeChecked();
        if (provider === "trello") {
          await expect(dialog.getByTestId("trello-workspaces")).toContainText(
            finnish ? "oman Trello-yhteyden" : "separate Trello connection",
          );
        }
        await expect(help).toHaveCount(0);
        await expect(guidance).toHaveCount(0);
        await expect(input).toHaveCount(0);
        await dialog.getByTestId("integration-continue").click();
        await expect(help).toHaveText(
          finnish
            ? "Tarvitsetko ylläpitäjän hyväksynnän?"
            : "Need administrator approval?",
        );
        await expect(request).toHaveCount(0);
        await expect(guidance).toContainText("http://127.0.0.1:45678/callback");
        const popup = page.waitForEvent("popup");
        await dialog.getByTestId("integration-provider-link").click();
        const consent = await popup;
        await expect(consent.getByText("Synthetic consent")).toBeVisible();
        await consent.close();
        await expect(help).toBeVisible();
        await expect(input).toBeVisible();
        await input.fill(
          "http://127.0.0.1:45678/callback?error=access_denied&state=fixture-state",
        );
        await dialog.getByTestId("integration-connect").click();
        await expect(dialog.getByRole("alert")).toContainText(
          finnish ? "kirjautuminen evättiin" : "sign-in was refused",
        );
        await expect(help).toBeVisible();
        await expect(request).toHaveCount(0);
        await help.press("Enter");
        await expect(request).toContainText(
          provider === "atlassian" ? "Confluence" : "mcp.trello.com",
        );
        await expect(dialog).toContainText(
          finnish ? "Habitat ei lähetä mitään." : "Habitat sends nothing.",
        );
        const writes: string[] = [];
        page.on("request", (req) => {
          if (!["GET", "HEAD"].includes(req.method())) writes.push(req.url());
        });
        await dialog.getByTestId(`${provider}-copy-request`).press("Enter");
        await expect(dialog.getByRole("status")).toHaveText(
          finnish ? "Kopioitu" : "Copied",
        );
        const copied = await page.evaluate(() =>
          navigator.clipboard.readText(),
        );
        expect(copied).toBe(await request.innerText());
        expect(copied).not.toMatch(/access_denied|fixture-state|45678/);
        expect(writes).toEqual([]);
        if (width === 390 && finnish) {
          const accessibility = await new AxeBuilder({ page })
            .include('[role="dialog"]')
            .analyze();
          expect(accessibility.violations).toEqual([]);
        }
      });
    }
  }
}
