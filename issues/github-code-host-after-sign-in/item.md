---
created: 2026-12-05
updated: 2026-12-06
type: feature
status: untriaged
priority: normal
provenance: other
provenance_detail: Maintainer product decision
source_ref: maintainer:local-sign-in/github-code-host-after-setup
---

# Connect GitHub as a code host after local sign-in

## Description

A person who skipped GitHub during server setup must be able to connect it later from Settings → Code hosts, without changing how they sign in to Habitat or reinstalling the service. Keep initial setup optional and guide the person from Connect GitHub through any prerequisites to choosing a repository for a workspace. Disconnecting the code-host connection must not affect Habitat sign-in. Existing GitHub sign-in sites keep working as before. This is separate from OIDC sign-in and from hiding the broken legacy reconnect button. Next action: prepare a short design for authorization, any operator prerequisites, and the guided path before implementing. No prototype is required for this preparation.

## Proposed design

[Production proposal](proposal.md) recommends daemon-owned GitHub CLI authorization
for local users, leaving Habitat login and existing GitHub-sign-in sites unchanged.
Approval is needed for adopting a local user's native GitHub account and accepting
gh's broad baseline permissions; implementation remains pending.

## Decisions

### 2026-12-06T16:17:52Z · @jari

(via conductor) Use the user's native GitHub sign-in from their own Unix account, independently of Habitat sign-in. GitHub and its organization/repository policies decide what that authorization permits. Habitat must not impose a separate repository allowlist, duplicate GitHub's authorization model, or require a GitHub App solely to restrict access to selected repositories. The repository picker selects what to work on, not what the GitHub authorization permits. Proceed with the native `gh` direction for preparation. Next: verify the supported runtime's connect, list, clone and disconnect path and that the credential stays within the owning Unix account. This is a direction decision, not a decision on all implementation details.
