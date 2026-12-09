import { createServer } from "node:http";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// Opt-in real Xvnc + Chrome in a disposable synthetic profile; never a
// personal browser profile. The picture is the whole Chrome window (no
// kiosk), so Chrome's own tab strip, toolbar and shortcuts are the remote
// Linux Chrome's. On a Linux lab the Mac mapping is exercised by the
// viewer's platform switch: this proves which keys reach the remote Chrome,
// not what a physical Mac browser lets a page receive.
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
for (const mac of [false, true]) {
  test(`the whole Chrome window: its own shortcuts reach it, and closing its last tab closes the view (${mac ? "Cmd" : "Ctrl"})`, async ({
    page,
  }) => {
    const nativeBrowser = process.env.BROWSER_HOST_REAL_BROWSER;
    test.skip(!nativeBrowser, "requires Xvnc and Chrome");
    const [xvnc, chrome, ...extra] = (nativeBrowser ?? "").split(":");
    if (!xvnc || !chrome || extra.length) {
      throw new Error(
        "Set BROWSER_HOST_REAL_BROWSER=<Xvnc>:<Chrome> (two executable paths, not 1)",
      );
    }
    test.setTimeout(150000);
    await page.addInitScript(
      (mac) =>
        Object.defineProperty(navigator, "platform", {
          get: () => (mac ? "MacIntel" : "Linux"),
        }),
      mac,
    );
    const heights: number[] = [];
    const site = createServer((req, res) => {
      if (req.url?.startsWith("/height/")) {
        heights.push(Number(req.url.slice(8)));
        res.end();
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(`<!doctype html><title>Frame fixture</title><h1>Frame</h1><script>
        const say = () => fetch('/height/' + innerHeight);
        window.onload = say; window.onresize = say;
      </script>`);
    });
    await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
    try {
      const addr = site.address();
      if (!addr || typeof addr === "string") throw new Error("no port");
      await page.request.get("/fixture/scenario?value=ready");
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await page.reload();
      const rail = page.getByTestId("browser-rail-row");
      await expect(rail).toHaveAttribute("data-state", "stopped");
      const [started] = await Promise.all([
        page.waitForResponse(
          (res) =>
            new URL(res.url()).pathname === "/api/v1/browser/start" &&
            res.request().method() === "POST",
        ),
        rail.click(),
      ]);
      expect(
        started.ok(),
        `browser start returned HTTP ${started.status()}`,
      ).toBe(true);
      const viewer = page.getByTestId("browser-viewer");
      await expect(viewer).toHaveAttribute("data-phase", "connected", {
        timeout: 60000,
      });
      const canvas = viewer.locator("canvas");
      await canvas.click();
      const view = page.getByTestId("browser-view");
      await expect(view).toHaveAttribute("data-mode", "control");
      // A shortcut as the person's keyboard sends it.
      const command = mac ? "Meta" : "Control";
      await page.keyboard.press(`${command}+KeyL`);
      await page.keyboard.type(`http://127.0.0.1:${addr.port}/`, {
        delay: 20,
      });
      await page.keyboard.press("Enter");
      await expect.poll(() => heights.length).toBeGreaterThan(0);
      // The page is under Chrome's own tab strip and toolbar, in the fixed
      // 1280 × 800 display.
      const page0 = heights.at(-1) ?? 0;
      expect(page0).toBeLessThan(760);
      expect(page0).toBeGreaterThan(640);
      type Win = { title: string };
      const windows = async (): Promise<Win[]> => {
        const res = await page.request.get("/api/v1/browser");
        await expect(res).toBeOK();
        return (await res.json()).windows;
      };
      const opened = async (re: RegExp) =>
        (await windows()).some((w) => re.test(w.title));

      // The bookmarks bar: Ctrl+Shift+B, or ⇧⌘B on a Mac.
      await page.keyboard.press(`${command}+Shift+KeyB`);
      await expect.poll(() => heights.at(-1)).not.toBe(page0);
      const withBar = heights.at(-1) ?? 0;
      expect(page0 - withBar).toBeGreaterThan(20);
      await page.keyboard.press(`${command}+Shift+KeyB`);
      await expect.poll(() => heights.at(-1)).toBe(page0);
      // Bookmarks: Ctrl+Shift+O, or ⇧⌘O.
      await page.keyboard.press(`${command}+Shift+KeyO`);
      await expect
        .poll(() => opened(/Kirjanmerk|Bookmark/), { timeout: 15000 })
        .toBe(true);
      // History: Ctrl+H on both; a Mac keeps ⌘H, so it is the Control key.
      await page.keyboard.press("Control+KeyH");
      await expect.poll(() => opened(/Histori/), { timeout: 15000 }).toBe(true);

      // Closing every tab closes Chrome, as Chrome does; Habitat closes the
      // view and says why. Ctrl+W reaches the remote page here only because
      // Playwright types into the page, not through a browser's own keys.
      for (let n = (await windows()).length; n > 0; n--) {
        await page.keyboard.press("Control+w");
        if (n > 1)
          await expect.poll(async () => (await windows()).length).toBe(n - 1);
      }
      await expect(view).toHaveCount(0, { timeout: 30000 });
      await expect(page.getByTestId("browser-app-toast")).toHaveAttribute(
        "data-notice",
        "lastTab",
      );
      await expect(rail).toHaveAttribute("data-state", "stopped");
    } finally {
      await new Promise<void>((resolve, reject) =>
        site.close((e) => (e ? reject(e) : resolve())),
      );
    }
  });
}
