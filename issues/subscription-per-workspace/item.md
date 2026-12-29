---
created: 2026-12-28
updated: 2026-12-29
type: feature
reporter: jari
status: testing
priority: high
related: ['@workspace-default-models', '@ai-provider-registry', '@proto-conversation-branch', '@workspace-subscriptions-chat', '@workspace-subscriptions-helpers', '@workspace-subscriptions-schedules', '@workspace-subscriptions-workers']
preparation: ready
---

# Several subscriptions, chosen for a workspace

## Description

The maintainer, 28.12.2026: a person should be able to have several subscriptions, for example one of their own for certain repositories. The case he has in mind: some repositories belong to a customer, and the work in them has to run on a subscription held in the customer's name.

Today an account has one sign-in for each provider. Pi's is `~/.pi/agent/auth.json`, Claude's is `~/.claude/.credentials.json`, and every conversation, schedule, recap and worker of the account uses it. A workspace can have a default model of its own (`workspace-default-models`), but not whose allowance pays for it.

What makes this more than a setting:

- **A wrong account is a real harm both ways.** The customer's code and conversations go to a provider account that is not theirs, or the customer pays for the person's own work. Habitat never falls back from one subscription to another.
- **Assigned work follows its sign-in or refuses.** Personal work stays unchanged. Managed transfers cannot cross sign-ins; independently launched tools under the same Unix user are outside this promise.
- **Sign-ins rotate.** Two copies of one sign-in invalidate each other. Each subscription needs one canonical store with the native lock, as `proto-conversation-branch` found.
- The provider's terms: a subscription is personal. In whose name it is and who may use it is the customer's and the person's matter, but the product should not make a wrong arrangement look right.

## Next action

Review the [accepted scope](../../docs/decisions/adr-0058-workspace-sign-in.md) and [delivery plan](result.md). Start with @workspace-subscriptions-chat; the later issues are @workspace-subscriptions-helpers, @workspace-subscriptions-schedules and @workspace-subscriptions-workers. The conductor files the Taskfleet proposal separately. Real provider eligibility, payer attribution and refresh qualification gate real use.

## Acceptance Criteria

- [ ] A person assigns a verified sign-in from the list of subscriptions. Supported Habitat-managed work in that workspace uses it, and unsupported paths refuse before dispatch. An unassigned clone does not inherit it.
- [ ] When that subscription is missing, expired or out of allowance, work in the workspace stops with a clear reason, and never moves to another subscription by itself.
- [ ] A person sees which subscription a conversation, schedule and worker uses, and each subscription's own remaining allowance or an explicit unknown reading.
- [ ] Personal workspaces are unaffected by adding another sign-in. New workspaces and clones ask before their first AI use when there are two sign-ins.

## Decisions

### 2026-12-29T04:34:45Z · @jari

29.12.2026: Suunta 2, Tilaus. Työtilat jaetaan Asetukset → Tekoäly → Tilaukset -näkymässä, jossa tilausten työtilalistat näkee rinnakkain. Tilauksen nimi näkyy viestikentän vieressä; kapeassa näkymässä käyttöprosentti löytyy nimen takaa. Yhdessä Habitat-tilissä voi olla monta kirjautumista. Habitat ei vaihda työtilan tilausta itsestään. Tämä estää erehdyksiä, ei eristä saman Unix-käyttäjän ohjelmia toisistaan.
