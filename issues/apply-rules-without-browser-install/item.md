---
created: 2026-12-24
updated: 2026-12-24
type: improvement
reporter: conductor
status: open
priority: normal
provenance: maintainer
preparation: pending
---

# Publish site rules without trying to install the browser

## Description

After an upgrade an administrator, or the agent that upgrades, publishes the site rules with `host apply`. On a server without Google Chrome the same command also tries to install Chrome, although nothing asked for it. An operator that must not start such an installation therefore cannot publish the rules at all.

## Acceptance Criteria

- [ ] `host apply` can be told to leave the optional browser and its fonts alone, and its dry run says so; publishing the rules works without them.
- [ ] Consider whether an upgrade can publish a new rules catalog by itself when every existing choice is unchanged, so that no separate step is needed.
