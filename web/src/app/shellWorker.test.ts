import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  precacheList,
  shellVersion,
  workerSource,
} from "../../scripts/shell-worker.mjs";

const template = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../../worker/shell-worker.js"),
  "utf8",
);
const shell = `<!doctype html><script src="/theme-bootstrap.js"></script>
<script type="module" src="/assets/index-AbCd1234.js"></script>
<link rel="modulepreload" href="/assets/Icon-ZyXw9876.js">
<link rel="stylesheet" href="/assets/app-QqQq1111.css">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/assets/favicon-Abcdefgh.svg">
<div id="root"></div><script src="/landing-bootstrap.js"></script>`;
const list = precacheList(shell);

describe("the build side", () => {
  it("caches what the shell names that is hashed or a bootstrap script, and no more", () => {
    expect(list).toEqual([
      "/",
      "/assets/Icon-ZyXw9876.js",
      "/assets/app-QqQq1111.css",
      "/assets/favicon-Abcdefgh.svg",
      "/assets/index-AbCd1234.js",
      "/landing-bootstrap.js",
      "/theme-bootstrap.js",
    ]);
  });
  it("refuses a shell that stopped naming a bootstrap script", () => {
    expect(() =>
      precacheList(shell.replace("/theme-bootstrap.js", "/x.js")),
    ).toThrow();
  });
  it("versions the shell by everything it loads", () => {
    const a = shellVersion(shell, list, [Buffer.from("a"), Buffer.from("b")]);
    expect(a).toBe(
      shellVersion(shell, list, [Buffer.from("a"), Buffer.from("b")]),
    );
    expect(a).not.toBe(
      shellVersion(shell, list, [Buffer.from("a"), Buffer.from("c")]),
    );
    expect(a).not.toBe(
      shellVersion(`${shell} `, list, [Buffer.from("a"), Buffer.from("b")]),
    );
  });
  it("fills in the worker's placeholders and still parses", () => {
    const source = workerSource(template, "v1", list);
    expect(source).toContain('const VERSION = "v1"');
    expect(source).toContain(JSON.stringify(list));
    expect(() => new Function(source)).not.toThrow();
    expect(() => workerSource("const VERSION = 1;", "v", list)).toThrow();
  });
});

const origin = "https://host.test";
type Listener = (event: unknown) => void;

function basic(
  body: string,
  init: { status?: number; type?: string; redirected?: boolean } = {},
) {
  const response = new Response(body, {
    status: init.status ?? 200,
    headers: { "content-type": init.type ?? "application/javascript" },
  });
  Object.defineProperty(response, "type", { value: "basic" });
  Object.defineProperty(response, "redirected", {
    value: init.redirected ?? false,
  });
  return response;
}

