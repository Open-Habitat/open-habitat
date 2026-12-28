---
created: 2026-12-21
updated: 2026-12-28
type: feature
status: in-progress
priority: normal
provenance: other
provenance_detail: found by a prototype worker while checking shipped sign-in
source_ref: taskfleet:01mad64bffrpndh244xnn48r7f/gap:invitee-passkey-recovery
originating_run: 01mad64bffrpndh244xnn48r7f
originating_run_kind: spinoff
related: ['@local-sign-in', '@local-sign-in-invites']
lane: local-sign-in-recovery
preparation: ready
---

# An invited person who loses their last passkey cannot get back into their account

## Description

On a server with local passkey sign-in, a person who joined by invitation and then loses their last passkey cannot get back into their account.

- `host sign-in-link` takes no person (`internal/cli/host_sign_in_link_linux.go`): it sets up or recovers only the owner.
- An invitation always creates a new account and never adopts an existing one, so inviting the person again does not return their home, conversations or connections.
- `docs/operations.md` ("Inviting people to a local installation") says so: "Invitees cannot recover a lost last passkey with `host sign-in-link`; advise them to keep a second passkey or use passkey sync."
- The sign-in page can only suggest a passkey saved on another device (`recoveryHelp` in `web/src/text/localSignIn.tsx`).

Example: an administrator invites Robin, who creates one passkey that is bound to a laptop. The laptop breaks. Robin's Linux account and files are intact, but no supported step lets Robin sign in to them.

ADR 0041 lists `host sign-in-link --person <account>` as "Later: for other local people, when invites exist". The maintainer's 3.12.2026 decision in `proto-local-sign-in` says the same: "owner by default, --person <account> later for others". Invites have since shipped (`local-sign-in-invites`), so the condition is met.

The existing recovery page (new passkey, then the choice to remove old ones) could serve this link too. Whether an administrator may also make the link in Users and access, or only root over SSH, changes who holds recovery authority and is the maintainer's decision.

Found by reading the code and the operator guide, not reported from an installation.

## Decisions

### 2026-12-26T05:26:43Z · @jari

26.12.2026: only root makes the recovery link for an invited person, with `host sign-in-link --person <account>`, as for the owner today. A site administrator gets no such control in the browser, so that administering the site does not open other people's accounts. The existing recovery page serves the link.
