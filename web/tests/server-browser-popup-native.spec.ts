import { createServer } from "node:http";
import { snapshot } from "../lab/session.mjs";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_LAB: "1" });
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
test("feature popups are marked, fitted in front, closed from ⋯ and close themselves", async ({
  page,
}) => {
  test.skip(!process.env.BROWSER_HOST_REAL_BROWSER, "requires Xvnc and Chrome");
  test.setTimeout(120000);
  const events: string[] = [];
  const site = createServer((req, res) => {
    if (req.url?.startsWith("/event/")) {
      events.push(req.url.slice(7));
      res.end();
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (req.url === "/popup") {
      res.end(`<!doctype html><title>Popup fixture</title><h1>Popup</h1><script>
        document.onkeydown = e => { if(e.key==='c') { opener.postMessage('complete',location.origin); window.close(); } if(e.key==='v') fetch('/event/popup'); };
      </script>`);
    } else {
      res.end(`<!doctype html><title>Main fixture</title><h1>Main</h1><script>
        document.onkeydown = e => { if(e.key==='p') window.open('/popup','flow','popup,width=400,height=300,left=2000,top=100'); if(e.key==='b') window.open('about:blank#popup','blank-flow','popup,width=400,height=300,left=100,top=100'); if(e.key==='t') window.open('/tab','_blank'); if(e.key==='m') fetch('/event/main'); };
        window.onmessage = e => { if(e.origin===location.origin && e.data==='complete') fetch('/event/complete'); };
        window.onload = () => fetch('/event/ready');
      </script>`);
    }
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
    const session = await (await page.request.get("/auth/session")).json();
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers: {
            Origin: new URL(page.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data: { experimental: { "remote-browser": true } },
        })
      ).ok(),
    ).toBe(true);
    await page.reload();
    await page.getByTestId("browser-rail-row").click();
    const viewer = page.getByTestId("browser-viewer");
    await expect(viewer).toHaveAttribute("data-phase", "connected", {
      timeout: 60000,
    });
    const canvas = viewer.locator("canvas");
    await canvas.click();
    await expect(page.getByTestId("browser-view")).toHaveAttribute(
      "data-mode",
      "control",
    );
    await page.keyboard.press("Control+l");
    await page.keyboard.type(`http://127.0.0.1:${addr.port}/`);
    await page.keyboard.press("Enter");
    await expect.poll(() => events.includes("ready")).toBe(true);
    type Win = { id: string; title: string; popup?: true };
    async function windows(): Promise<Win[]> {
      return (await (await page.request.get("/api/v1/browser")).json()).windows;
    }
    // Keys go to the picture, as after the person's click on the page;
    // ⋯ keeps the focus once its menu has closed.
    async function key(k: string) {
      await page
        .getByTestId("browser-viewer")
        .locator("canvas")
        .click({ position: { x: 300, y: 400 } });
      await page.keyboard.press(k);
    }
    async function popupOffered() {
      await page.getByTestId("browser-more").click();
      const n = await page.getByTestId("browser-menu-close-popup").count();
      await page.keyboard.press("Escape");
      // The menu gives the focus back to ⋯ once it has closed.
      await expect(page.getByTestId("browser-more")).toBeFocused();
      return n === 1;
    }
    async function closePopup() {
      await page.getByTestId("browser-more").click();
      await page.getByTestId("browser-menu-close-popup").click();
      await expect(page.getByTestId("browser-toast")).toHaveText(
        "Ponnahdusikkuna suljettu.",
      );
    }
    await expect
      .poll(async () => (await windows()).map((w) => w.title))
      .toEqual(["Main fixture"]);
    const [main] = await windows();
    expect(main.popup).toBeUndefined();
    await expect.poll(popupOffered).toBe(false);
    // A feature popup asked for outside the display: the host marks it and
    // fits it in front, so keys reach it and ⋯ offers to close it.
    await key("p");
    await expect
      .poll(async () =>
        (await windows()).filter((w) => w.popup).map((w) => w.title),
      )
      .toEqual(["Popup fixture"]);
    await expect.poll(popupOffered).toBe(true);
    await key("v");
    await expect.poll(() => events.includes("popup")).toBe(true);
    if (process.env.OH_POPUP_CAPTURE) {
      await snapshot(page, `${process.env.OH_POPUP_CAPTURE}/popup`, {
        labOrigin: new URL(page.url()).origin,
      });
    }
    await closePopup();
    await expect
      .poll(async () => (await windows()).map((w) => w.id))
      .toEqual([main.id]);
    await expect.poll(popupOffered).toBe(false);
    // The opener receives keys again.
    await key("m");
    await expect.poll(() => events.filter((e) => e === "main").length).toBe(1);
    // An OAuth-style popup that closes itself after telling its opener.
    await key("p");
    await expect.poll(popupOffered).toBe(true);
    await key("c");
    await expect.poll(() => events.includes("complete")).toBe(true);
    await expect.poll(popupOffered).toBe(false);
    await key("m");
    await expect.poll(() => events.filter((e) => e === "main").length).toBe(2);
    // A blank feature popup is marked too, and does not replace or hide its
    // opener in status.
    await key("b");
    await expect
      .poll(async () =>
        (await windows()).map((w) => [w.id === main.id, !!w.popup]).sort(),
      )
      .toEqual([
        [false, true],
        [true, false],
      ]);
    await closePopup();
    await expect
      .poll(async () => (await windows()).map((w) => w.id))
      .toEqual([main.id]);
    // A link's new tab shares its opener's window: no popup.
    await key("t");
    await expect.poll(async () => (await windows()).length).toBe(2);
    expect((await windows()).some((w) => w.popup)).toBe(false);
    await expect.poll(popupOffered).toBe(false);
    await page.getByTestId("browser-more").click();
    await page.getByTestId("browser-stop").click();
  } finally {
    await new Promise<void>((resolve, reject) =>
      site.close((e) => (e ? reject(e) : resolve())),
    );
  }
});
