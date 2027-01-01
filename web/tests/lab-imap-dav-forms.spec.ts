import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

// Layout evidence for the two new forms, not another account-connect journey.
test("SMTP and DAV forms remain usable at desktop and phone width", async ({
  page,
}, testInfo) => {
  await page.goto("/settings");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await page.goto("/settings/agent-data");
  for (const [name, kind] of [
    ["imap", "smtp"],
    ["caldav", "dav"],
  ]) {
    await page
      .getByTestId(`integration-tile-${name}`)
      .getByRole("button")
      .and(page.getByTestId("integration-connect-open"))
      .click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("button")
      .and(dialog.getByTestId("integration-continue"))
      .click();
    await dialog.getByTestId("integration-address").fill("person@example.test");
    if (kind === "smtp") {
      await dialog.getByTestId("integration-password").fill("reading-secret");
      await dialog
        .getByTestId("integration-smtp-host")
        .fill("smtp.example.test");
      await expect(dialog.getByTestId("integration-smtp-password")).toHaveCount(
        0,
      );
      await dialog.getByTestId("integration-smtp-separate").click();
      await dialog
        .getByTestId("integration-smtp-username")
        .fill("sending-user");
      await expect(dialog.getByTestId("integration-connect")).toBeDisabled();
      await dialog
        .getByTestId("integration-smtp-password")
        .fill("sending-secret");
      await expect(dialog.getByTestId("integration-connect")).toBeEnabled();
    } else
      await dialog
        .getByTestId("integration-dav-url")
        .fill("https://dav.example.test/remote.php/dav/");
    for (const width of [900, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await dialog
        .getByRole("button")
        .and(dialog.getByTestId("integration-connect"))
        .scrollIntoViewIfNeeded();
      const bounds = await dialog.boundingBox();
      if (!bounds) throw new Error("Integration dialog has no layout box");
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      expect(
        (await new AxeBuilder({ page }).include('[role="dialog"]').analyze())
          .violations,
      ).toEqual([]);
      const { snapshot } = await import("../lab/session.mjs");
      for (const colorScheme of kind === "smtp"
        ? (["light", "dark"] as const)
        : (["light"] as const)) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await snapshot(
          page,
          testInfo.outputPath(`${kind}-${width}-${colorScheme}`),
          {
            labOrigin,
          },
        );
      }
    }
    if (kind === "smtp") {
      await dialog.getByTestId("integration-connect").click();
      await dialog.getByTestId("integration-done").click();
      const card = page.getByTestId("integration-account-imap");
      await card.getByTestId("integration-sending-open").click();
      await expect(dialog.getByTestId("integration-password")).toHaveCount(0);
      await expect(dialog.getByTestId("integration-smtp-host")).toHaveValue(
        "smtp.example.test",
      );
      await dialog.getByTestId("integration-smtp-separate").click();
      await expect(dialog.getByTestId("integration-smtp-password")).toHaveValue(
        "",
      );
      await dialog
        .getByTestId("integration-smtp-username")
        .fill("second-sender");
      await dialog
        .getByTestId("integration-smtp-password")
        .fill("new-sending-secret");
      const [update] = await Promise.all([
        page.waitForRequest(
          (req) =>
            req.url().endsWith("/integrations/accounts") &&
            req.method() === "POST",
        ),
        dialog.getByTestId("integration-sending-save").click(),
      ]);
      expect(update.postDataJSON()).toEqual({
        action: "smtp",
        provider: "imap",
        address: "person@example.test",
        smtp_server: "smtp.example.test",
        smtp_port: 465,
        smtp_security: "tls",
        smtp_username: "second-sender",
        smtp_password: "new-sending-secret",
      });
      await dialog.getByTestId("integration-done").click();
    } else await page.keyboard.press("Escape");
  }
});
