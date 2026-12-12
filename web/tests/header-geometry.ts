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
