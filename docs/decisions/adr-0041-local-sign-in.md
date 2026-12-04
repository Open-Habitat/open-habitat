# ADR 0041: Local sign-in for a server's owner: root's one-time link and passkeys

**Status:** Accepted 2026-12-04; not yet implemented. **Decider:** the
maintainer. He settled the
product in issue `local-sign-in` after three prototype rounds
(`proto-local-sign-in`) and approved the three points of this design that
needed his word: the go-webauthn dependency, the amendment to ADR 0030, and
the 10-minute window for changing passkeys. This record extends the gateway's
sign-in authority and adds a broker admission source and a Go dependency.

## Context

A person is a numeric GitHub id today. Every installation needs a GitHub
OAuth app and every person a GitHub account, so someone who installs Open
Habitat on their own server cannot sign in to it with that server alone.

The gateway runs the sign-in and issues its own session. The broker decides
admission from root's `site.json`, runtime entries and GitHub teams, creates
the Unix account at the first admitted sign-in and holds the binding between
person and account.

## Decision

A server's owner signs in with a passkey and no outside provider. **Root
mints every way in, the broker alone turns one into an account, and the
gateway verifies passkeys and keeps only public keys.** No new service is
added, and no existing GitHub state is migrated: the maintainer asked for
nothing needlessly complex.

### What the owner does

Installation ends with a one-time link in the terminal, valid for 30 minutes
and one use. The browser that opens it asks for a Linux account name, a
display name and a passkey, and lands in Habitat as the owner. Later sign-ins
are one passkey prompt. Other devices come through synced passkeys and the
browser's own "use another device"; Habitat makes no add link and no add
code. Settings › Kirjautuminen lists the person's passkeys with rename and
revoke. Someone who has lost every passkey has root run the same command
over SSH, which prints a recovery link naming the account it recovers.
There are no passwords and no email recovery.

The screens are the ones chosen in the prototype rounds
(`design-system/prototypes/rounds/2026-12-03-paikallinen-kirjautuminen-1` to
`-3`, summarized in `issues/proto-local-sign-in/result.md`).

### Identity

A local person is `local:<id>`, where the id is random, minted by the gateway
at owner setup, carries nothing personal and never changes. A GitHub subject
stays the bare decimal it is everywhere today, so nothing existing is
rewritten. One validator, used wherever a subject is checked, accepts these
two forms; `oidc:<hash(issuer, sub)>` will be the third.

The broker holds the binding (subject, UID, account name), as for GitHub
people, and remains the authority on whether a subject has an account and is
admitted. The gateway holds the display name and the passkeys. Others see a
local person by display name and initials, never by the id; the display name
is presentation and is never used to find or admit anyone.

### The link

`open-habitat host sign-in-link` is root's command, beside `apply` and
`check`. While the site has no owner it makes a setup link, afterwards a
recovery link for the owner's account. It writes a grant into the broker's
state and prints the link, its expiry and what it does, with a warning that
whoever opens it first gets the account.

- **The grant lives in the broker, not the gateway,** because setup creates
  an account and the broker must not admit a `local:` subject on the
  gateway's word alone.
- **Only a hash of the secret is stored,** and the secret travels in the
  link's fragment, which reaches no proxy or access log. It never goes to a
  journal or to `host apply`'s record, which is why minting is its own
  command.
- **A new link replaces an unused earlier one,** so at most one is live.
- **Opening the page does not use the link up,** because link previewers and
  mail scanners fetch links. The grant is consumed in the broker transaction
  that does its effect, after the gateway has verified the new passkey. A
  redemption that fails before that, such as a name taken in the meantime,
  leaves the link usable.
- **Recovery** adds a passkey to the existing account named in the grant. It
  never creates an account or changes a name. The page offers to remove the
  old passkeys, ticked by default.

### Owner setup

The account name is prefilled with the SSH user who ran the command. That
name is always taken, so the page says why (that account has sudo, and a
browser agent must never get it) and offers free alternatives. The broker
checks the chosen name by its existing rules and never adopts an existing
user, group or home.

