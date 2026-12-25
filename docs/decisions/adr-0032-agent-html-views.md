# ADR 0032: Agent HTML views are offers the person opens on an isolated origin

**Status:** Accepted. **Date:** 2026-10-25. **Decider:** Jari, after research
and two prototype rounds. This record states what he accepted, narrowed to
the owner-only first implementation; sharing waits for its own decision.

## Context

On a personal workstation an agent can show HTML by opening local files or
development servers in a browser. A Habitat agent's only browser is the
person's Habitat page. The agent runs as the person's Unix user on a shared
host, and agent-written HTML carries
scripts. Habitat's app and editor sessions are cookies on sibling hosts, so
agent HTML executed anywhere near them is an obvious way to steal a session.

The research recommended
that Habitat itself offer the content and show it on an isolated origin,
instead of reusing code-server's port proxy (option A) or adding a separate
publishing service (option B).

## Decision

1. **The agent offers; the person opens.** An agent in the person's account
   offers a workspace HTML file, or a directory with an explicit entry file,
   through its own-UID agent listener (ADR 0027 route, `open-habitat agent`
   CLI). Nothing opens on the agent's initiative: the offer appears as a card,
   in the conversation when the agent names one (a native conversation entry,
   like a notice) and otherwise in an account-level place. The agent is told
   that the offer was published, never that the person saw it.
2. **Every card has two buttons ("Suora", prototype round 2).** *Avaa* opens
   the view in a right-hand panel beside the conversation, whose header
   follows the editor panel's header; *Avaa omalle välilehdelle* opens it in a
   new browser tab with `noopener`. There is no remembered choice, setting or
   separate card type for reports and prototypes: the agent cannot know where
   the person wants to read.
3. **The content runs on an isolated per-view origin, never the app's or the
   editor's.** The gateway serves each view on its own hostname from an
   operator-configured template (for example `https://oh-view-*.example.org`).
   The browser reaches it through a one-time handoff from the signed-in app,
   which yields a view-only session with its own host-only cookie. App and
   editor cookies never reach a view host, and a view session authorizes
   nothing but reading that one view. Agent HTML is treated as an offline
   artifact: sandboxed scripts without same-origin rights, the sandbox also in
   the response CSP so a direct open is equally confined, no network.
4. **The owner daemon decides what bytes are in a view; the gateway decides
   who may read them.** An offer freezes the selected files into an export in
   the owner's home; the gateway reads them through the owner's daemon socket
   on a fixed export-read route that can return only files of that export. No
   other person's daemon, no root helper, no ACL on the home and no new
   database or registry is involved.
5. **Owner only first.** Only the person who owns the account can open its
   views. Sharing with named people on the same server and public links are
   deferred until everything else works, and each needs its own decision
   (research §4 "Publish to named people" and §6 remain the starting point).
6. **Live dev servers are never shared.** A live preview, if built later, is
   owner-only and runs on its own isolated origin; it is not part of this
   first implementation.

Without a configured view origin the feature is not offered and nothing else
changes, as with the editor origin.

## Consequences

- One more wildcard DNS name and certificate coverage per installation that
  wants views (`docs/operations.md`). It must not overlap the app or editor
  hosts.
- An export is a copy, so a view does not change when the agent keeps
  editing; a new version is a new offer. Exports occupy the person's own disk
  space under their quota.
- Content that needs network access, same-origin storage or ES modules from
  other origins does not work in a frozen view. That is the price of the
  offline-artifact policy, said plainly rather than relaxed quietly.
- The agent listener gains one offer operation, not a way to drive the
  person's browser: it cannot open, focus, or learn whether anything was seen.

## Amendment: a view may frame its own pages (2026-11-28, Jari)

The offline-artifact policy first refused every nested frame. A view may now
frame another file of the same view by URL, so a prototype can show its own
page at phone width without rewriting it as `srcdoc`.

- The view's CSP names its exact own host in `frame-src` and `child-src`. A
  link host's files sit below its token on a host of their own, so the rule
  is the same for private and published views, and a prototype does not
  break when it is published.
- A sandboxed view has an opaque origin, which no `frame-ancestors` source
  matches (checked in Chromium and Firefox). A non-entry HTML page of a view
  therefore answers without `frame-ancestors` when the request is a frame
  load from a cross-site initiator, which a sandboxed document's always is.
  The entry, other files and every other request keep `frame-ancestors`
  naming only the app.