/** The worker, run against a fake service worker scope. */
function boot(
  network: (request: {
    url: string;
    signal?: AbortSignal;
  }) => Promise<Response>,
) {
  const listeners: Record<string, Listener> = {};
  const store = new Map<string, Map<string, Response>>();
  const key = (k: string | { url: string }) =>
    new URL(typeof k === "string" ? k : k.url, origin).pathname;
  const caches = {
    open: async (name: string) => {
      if (!store.has(name)) store.set(name, new Map());
      const entries = store.get(name) as Map<string, Response>;
      return {
        put: async (k: string, r: Response) => void entries.set(key(k), r),
        match: async (k: string | { url: string }) =>
          entries.get(key(k))?.clone(),
      };
    },
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
  };
  const calls: string[] = [];
  const fetchStub = (
    input: string | { url: string },
    init?: { signal?: AbortSignal },
  ) => {
    const url = new URL(typeof input === "string" ? input : input.url, origin)
      .href;
    calls.push(url);
    return network({ url, signal: init?.signal });
  };
  const self = {
    location: { origin },
    addEventListener: (type: string, fn: Listener) => {
      listeners[type] = fn;
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => undefined) },
  };
  new Function("self", "caches", "fetch", workerSource(template, "v1", list))(
    self,
    caches,
    fetchStub,
  );
  const waits: Promise<unknown>[] = [];
  const lifecycle = async (type: string) => {
    waits.length = 0;
    listeners[type]({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  /** The response the worker gives a request, or undefined when it does not handle it. */
  const ask = async (
    url: string,
    init: {
      mode?: string;
      method?: string;
      headers?: Record<string, string>;
    } = {},
  ) => {
    let answered: Promise<Response> | undefined;
    listeners.fetch({
      request: {
        url: new URL(url, origin).href,
        method: init.method ?? "GET",
        mode: init.mode ?? "no-cors",
        headers: new Headers(init.headers),
      },
      respondWith: (p: Promise<Response>) => {
        answered = p;
      },
    });
    return answered && (await answered);
  };
  return { self, store, calls, lifecycle, ask };
}

const goodNetwork = async ({ url }: { url: string }) => {
  const path = new URL(url).pathname;
  return /\.[a-z]+$/.test(path)
    ? basic(`file ${path}`)
    : basic(shell, { type: "text/html; charset=utf-8" });
};

afterEach(() => vi.useRealTimers());

describe("what the worker answers", () => {
  it("leaves everything with authority or another origin to the browser", async () => {
    const w = boot(goodNetwork);
    for (const [url, init] of [
      ["/api/v1/snapshot", {}],
      ["/api/v1/events?after=1", {}],
      ["/auth/session", {}],
      ["/events", {}],
      ["/api/v1/snapshot", { mode: "navigate" }],
      ["/auth/github/callback?code=1", { mode: "navigate" }],
      ["/link", { mode: "navigate" }],
      ["/view?id=1", { mode: "navigate" }],
      ["/offer?id=1", { mode: "navigate" }],
      ["/setup", { mode: "navigate" }],
      ["/new/kotisivu", { mode: "navigate" }],
      ["/n/entry", { mode: "navigate" }],
      ["/", { method: "POST" }],
      ["/assets/index-AbCd1234.js", { method: "POST" }],
      ["/assets/index-AbCd1234.js", { headers: { range: "bytes=0-9" } }],
      ["/assets/index-AbCd1234.js?x=1", {}],
      ["/assets/notahash.js", {}],
      ["/pdf-decoders/jbig2.wasm", {}],
      ["/sw.js", {}],
      ["/manifest.webmanifest", {}],
      ["/", {}],
      ["https://view.test/assets/index-AbCd1234.js", {}],
      ["https://view.test/workspaces", { mode: "navigate" }],
    ] as const)
      expect(
        await w.ask(url, init),
        `${init.method ?? "GET"} ${url}`,
      ).toBeUndefined();
    expect(w.calls).toEqual([]);
  });

  it("serves a navigation from the network while the host answers, and keeps no copy of it", async () => {
    const w = boot(goodNetwork);
    for (const path of [
      "/",
      "/workspaces/ws_abc?conversation=pi:1",
      "/settings/tili",
      "/agents/pi:1",
    ])
      expect(await (await w.ask(path, { mode: "navigate" }))?.text()).toContain(
        'id="root"',
      );
    expect([...w.store.keys()]).toEqual([]);
  });

  it("answers a failed, stalled or gateway-down navigation with the shell the build precached", async () => {
    let mode: "down" | "stall" | "bad" | "missing" | "ok" = "ok";
    const w = boot(({ url, signal }) => {
      if (new URL(url).pathname !== "/" && mode !== "ok" && !signal)
        return goodNetwork({ url });
      if (mode === "down") return Promise.reject(new TypeError("offline"));
      if (mode === "stall")
        return new Promise((_, no) =>
          signal?.addEventListener("abort", () => no(new Error("aborted"))),
        );
      if (mode === "bad")
        return Promise.resolve(
          basic("down", { status: 502, type: "text/html" }),
        );
      if (mode === "missing")
        return Promise.resolve(
          basic("none", { status: 404, type: "text/html" }),
        );
      return goodNetwork({ url });
    });
    await w.lifecycle("install");
    mode = "down";
    expect(
      await (await w.ask("/workspaces/ws_abc", { mode: "navigate" }))?.text(),
    ).toContain('id="root"');
    expect(
      await (
        await w.ask(`/shared/s${"a".repeat(26)}`, { mode: "navigate" })
      )?.text(),
    ).toContain('id="root"');
    mode = "bad";
    expect(
      await (await w.ask("/settings", { mode: "navigate" }))?.text(),
    ).toContain('id="root"');
    // A host that answers, even with an error, speaks for itself.
    mode = "missing";
    const missing = await w.ask("/workspaces/nope", { mode: "navigate" });
    expect(missing?.status).toBe(404);
    vi.useFakeTimers();
    mode = "stall";
    const stalled = w.ask("/", { mode: "navigate" });
    await vi.advanceTimersByTimeAsync(4001);
    expect(await (await stalled)?.text()).toContain('id="root"');
  });

  it("with no precached shell a failed navigation is the browser's own error", async () => {
    const w = boot(() => Promise.reject(new TypeError("offline")));
    expect((await w.ask("/", { mode: "navigate" }))?.type).toBe("error");
  });

  it("serves a hashed file from the cache without asking again, and caches only plain files", async () => {
    let page = false;
    const w = boot(async ({ url }) =>
      page
        ? basic("<html>portal</html>", { type: "text/html" })
        : goodNetwork({ url }),
    );
    expect(await (await w.ask("/assets/Lazy-AbCd1234.js"))?.text()).toBe(
      "file /assets/Lazy-AbCd1234.js",
    );
    const asked = w.calls.length;
    expect(await (await w.ask("/assets/Lazy-AbCd1234.js"))?.text()).toBe(
      "file /assets/Lazy-AbCd1234.js",
    );
    expect(w.calls.length).toBe(asked);
    // A captive portal answering a file's address with a page is not cached.
    page = true;
    await w.ask("/assets/Other-AbCd1234.js");
    expect([...(w.store.get("oh-shell-v1")?.keys() ?? [])]).toEqual([
      "/assets/Lazy-AbCd1234.js",
    ]);
  });

  it("takes an unhashed bootstrap script from the network, and from the cache only without one", async () => {
    let up = true;
    const w = boot(async ({ url }) => {
      if (!up) throw new TypeError("offline");
      if (new URL(url).pathname === "/") return goodNetwork({ url });
      return basic(`boot ${new URL(url).pathname} ${w.calls.length}`);
    });
    await w.lifecycle("install");
    const fresh = await (await w.ask("/theme-bootstrap.js"))?.text();
    up = false;
    const cached = await (await w.ask("/theme-bootstrap.js"))?.text();
    expect(fresh).toContain("boot /theme-bootstrap.js");
    expect(cached).toContain("boot /theme-bootstrap.js");
    // a file the build never cached: the failure is the browser's
    await expect(w.ask("/landing-bootstrap.js?x")).resolves.toBeUndefined();
  });
});

describe("installing", () => {
  it("precaches the build's files and the shell, nothing else, and takes over at once", async () => {
    const w = boot(goodNetwork);
    await w.lifecycle("install");
    expect([...(w.store.get("oh-shell-v1")?.keys() ?? [])].sort()).toEqual(
      [...list].sort(),
    );
    expect(w.self.skipWaiting).toHaveBeenCalled();
    expect(w.calls.length).toBe(list.length);
  });

  it("does not install a captive portal's page as a build file", async () => {
    const w = boot(async ({ url }) =>
      new URL(url).pathname.endsWith(".css")
        ? basic("<html>portal</html>", { type: "text/html" })
        : goodNetwork({ url }),
    );
    await expect(w.lifecycle("install")).rejects.toThrow();
    expect(w.store.has("oh-shell-v1")).toBe(false);
    expect(w.self.skipWaiting).not.toHaveBeenCalled();
  });

  it("does not install a redirected or failed answer", async () => {
    for (const bad of [
      basic("x", { redirected: true }),
      basic("x", { status: 500 }),
    ]) {
      const w = boot(async ({ url }) =>
        new URL(url).pathname.startsWith("/assets/Icon")
          ? bad
          : goodNetwork({ url }),
      );
      await expect(w.lifecycle("install")).rejects.toThrow();
    }
  });

  it("does not install against a shell that names files of another build", async () => {
    const w = boot(async ({ url }) =>
      new URL(url).pathname === "/"
        ? basic(shell.replace("index-AbCd1234", "index-NEWNEW11"), {
            type: "text/html",
          })
        : goodNetwork({ url }),
    );
    await expect(w.lifecycle("install")).rejects.toThrow(
      /not part of this build/,
    );
  });

  it("does not install something that is not the app's shell", async () => {
    const w = boot(async ({ url }) =>
      new URL(url).pathname === "/"
        ? basic("<html>portal</html>", { type: "text/html" })
        : goodNetwork({ url }),
    );
    await expect(w.lifecycle("install")).rejects.toThrow();
  });

  it("activating removes the other builds' caches and only those", async () => {
    const w = boot(goodNetwork);
    w.store.set("oh-shell-old", new Map());
    w.store.set("someone-elses", new Map());
    await w.lifecycle("activate");
    expect([...w.store.keys()].sort()).toEqual(["someone-elses"]);
    expect(w.self.clients.claim).toHaveBeenCalled();
  });
});
