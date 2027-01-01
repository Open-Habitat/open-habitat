import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./lab-host";
import { shot, signIn } from "./small-interface-faults";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test("@small-faults handoff card title is a level-2 heading", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);
  await openWorkspacePage(page, "aurinkokello");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const field = page.getByTestId("message-input");
  await field.fill("fixture jatkumo");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const card = page.getByTestId("handoff-card");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card.getByTestId("handoff-start")).toBeEnabled();
  await shot(page, "handoff-card");
  await expect(card.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(card.locator("h3")).toHaveCount(0);
  expect(
    (await new AxeBuilder({ page }).withRules(["heading-order"]).analyze())
      .violations,
  ).toEqual([]);
});
