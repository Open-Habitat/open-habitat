import { join } from "node:path";
import type { Page } from "@playwright/test";

// The shell's drawer boundary, both places' single-pane transitions, and
// the widths used in the release trial.
export const paneWidths = [
  1440, 1280, 1252, 1251, 1200, 1101, 1100, 1024, 900, 896, 895, 820, 801, 800,
  761, 760, 390,
];

export async function capturePane(page: Page, name: string, width: number) {
  const dir = process.env.OH_PANE_WIDTH_CAPTURE;
  if (!dir || (width !== 820 && width !== 900)) return;
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => {
      document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.screenshot({ path: join(dir, `${name}-${width}-${theme}.png`) });
  }
}
