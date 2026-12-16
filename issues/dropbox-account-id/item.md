---
created: 2026-12-16
updated: 2026-12-16
type: improvement
reporter: jari
status: testing
priority: normal
provenance: chat
lane: unlaned
---

# Dropbox accounts are identified by email instead of account_id

# Dropbox accounts are identified by email instead of account_id

## Description

Dropbox notified the maintainers (December 2026, "[Action Required]" for the maintainers' test app) that integrations must identify a Dropbox account by its stable `account_id`, not by email address. Habitat's Dropbox integration keys connected accounts by email (`key{Dropbox, email}`), so an account whose email changes would look like a different account, and two connections could collide or split. Not urgent.

Expected: Dropbox connections are keyed by `account_id` (from the token response or `users/get_current_account`), with the email kept only as a display label; existing connections are migrated on next use without asking the person to reconnect, and a connection whose `account_id` no longer matches is refused as a different account. Check the other providers for the same pattern while there.

## Decisions

### 2026-12-16T06:29:43Z · @agent

##### Decisions for later review

- Use Dropbox’s `account_id` as the catalog and request key; the email is only a display label, updated when Dropbox identifies a legacy grant or the person renews a connection. Fresh connections get their own ID-based native paths. A migrated connection keeps the existing rclone file, sync root, listings and backups in place, because changing the local path would invalidate the native sync pair. The identity binding is written atomically alongside the existing token.
- Bind a legacy connection only with its own stored grant. Retry temporary failures when Settings is opened; never take a new sign-in as evidence that an unverified legacy email owns the same account. If the old grant is permanently unusable, the person can remove that connection while keeping its files, then add a connection explicitly. If a second legacy login resolves to an already bound ID, leave its files and config untouched rather than merging sync roots.

##### Other providers

- Google still keys connections by email. Its OAuth user-info response exposes an ID, but changing the key crosses both native stores (gog's email-addressed auth and rclone's sync configuration), including credential renewal, grants and removal. Not a small follow-up patch.
- Microsoft names each catalog connection by address plus tenant, but already pins the immutable MSAL home account ID and checks Graph's tenant object ID on renewal. A fresh connect after an address change can still get a second name; deduplicating those names affects native caches, Pi MCP aliases, file roots and pin jobs, so leave that to a separate change.
- IMAP and DAV, including Apple's service connections, use mailbox or login addresses and have no common immutable provider ID on that path. GitHub, Gitea, GitLab and the native Pi OAuth entries do not key their catalog connections on email.

## Comments

### 2026-12-16T06:43:17Z · @agent

Implemented stable Dropbox account identity and automatic in-place binding of existing grants. The old sync continues under the stable key without moving files or resetting listings. A renewal with a different ID is refused even when the emails match. Astra independently found that an unidentified legacy row still offered an OAuth renewal that could not succeed; the page now explains the pending identity, offers a recheck and safe removal, and renewal is refused before OAuth.

Focused checks passed: integrations Go race suite (including synthetic Dropbox and pinned local rclone fixtures), daemon integration-route selection, contracts, web static/unit/component checks, and the integration-progress and agent-resources browser specs. The optional whole-daemon run was stopped in favor of the focused selection. No real Dropbox credentials or API requests were used. A live upgrade/sync check remains for testing.
