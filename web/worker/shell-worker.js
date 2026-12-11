// The app shell worker. It exists so that the page can be opened, and
// reloaded, without a connection, and for nothing else: it serves the
// content-hashed static build files and the shell document, and it never
// sees anything the host answers per person. The build (scripts/shell-worker.mjs)
// fills in the two placeholders below and serves this file as /sw.js.
//
// What it handles, and what it leaves to the browser:
//  - A navigation to a shell route goes to the network first; the cached
//    shell answers only when the network fails, takes more than a few
//    seconds or says the gateway is down. While the host answers in time the
//    shell is never served from the cache, and web/src/app/bundleRelease.ts
//    (an ordinary fetch, not a navigation, so not handled here) always sees
//    the real served bundle: when the cached shell was the one served, the
//    page's own check still reports a newer bundle, and its banner is the
//    way to the new one.
//  - A GET of a content-hashed file under /assets/ is cache-first; the hash
//    makes a name immutable, so a hit cannot be stale.
//  - The two unhashed bootstrap scripts the shell names are network-first.
//  - Everything else (/api, /auth, the event stream, other origins such as
//    the view and editor origins, every write, ranges) is not answered here:
//    the worker does not call respondWith, so the browser does its own thing.
//
// The caches hold static files only, the same bytes for every person, and
// are keyed by the build, so the previous build's files go with its worker.

const VERSION = "__SHELL_VERSION__";
const PRECACHE = /*__SHELL_PRECACHE__*/ [];
const PREFIX = "oh-shell-";
const CACHE = `${PREFIX}${VERSION}`;
const SHELL = "/";
// A link that answers nothing for this long is treated as down: in-flight
// Wi-Fi often stalls instead of failing.
const NAVIGATION_WAIT_MS = 4000;
const BOOTSTRAP = ["/theme-bootstrap.js", "/landing-bootstrap.js"];
const HASHED = /^\/assets\/[A-Za-z0-9._-]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$/;
// The routes the gateway answers with the shell and the app can open
// without a person present at a sign-in, an offer or a link redemption.
const SHELL_ROUTES = [
  /^\/$/,
  /^\/workspaces(\/|$)/,
  /^\/settings(\/|$)/,
  /^\/agents\/pi:/,
  /^\/operations\//,
  /^\/(administration|resources|shares|schedules)$/,
];

const isShellRoute = (path) => SHELL_ROUTES.some((route) => route.test(path));
const isHtml = (response) =>
  (response.headers.get("content-type") ?? "").startsWith("text/html");
// A file of the host itself that answered plainly. A captive portal answers
// every address with its own page, and a proxy may redirect: neither is a
// build file.
const plain = (response) =>
  response.status === 200 && response.type === "basic" && !response.redirected;

async function precache() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(
      PRECACHE.map(async (path) => {
        const response = await fetch(path, {
          cache: "reload",
          credentials: "omit",
        });
        if (!plain(response)) throw new Error(`${path}: ${response.status}`);
        if (path === SHELL) {
          const body = await response.clone().text();
          if (!isHtml(response) || !body.includes('id="root"'))
            throw new Error("the shell is not the app's");
          // The shell this host serves now must be the one this worker was
          // built with; a newer one makes its own worker.
          for (const [, ref] of body.matchAll(
            /(?:src|href)="(\/assets\/[^"]+)"/g,
          ))
            if (!PRECACHE.includes(ref))
              throw new Error(`${ref} is not part of this build`);
        } else if (isHtml(response)) {
          throw new Error(`${path} is a page, not a build file`);
        }
        await cache.put(path, response);
      }),
    );
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

self.addEventListener("install", (event) => {
  // A new build replaces the old worker at once: the build's navigations are
  // network-first anyway, and the page's own newer-bundle notice (not this
  // worker) tells the person to reload.
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(PREFIX) && name !== CACHE)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

async function fetchWithin(request, ms) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    return await fetch(request, { signal: abort.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function cachedShell() {
  const cache = await caches.open(CACHE);
  return cache.match(SHELL);
}

async function navigation(request) {
  try {
    const response = await fetchWithin(request, NAVIGATION_WAIT_MS);
    // The gateway itself is down behind its proxy: the shell's own retry is
    // better than an error page. Any other answer is the host's own.
    if (![502, 503, 504].includes(response.status)) return response;
  } catch {
    /* Offline, stalled or refused. */
  }
  return (await cachedShell()) ?? Response.error();
}

async function hashed(request) {
  const cache = await caches.open(CACHE);
  const found = await cache.match(request.url);
  if (found) return found;
  // Without credentials, so that what is kept is what anyone is given.
  const response = await fetch(request.url, { credentials: "omit" });
  if (plain(response) && !isHtml(response))
    await cache.put(request.url, response.clone());
  return response;
}

async function bootstrap(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const cache = await caches.open(CACHE);
    const found = await cache.match(new URL(request.url).pathname);
    if (found) return found;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    if (isShellRoute(url.pathname)) event.respondWith(navigation(request));
  } else if (url.search === "" && HASHED.test(url.pathname)) {
    event.respondWith(hashed(request));
  } else if (url.search === "" && BOOTSTRAP.includes(url.pathname)) {
    event.respondWith(bootstrap(request));
  }
});
