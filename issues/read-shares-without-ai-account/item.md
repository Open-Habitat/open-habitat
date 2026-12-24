---
created: 2026-12-24
updated: 2026-12-24
type: bug
reporter: jari
status: untriaged
priority: high
provenance: chat
source_ref: taskfleet:01mak017e1457y2rbve8hy5c3t/read-shares-without-ai-account
originating_run: 01mak017e1457y2rbve8hy5c3t
originating_run_kind: spinoff
---

# A person without an AI account cannot open what was shared with them

## Description

## Problem

A person who is allowed on the server but has no AI account sees only onboarding after signing in. An owner can share an output with them by name, and the owner's card says that they see it, but the recipient has no way to it: *Outputs* (`/shares`), an opened share (`/shares?received=<id>`) and an invitation to a shared conversation (`/shared/<id>`) all show onboarding until an AI account is connected. Reading what another person made needs no AI account of one's own.

Signing in from the address of a shared output also loses which output it was: only the path is kept, not the query.

## Reproduce (synthetic)

1. Alice has an AI account and shares a report with Bob by name.
2. Bob signs in. His account has no AI account.
3. Bob sees onboarding at every address, including the shared one.

## Wanted

- What was shared with Bob is one press away from onboarding, and an address of a shared output opens it directly, also after signing in, after a reload and on a phone.
- Onboarding is offered, not forced, and says in one line what it is needed for: talking with an agent.
- The whole reading path works: *Outputs*, a shared view, shared files and their download, the new version of a following share and the notice of a new share.
- Everything that needs an AI account still leads to onboarding, with the way back.
- Site text that must be acknowledged on first sign-in stays required, and comes before anything shared.
- Reading and joining a shared conversation works if the participant's own AI account is not needed for it. Otherwise that is recorded and left.
- Admission does not change: this concerns only a person who is already allowed in. No experiment switch.

## Acceptance

- [ ] Browser specs with two people, in Finnish and English, at desktop width and 390 px.
