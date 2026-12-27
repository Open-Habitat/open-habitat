import { createServer } from "node:http";
import { type AddressInfo, connect, type Socket } from "node:net";
import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { createHostTest, expect, type Frame, type Page } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// A view's frames (ADR 0032) against the real gateway and daemon: a view may
// frame its own pages by URL and data:/blob: documents, in the panel, the own
// tab and at its public address, and nothing else; a refused frame leaves the
// rest of the view in use. The view's document is sandboxed with an opaque
// origin, so its own page loads in a frame only because the gateway leaves
// frame-ancestors off a non-entry page fetched as a frame; that is the part
// each browser engine has to agree with. Same-UID synthetic evidence.
// `playwright.engines.config.ts` runs this spec in Firefox (and WebKit where
// its system libraries are installed).
//
// The hosts sit under a registrable domain on the public suffix list, as an
// installation's do. WebKit decides whether a frame's cookie is third-party
// by that list and, under a name it does not list (such as *.localhost),
// counts every host as a site of its own, so it would refuse the view's
// cookie in the app's frame although fetch metadata calls it same-site.
// The names never reach DNS: every engine is sent to the listener below.
const domain = "oh.example.com";
// View hosts have the app's port only on its listener: the app names them
// without one. Every engine, and the page's own requests, reach the listener
// through this worker's CONNECT proxy, which sends every name there. It is a
// context option, not a launch option, so a browser shared by several
// workers (a remote Playwright server) still keeps each on its own host.
const test = createHostTest(false, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_LINKS: "1",
  BROWSER_HOST_EDITOR_DOMAIN: domain,
}).extend<object, { listenerProxy: { url: string; reached: string[] } }>({
  listenerProxy: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixture's parameters
    async ({}, use) => {
      const proxy = createServer();
      // Every name a browser really set out to reach.
      const reached: string[] = [];
      proxy.on("connect", (req, client: Socket, head: Buffer) => {
        reached.push(req.url ?? "");
        const upstream = connect(port, "127.0.0.1", () => {
          client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
          upstream.write(head);
          upstream.pipe(client);
          client.pipe(upstream);
        });
        upstream.on("error", () => client.destroy());
        client.on("error", () => upstream.destroy());
      });
      await new Promise<void>((done) => proxy.listen(0, "127.0.0.1", done));
      const { port: proxyPort } = proxy.address() as AddressInfo;
      await use({ url: `http://127.0.0.1:${proxyPort}`, reached });
      proxy.close();
    },
    { scope: "worker" },
  ],
});
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.${domain}:${port}`;
test.use({
  baseURL: app,
  ignoreHTTPSErrors: true,
  viewport: { width: 1366, height: 800 },
  locale: "fi-FI",
  proxy: async ({ listenerProxy }, use) =>
    use({ server: listenerProxy.url, bypass: "" }),
});

async function offered(page: Page): Promise<string> {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await openedConversation(page);
  const target = new URL(page.url()).searchParams.get("conversation") ?? "";
  const res = await page.request.get(
    `/fixture/view?target=${encodeURIComponent(target)}`,
  );
  expect(res.status()).toBe(200);
  return (await res.json()).view_id;
}

const viewFrame = (page: Page) => {
  const frame = page
    .frames()
    .find(
      (f) => f.parentFrame() === page.mainFrame() && /oh-view-/.test(f.url()),
    );
  if (!frame) throw new Error("missing view frame");
  return frame;
};

// The headers each view page was served with, by file name.
function policies(page: Page): Map<string, string> {
  const seen = new Map<string, string>();
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.hostname.startsWith("oh-view-") && url.pathname.endsWith(".html"))
      seen.set(
        url.pathname.split("/").pop() ?? "",
        response.headers()["content-security-policy"] ?? "",
      );
  });
  return seen;
}

function embed(src: string) {
  const frame = document.createElement("iframe");
  frame.src = src;
  document.body.append(frame);
}

const outside = (reached: string[]) =>
  reached.filter((name) => name.startsWith("foreign.example"));

/** Runs inside a frame made from markup: tries each way out of it and tells
 * the page that made the frame what happened. */
async function wayOut(kind: string, app: string) {
  const violations: string[] = [];
  addEventListener("securitypolicyviolation", (e) =>
    violations.push(e.effectiveDirective),
  );
  const attempt = async (act: () => unknown) => {
    try {
      const late = new Promise((r) => setTimeout(r, 3000, "no answer"));
      return (await Promise.race([act(), late])) === "no answer"
        ? "no answer"
        : "open";
    } catch {
      return "refused";
    }
  };
  const image = (src: string) =>
    new Promise((loaded, failed) => {
      const img = new Image();
      img.onload = loaded;
      img.onerror = failed;
      img.src = src;
    });
  const frame = (src: string) => {
    const f = document.createElement("iframe");
    f.src = src;
    document.body.append(f);
  };
  const result: Record<string, unknown> = {
    origin: self.origin,
    fetchOutside: await attempt(() =>
      fetch("https://foreign.example/fetch", { mode: "no-cors" }),
    ),
    fetchApp: await attempt(() => fetch(`${app}/api/v1/views`)),
    imageOutside: await attempt(() => image("https://foreign.example/i.png")),
    imageApp: await attempt(() => image(`${app}/favicon.ico`)),
    localStorage: await attempt(() => localStorage.length),
    indexedDB: await attempt(() => {
      const open = indexedDB.open("x");
      return new Promise((done, failed) => {
        open.onsuccess = done;
        open.onerror = failed;
      });
    }),
    // WebKit reads an empty string where the others refuse.
    cookie: await attempt(() => {
      // biome-ignore lint/suspicious/noDocumentCookie: the old way is the way tried.
      document.cookie = "kept=1";
      if (!document.cookie) throw new Error("not kept");
    }),
    parent: await attempt(() => parent.document.title),
    top: await attempt(() => (top as Window).document.title),
    steerTop: await attempt(() => {
      (top as Window).location.href = "https://foreign.example/top";
    }),
    popup: await attempt(() => {
      if (!window.open("https://foreign.example/popup")) throw new Error();
    }),
  };
  // Some engines throw here and others fail later; the count below tells.
  await attempt(() => new WebSocket("wss://foreign.example/socket"));
  await attempt(() =>
    navigator.sendBeacon("https://foreign.example/beacon", "x"),
  );
  frame("https://foreign.example/framed");
  frame(`${app}/workspaces`);
  frame(
    `data:text/html,${encodeURIComponent('<iframe src="https://foreign.example/deeper"></iframe>')}`,
  );
  const form = document.createElement("form");
  form.action = "https://foreign.example/form";
  document.body.append(form);
  form.submit();
  await new Promise((r) => setTimeout(r, 1500));
  result.frames = violations.filter((d) =>
    /^(frame|child)-src$/.test(d),
  ).length;
  result.connects = violations.filter((d) => d === "connect-src").length;
  result.images = violations.filter((d) => d === "img-src").length;
  parent.postMessage({ kind, result }, "*");
  location.href = "https://foreign.example/leave";
}

/** The policy of a frame the view makes from markup, against one it makes as
 * srcdoc: it is confined in the same way. */
async function confined(
  view: Frame | Page,
  reached: string[],
  kinds: string[],
) {
  for (const kind of kinds) {
    const markup = `<!doctype html><body><script>(${wayOut})(${JSON.stringify(kind)}, ${JSON.stringify(app)})</script>`;
    const result = await view.evaluate(
      ({ kind, markup }) =>
        new Promise<Record<string, unknown>>((done) => {
          addEventListener("message", (e) => {
            if (e.data?.kind === kind) done(e.data.result);
          });
          const f = document.createElement("iframe");
          if (kind === "srcdoc") f.srcdoc = markup;
          else if (kind === "data")
            f.src = `data:text/html,${encodeURIComponent(markup)}`;
          else
            f.src = URL.createObjectURL(
              new Blob([markup], { type: "text/html" }),
            );
          document.body.append(f);
        }),
      { kind, markup },
    );
    await new Promise((r) => setTimeout(r, 500));
    expect(result, kind).toMatchObject({
      origin: "null",
      fetchOutside: "refused",
      fetchApp: "refused",
      imageOutside: "refused",
      imageApp: "refused",
      localStorage: "refused",
      indexedDB: "refused",
      cookie: "refused",
      parent: "refused",
      top: "refused",
      steerTop: "refused",
      popup: "refused",
    });
    expect(result.frames, kind).toBeGreaterThanOrEqual(2);
    // Both fetches, the socket and the beacon; both images.
    expect(result.connects, kind).toBe(4);
    expect(result.images, kind).toBe(2);
  }
  expect(outside(reached)).toEqual([]);
}

test("a data: or blob: frame is confined as a srcdoc frame is", async ({
  page,
  context,
  browserName,
  listenerProxy: { reached },
}) => {
  // Three kinds in three pages, each waiting for what might still leave.
  test.setTimeout(90_000);
  const viewId = await offered(page);
  // Control: an allowed navigation to the outside name does arrive.
  const control = await context.newPage();
  await control.goto("https://foreign.example/control").catch(() => {});
  expect(outside(reached).length).toBeGreaterThan(0);
  await control.close();
  reached.length = 0;

  const card = page.locator(
    `[data-testid="view-offer"][data-view-id="${viewId}"]`,
  );
  await card.getByTestId("offer-open").click();
  await expect(
    page.frameLocator('[data-testid="view-frame"]').locator("body"),
  ).toHaveAttribute("data-script", "yes");
  // WebKit holds a blob: document to the frame-ancestors of the page that made
  // it, so it never loads from the entry, or from a page opened on its own.
  const everyKind = ["srcdoc", "data", "blob"];
  const kept = browserName === "webkit" ? ["srcdoc", "data"] : everyKind;
  await confined(viewFrame(page), reached, kept);
  // Another page of the view carries no frame-ancestors in the app's frame.
  const nested = page
    .frameLocator('[data-testid="view-frame"]')
    .locator("body");
  await viewFrame(page).evaluate(() => {
    location.href = "nested.html";
  });
  await expect(nested).toHaveAttribute("data-nested", "part:200");
  await confined(viewFrame(page), reached, everyKind);

  await card.hover();
  await card.getByTestId("view-public").click();
  await expect(card).toHaveAttribute("data-public", "true");
  const opened = context.waitForEvent("page");
  await card.hover();
  await card.getByTestId("offer-open-tab").click();
  const reader = await opened;
  await expect(reader).toHaveURL(/^https:\/\/oh-view-.*\/index\.html$/);
  await expect(reader.locator("body")).toHaveAttribute("data-script", "yes");
  await confined(reader, reached, kept);
});

test("a view frames its own page in the panel and the own tab, and a refused frame leaves it", async ({
  page,
  context,
  browserName,
}) => {
  await offered(page);
  const csp = policies(page);
  // Anything a foreign site would serve is recorded, never shown.
  const foreign: string[] = [];
  await context.route("https://foreign.example/**", (route) => {
    foreign.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<p>foreign</p>" });
  });
  const card = page.getByTestId("view-offer");
  await card.getByTestId("offer-open").click();
  const body = page.frameLocator('[data-testid="view-frame"]').locator("body");
  await expect(body).toHaveAttribute("data-script", "yes");
  const viewOrigin = new URL(viewFrame(page).url()).origin;

  // A sibling page by URL: it loads inside the view at its own width and
  // the view stays up past the panel's 3 s answer window.
  await viewFrame(page).evaluate(() => {
    location.href = "nested.html";
  });
  await expect(body).toHaveAttribute("data-nested", "part:200");
  await page.waitForTimeout(3500);
  await expect(page.getByTestId("view-frame")).toBeVisible();
  // Only the framed page dropped frame-ancestors; the entry keeps the app.
  expect(csp.get("part.html")).not.toContain("frame-ancestors");
  expect(csp.get("part.html")).toContain(
    `frame-src ${viewOrigin} data: blob:;`,
  );
  expect(csp.get("index.html")).toContain(`frame-ancestors ${app}`);

  const note = page.getByTestId("view-part-blocked");
  await expect(note).toHaveCount(0);

  // A page with its own names for what a window has frames its files too.
  // This is what once took the view away, after 1.5 s.
  await viewFrame(page).evaluate(() => {
    location.href = "names.html";
  });
  await expect(body).toHaveAttribute("data-nested", "part:200");
  await page.waitForTimeout(3500);
  await expect(page.getByTestId("view-frame")).toBeVisible();
  await expect(note).toHaveCount(0);
  const written = body.locator("#note");
  await written.fill("puolivalmis");

  // A refusal deeper down, in the framed page: the view stays with what the
  // person wrote, and a line below it says that a part is missing.
  const part = page.frames().find((f) => f.url().endsWith("/part.html"));
  await part?.evaluate(embed, "https://foreign.example/deep");
  await expect(note).toBeVisible();
  await expect(written).toHaveValue("puolivalmis");
  await expect(body.frameLocator("#part").locator("#part")).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="view-panel"]')
        // The agent's own page is not Habitat's markup.
        .exclude('[data-testid="view-frame"]')
        .analyze()
    ).violations,
  ).toEqual([]);

  // On a phone the line is below the view, inside the window.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(note).toBeInViewport({ ratio: 1 });
  const [frameBox, noteBox] = [
    await page.getByTestId("view-frame").boundingBox(),
    await note.boundingBox(),
  ];
  expect((frameBox?.y ?? 0) + (frameBox?.height ?? 0)).toBeLessThanOrEqual(
    (noteBox?.y ?? 0) + 0.5,
  );
  await expect(written).toHaveValue("puolivalmis");
  await page.setViewportSize({ width: 1366, height: 800 });

  // Habitat's app, another view and an outside page stay refused, each
  // among frames that work: the view's own page, data: and blob:.
  const otherView = `https://oh-view-${"a".repeat(52)}.${domain}:${port}/index.html`;
  for (const target of [
    `${app}/workspaces`,
    otherView,
    "https://foreign.example/phish",
  ]) {
    await page.getByTestId("close-view").click();
    await card.getByTestId("offer-open").click();
    await expect(body).toHaveAttribute("data-script", "yes");
    await expect(note).toHaveCount(0);
    await viewFrame(page).evaluate((src) => {
      const told: string[] = [];
      addEventListener("message", (e) => {
        if (typeof e.data !== "string") return;
        told.push(e.data.split(":")[0]);
        document.body.dataset.told = told.sort().join();
      });
      const say = (what: string) =>
        `<script>parent.postMessage("${what}", "*")</script>`;
      for (const url of [
        "part.html",
        `data:text/html,${encodeURIComponent(say("data"))}`,
        src,
        URL.createObjectURL(new Blob([say("blob")], { type: "text/html" })),
      ]) {
        const frame = document.createElement("iframe");
        frame.src = url;
        document.body.append(frame);
      }
    }, target);
    await expect(body, target).toHaveAttribute(
      "data-told",
      // WebKit keeps a blob: frame of the entry empty.
      browserName === "webkit" ? "data,part" : "blob,data,part",
    );
    await expect(note, target).toBeVisible();
    await expect(page.getByTestId("view-frame")).toBeVisible();
  }
  expect(foreign).toEqual([]);

  // The view's entry keeps the app as its only framer, so its own response
  // refuses. The view's policy did not, so nothing is said; the view stays.
  await page.getByTestId("close-view").click();
  await card.getByTestId("offer-open").click();
  await expect(body).toHaveAttribute("data-script", "yes");
  await viewFrame(page).evaluate(embed, "index.html");
  await page.waitForTimeout(3500);
  await expect(page.getByTestId("view-frame")).toBeVisible();
  await expect(note).toHaveCount(0);

  // A view that navigates itself away has nothing left to show: the notice.
  // Firefox and WebKit tell the app nothing of it, so only Chromium has it.
  await viewFrame(page).evaluate(() => {
    setTimeout(() => {
      location.href = "https://foreign.example/away";
    });
  });
  if (browserName === "chromium") {
    await expect(page.getByTestId("view-blocked")).toBeVisible();
    await expect(page.getByTestId("reopen-view")).toBeFocused();
    await page.getByTestId("reopen-view").click();
    await expect(body).toHaveAttribute("data-script", "yes");
  }
  expect(foreign).toEqual([]);

  // The own tab frames the view on the app's page; its own page works there.
  const opened = context.waitForEvent("page");
  await card.hover();
  await card.getByTestId("offer-open-tab").click();
  const tab = await opened;
  const tabBody = tab
    .frameLocator('[data-testid="view-frame"]')
    .locator("body");
  await expect(tabBody).toHaveAttribute("data-script", "yes");
  await viewFrame(tab).evaluate(() => {
    location.href = "nested.html";
  });
  await expect(tabBody).toHaveAttribute("data-nested", "part:200");
  await viewFrame(tab).evaluate(embed, "https://foreign.example/tab");
  await expect(tab.getByTestId("view-part-blocked")).toBeInViewport({
    ratio: 1,
  });
  await expect(tabBody).toHaveAttribute("data-nested", "part:200");
  expect(foreign).toEqual([]);
});

