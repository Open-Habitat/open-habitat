---
created: 2026-12-31
updated: 2026-12-31
type: feature
reporter: jari
status: deferred
priority: normal
related: ['@workspace-subscriptions-chat', '@subscription-per-workspace']
preparation: ready
lane: unlaned
---

# Workspace sign-ins for a second Claude subscription

_Source: chat:2026-12-31/second-claude-sign-in_

## Description

The first slice of workspace sign-ins (`workspace-subscriptions-chat`, ADR 0058) supports ChatGPT only. The maintainer cannot do its trial, because a second ChatGPT subscription is not available, and is asking an organisation for a seat on its Claude plan instead. A contractor with a personal Claude subscription and a seat in a customer's Claude organisation is the case the feature was wanted for.

Not a delivery assumption yet: ADR 0058 gates each provider on permission and proof, and Claude keeps more than a login in its configuration directory (see the parent result, *Claude takes more than the sign-in*).

## Acceptance Criteria

- [ ] A proposal says what a second Claude sign-in for a workspace takes, slice by slice, and which of today's Claude paths would use the wrong sign-in until they are changed
- [ ] It says what Anthropic's current terms allow for a person's own seat used by the unmodified Claude Code and by the bridge Habitat uses, with sources, and what has to be asked from Anthropic or the organisation
- [ ] It names the smallest version the maintainer can try with two real Claude sign-ins, and how to see which one was charged

## Decisions

### 2026-12-31T04:45:54Z · @conductor

31.12.2026: not built now. A separate Habitat account or installation covers the case. Taken up again when the customer has granted a seat and Anthropic has answered whether the bridge may use it.
