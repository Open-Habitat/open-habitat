import { createSocket } from "node:dgram";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

// A view's script has no fetch, socket or worker (connect-src 'none'). These
// cases check its other ways out of the page: peer connections and steering
// the frame, the app or new windows. Real Chromium against the real gateway
// and daemon handlers; same-UID synthetic evidence, which says nothing about
// separate Unix users.
const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
test.use({
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  viewport: { width: 1366, height: 800 },
  locale: "en-US",
});

async function openView(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  const target = new URL(page.url()).searchParams.get("conversation") ?? "";
  const res = await page.request.get(
    `/fixture/view?target=${encodeURIComponent(target)}`,
  );
  expect(res.status()).toBe(200);
  await page.getByTestId("view-offer").getByTestId("offer-open").click();
  const body = page.frameLocator('[data-testid="view-frame"]').locator("body");
  await expect(body).toHaveAttribute("data-script", "yes");
  const frame = page.frames().find((f) => f.url().includes("oh-view-"));
  if (!frame) throw new Error("missing view frame");
  return frame;
}

// A STUN server on loopback: whatever datagram reaches it is a packet the
// view sent out of the page.
async function stun() {
  const packets: string[] = [];
  const socket = createSocket("udp4");
  socket.on("message", (_msg, rinfo) => packets.push(rinfo.address));
  await new Promise<void>((done) => socket.bind(0, "127.0.0.1", done));
  return {
    port: socket.address().port,
    packets,
    close: () => socket.close(),
  };
}

// What a page does to reach a peer: construct a connection against the STUN
// server and gather candidates, where the first packet leaves. A page that
// has no constructor reports "closed".
const gather = `async (stunPort) => {
  const RTC = window.RTCPeerConnection;
  if (typeof RTC !== "function") return "closed";
  const pc = new RTC({ iceServers: [{ urls: "stun:127.0.0.1:" + stunPort }] });
  pc.createDataChannel("x");
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise((r) => setTimeout(r, 1500));
  // A live connection keeps retransmitting, which a later case would count.
  pc.close();
  return "ran";
}`;

test("a view's pages cannot open a peer connection", async ({ page }) => {
  const view = await openView(page);
  const server = await stun();
  try {
    // Control: the app's own page, which has no such policy, does reach the
    // server, so an empty log below means the page was refused and not that
    // this browser never sends.
    expect(await page.evaluate(`(${gather})(${server.port})`)).toBe("ran");
    expect(server.packets.length).toBeGreaterThan(0);
    server.packets.length = 0;

    expect(await view.evaluate(`(${gather})(${server.port})`)).toBe("closed");
    // A page the view frames by URL is a page of the view like any other.
    await view.evaluate(() => {
      location.href = "nested.html";
    });
    const part = await frameByUrl(page, /\/part\.html$/);
    expect(await part.evaluate(`(${gather})(${server.port})`)).toBe("closed");
    expect(server.packets).toEqual([]);
  } finally {
    server.close();
  }
});

test("a view cannot steer the app or open windows", async ({
  page,
  context,
}) => {
  const view = await openView(page);
  // Anything a foreign site would serve is recorded, never shown.
  const foreign: string[] = [];
  await context.route("https://foreign.example/**", (route) => {
    foreign.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<p>foreign</p>" });
  });
  const popups: string[] = [];
  context.on("page", (p) => popups.push(p.url()));
  const outcome = await view.evaluate(() => {
    const refused = (steer: () => void) => {
      try {
        steer();
        return false;
      } catch {
        return true;
      }
    };
    return {
      top: refused(() => {
        (top as Window).location.href = "https://foreign.example/top";
      }),
      parent: refused(() => {
        (parent as Window).location.href = "https://foreign.example/parent";
      }),
      opened: window.open("https://foreign.example/open", "_blank") !== null,
    };
  });
  expect(outcome).toEqual({ top: true, parent: true, opened: false });
  // Nothing arrived late either.
  await page.waitForTimeout(500);
  expect(popups).toEqual([]);
  expect(foreign).toEqual([]);
  expect(new URL(page.url()).hostname).toBe("app.oh.localhost");
  await expect(page.getByTestId("view-frame")).toBeVisible();
});

async function frameByUrl(page: Page, url: RegExp) {
  for (let i = 0; i < 100; i++) {
    const frame = page.frames().find((f) => url.test(f.url()));
    if (frame) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`no frame ${url}`);
}
