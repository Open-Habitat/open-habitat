import { expect, type Page } from "@playwright/test";
import { openHeaderPanel } from "./conversation-view";

export const editorEntry = (page: Page, path: string) =>
  page
    .getByTestId("editor-file-entry")
    .and(page.locator(`[data-path=${JSON.stringify(path)}]`));
export const editorSegment = (page: Page, path: string) =>
  page
    .getByTestId("editor-path-segment")
    .and(page.locator(`[data-path=${JSON.stringify(path)}]`));
export const editorFile = (page: Page) =>
  page.locator('[data-editor-file="true"]');

// A blank browser-editor launch opens Polku by itself once the editor has
// loaded. Wait for it: a click on the root button before that closes it.
export async function openBlankEditor(page: Page) {
  await openHeaderPanel(page, "toggle-editor");
  await expect(page.getByTestId("editor-file-picker")).toBeVisible();
}

export async function browseEditorFolder(page: Page, folder = "") {
  const list = page.getByTestId("editor-file-picker");
  if (await list.isVisible()) {
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
  }
  await page.getByTestId("editor-picker").click();
  let path = "";
  for (const part of folder ? folder.split("/") : []) {
    path = path ? `${path}/${part}` : part;
    await editorEntry(page, path).click();
  }
}

export async function openEditorEntry(page: Page, path: string) {
  const slash = path.lastIndexOf("/");
  await browseEditorFolder(page, slash === -1 ? "" : path.slice(0, slash));
  await editorEntry(page, path).click();
}
