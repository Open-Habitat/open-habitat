import { expect, test } from "./lab-host";

for (const width of [1440, 390]) {
  for (const provider of ["google", "dropbox", "microsoft"]) {
    test(`@type-scale ${provider} comparison keeps readable text and reachable columns at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/settings/server-integrations");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      await page.goto("/settings/server-integrations");
      if (provider === "microsoft") {
        await page.getByTestId("si-setup-microsoft").click();
      } else {
        await page
          .getByTestId(`si-row-${provider}`)
          .locator(".ml-disclose")
          .click();
      }
      const table = page.locator(".ml-cmp");
      await expect(table).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      // The source guard cannot establish inherited/computed sizes, nor whether
      // the last level is reachable after enlarging text on a phone.
      const belowMeta = await table.evaluate((node) => {
        const meta = Number.parseFloat(
          getComputedStyle(node).getPropertyValue("--ah-size-meta"),
        );
        return [...node.querySelectorAll<HTMLElement>("*")]
          .filter(
            (el) =>
              el.getClientRects().length &&
              [...el.childNodes].some(
                (child) =>
                  child.nodeType === Node.TEXT_NODE &&
                  child.textContent?.trim(),
              ),
          )
          .filter(
            (el) => Number.parseFloat(getComputedStyle(el).fontSize) < meta,
          )
          .map((el) => el.className);
      });
      expect(belowMeta).toEqual([]);
      // A meta-sized word split into little fragments is still hard to read.
      // Measure actual words rather than coupling the test to translated copy.
      const fragmented = await table.evaluate((node) => {
        const found: string[] = [];
        for (const cell of node.querySelectorAll(".ml-cmp-name, .ml-cmp-val")) {
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const text = walker.currentNode;
            for (const word of (text.textContent ?? "").matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(text, word.index);
              range.setEnd(text, word.index + word[0].length);
              if (range.getClientRects().length > 1) found.push(word[0]);
            }
          }
        }
        return found;
      });
      expect(fragmented).toEqual([]);
      const wrap = page.locator(".ml-cmp-wrap");
      await wrap.evaluate((el) => {
        el.scrollLeft = el.scrollWidth;
      });
      const last = await table.locator("thead th").last().boundingBox();
      const viewport = await wrap.boundingBox();
      expect(last).not.toBeNull();
      expect(viewport).not.toBeNull();
      if (!last || !viewport) throw new Error("comparison is not laid out");
      expect(last.x).toBeGreaterThanOrEqual(viewport.x);
      expect(last.x + last.width).toBeLessThanOrEqual(
        viewport.x + viewport.width,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
}
