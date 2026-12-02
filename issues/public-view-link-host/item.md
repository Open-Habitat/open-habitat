---
created: 2026-12-01
updated: 2026-12-02
type: feature
reporter: jari
status: done
priority: normal
provenance: conductor
provenance_detail: Jari 1.12.2026, from another agent's proposal he accepted
lane: unlaned
closed: 2026-12-02
---

# Public view links on one fixed host without a redirect

## Problem

A public view link `https://<app>/n/<id>` redirects to
`https://<52-character view host>.<view domain>/<secret key>/`. The person
sharing the link sees and passes on a long machine-made address, and the
redirect looks suspicious to the recipient (Jari, 1.12.2026). The per-view
host also needs a two-level wildcard certificate, which e.g. Cloudflare's
free certificate does not cover.

## Proposal (accepted by Jari 1.12.2026)

Public links get one fixed, operator-configured host, e.g.
`https://share.example.org/<key>/`: the shared link is the content's own
address, so there is no redirect. Isolation holds because public content is
already served under CSP `sandbox` without `allow-same-origin` (an opaque
origin: no cookies, no other view's storage, even on one shared host), and a
public link needs no view session, which was the per-view host's other
reason. The person's own private views keep their per-view hosts.

## To decide in the implementation (ADR 0032 amendment)

- ADR 0032's 2026-11-28 amendment lets a view frame its own pages by naming
  its exact host in `frame-src`; on a shared public host that would also
  allow framing other public views' pages. Scope it by path, or record that
  it is acceptable since all are public.
- All public views share one domain's reputation.
- Existing `/n/<id>` links keep working (redirect once to the new address).

## Acceptance Criteria

- [x] A configured public link host serves published views at `/<key>/` without a redirect; the shared link shown to the person is that address.
- [x] CSP sandbox without same-origin, no cookies, no network, as today; tests prove one public view cannot read another's storage or the app's cookies.
- [x] Old `/n/<id>` links still resolve.
- [x] ADR 0032 amended; `docs/operations.md` describes the new host (one DNS name, one certificate).

## Comments

### 2026-12-02T04:37:20Z · @jari

(via conductor) Jari 2.12.2026: verified live on a pilot installation configured with views.link_origin: a newly published view's link is on the fixed host and opens without signing in. Redirect of an older /n/ link not separately tried.