- So an outside site that knows a view host can frame its non-entry pages.
  The page is still read-only, sandboxed with an opaque origin and without
  network; a private view still needs its own view cookie, and a published
  one is public anyway. The fetch-metadata condition keeps the pages out of
  same-site framers and out of browsers that send no fetch metadata.
- Still refused: Habitat's app and its pages and the editor (their own
  `frame-ancestors` and `X-Frame-Options` stay as they are, and a view's
  `frame-src` refuses them too), other views, outside pages, and `data:` and
  `blob:` documents. An outside frame is the one exfiltration channel the
  view's `frame-src` alone closes, so it stays closed. Embedding another view
  would need a session minted without a handoff; copying its files into the
  same offer does the same job.
- The panel's injected check reports a refused embed from any depth: a page
  framed inside the view passes the refusal up to the view, which reports it
  to the app with its challenge.

## Amendment: public links on one fixed host (2026-12-01, Jari)

A published view's link redirected from the app origin to a 52-character
host of the view namespace. The person passed on a long machine-made
address, the recipient saw a redirect, and the per-address host needed a
two-level wildcard certificate that common free certificates do not cover.

- An operator may configure one fixed public link host
  (`views.link_origin`, published as `oauth.view_link_origin`). A published
  view or file offer is then `https://<link host>/<token>/`, and the shown
  and copied address (`share_url` in the address contract) is that one: the
  content's own address, with no redirect in front of it. Without the
  setting nothing changes.
- Isolation on a shared host rests on what already confined public content:
  every response carries the sandbox CSP without `allow-same-origin`, so each
  document has an opaque origin with no cookies and no storage of its own or
  of another view, and no network. A public read needs no view session,
  which was the per-view host's other reason. The link host sets and reads
  no cookie, has no handoff, API or app route, and is neither the app host
  nor inside the view or editor namespace, so no Habitat cookie belongs to
  it. The person's private views keep their per-view hosts.
- `frame-src` is scoped by path. On the link host a view's own sources, for
  scripts, styles, images, fonts, media, `frame-src` and `child-src` alike,
  are `https://<link host>/<token>/`, a CSP path source that matches only
  URLs below the view's own token. A published prototype still frames and
  loads its own pages, and one public view cannot frame or load another's,
  as before. CSP ignores a source's path after a redirect; the link host
  redirects only within the same token, so that does not widen the rule.
  The gateway cannot do the check itself: a sandboxed framer is opaque and
  sends no referrer, so a request does not say which view framed it.
- Old links keep working. `/n/<entry>` on the app origin redirects once to
  the new address, and a content URL on the address's former own host
  redirects to the same path on the link host, while the address is public.
- All public views now share one domain's reputation. An operator who
  wants it kept apart from the app's domain uses a link host under a
  different registrable domain, which also keeps the app's cookies
  cross-site to public content.

## Amendment: a public address serves what was published

An export lives in the owner's home, where the owner's agent can still
write, so an export alone did not keep §4's frozen copy for a public
address: a file or the manifest rewritten after publication was served to
anyone holding the address.

- Publishing reads the whole view or file offer once through the owner's
  daemon, and the gateway records each file's path, size and the SHA-256 of
  each 256 KiB chunk, and a view's entry or an offer's title, folder and
  time, in its own state directory, which no person's process can write.
  The address stores the record's digest. The record holds names and
  digests, never a copy of the content, so the daemon still decides what
  bytes exist and the gateway who may read them.
- A public read serves only that record: a path it does not hold is not
  found, the entry and an offer's page come from it, and only chunks that
  match their digests are sent. A file whose first chunk no longer matches
  is refused with a page that says the content has changed; a later chunk
  that does not match cuts the response, so no reader receives a byte the
  owner did not publish. A public offer's zip is written by the gateway from
  the checked files.
- Publishing again takes a new record. Making an address private drops it.
- The owner's own private views and offers stay live: they show the export
  as it is now, which is what the owner publishes next.
- A publication made before records existed has none, and its export may
  already differ from what was shared. It is private until its owner
  publishes it again; recording it at upgrade would freeze whatever the
  export held by then.

