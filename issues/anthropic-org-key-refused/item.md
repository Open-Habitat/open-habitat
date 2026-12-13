---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: other
provenance_detail: lab check
source_ref: taskfleet:01m9ptv7tj7kfb47wtaka8k1b1/lab:anthropic-org-key
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# An organization-scoped Anthropic site key fails every turn with a generic error

## Description

Found in a lab check (13.12.2026): an organization-scoped Anthropic API key is accepted by site apply as the multiplayer key, and the owner can create a multiplayer conversation, but every model turn then fails because Anthropic requires an `anthropic-workspace-id` header for such keys and Habitat's multiplayer inference proxy sends none. The browser shows only a generic failure. The same applies wherever Habitat uses a site-held Anthropic key through its proxies (check the site AI key path through iron too).

Expected: site apply (or the first use) recognises that the key needs a workspace and says so in plain words to the administrator, and the operations guide states that a workspace-scoped Anthropic key is required (or, if organization-scoped keys are to be supported, the workspace is an administrator setting in the site file, never participant input). A participant sees a clear "the server's model key was refused" message rather than a generic failure.

## Comments

### 2026-12-13T04:55:13Z · @conductor

Verified in the lab check: Anthropic's Models endpoint and an 8-token /v1/messages probe both refused the key with HTTP 400 invalid_request_error asking for anthropic-workspace-id. Uncertain: whether iron's site-key path on an installation using such a key fails the same way for everyone given it (likely, since the key itself is refused without the header). Next: decide workspace-scoped keys only (doc + apply-time check) versus an administrator workspace setting.

## Decisions

### 2026-12-13T06:15:49Z · @jari

(via conductor) 13.12.2026: workspace-scoped keys only. The pilot installation's site key was replaced with a workspace-scoped one. Product: detect the refusal and say it plainly to the administrator and the person, and document that Anthropic site and multiplayer keys must be workspace-scoped; no workspace setting.

## Resolution

### 2026-12-13T07:13:12Z · @issuectl

New Anthropic site keys are checked for workspace scope. Both the administrator and the person in the conversation get actionable refusal messages without raw provider text. No workspace setting was added.

## Acceptance Criteria

- [x] Apply and site-key save identify a confirmed organisation-scope refusal without adding a workspace setting.
- [x] Multiplayer and iron explain the refusal in conversation; the operations guide tells administrators how to choose a workspace key.
- [x] Focused verification and the browser baseline exception are recorded in result.md.
