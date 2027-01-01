---
created: 2026-12-16
updated: 2027-01-01
type: feature
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01m9zn5sfnv44088mpb1bvt1df/implementation:m365-agent-permissions
originating_run: 01m9zn5sfnv44088mpb1bvt1df
originating_run_kind: technical-decision
lane: m365-tenants
preparation: ready
---

# Enforce personal Microsoft permissions outside the agent account before consolidating Entra apps

## Description

A person needs to allow file writes without allowing mail or Teams sends. Four fixed levels cannot express all combinations. A single broad delegated grant with only tool filtering would let programs under the agent UID use the login outside those choices.

[ADR 0049](../../docs/decisions/adr-0049-microsoft-agent-permissions.md) is accepted on the condition that agents cannot see the Microsoft credentials. Keep Merkit and Nipuittain. The [first test result](result.md) records what can be tested now, the trusted Settings decision needed before activation, and the real-tenant trial.

## First usable result

On a clean test tenant, connect from trusted Settings and let the agent list a SharePoint library. Turn files read off. The same call must now fail from a conversation, a worker and a direct same-UID client, including after restart. A second Unix user must never reach this connection. Prove silent refresh, interrupted rotation and disconnect without leaving credentials or a policy editor in the home. No legacy fallback.

## Before replacing levels

- Deliver the remaining independently testable slices in ADR 0049. Check each operation against an observed outbound request and include denied cases with no dispatch, mixed searches, batches, redirect and transfer capability leaks, stale approvals and interrupted writes.
- Preserve the browser-only decision for guarded actions, background pin recovery and tenant-specific identity. Prove an equal-address member and guest cannot cross connections.
- Rehearse cleanup, revocation and reconnection from all four levels with old sync and pending edits. Verify no former credential path resumes after a partial upgrade. Ship the setup, migration and recovery guide with the change.

## Decisions

### 2026-12-21T20:23:22Z · @jari

Jari 21.12.2026: ADR 0049 accepted on condition that agents cannot see the Microsoft credentials; this issue is where that is proven before consolidating Entra apps. A person may restrict their own agent below the administrator's consent.

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

### 2026-12-23T19:14:38Z · @conductor

Jari 23.12.2026: option 1. Ordinary owner sessions plus the shipped server-browser hostname block are the authority for protected Microsoft Settings changes; no separate trusted-device proof or step-up. Scope: owner sessions exposed to other agent-controlled browsers are out of scope.

### 2026-12-24T02:59:40Z · @jari

(via conductor) Jari 24.12.2026: before this goes live for the people of a pilot installation it is tested very carefully in the test workspace reserved for that purpose there.

## Comments

### 2026-12-24T04:27:30Z · @conductor

24.12.2026: the live trial waits until the customer's administrator is back from the holidays. Nothing is requested before that, and the protected connection stays off. trial.md has the order and the open mailbox question.

### 2027-01-01T06:22:58Z · @conductor

1.1.2027, from the maintainer's own connections: the guide's Drafts level also asks for files, sites, contacts and Teams, while an organisation often needs mail and calendar only. The documentation says a narrower consent works, but the guided setup does not offer it as a choice. Offer mail and calendar alone when this issue's permissions reach the setup guide.
