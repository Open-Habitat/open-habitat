---
created: 2026-11-24
updated: 2026-12-24
type: feature
reporter: Jari
status: done
priority: normal
provenance: chat
source_ref: chat:2026-11-24/multiplayer-own-kind
lane: multiplayer
lane_seq: 1
preparation: ready
blocked_by: ['@workspace-header-model-icons']
closed: 2026-12-24
closed_by: audit
---

# Multiplayer conversations are their own kind, started with a multiplayer button, always on an API-key model

## Description

## What Jari decided (24.11.2026)

A multiplayer conversation is its own kind of conversation, not a mode that an
ordinary conversation slips into. The person starts one deliberately, with a
"multiplayer +" button (exact placement and look to be prototyped), and from
then on it always behaves the same way: someone writes, the agent answers.
There are no exceptions the person has to understand, no per-message
approval, and no talk of subscriptions, API keys or "automatic turns" in the
conversation itself.

Ordinary conversation and multiplayer conversation are the two kinds the
person sees. The boundary sits at one clear point: starting the conversation.

## Why

The experimental multiplayer (ADR 0038, retired as implemented) runs every
participant turn on the owner's Pi with the owner's model and credentials, and
lets the owner invite people into any existing conversation. When that model
is a personal ChatGPT subscription, OpenAI's Sign in with ChatGPT Terms
(effective 4.11.2026, https://openai.com/policies/sign-in-with-chatgpt-terms/)
say "Another user's activity must not trigger requests to the authenticated
user's account" and forbid "Using one user's subscription to fulfill another
user's requests". A Claude subscription through the bridge is in the same
position. Designs that made the agent's behaviour depend on the owner's
credential type (held messages, owner releasing each participant turn,
switching models when inviting) were rejected: they put a boundary the person
cannot see in the middle of the conversation.

## Direction

- A multiplayer conversation runs on an API-key model (the server's shared key
  or the owner's own key), chosen when it is started. Ordinary conversations
  keep using whatever the person has, subscriptions included.
- An ordinary conversation can become a multiplayer one, but only through the
  same "multiplayer +" button, never by a plain invite. Pressing it is the one
  boundary: the conversation moves to an API-key model at that moment (Pi
  switches models mid-session and keeps the history; Habitat already drives
  `set_model`), and from then on it is a multiplayer conversation like any
  other. Jari 24.11.: "if the conversation is moved from the subscription to
  the API key, fine; that is what we do." The first turn after the move costs
  the full uncached history once; some subscription-only models have no
  API-key equivalent and map to the nearest one.
- Multiplayer requires an API key, the owner's own or the server's shared
  one (Jari 24.11.). Without one, multiplayer is not available to that
  person; the prototype decides only how the button says so and where it
  points (the AI settings).
- The rest of ADR 0038 (owner card, participant strip, text-only participant
  turns with owner approval of tool calls, take-back) stays unless the
  prototype shows a reason to change it.

## Next action

A prototype round of how a multiplayer conversation is started and how it is
recognisable in the rail and the conversation, compared with an ordinary one.
Then the daemon change: the model of a multiplayer conversation comes only
from API-key providers, and the invite into an ordinary conversation goes.

### 2026-11-28 · @jari (via conductor)

Check that working prototypes exist for: configuration, starting, owner's view, others' view, corner cases. Fill the gaps with prototypes.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: round 1 is confusing. Redo as separate prototype rounds per area, in order, preferably one at a time: configuration, starting, owner's view, participant's view, corner cases.

## Decisions

### 2026-11-29T19:14:03Z · @jari

(via conductor) Jari 29.11.2026 (round 2, configuration): direction 3, Oma osio. Multiplayer stays in Kokeelliset ominaisuudet until it works (the point is to keep it out of sight of people who do not need it). The administrator can forbid multiplayer on the whole server: yes. Next: area 2, starting.

### 2026-11-29T20:17:14Z · @jari

(via conductor) Jari 29.11.2026 (round 3, starting): direction 2 Ketä kutsut. A declined invitation shows as a line in the chat. The owner may write and the agent answers before anyone joins. Next: riff how the multiplayer button really looks on the workspace's own front page, using the product's actual view (round 3 did not).

### 2026-12-01T05:58:03Z · @jari

(via conductor) Jari 1.12.2026 (round 4): the multiplayer button must be built on the renewed workspace header (experimental workspace-header-c2a), which becomes a standard feature. Redo the round on top of it.

### 2026-12-01T06:43:23Z · @jari

(via conductor) Jari 1.12.2026 (round 5): direction 1 Sanana, so the multiplayer action is clearly visible.

### 2026-12-01T07:00:32Z · @jari

(via conductor) Jari 1.12.2026 (author round 1): direction 1 Kasvot (coloured avatar/initial with the name) replaces the author-colour stripe.

### 2026-12-07T12:54:38Z · @jari

Use a separate Multiplayer start action. First version uses only an operator-configured server-side API key for multiplayer and server-side model availability/defaults, not the owner’s usual credential. The maintainer observed a multiplayer turn using their usual credential. This supersedes allowing a personal key in the first version. Whether to reference an existing server key or store a distinct key, and the migration handling, remain technical design questions. Do not silently fall back to personal credentials.

### 2026-12-09T20:11:57Z · @jari

(via conductor) Jari 9.12.: multiplayer is available to every user of the server and uses the API key the server administrator sets. No separate eligibility list and no separate turn-scoped trust boundary: it is accepted that a server user could technically spend the server key's quota outside multiplayer (they never receive the key). Habitat uses the server key only for multiplayer turns and never the owner's personal credential.

### 2026-12-09T20:18:49Z · @jari

(via conductor) Jari 9.12.: Invite is not available in ordinary conversations; remove it. Multiplayer conversations are created only through the Multiplayer button on the workspace front page (round 5 Sanana on the C2a header, starting per round 3 Ketä kutsut). Existing shared ordinary conversations are paused: history kept, no further participant turns.

### 2026-12-09T20:19:12Z · @jari

(via conductor) Jari 9.12., refinement: existing shared conversations are not paused; they move to the administrator's server key now (authorized: their existing history goes to the server key's provider; old queued guest messages are discarded and the personal Pi stopped before the cutover). Invite stays removed from ordinary conversations; new multiplayer conversations start from the front-page Multiplayer button.

### 2026-12-09T20:19:32Z · @jari

(via conductor) Jari 9.12., final on legacy shares: no existing shared conversation needs to be kept; they can simply be archived. No cutover or migration of legacy shares: on upgrade the sharing of ordinary conversations ends (participants and pending invitations removed, old guest queues discarded), the conversation stays the owner's ordinary conversation, and nothing is sent to the server key's provider. This supersedes the earlier cutover note.

### 2026-12-09T20:54:51Z · @conductor

Pending maintainer review: the administrator key is authorized for stateless Responses API inference only. The gateway must validate an explicit allowlist: configured model, inline input and instructions, Pi local function tools, the sampling/reasoning/output-size fields Pi needs, and forced store=false and stream=true. Refuse unknown fields, provider-hosted tools and references to provider-stored resources, including previous responses, conversations, files, vector stores, stored prompts and background mode. Recommend a dedicated provider project as defence in depth, without requiring one in code.

### 2026-12-09T21:03:06Z · @conductor

Keep new multiplayer histories out of normal native Pi resume. Preserve native Pi JSONL outside the ordinary Pi catalog; writable continuation of this kind goes through the Habitat daemon and the administrator inference policy.

### 2026-12-10T17:37:12Z · @jari

(via conductor) Jari 10.12.2026, review of the night's decisions: (1) provider-hosted web search must work in multiplayer; blocking it is wrong. (2) Hiding multiplayer histories from Pi's ordinary resume list is too pedantic: the owner continuing a history alone is not other people using the agent; show them normally. (3) Anthropic models must work, not only OpenAI Responses. Implemented in multiplayer-anthropic-web-search.

## Agent Runs

### 2026-12-09T20:53:23Z · @agent

The server-held inference draft was restored onto the worker branch, preserving the final December 9 legacy-share decision. The provider-side permissions for the multiplayer credential need an explicit decision before implementation and verification can continue. No deployment or landing.

### 2026-12-09T23:04:34Z · @agent

Round 3 completed the critical review and resolved its two confirmed findings. Focused Go, contracts, web and Finnish/US English browser verification passed on the rebased branch. No live deployment was attempted; see result.md for evidence and scope.

## Resolution

### 2026-12-24T03:20:30Z · @audit

e9b7bd6d3 implements explicit workspace creation; 884e8f31f and 06dd8d3f2 cover native resume, Anthropic and hosted search under the server model.