Redeeming a setup grant creates the account exactly as a first GitHub
sign-in does, records the admission in a new broker source, `link`, and
makes the person the owner. The owner holds the administrator role without
being listed in `site.json`. A browser administrator cannot revoke it; root
can, and a `site.json` declaration of the same subject takes it over. No
crash during setup may leave an owner without the role or a role without an
owner.

The first login carries the site's AI, speech and search keys as usual, but
no GitHub token and no default repositories, whose access check needs one.

**This amends ADR 0030's "the browser gains no say over account names",**
only for the holder of root's setup link and only at creation. Root's
authority does not move to the browser: root minted a capability for one
account, once, for 30 minutes, into root's own terminal. Its holder chooses
that account's name, display name and passkey, and nothing else. Without a
live grant the gateway cannot create a local person.

### Passkeys

The gateway verifies WebAuthn with `github.com/go-webauthn/webauthn`
(BSD-3-Clause; used by Authelia, Gitea and Forgejo). Parsing attestation
objects and COSE keys is where WebAuthn bugs live, so a hand-written verifier
was rejected in favour of the mature library and its module graph.

- User verification is required and attestation is not requested.
- The relying party is the site's own host, and the gateway accepts exactly
  the site origin, so an agent's HTML view or the editor on a sibling origin
  cannot use a person's passkey. Those origins also switch the browser's
  passkey API off by `Permissions-Policy`.
- Passkeys are discoverable, so sign-in needs no user name.
- WebAuthn allows no IP address as relying party, so `host check` refuses
  local sign-in on such an origin. Changing the site's host makes every
  passkey unusable; recovery is the way through, and the operator guide says
  so.
- The gateway stores public keys only, in one file of its own. A copy of it
  signs nobody in. Whoever can write it can add a passkey, which is the
  trust the gateway already holds.

In Settings a person renames and revokes their own passkeys and may save one
more on the device they are using. Revoking a passkey ends every session it
made, the current one included. The last passkey cannot be revoked; recovery
is the only way out. Administrators see nobody else's passkeys.

### Sessions

The cookie, store, lifetimes, CSRF protection, session list and sign-out stay
as they are. A session made with a passkey records which passkey made it,
and a device-link session (ADR 0018) inherits that, so revoking the passkey
ends both.

Adding or revoking a passkey needs a passkey assertion made in the same
session within the last 10 minutes; otherwise the page asks for one first. A
device-link session never has one of its own, so it cannot add or revoke
passkeys: the device link moves a session, not a passkey, and stays
available to local people.

A local person's sign-in goes through the broker's `ensure` and `authorize`
as a GitHub sign-in does, so withdrawal, denial and socket activation work
the same. For a `local:` subject `ensure` never creates a binding; only a
redeemed grant does.

### Configuration

`site.json` gains `gateway.sign_in`: `"local"` or `"github"`. Absent means
`github`, so existing installations do not change. This stage has one
sign-in source per installation, and switching an existing GitHub site to
`local` is not supported, since its people would lose their way in. The
operator guide's fresh installation uses `local` and ends with `host
sign-in-link`.

With `local`, what depends on a GitHub sign-in is absent rather than broken:
team admission, admitting by GitHub login, default-repository import,
reconnect. A person can still use `gh` in their own terminal.

### Accepted risks

- Whoever opens a leaked link first gets the account. The bounds are 30
  minutes, one use and one live link, the output's warning, and the trace:
  the journal records minting and redemption, `host plan` shows the account,
  and a passkey added by recovery shows in the owner's list.
- A session cookie stolen within 10 minutes of its passkey sign-in could add
  a passkey. The maintainer accepted this so that "save a passkey on this
  device" works right after a cross-device sign-in without a second phone
  ceremony. The new passkey shows in the person's list and in the journal.

### Growth

Invites, company sign-in (GitHub or OIDC as a site's source) and the move of
a person from one source to another are decided in `oidc-sign-in` and
`proto-sign-in-growth`, not here. Two of those decisions bound this stage:
each person has exactly one sign-in source, and a person who signs in
through GitHub or a company provider has no passkey beside it. Nothing here
therefore attaches a passkey to a `github:` or `oidc:` person.

## Proposed details

These are the design's proposals, reviewed but not decisions. An implementer
may change one for a reason and says so in the change.

- **Id:** 128 random bits as 26 characters of lowercase unpadded base32
  (`[a-z2-7]{26}`); the raw 16 bytes are the WebAuthn user handle. On the
  broker wire `provider: "local"` with the id; in membership files and
  contracts `local:<id>`.
- **Grant:** one record under the broker's directory lock, written as host
  apply publishes admission, with no new listener. A 32-byte secret, stored
  as SHA-256. Link form `https://<origin>/setup#<secret>`.
