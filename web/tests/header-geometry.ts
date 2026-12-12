import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** Geometry checks for the conversation header and the composer: nothing is
 * clipped, nothing overlaps, and the title keeps its room. */
type Box = { name: string; x: number; y: number; w: number; h: number };

/** Every control the header shows, as the pixels it covers. */
export async function targets(header: Locator): Promise<Box[]> {
  return header.evaluate((root) => {
    const found = root.querySelectorAll<HTMLElement>(
      "button, a[href], summary, [role=button]",
    );
    return [...found].flatMap((element) => {
      const r = element.getBoundingClientRect();
      if (!r.width || !r.height) return [];
      const name =
        element.getAttribute("data-testid") ??
        element.className.toString() ??
        element.tagName;
      return [{ name, x: r.x, y: r.y, w: r.width, h: r.height }];
    });
  });
}

export function overlaps(a: Box, b: Box) {
  return (
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 &&
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1
  );
}

export async function expectSound(
  page: Page,
  header: Locator,
  titleAtLeast: number,
) {
  const frame = await header.boundingBox();
  const viewport = page.viewportSize();
  if (!frame || !viewport) throw new Error("the header has no box");
  const boxes = await targets(header);
  const title = boxes.find((box) => box.name === "conversation-rename");
  expect(title?.w ?? 0).toBeGreaterThanOrEqual(titleAtLeast);
  for (const box of boxes) {
    // Nothing is clipped by the column or the window.
    expect(box.x, box.name).toBeGreaterThanOrEqual(frame.x - 1);
    expect(box.x + box.w, box.name).toBeLessThanOrEqual(
      Math.min(frame.x + frame.width, viewport.width) + 1,
    );
  }
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(overlaps(a, b), `${a.name} over ${b.name}`).toBe(false);
  return boxes;
}

/** An ellipsized default suffix is fine, but not a clipped primary value. */
export async function expectTileValueFits(tile: Locator) {
  const value = tile.locator(".ws-value");
  await expect
    .poll(
      () =>
        value.evaluate((clip) => {
          const name = clip.querySelector(".ws-value-name") ?? clip;
          const range = document.createRange();
          range.selectNodeContents(name);
          const outer = clip.getBoundingClientRect();
          const inner = name.getBoundingClientRect();
          const text = range.getBoundingClientRect();
          return (
            text.width > 0 &&
            text.left >= outer.left - 1 &&
            text.right <= Math.min(outer.right, inner.right) + 1
          );
        }),
      `primary value fits in ${await tile.getAttribute("data-testid")}`,
    )
    .toBe(true);
}

/** A title may wrap between words, but no word in this fixture needs clipping. */
export async function expectWholeWords(titleText: Locator) {
  await expect
    .poll(
      () =>
        titleText.evaluate((el) => {
          const text = el.firstChild;
          const bounds = el.parentElement?.getBoundingClientRect();
          if (!text?.textContent || !bounds) return false;
          const range = document.createRange();
          return [...text.textContent.matchAll(/\S+/g)].every((word) => {
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word[0].length);
            const rects = range.getClientRects();
            return (
              rects.length === 1 &&
              rects[0].left >= bounds.left - 1 &&
              rects[0].right <= bounds.right + 1
            );
          });
        }),
      "title words stay whole inside the card",
    )
    .toBe(true);
}

/** The composer's controls do not meet each other or leave the window. */
export async function expectComposerClear(page: Page) {
  const composer = await targets(
    page.locator(".ah-conversation-frame .ah-composer"),
  );
  expect(composer.length).toBeGreaterThan(3);
  const width = page.viewportSize()?.width ?? 0;
  for (const [i, a] of composer.entries()) {
    expect(a.x + a.w, a.name).toBeLessThanOrEqual(width + 1);
    for (const b of composer.slice(i + 1))
      expect(overlaps(a, b), `${a.name} over ${b.name}`).toBe(false);
  }
}
