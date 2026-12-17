---
created: 2026-12-17
updated: 2026-12-17
type: improvement
reporter: jari
status: open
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

- [ ] HSTS on app, editor and view hosts (sensible max-age; documented interaction with custom ingress).
- [ ] App CSP restricts script sources, or Mermaid renders in a sandboxed frame; nothing in the app breaks (full browser suite).
- [ ] View navigation and WebRTC restricted, covered by browser tests.
- [ ] Administrator setting for code-server's gallery and extensions, documented.
