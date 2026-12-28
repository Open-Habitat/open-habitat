---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: open
priority: high
related: ['@workspace-default-models', '@ai-provider-registry', '@proto-conversation-branch']
preparation: pending
---

# Several subscriptions, chosen for a workspace

## Description

The maintainer, 28.12.2026: a person should be able to have several subscriptions, for example one of their own for certain repositories. The case he has in mind: some repositories belong to a customer, and the work in them has to run on a subscription held in the customer's name.

Today an account has one sign-in for each provider. Pi's is `~/.pi/agent/auth.json`, Claude's is `~/.claude/.credentials.json`, and every conversation, schedule, recap and worker of the account uses it. A workspace can have a default model of its own (`workspace-default-models`), but not whose allowance pays for it.

What makes this more than a setting:

- **A wrong account is a real harm both ways.** The customer's code and conversations go to a provider account that is not theirs, or the customer pays for the person's own work. It must never happen silently: no fallback from one subscription to another unless the person said so.
- **Everything that runs in the repository must follow**: conversations, schedules and their fallback, recaps, titles, workers (Taskfleet) and their workers, reviews by other tools started from the shell, worktrees of the repository, a conversation handed on to another workspace.
- **Sign-ins rotate.** Two copies of one sign-in invalidate each other. Each subscription needs one canonical store with the native lock, as `proto-conversation-branch` found.
- The provider's terms: a subscription is personal. In whose name it is and who may use it is the customer's and the person's matter, but the product should not make a wrong arrangement look right.

## Next action

An architecture decision first: what a named subscription is, where its sign-in lives, how a workspace points at one, how that reaches Pi, the Claude bridge, Claude Code and Taskfleet, and what happens when it is missing or expired. Then a prototype of adding one, choosing it for a workspace, and seeing in a conversation which one is paying.

## Acceptance Criteria

- [ ] A person signs in to two subscriptions of the same provider and gives one to a workspace; everything that runs in that workspace uses it, and nothing else does.
- [ ] When that subscription is missing, expired or out of allowance, work in the workspace stops with a clear reason, and never moves to another subscription by itself.
- [ ] A person sees which subscription a conversation, schedule and worker uses, and each one's own remaining allowance.
- [ ] An account with one subscription notices no difference.
