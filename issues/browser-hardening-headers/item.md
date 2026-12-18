---
created: 2026-12-17
updated: 2026-12-18
type: improvement
reporter: jari
status: testing
priority: normal
preparation: ready
lane: browser-hardening
---

# Browser hardening: HSTS, app script policy, view navigation and WebRTC, editor extensions

_Source: review_

## Description

Browser-side hardening that the product does not do yet (checked on `main` 17.12.2026):

1. **HSTS.** No `Strict-Transport-Security` header is sent anywhere. Add it on the app, editor and view hosts.
2. **Script policy for the app.** The app's only CSP is `frame-ancestors 'none'` plus `frame-src` (`internal/gateway/server.go`). Mermaid diagrams render agent-written text directly in the live document (`web/src/components/MermaidDiagram.tsx`), also in a participant's browser in a shared conversation. No bypass is known; a strict `script-src` (and related directives) or rendering Mermaid in a sandboxed frame would be the backstop.
3. **View CSP.** The view CSP does not restrict the view navigating itself elsewhere (comment in `internal/gateway/views_linux.go`). Check with a browser test whether WebRTC gets past `connect-src 'none'`, and close what is open.
4. **code-server extensions.** The editor starts with no gallery or extension restriction (`internal/daemon/editor_linux.go`). Add an administrator setting to restrict the extension gallery and installation.

## Acceptance Criteria

- [x] HSTS on app, editor and view hosts (sensible max-age; documented interaction with custom ingress).
- [x] App CSP restricts script sources, or Mermaid renders in a sandboxed frame; nothing in the app breaks (full browser suite).
- [ ] View navigation and WebRTC restricted, covered by browser tests.
- [x] Administrator setting for code-server's gallery and extensions, documented.

## Notes

Points 1 and 2 are done (part A). Points 3 and 4 are in the second block below; the status stays `open` until the view residual there is decided.

- HSTS is `max-age=31536000` on every TLS response of the app, editor, view and public link hosts: no `includeSubDomains` (each host sends its own, and the app host may be the apex of a domain served otherwise) and no `preload`. Documented in `docs/operations.md`, "Browser transport and script policy".
- The app CSP is `internal/gateway/server.go` `appScriptPolicy`. Mermaid needed no sandboxed frame: it is already shown as a blob `<img>`, never inserted into the page. What the built app really needs: `'unsafe-eval'` (the contract validators build their checks with `new Function` through Ajv), `'wasm-unsafe-eval'` (PDF decoders), `worker-src 'self'`, `style-src 'unsafe-inline'` (style attributes, Mermaid's measuring `<style>`), GitHub's avatar host for images, the speech provider's two WebSocket hosts and the app host's `wss:` for the terminal. The dictation worklet was a blob script and is now `/dictation-worklet.js`, so `script-src` has no `blob:`.
- Left open: dropping `'unsafe-eval'` needs the contract validators precompiled at build time (Ajv standalone) instead of compiled in the browser. That is the one weakening left in the script policy.
- Evidence: `web/tests/app-script-policy.spec.ts` (real gateway and built bundle: headers, no violation from the app itself, injected inline script, handler and `javascript:` URL do not run), Go tests in `internal/gateway/server_test.go`, the whole browser suite once. Three unrelated cases failed in it (`attention-sound` strip layout, `settings-search` index row `reply-display-hint`, `site-ai-key` option count 13 against 12); the first fails identically without this change.

## Notes: view navigation, peer connections and editor extensions (points 3 and 4)

- Views: `web/tests/view-peer-navigation.spec.ts` checks, in Chromium against the real gateway and daemon handlers, that a view cannot navigate or open anything beyond itself (top, parent, popups; self-navigation in the panel is refused by the app's `frame-src` and covered in `agent-views.spec.ts`) and that its pages run without peer-connection constructors (`view_bootstrap.go`), with a control that the same probe does reach a local STUN server from the app page.
- Editor: `editor.extensions` in `site.json` (`gallery` default, `builtin`), published in `editor.json` by host apply; `builtin` starts code-server with no gallery and an empty read-only extension directory. No allowlist mode: see `docs/operations.md`. No browser admin UI: no site-settings pattern for the editor exists to follow. Native check: `@native-editor-extensions` in `workspace-editor.spec.ts` with `BROWSER_HOST_CODE_SERVER` and `BROWSER_HOST_CODE_SERVER_EXTENSIONS`.
- The gateway now sends `Connection-Allowlist` to supported Chromium clients. It covers the places the page-level guard does not reach, without enabling the header on older Chromium builds with known regressions. [Verification and browser coverage](result.md) records where only the fallback applies. The owner must decide whether to accept that residual before `testing`.

## Decisions

### 2026-12-18T13:55:24Z · @conductor

Jari 18.12.2026: accepted. Scripted views may run on clients without browser-enforced connection policy; the WebRTC guard stays best-effort as documented in result.md. Reason: offered views are content our own agents made for the person, not untrusted third-party pages.
