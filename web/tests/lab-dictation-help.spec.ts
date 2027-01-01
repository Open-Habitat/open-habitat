import { expect, test } from "./lab-host";
import { dictationSetup, shot } from "./small-interface-faults";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test("@small-faults hover and focus help stay out of active dictation", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await dictationSetup(page);
  await openWorkspacePage(page, "aurinkokello");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const field = page.getByTestId("message-input");
  await field.fill("Kirjoitan tähän viestiä");
  const assist = page.getByTestId("command-palette");
  await assist.focus();
  await expect(page.getByTestId("ordinary-box")).toBeVisible({ timeout: 2000 });
  await page.keyboard.press("Control+Backquote");
  await expect(page.getByTestId("dictation-bar")).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, "dictation-help");
  await expect(page.getByTestId("ordinary-box")).toHaveCount(0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  // Hovering another control in the row while dictating opens no help over
  // the transcription.
  const send = page.getByTestId("send");
  const box = await send.boundingBox();
  if (!box) throw new Error("send missing");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1300);
  await expect(page.getByTestId("ordinary-box")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await shot(page, "dictation-help-hovered");
  // Accessible names remain when the controls return after cancelling.
  await page
    .getByRole("button")
    .and(page.getByTestId("dictation-cancel"))
    .click();
  await expect(page.getByTestId("dictation-bar")).toHaveCount(0);
  for (const id of [
    "attach-file",
    "command-palette",
    "file-picker",
    "dictation-mic",
  ]) {
    const control = page.getByTestId(id);
    await expect(control).toBeAttached();
    expect(await control.getAttribute("aria-label")).toBeTruthy();
  }
});
