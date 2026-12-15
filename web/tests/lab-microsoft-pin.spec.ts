import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(true, { BROWSER_HOST_MICROSOFT_PIN: "1" });
test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const target =
  "/api/v1/integrations/microsoft-pin?account=person%40work.example.test~00000000-0000-4000-8000-0000000000aa";

for (const width of [1440, 390]) {
  test(`@a11y Microsoft folder pin is opt-in and can stop with keep at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/settings/agent-data");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    const session = await (await page.request.get("/auth/session")).json();
    const fi = width === 390;
    const response = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { language: fi ? "fi" : "en" },
    });
    expect(response.status()).toBe(200);
    await page.reload();
    const card = page.getByTestId("integration-account-microsoft");
    const pin = card.getByTestId("microsoft-pin");
    await expect(card).toBeVisible();
    await expect(pin).toHaveCount(0);
    expect((await page.request.get(target)).status()).toBe(404);

    await page.goto("/settings/experimental");
    const switchRow = page.getByTestId(
      "experimental-microsoft-folder-pin-choice",
    );
    await expect(switchRow.getByTestId("segment-off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await switchRow.getByTestId("segment-on").click();
    await expect(switchRow.getByTestId("segment-on")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.goto("/settings/agent-data");
    const add = pin.getByRole("button", {
      name: fi ? "Lisää kansio…" : "Add folder…",
    });
    await expect(add).toBeVisible();
    expect(
      (
        await page.request.post(target.split("?")[0], {
          data: {
            account: new URL(target, page.url()).searchParams.get("account"),
            action: "browse",
          },
        })
      ).status(),
    ).toBe(403);
    await add.click();
    const dialog = page.getByTestId("microsoft-pin-add-dialog");
    const library = dialog.getByRole("button", { name: "Documents" });
    await library.click();
    await dialog
      .getByRole("button", {
        name: fi ? "Takaisin kirjastoihin" : "Back to libraries",
      })
      .click();
    await library.click();
    await dialog.getByRole("button", { name: "Project files" }).click();
    await dialog
      .getByRole("button", {
        name: fi ? "Tarkista tilantarve" : "Check space needed",
      })
      .click();
    await expect(dialog.getByTestId("microsoft-pin-cost")).toContainText(
      fi ? "Vapaana" : "needed",
    );
    await expect(dialog).toContainText(
      fi
        ? "viedään automaattisesti"
        : "are uploaded to Microsoft automatically",
    );
    const capture = async (label: string, region: string) => {
      if (process.env.OH_VISUAL_CAPTURE === "1") {
        await snapshot(page, testInfo.outputPath(label), {
          labOrigin: new URL(page.url()).origin,
          region,
        });
      }
    };
    await capture("quote", '[data-testid="microsoft-pin-add-dialog"]');
    const a11y = await new AxeBuilder({ page })
      .include('[data-testid="microsoft-pin-add-dialog"]')
      .analyze();
    expect(a11y.violations).toEqual([]);
    await dialog
      .getByRole("button", {
        name: fi ? "Pidä kansio palvelimella" : "Keep folder on the server",
      })
      .click();
    const state = pin.getByTestId("microsoft-pin-status");
    await expect(state).toHaveText(fi ? "Ajan tasalla" : "Up to date", {
      timeout: 20_000,
    });
    await expect(pin.getByText("Project files", { exact: true })).toBeVisible();
    await capture("status", '[data-testid="microsoft-pin"]');
    const path = (await (await page.request.get(target)).json()).result
      .destination;
    expect(path).toMatch(/^~\/cloud\//);

    await pin.getByRole("button", { name: fi ? "Lopeta…" : "Stop…" }).click();
    const stop = page.getByTestId("microsoft-pin-stop-dialog");
    await expect(
      stop.getByRole("heading", { name: "Project files" }),
    ).toBeVisible();
    await expect(
      stop.getByRole("radio", {
        name: fi ? /Jätä tiedostot/ : /Keep the files/,
      }),
    ).toBeChecked();
    await capture("stop", '[data-testid="microsoft-pin-stop-dialog"]');
    await stop
      .getByRole("button", {
        name: fi ? "Lopeta synkronointi" : "Stop syncing",
      })
      .click();
    await expect(state).toHaveText(
      fi ? "Synkronointi lopetettu" : "Sync stopped",
      { timeout: 20_000 },
    );
    await expect(pin.getByText(path, { exact: true })).toBeVisible();
  });
}
