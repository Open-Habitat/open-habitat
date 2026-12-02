# Result

## Cause

The hand-off is fine. WebKit decides whether a frame's cookie is third-party
by the registrable domain of the public suffix list, not by what its own
fetch metadata reports. Under a suffix the list does not carry (`.localhost`,
`.test`, and so the browser suite's `*.oh.localhost`), it counts every host
as a site of its own, so `app.oh.localhost` framing `oh-view-….oh.localhost`
is a third-party frame and the `__Host-oh-view` cookie from the `303` is
never stored, although both requests say `Sec-Fetch-Site: same-site`.

A minimal lab (plain Node HTTPS server, Playwright 1.63 WebKit) varied one
thing at a time. The cookie is dropped under `*.oh.localhost` and
`*.lab.test` whether or not the iframe is sandboxed, with or without a CSP
sandbox on the redirect, with `SameSite=None` or `Lax`, and with or without
the `__Host-` prefix. It is stored and sent when the same frame is opened as
the top page, and in the frame as soon as the names sit under `example.com`
(`app.example.com` framing `view.example.com` or `x.views.example.com`,
sandboxed, with the CSP sandbox). The redirect shape, `SameSite` and the
sandbox play no part.

So on an installation that follows the operator guide (a same-site view
namespace under a public registrable domain, `oh-view-*.example.org` beside
`app.example.org`) WebKit opens private views; on one whose names sit under
an internal suffix, or whose view namespace is in another registrable
domain, it does not.

## Change

- `web/tests/view-frames.spec.ts` serves its hosts under `oh.example.com`
  (through `BROWSER_HOST_EDITOR_DOMAIN`) so that the names fall on the list
  as an installation's do, and the WebKit skip of the panel case is gone.
  Every engine and the page's own requests reach the listener through the
  worker's CONNECT proxy, set as a context option: with a launch-level proxy
  a browser shared by several workers (a remote Playwright server) sent one
  worker's pages to another worker's host.
- `web/playwright.engines.config.ts` takes `OH_PLAYWRIGHT_WS` to run the
  Firefox and WebKit projects against a Playwright server that has their
  system libraries, such as the pinned `mcr.microsoft.com/playwright` image.
- `docs/operations.md` says what same-site means for the view namespace and
  what WebKit browsers show when it is not; the cookie's comment in
  `internal/gateway/views_linux.go` says the same.

No gateway behavior changed: the view cookie, its scope, the hand-off and the
owner check are as they were, so a view host still never receives the app's
session and a private view still needs its owner's hand-off.

## Verification

- `playwright.engines.config.ts`, all three engines, `OH_BROWSER_WORKERS=2`,
  `--repeat-each 3`: 18 passed. Firefox and WebKit ran against
  `npx playwright run-server` in the pinned `mcr.microsoft.com/playwright`
  image on the host network (`OH_PLAYWRIGHT_WS`); Chromium ran locally.
- Before the change, with the skip removed, the WebKit panel case failed at
  the first assertion as the issue describes.
- `./scripts/test-focused.sh --area browser --spec view-frames.spec.ts`
  (the ordinary Chromium suite): 2 passed.
- Lab script and its output: `/var/tmp/agent-keep/webkit-view-session-cookie/`
  on the host that ran this round.

Not run: desktop or iOS Safari itself. The claim that Safari behaves as
Playwright's Linux WebKit build rests on the shared engine rule; the try-list
line for the test server checks it on a real installation.

## Decisions for later review

- **Document the constraint rather than validate it.** Host apply could
  refuse a view template whose names do not share the app's registrable
  domain on the list, but that needs a public suffix dependency (or a copy of
  the list) in the host tooling, and the editor's template already leaves
  same-site naming to the operator. Alternative: add the check, perhaps as a
  warning. Chosen: the guide states it, since a pilot installation on a
  public domain is unaffected.
- **No cookie-free fallback for internal names.** A view could carry its
  session in the URL instead of a cookie on such installations, but that
  turns a host-only HttpOnly cookie into a bearer secret readable by the
  view's own scripts and is a session-boundary change. Not built.
- **`oh.example.com` in the spec.** A reserved documentation domain under
  `.com`; the names never reach DNS because every request goes through the
  worker's proxy.

## Review

An independent evidence-gated review (one finder model, routine rigor; the
diff changes no gateway behavior) found one defect: the guide named
`.home.arpa` as an unlisted suffix, but the current public suffix list
carries `home.arpa`. It was removed from the examples. The finder found
nothing in the spec's assertions, the proxy (Playwright's request context
inherits the context proxy, which connects only to loopback) or the session
boundary.
