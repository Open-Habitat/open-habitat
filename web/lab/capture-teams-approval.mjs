// Synthetic evidence for issues/teams-approval-full-message.
// With scripts/lab.sh start running, pass a destination directory outside git.
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { startEmptyConversation } from "../tests/workspaces.ts";
import { origin, snapshot } from "./session.mjs";

const destination = process.argv[2];
if (!destination) throw new Error("Pass a destination directory");

for (const [width, language, explain] of [
  [390, "fi", false],
  [900, "fi", false],
  [390, "fi", true],
  [1440, "fi", true],
  [390, "en-US", true],
  [1440, "en-US", true],
]) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      baseURL: origin,
      ignoreHTTPSErrors: true,
      locale: "fi-FI",
      viewport: { width, height: 844 },
    });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.getByRole("link", { name: "Alice", exact: true }).click();
    if (explain) {
      const { csrf } = await (await page.request.get("/auth/session")).json();
      for (const data of [
        { experimental: { "explain-mode": true } },
        { language },
      ]) {
        const response = await page.request.put("/api/v1/account/preferences", {
          headers: { Origin: origin, "X-Agent-Host-CSRF": csrf },
          data,
        });
        if (!response.ok())
          throw new Error(`Account preferences: ${response.status()}`);
      }
    }
    await startEmptyConversation(page, "aurinkokello");
    await page.getByTestId("message-input").fill("pyydä lupaa — Teams preview");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    const preview = page.getByTestId("permission-preview");
    await preview.and(page.locator('[tabindex="0"]')).waitFor();
    await page.mouse.move(width - 1, 200);
    await page
      .locator(`html[lang="${language}"]`)
      .waitFor({ state: "attached" });
    if (explain) {
      await page.keyboard.press("?");
      await preview.hover();
      await page
        .locator('[data-testid="explain-card"][data-card="V67"]')
        .waitFor();
      await snapshot(
        page,
        resolve(destination, `explain-${language}-${width}`),
      );
    } else {
      const allow = page.getByTestId("permission-allow");
      await allow.and(page.locator(":enabled")).waitFor();
      await allow.evaluate((el) =>
        Promise.allSettled(el.getAnimations().map((anim) => anim.finished)),
      );
      await snapshot(page, resolve(destination, `approval-${width}-start`));
      await preview.evaluate((block) => {
        block.scrollTop = block.scrollHeight;
      });
      await snapshot(page, resolve(destination, `approval-${width}-end`));
      await page.getByTestId("permission-deny").click();
      await preview.waitFor({ state: "detached" });
    }
  } finally {
    await browser.close();
  }
}