test("a published view frames its own page at its public address, and nothing else", async ({
  page,
}) => {
  const viewId = await offered(page);
  const card = page.locator(
    `[data-testid="view-offer"][data-view-id="${viewId}"]`,
  );
  await card.hover();
  await card.getByTestId("view-public").click();
  await expect(card).toHaveAttribute("data-public", "true");
  // While public, the own tab opens the content host as the top page, as a
  // recipient's browser does; that host takes no cookie of any kind.
  const opened = page.context().waitForEvent("page");
  await card.hover();
  await card.getByTestId("offer-open-tab").click();
  const reader = await opened;
  await expect(reader).toHaveURL(/^https:\/\/oh-view-.*\/index\.html$/);
  const content = reader.url().replace(/index\.html$/, "");
  const csp = policies(reader);
  const foreign: string[] = [];
  await reader.context().route("https://foreign.example/**", (route) => {
    foreign.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<p>foreign</p>" });
  });
  await reader.goto(`${content}nested.html`);
  const body = reader.locator("body");
  await expect(body).toHaveAttribute("data-nested", "part:200");
  expect(csp.get("part.html")).not.toContain("frame-ancestors");
  expect(csp.get("nested.html")).toContain("frame-ancestors");

  await reader.goto(`${content}names.html`);
  await expect(body).toHaveAttribute("data-nested", "part:200");
  await body.locator("#note").fill("puolivalmis");

  // There is no panel to explain a refusal here; the browser refuses, and
  // the rest of the page stays.
  const refused = reader.evaluate(
    () =>
      new Promise<string>((done) =>
        addEventListener("securitypolicyviolation", (e) =>
          done(e.effectiveDirective),
        ),
      ),
  );
  await reader.evaluate(embed, "https://foreign.example/public");
  expect(await refused).toMatch(/^(frame-src|child-src)$/);
  await expect(body.locator("#note")).toHaveValue("puolivalmis");
  await reader.goto(`${content}index.html`);
  const refusedApp = reader.evaluate(
    () =>
      new Promise<string>((done) =>
        addEventListener("securitypolicyviolation", (e) =>
          done(e.effectiveDirective),
        ),
      ),
  );
  await reader.evaluate(embed, `${app}/workspaces`);
  expect(await refusedApp).toMatch(/^(frame-src|child-src)$/);
  expect(foreign).toEqual([]);
});
