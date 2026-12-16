---
created: 2026-12-16
updated: 2026-12-16
type: improvement
reporter: jari
status: open
priority: normal
provenance: chat
lane: unlaned
---

# Dropbox accounts are identified by email instead of account_id

# Dropbox accounts are identified by email instead of account_id

## Description

Dropbox notified the maintainers (December 2026, "[Action Required]" for the maintainers' test app) that integrations must identify a Dropbox account by its stable `account_id`, not by email address. Habitat's Dropbox integration keys connected accounts by email (`key{Dropbox, email}`), so an account whose email changes would look like a different account, and two connections could collide or split. Not urgent.

Expected: Dropbox connections are keyed by `account_id` (from the token response or `users/get_current_account`), with the email kept only as a display label; existing connections are migrated on next use without asking the person to reconnect, and a connection whose `account_id` no longer matches is refused as a different account. Check the other providers for the same pattern while there.