## Amendment: authenticated sharing within the server

The owner can share a frozen view or file offer without publishing it.
The gateway owns the grants, alongside public addresses, and records the
shared export's manifest and chunk digests as it does for publication.
It rechecks admission and the current grant for each recipient read. The
recipient signs in on the app origin and uses an isolated content session;
public tokens and public content routes never grant access to this share.
The owner daemon supplies only the frozen export, the recipient daemon is
not involved, and there is no agent operation for making or managing shares.

- The operator controls internal sharing independently of public links:
  `off` (the default), `named`, or `server`. `server` also permits sharing
  with all admitted people, including those who join later. Disabling a
  level pauses it; withdrawal does not. A removed recipient's grant does
  not resume if their account is restored. A removed owner's shares end.
- The default-off personal experiment enables the owner's controls. A named
  recipient needs admission, an app session and the grant, not their own
  opt-in. An administrator may withdraw shares but does not acquire read
  access. Internal shares have no default expiry; any owner-selected expiry
  is separate from the public-link cap.
- A share never follows later exports, unless its owner lets it follow its
  output (the next amendment). Approval or a request for changes
  belongs to the reviewed copy, not a future version, and is gateway state,
  not an agent message. The recipient is told before opening whenever the
  owner can see that they opened it. Receipts and responses do not authorize
  content reads.
- The first implementation may ship named, read-only sharing without
  receipts, responses or the everyone level. Until those controls exist,
  it must neither record an owner-visible receipt nor accept or imply a
  response or a wider grant.

## Amendment: a named share may follow its output (2026-12-23, Jari)

The previous amendment said that a share never follows later exports. For
named recipients on the same server the owner may now share the output rather
than one copy of it: when the owner's agent offers a new version, the
recipients see it from the same share at once, and the owner can go back.

- **What the agent gains.** It may replace content that recipients already
  see, by offering a new version. A misled agent could therefore show them
  something the owner did not check. Removing the version they see ends the
  share. The agent still cannot add, change or remove recipients, start a
  share, resume a paused one, or move or change a public link, and it learns
  only whether the version went out and to how many people, never to whom.
- **Same output** means the same owner, conversation and source path (and a
  view's entry file). The owner's daemon decides that from its own manifests
  and gives the gateway an opaque key; the gateway never learns the path.
- **The gateway owns the share:** which version is current, whether updates
  are paused, and the digests of each version that went out. Each version is
  still an immutable export, recorded and verified as before. A recipient's
  open session is bound to the version it opened, so content never changes
  under a reader; a version the owner took back stops answering at once.
- **Going back pauses updates** until the owner resumes them, and wins over an
  update that is being recorded at that moment. Recipients see the current
  version, when it changed and the agent's optional one-line note, not
  earlier versions.
- **The daemon still cannot call the gateway.** While an owner has a following
  share, the gateway keeps one bounded request waiting at that owner's daemon,
  with no person's request behind it. It may only list versions of a followed
  output, freeze the newest one and answer the waiting offer.
- **Public links stay frozen.** The owner may move a link to a newer version of
  the same output with one press; the address stays the same.
- Shares made before this keep their frozen promise until their owner switches
  them. Starting to follow is a default-off experiment of the sharer.

## Amendment: a refused frame does not take the view away (2026-12-25, Jari)

This replaces what the first amendment says of `data:` and `blob:` documents
and of the panel's check. Taking the whole view away for one frame was too
strict: it also threw away the person's own work in the view, and the check
that did it could mistake a working frame for a refused one.

- **A view is never taken away because of a frame.** The refused frame's
  place stays empty, and where Habitat shows the view a line below it says
  that a part could not be shown. A public address opens the view alone, so
  there only the place is empty. A view that navigates itself away is still
  replaced by a notice where the browser lets the app see it (Chromium),
  since nothing of it is left.
- **`data:` and `blob:` frames are allowed.** Generated pages use them, and
  Chromium, Firefox and WebKit confine them exactly as a `srcdoc` frame of
  the same page. WebKit also holds a `blob:` document to that page's
  `frame-ancestors`, so a `blob:` frame of the view's entry page, which keeps
  that directive, stays empty there.
- **Still refused:** outside addresses, which would let a page send out what
  it shows, Habitat, the editor and other views.
