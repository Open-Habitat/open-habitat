import { expect, type Page } from "@playwright/test";

/** The conversation has opened: the view shows the native conversation, not
 * the creation or loading state before it. The field is the same element
 * through all three, so typing and sending need not wait for this; a spec
 * that needs the conversation itself (its address, its controls) does. */
export async function openedConversation(page: Page) {
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(
    page.locator('.ah-conversation-frame[data-view="opened"]'),
  ).toBeVisible();
}

/** Drops files on the conversation as a person would. The stream is found
 * when the event is dispatched: the loading view's stream is replaced by the
 * opened view's, and an event dispatched on a stream held across that swap
 * starts on a detached node and never reaches the document, where the
 * composer takes drops. A real drop's target is always in the page. */
export async function dropFiles(
  page: Page,
  files: { name: string; bytes: Uint8Array; type?: string }[],
) {
  await page.evaluate(
    (items) => {
      const data = new DataTransfer();
      for (const file of items)
        data.items.add(
          new File([new Uint8Array(file.bytes)], file.name, {
            type: file.type,
          }),
        );
      const stream = document.querySelector(".ah-conversation-stream");
      if (!stream) throw new Error("no conversation stream to drop on");
      stream.dispatchEvent(
        new DragEvent("drop", {
          dataTransfer: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    files.map((f) => ({ ...f, bytes: Array.from(f.bytes) })),
  );
}

type HeaderPanel = "toggle-editor" | "toggle-terminal" | "guide-toggle";

/** The conversation header's ⋯ menu button. */
export function headerMenuButton(page: Page) {
  return page
    .locator(".ah-agent-header")
    .getByRole("button")
    .and(page.getByTestId("conversation-menu"));
}

/** A row of the header's ⋯ menu: `details`, `rename`, `retitle`, `recap`,
 * `archive`, `restore`, `close`, `explain`, or a panel's `toggle-editor`,
 * `toggle-terminal`, `guide-toggle`. */
export function headerRow(page: Page, id: string) {
  return page.getByRole("menuitem").and(page.getByTestId(`menu-${id}`));
}

/** Opens the header menu if it is not open. */
export async function openHeaderMenu(page: Page) {
  if (await page.getByRole("menu").count()) return;
  await headerMenuButton(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
}

/** Presses a row of the header menu, as a pointer or with the keyboard. */
export async function pressHeaderRow(
  page: Page,
  id: string,
  how: "pointer" | "keyboard" = "pointer",
) {
  await openHeaderMenu(page);
  const row = headerRow(page, id);
  if (how === "pointer") await row.click();
  else {
    await row.focus();
    await page.keyboard.press("Enter");
  }
}

/** The header menu has no such row; the menu is closed again. */
export async function expectNoHeaderRow(page: Page, id: string) {
  await openHeaderMenu(page);
  await expect(headerRow(page, id)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** Whether a row of the header menu is enabled; the menu is closed again. */
export async function expectHeaderRow(
  page: Page,
  id: string,
  state: "enabled" | "disabled",
) {
  await openHeaderMenu(page);
  const row = headerRow(page, id);
  if (state === "enabled") await expect(row).toBeEnabled();
  else await expect(row).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** Opens or closes a conversation header panel. A panel button sits beside
 * the title in a column wide enough for it (520 px); in a narrower one, or on
 * a phone, the ⋯ menu's row does the same. A panel that is open narrows the
 * column, so the button that opened it can be a menu row when it is pressed
 * again. `keyboard` reaches the control with focus and Enter instead of a
 * pointer. */
export async function openHeaderPanel(
  page: Page,
  id: HeaderPanel,
  how: "pointer" | "keyboard" = "pointer",
) {
  const button = page.getByRole("button").and(page.getByTestId(id));
  // The header is drawn before its panel controls arrive with the first
  // status read: wait until one is offered, beside the title or in the menu.
  const offered = { where: "none" as "none" | "button" | "row" };
  await expect
    .poll(
      async () => {
        if (await button.isVisible()) offered.where = "button";
        else {
          await openHeaderMenu(page);
          if (await headerRow(page, id).count()) offered.where = "row";
          else await page.keyboard.press("Escape");
        }
        return offered.where;
      },
      { timeout: 15000 },
    )
    .not.toBe("none");
  if (offered.where === "row") {
    await pressHeaderRow(page, id, how);
    return;
  }
  if (how === "pointer") await button.click();
  else {
    await button.focus();
    await page.keyboard.press("Enter");
  }
}

/** The phone's ⋯ menu offers the header panel; the menu is closed again. */
export async function expectPhoneMenuPanel(page: Page, id: HeaderPanel) {
  const trigger = page
    .locator(".ah-agent-header")
    .getByRole("button")
    .and(page.getByTestId("conversation-menu"));
  await trigger.click();
  await expect(
    page.getByRole("menuitem").and(page.getByTestId(`menu-${id}`)),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
}
