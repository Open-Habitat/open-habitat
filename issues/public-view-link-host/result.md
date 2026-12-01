# Public view links on one fixed host

## What changed

An operator may set `views.link_origin` in `site.json` (published as
`oauth.view_link_origin`). A published view or file offer is then
`https://<link host>/<token>/`, served there directly, and that is the
address the person sees and copies: the view address contract gained
`share_url` (the content address with a link host, the `/n/` entry
otherwise), and the panel card and Outputs show and copy it. Without the
setting every reply carries `share_url == url` and nothing else changes.

The link host is a content host like the per-address ones
(`viewLinkHostServe` in `internal/gateway/view_links_linux.go`): the sandbox
CSP on every answer, no cookie set or read, no handoff, API or app route,
the token found by its hash and compared in constant time, and publication,
expiry, the site's switch and the owner's denial checked on every read.
Old links: `/n/<entry>` redirects once to the new address, and a content URL
on the address's former own host redirects to the same path on the link host
(query dropped), both only while the address is public.

`frame-src`: each view's CSP sources on the link host (scripts, styles,
images, fonts, media, frames) are scoped to `https://<link host>/<token>/`
(`viewSelf` in `views_linux.go`); the offer page's `img-src`/`media-src`
likewise. Recorded as ADR 0032's 2026-12-01 amendment. `docs/operations.md`
describes the setting, the one DNS name and one certificate.

## Tests run

All under umask 077.

- `./scripts/test-focused.sh --area go --go-package ./internal/gateway`:
  passed. New `view_link_host_linux_test.go`: direct serving, CSP scoped to
  the token (never the bare host or another token), no cookie with app or
  view cookies sent, one view's token never reaching another's files,
  unknown/truncated/malformed tokens, the entry secret, traversal, reserved
  paths and app paths refused alike, writes refused, robots.txt, old `/n/`
  and old per-address host redirects, private/paused/expired/deleted ending
  reads, the setting absent (421 on the unconfigured host, share_url = entry),
  framing of own sub-pages only, offer pages, the access pin's exemption
  scope, and configuration validation.
- `./scripts/test-focused.sh --area go --go-package ./internal/host`: passed
  (site schema/parser drift cases for `views.link_origin`; the verification
  tripwire golden refreshed because `site.go` changed validation only).
- `./scripts/test-focused.sh --area contracts`: passed.
- `./scripts/test-focused.sh --area web`: passed (274 files, 2341 tests).
- Browser: `view-links.spec.ts` (6/6) and `lab-adaptive-rail.spec.ts` (8/8),
  `OH_BROWSER_WORKERS=2`.
- Chromium check of the path-scoped rule: in a `sandbox allow-scripts`
  document, a frame and a script below its own token loaded, while another
  token's were blocked by CSP before any request. Script and output in
  `/var/tmp/agent-keep/public-view-link-host/`. Firefox is not installed on
  the build host, so Firefox was not checked. Storage and cookie isolation
  between public views rests on the sandbox without `allow-same-origin`
  (opaque origin), which the gateway tests assert on every link-host answer
  but no browser test exercised against storage directly.

## Review

Critical-rigor `/llm-review` (finder claude-fable-5-2, verifier
gpt-6-astra) and `/assess-findings`: three confirmed should-fix findings,
all fixed in this branch: the site check accepted an IP-literal link origin
the gateway refuses; public offer file responses (`/f/`, `/d/`, zip) used
`'self'` sources, which on the shared host meant every public address (now
the token path); and the operator guide's bearer-secret paragraph did not
name the link host for log, analytics and cache exclusions. No candidate
was dropped. The verifier read the tree after the fixes, so its verdicts
confirm the fixed code rather than retest the originals.

## Live check

Not done: it needs the operator's DNS name, certificate and tunnel route for
the link host.

## Decisions for later review

- **`share_url` as a new required contract field.** Alternatives: reuse `url`
  (its pattern and meaning are the app's `/n/` entry, which the owner's
  private open needs), or a list-level flag that the client would combine
  with `content_url`. A field per address keeps the gateway the one that
  decides which address is shared, and the client checks it equals `url` or
  `content_url`.
- **Old per-address content URLs redirect** to the link host rather than
  keep serving. Keeping them would leave two live addresses per publication
  with separate host reputations; the redirect needs the old wildcard route
  only for as long as the operator keeps it.
- **The link host is allowed without `link_max_days`** (it then serves
  nothing): removing `link_max_days` to pause sharing should not make the
  site file invalid.
- **No change to explain or UI texts**: they speak of "the address"
  generically and stay true.
- **The root of a public address still redirects to its entry file below the
  same token**, as before, so the entry's relative links resolve. The shared
  link itself has no redirect in front of it.
