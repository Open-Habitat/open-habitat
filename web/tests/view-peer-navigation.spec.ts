import { createSocket } from "node:dgram";
import { workerHostPort } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { createHostTest, expect, type Page } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// A view's script has no fetch, socket or worker (connect-src 'none'). These
// cases check its other ways out of the page: peer connections and steering
// the frame, the app or new windows, and that the connection policy the
// views send (Connection-Allowlist, for browsers that handle it) leaves
// ordinary links and downloads working. Real Chromium against the real gateway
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
  await openWorkspacePage(page, "ordinary-dir");
  const target = await startEmptyConversation(page);
  // The fixture publishes a transient offer: open the receiving page before
  // the agent shares, rather than expecting it in a later initial snapshot.
  await openedConversation(page);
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

test("a view host asks the browser to keep to its own origin", async ({
  page,
}) => {
  const seen: { url: string; policy: string | undefined }[] = [];
  page.on("response", (res) => {
    if (res.url().includes("oh-view-")) {
      seen.push({
        url: res.url(),
        policy: res.headers()["connection-allowlist"],
      });
    }
  });
  await openView(page);
  expect(seen.length).toBeGreaterThan(1);
  // Every response of the view's host, scripts and styles too.
  expect(seen.filter((r) => r.policy !== "(response-origin)")).toEqual([]);
});

test("a view's srcdoc frames and SVG documents cannot open a peer connection", async ({
  page,
  context,
}) => {
  const view = await openView(page);
  const server = await stun();
  try {
    expect(await page.evaluate(`(${gather})(${server.port})`)).toBe("ran");
    expect(server.packets.length).toBeGreaterThan(0);
    server.packets.length = 0;

    // A frame built from markup is never fetched, so no page of the view's
    // own carries a guard into it. It reports back that its script ran.
    await view.evaluate(
      (markup) => {
        addEventListener("message", (e) => {
          document.body.dataset.srcdoc = String(e.data);
        });
        const f = document.createElement("iframe");
        f.srcdoc = markup;
        document.body.appendChild(f);
      },
      `<script>Promise.resolve((${gather})(${server.port})).then(
        (r) => parent.postMessage(String(r), "*"),
        (e) => parent.postMessage("threw", "*"))</script>`,
    );
    // An SVG document with a script of its own, as a page of its own (a
    // frame of a view cannot load one: only HTML pages may be framed).
    const opened = await context.newPage();
    await opened.goto(new URL(`peer.svg#${server.port}`, view.url()).href);
    await expect(opened.locator("svg")).toHaveAttribute("data-script", "yes");
    await expect
      .poll(() =>
        view.evaluate(() => document.body.dataset.srcdoc ?? "").catch(() => ""),
      )
      .not.toBe("");
    await page.waitForTimeout(2500);
    expect(server.packets).toEqual([]);
  } finally {
    server.close();
  }
});

test("a view opened on its own cannot navigate itself to another origin", async ({
  page,
  context,
}) => {
  const view = await openView(page);
  const foreign: string[] = [];
  await context.route("https://foreign.example/**", (route) => {
    foreign.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<p>foreign</p>" });
  });
  // Control: the route does see a navigation that is allowed.
  const control = await context.newPage();
  await control.goto("https://foreign.example/control");
  expect(foreign).toEqual(["https://foreign.example/control"]);
  foreign.length = 0;

  // Each way of leaving gets a page of its own: a refused navigation leaves
  // an error page behind, which has no policy of its own.
  const ways: Record<string, () => void> = {
    location: () => {
      location.href = "https://foreign.example/location";
    },
    link: () => {
      const a = document.createElement("a");
      a.href = "https://foreign.example/link";
      document.body.appendChild(a);
      a.click();
    },
    refresh: () => {
      const m = document.createElement("meta");
      m.httpEquiv = "refresh";
      m.content = "0;url=https://foreign.example/refresh";
      document.head.appendChild(m);
    },
  };
  for (const way of Object.values(ways)) {
    const opened = await context.newPage();
    await opened.goto(view.url());
    await expect(opened.locator("body")).toHaveAttribute("data-script", "yes");
    await opened.evaluate(way);
    await opened.waitForTimeout(800);
  }
  expect(foreign).toEqual([]);
});

test("links in a view to its own files and downloads leave the browser running", async ({
  page,
  context,
}) => {
  const view = await openView(page);
  // A file the host announces as opaque octets turns a navigation into a
  // download, with and without the attribute, in the app's frame and in a
  // page opened on its own.
  const links = () => {
    for (const download of [false, true]) {
      const a = document.createElement("a");
      a.href = "data.dat";
      if (download) a.download = "";
      document.body.appendChild(a);
      a.click();
    }
  };
  await view.evaluate(links);
  const opened = await context.newPage();
  await opened.goto(view.url());
  await expect(opened.locator("body")).toHaveAttribute("data-script", "yes");
  await opened.evaluate(links);
  await page.waitForTimeout(1000);
  // Both pages still answer, and an ordinary page link still navigates.
  expect(await opened.evaluate(() => document.readyState)).toBe("complete");
  expect(await view.evaluate(() => document.readyState)).toBe("complete");
  // Follow the export's ordinary Home link, not a Playwright goto: Chromium
  // applies the connection policy to a navigation from the view document.
  const frameSelector = '[data-testid="view-frame"]';
  const card = page.getByTestId("view-offer");
  const ownTab = context.waitForEvent("page");
  await card.hover();
  await card.getByTestId("offer-open-tab").click();
  const tab = await ownTab;
  for (const document of [
    page.frameLocator(frameSelector),
    tab.frameLocator(frameSelector),
    opened,
  ]) {
    await expect(document.locator("body")).toHaveAttribute(
      "data-script",
      "yes",
    );
    await document.locator("#bundle").click();
    await expect(document.locator("body")).toHaveAttribute(
      "data-rendered",
      "yes",
    );
    await document.locator("#home").click();
    await expect(document.locator("body")).toHaveAttribute(
      "data-script",
      "yes",
    );
    await expect(document.locator("body")).toHaveAttribute(
      "data-image",
      "loaded",
    );
  }
});

async function frameByUrl(page: Page, url: RegExp) {
  for (let i = 0; i < 100; i++) {
    const frame = page.frames().find((f) => url.test(f.url()));
    if (frame) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`no frame ${url}`);
}
