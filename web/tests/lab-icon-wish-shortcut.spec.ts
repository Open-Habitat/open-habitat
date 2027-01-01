import { expect, test } from "./lab-host";
import { dictationSetup, shot } from "./small-interface-faults";
import { openWorkspacePage } from "./workspaces";

test("@small-faults the icon wish does not take the page's dictation shortcut", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await dictationSetup(page);
  await openWorkspacePage(page, "tilastoharjoitus");
  const row = page.getByTestId("workspace-icon-suggestions");
  await expect(row).toHaveAttribute("data-state", "done");
  const wish = row.getByTestId("workspace-icon-wish");
  await expect(wish).toHaveAttribute("aria-label", /\S/);
  await shot(page, "icon-wish-1280");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "icon-wish-390");
  const fit = await row.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return {
      scroll: el.scrollWidth <= el.clientWidth + 1,
      right: b.right <= window.innerWidth + 1,
      left: b.left >= -1,
    };
  });
  expect(fit).toEqual({ scroll: true, right: true, left: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  // With no field focused, the page's dictation shortcut must not flow into
  // the icon wish field.
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await page.keyboard.press("Control+Backquote");
  await page.waitForTimeout(400);
  const activeWish = await row.getByTestId("dictation-bar").count();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/fixture/soniox?action=state")).json())
          .open,
    )
    .toBe(0);
  await shot(page, "icon-wish-shortcut");
  expect(activeWish, "no dictation in the icon wish").toBe(0);
  await expect(row.getByTestId("dictation-live")).toHaveCount(0);
  // The same shortcut still starts dictation in the real conversation
  // composer after the plus opens a new conversation.
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(/conversation=new$/);
  const field = page.getByTestId("message-input");
  await expect(field).toBeVisible();
  await page.keyboard.press("Control+Backquote");
  await expect(
    page.locator(".ah-composer").getByTestId("dictation-bar"),
  ).toBeVisible();
  await page
    .getByRole("button")
    .and(page.getByTestId("dictation-cancel"))
    .click();
  await expect(
    page.locator(".ah-composer").getByTestId("dictation-bar"),
  ).toHaveCount(0);
  await expect(field).toBeVisible();
});
