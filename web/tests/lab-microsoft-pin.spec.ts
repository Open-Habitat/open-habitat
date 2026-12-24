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

test("Microsoft Settings keeps a paused account and offers an explicit Read sign-in", async ({
  page,
}) => {
  await page.goto("/settings/agent-data");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  const card = page.getByTestId("integration-account-microsoft");
  await expect(card).toBeVisible();
  const path = "/api/v1/server/site-rules";
  const session = await (await page.request.get("/auth/session")).json();
  const set = async (value?: "read" | "off") => {
    const state = await (await page.request.get(path)).json();
    const data = {
      for: "everyone",
      id: "microsoft.max_level",
      revision: state.revision,
    };
    const headers = { Origin: labOrigin, "X-Agent-Host-CSRF": session.csrf };
    const response = value
      ? await page.request.put(path, { headers, data: { ...data, value } })
      : await page.request.delete(path, { headers, data });
    expect(response.ok()).toBe(true);
    await page.reload();
  };
  await set("read");
  await expect(card.getByTestId("integration-microsoft-paused")).toBeVisible();
  await expect(card.getByTestId("integration-remove-open")).toBeEnabled();
  await card.getByTestId("integration-change-level").click();
  const read = page.getByTestId("integration-level-read");
  await expect(read).toBeVisible();
  await expect(read).not.toHaveAttribute("data-disabled", "true");
  await expect(page.getByTestId("integration-level-full")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await set("off");
  await expect(card.getByTestId("integration-microsoft-paused")).toBeVisible();
  await expect(card.getByTestId("integration-change-level")).toHaveCount(0);
  await set();
  await expect(card).toBeVisible();
  await expect(card.getByTestId("integration-microsoft-paused")).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`@a11y Microsoft folder pin is opt-in and recovers at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/settings/agent-data");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    const session = await (await page.request.get("/auth/session")).json();
    const fi = width === 390;
    for (const data of [
      { language: fi ? "fi" : "en" },
      { experimental: { "explain-mode": true } },
    ]) {
      const response = await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data,
      });
      expect(response.status()).toBe(200);
    }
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
    // The host fixture exercises the copy/resume path. Add quoted reuse to
    // its reply to exercise the bilingual cost wording in the same journey.
    await page.route("**/api/v1/integrations/microsoft-pin", async (route) => {
      if (route.request().postDataJSON()?.action !== "quote") {
        return route.continue();
      }
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({
        response,
        json: { ...body, result: { ...body.result, reusable: 3 } },
      });
    });
    await dialog
      .getByRole("button", {
        name: fi ? "Tarkista tilantarve" : "Check space needed",
      })
      .click();
    await expect(dialog.getByTestId("microsoft-pin-cost")).toContainText(
      fi ? "Vapaana" : "needed",
    );
    await expect(dialog.getByTestId("microsoft-pin-cost")).toContainText(
      fi ? "aiemmin ladatuista tiedostoista" : "of unchanged downloads",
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
    await expect(pin.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await expect(pin).toContainText(
      fi ? "Valmiina 0 / 1 tiedostoa" : "0 of 1 files ready",
    );
    await expect
      .poll(
        async () => (await (await page.request.get(target)).json()).result,
        { timeout: 15_000 },
      )
      .toMatchObject({ phase: "waiting" });
    const resume = pin.getByRole("button", {
      name: fi ? "Jatka kopiointia…" : "Resume copy…",
    });
    await expect(resume).toBeVisible();
    const enterExplain = async () => {
      if (fi) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      if (fi)
        await page.locator('[data-testid="close-navigation"]:visible').click();
    };
    await enterExplain();
    const explain = page.getByTestId("explain-card");
    await resume.hover();
    await expect(explain).toHaveAttribute("data-card", "FP04");
    await capture("explain-resume", '[data-testid="explain-card"]');
    await resume.click();
    const resumeDialog = page.getByTestId("microsoft-pin-resume-dialog");
    const submit = resumeDialog.getByRole("button", {
      name: fi ? "Jatka kopiointia" : "Resume copy",
    });
    await submit.click();
    await expect(resumeDialog).toBeVisible();
    await expect(state).toHaveText(fi ? "Kopiointi odottaa" : "Copy waiting");
    await expect(explain).toHaveAttribute("data-card", "FP03");
    await page.keyboard.press("Escape");
    await expect(resumeDialog).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("explain-bar")).toHaveCount(0);
    await resume.click();
    await submit.click();
    await expect(state).toHaveText(fi ? "Ajan tasalla" : "Up to date", {
      timeout: 20_000,
    });
    await expect(pin.getByText("Project files", { exact: true })).toBeVisible();
    await capture("status", '[data-testid="microsoft-pin"]');
    const path = (await (await page.request.get(target)).json()).result
      .destination;
    expect(path).toMatch(/^~\/cloud\//);

    const pinAPI = "**/api/v1/integrations/microsoft-pin*";
    const sana = pin.locator("[data-service-status]");
    let fault = { issue: "retry", retrying: true };
    await page.route(pinAPI, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      Object.assign(body.result, fault);
      await route.fulfill({ response, json: body });
    });
    await expect(sana).toHaveAttribute("data-service-status", "handling");
    await expect(state).not.toHaveText(fi ? "Ajan tasalla" : "Up to date");
    fault = { issue: "connection", retrying: false };
    const renew = sana.getByRole("button", {
      name: fi ? "Kirjaudu uudelleen" : "Sign in again",
    });
    await expect(renew).toBeVisible();
    await expect(sana).toHaveAttribute("data-service-status", "waiting");
    await enterExplain();
    await renew.hover();
    await expect(explain).toHaveAttribute("data-card", "FP09");
    await capture("explain-reauth", '[data-testid="explain-card"]');
    await renew.click();
    await expect(renew).toBeVisible(); // Explain does not start sign-in.
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("explain-bar")).toHaveCount(0);
    fault = { issue: "space", retrying: false };
    const storage = sana.getByRole("link", {
      name: fi ? "Avaa Tallennustila" : "Open Storage",
    });
    await expect(storage).toBeVisible();
    await enterExplain();
    await storage.hover();
    await expect(explain).toHaveAttribute("data-card", "FP10");
    await capture("explain-storage", '[data-testid="explain-card"]');
    await storage.click();
    await expect(page).toHaveURL(/\/settings\/storage$/);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("explain-bar")).toHaveCount(0);
    await page.unroute(pinAPI);
    await page.goto("/settings/agent-data");

    // Exercise the UI states separately from the native lost-write test.
    // The intercepted response supplies synthetic pending details only.
    let checked = false;
    await page.route(pinAPI, async (route) => {
      if (route.request().method() === "POST") {
        expect(route.request().postDataJSON()).toMatchObject({
          action: "check_write",
          transaction: expect.stringMatching(/^[0-9a-f]{32}$/),
        });
        checked = true;
        await route.fulfill({
          json: { schema_version: 1, action: "check_write" },
        });
        return;
      }
      const response = await route.fetch();
      const body = await response.json();
      Object.assign(body.result, {
        uncertain: true,
        can_check: !checked,
        checking: checked,
        separate: 1,
        separate_files: [{ path: "Draft.txt", name: "retained-example" }],
        recovery_directory: "~/.example-recovery",
      });
      await route.fulfill({ response, json: body });
    });
    await pin
      .getByText(
        fi ? "Tiedostot viime tarkistuksessa" : "Files at the last check",
        { exact: true },
      )
      .click();
    const recover = pin.getByText(
      fi ? "Ota muokkaukset talteen…" : "Recover edits…",
      { exact: true },
    );
    await recover.click();
    await expect(
      pin.getByText("~/.example-recovery/retained-example", { exact: true }),
    ).toBeVisible();
    const check = pin.getByRole("button", {
      name: fi ? "Tarkista pilvestä…" : "Check the cloud…",
    });
    await enterExplain();
    await recover.hover();
    await expect(explain).toHaveAttribute("data-card", "FP07");
    await capture("explain-recover", '[data-testid="explain-card"]');
    await check.hover();
    await expect(explain).toHaveAttribute("data-card", "FP05");
    await capture("explain-check", '[data-testid="explain-card"]');
    await check.click();
    const checkDialog = page.getByTestId("microsoft-pin-check-dialog");
    const confirmCheck = checkDialog.getByRole("button", {
      name: fi ? "Tarkista pilvestä" : "Check the cloud",
      exact: true,
    });
    await confirmCheck.click();
    await expect(checkDialog).toBeVisible();
    expect(checked).toBe(false);
    await expect(explain).toHaveAttribute("data-card", "FP08");
    await capture("explain-check-confirm", '[data-testid="explain-card"]');
    await page.keyboard.press("Escape");
    await expect(checkDialog).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("explain-bar")).toHaveCount(0);
    await check.click();
    await capture("check-write", '[data-testid="microsoft-pin-check-dialog"]');
    await confirmCheck.click();
    await expect.poll(() => checked).toBe(true);
    await expect(checkDialog).toHaveCount(0);
    await expect(pin.locator('[data-service-status="handling"]')).toBeVisible();
    await page.unroute(pinAPI);

    await pin.getByRole("button", { name: fi ? "Lopeta…" : "Stop…" }).click();
    const stop = page.getByTestId("microsoft-pin-stop-dialog");
    await expect(
      stop.getByRole("heading", { name: "Project files" }),
    ).toBeVisible();
    const keep = stop.getByRole("radio", {
      name: fi ? /Jätä tiedostot/ : /Keep the files/,
    });
    await expect(keep).toBeChecked();
    if (fi) {
      await keep.focus();
      await page.keyboard.press("ArrowDown");
      await expect(
        stop.getByRole("radio", { name: /Siirrä paikallinen kopio sivuun/ }),
      ).toBeChecked();
    }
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
    const stoppedPath = (await (await page.request.get(target)).json()).result
      .destination as string;
    if (fi) expect(stoppedPath).toMatch(/-stopped-[a-f0-9]+$/);
    else expect(stoppedPath).toBe(path);
    await expect(pin.getByText(stoppedPath, { exact: true })).toBeVisible();
    // Commit the real archive, but lose the browser reply. Reloading must
    // discover the path without replaying the archive request.
    let archivedPath: string | undefined;
    await page.route(pinAPI, async (route) => {
      if (
        route.request().method() !== "POST" ||
        route.request().postDataJSON().action !== "archive"
      ) {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      archivedPath = (await response.json()).result;
      await route.abort();
    });
    await pin
      .getByRole("button", { name: fi ? "Arkistoi…" : "Archive…" })
      .click();
    await page
      .getByRole("button", {
        name: fi ? "Arkistoi synkronoinnin tiedot" : "Archive sync records",
      })
      .click();
    await expect.poll(() => archivedPath).toMatch(/^~\/.+\/archive-/);
    await page.reload();
    const archives = pin.getByRole("button", {
      name: fi ? "Arkistot…" : "Archives…",
    });
    await enterExplain();
    await archives.hover();
    await expect(explain).toHaveAttribute("data-card", "FP06");
    await capture("explain-archives", '[data-testid="explain-card"]');
    await archives.click();
    const list = page.getByTestId("microsoft-pin-archives-dialog");
    await expect(list).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(list).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("explain-bar")).toHaveCount(0);
    await archives.click();
    if (!archivedPath) throw new Error("Archive was not committed");
    await expect(list.getByText(archivedPath, { exact: true })).toBeVisible();
    if (fi)
      await expect(list.getByText(stoppedPath, { exact: true })).toBeVisible();
    const archiveAccess = await new AxeBuilder({ page })
      .include('[data-testid="microsoft-pin-archives-dialog"]')
      .analyze();
    expect(archiveAccess.violations).toEqual([]);
    await capture("archives", '[data-testid="microsoft-pin-archives-dialog"]');
  });
}