- **Broker operations on the gateway socket:** `describe` (what a grant
  does), `name_check` (free, taken or invalid, with up to two free
  alternatives, `<name>-habitat` first) and `redeem`. The first two require
  a live grant's secret, so they reveal nothing to anyone else.
- **Owner role:** the gateway records it as a designation with actor `root`
  before it calls `redeem`, pending until the binding exists like any
  designation. A record left by a crash before the broker committed names an
  unbound subject and is dropped at the next start; one left after the
  commit is completed by the owner's next sign-in.
- **Store:** `/var/lib/open-habitat-gateway/local-identities.json`, `0600`,
  replaced atomically, in the shape of the session store.
- **Challenges:** in gateway memory beside pending OAuth flows; single use,
  five minutes, bound to their purpose and to a flow cookie, under the same
  caps and rate limits as OAuth starts.
- **Signature counters:** synced passkeys report 0 and are accepted; a
  nonzero counter that goes backwards refuses the sign-in.
- **Sessions:** method `passkey`; `githubAt` generalizes to `authAt`; the
  10-minute rule reads a `passkeyAt` that is never inherited.
- **Login card:** `GET /api/v1/site/sign-in` tells it the source, as
  `/api/v1/site/language` tells the language.
- **Journal:** the broker records links minted, redeemed, refused and
  replaced; the gateway records passkeys registered, revoked and used, with
  the account name and a short credential fingerprint.
- **Later:** `host sign-in-link --person <account>` for other local people,
  when invites exist.

## Implementation order

Each slice lands on its own with its tests. The tests proposed for each are
in issue `local-sign-in`.

1. **Subject forms:** the one validator and `local:<id>` through the broker
   wire, daemon configuration, membership files, sessions, administration
   state, `site.json` lists and the contracts. No behaviour change for
   GitHub.
2. **First login without a GitHub token** or repository plan.
3. **Sign-in source:** `gateway.sign_in`, `host check`, the gateway starting
   without OAuth, GitHub-only routes absent.
4. **Broker grants:** the grant, its operations, the `link` source, `host
   plan` and `host sign-in-link`.
5. **Gateway passkeys:** verification, the store, setup, recovery, sign-in,
   add, rename and revoke, sessions, the owner role.
6. **Browser:** setup and recovery pages, the login card, Settings ›
   Kirjautuminen, Finnish and English.
7. **Operator path:** the fresh-install guide with `local`, recovery and
   host-change notes, and a VM install that ends in a passkey sign-in.

## Rejected alternatives

- **Writing the owner into `site.json`.** Only root writes root's file, and
  a command that waited in the terminal to write the result would break when
  the SSH session ends.
- **Putting the owner in the browser administrators' runtime source.** Root's
  grant should neither need that source's switch nor be revocable by a
  browser administrator.
- **Mapping the owner to the SSH account.** Browser agents would get sudo.
- **Rewriting GitHub subjects to `github:<id>` in stored state.** A
  migration with no gain.
- **An add link, an add code, a backup device at setup:** declined by the
  maintainer in prototype round 2.
