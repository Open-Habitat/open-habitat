---
created: 2026-12-08
updated: 2026-12-24
type: task
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/multiplayer-live-test
lane: multiplayer
---

# Findings from the first live two-person multiplayer test

## Description

Observations from the first live two-person test on a pilot installation (v0.1.9), 8.12.2026, relayed by the conductor. Nothing here is agreed for implementation; user-interface changes go through prototype rounds first (maintainer 8.12.).

**Naming.** "Moninpeli" / multiplayer is clumsy; propose a better Finnish and English name.

**Pending invitations in the rail.** The Shared with you row shows only the inviter's name (avatar + owner name + "Kutsu"); two invitations from the same person look identical, and it is unclear whether the row means "you were invited" or "invite X". Show the conversation title (for example "Jari: monipelitesti"); do not rely on the avatar. The gateway's listShared returns no title. multiplayer-conversations-in-rail covers joined conversations only.

**Stale invitations.** An invitation to a conversation the owner has archived stays in the list and opens to "Keskustelu ei ole saatavilla". The gateway index does not filter it; only the owner's daemon refuses on open.

**Own messages.** From the participant's side their own messages did not look like their own. Fixed on main by multiplayer-message-bubbles (after v0.1.13); recheck on the next release.

**Owner not notified** when a participant writes. Not checked.

**No live status.** Nothing shows whether the other person is present or typing, or whether the agent works. Presence and typing states exist in the code; check where they show.

**Addressing.** The agent picks up messages one participant addresses to another. Wanted: @-mentions for people and the agent, and agent-side judgement that a message meant for another person is not its task. One participant asked "has this been done?" and the agent started building instead of checking.

**Talkative agent.** Agent output drowns out the humans; a newcomer to a long conversation finds it chaotic. Ideas: terser replies when participants are present, collapsing agent output, a "catch me up" summary on joining.

**Permissions per turn.** Approval holds between two participant messages; make it per conversation (related: multiplayer-remember-tool-approval).

**Participant status box.** Crams "Vain teksti: agentti vastaa sinulle tekstillä. Työkaluja vaativat toimet odottavat omistajaa.", "Agentti työskentelee" and "Pysäytä vuoro" into one box: rights mixed with turn state in technical language; unclear whether the participant may stop the turn and whose turn it stops (web/src/text/multiplayer.ts, strip*).

**Terms of use.** Participants run on the owner's personal subscription, which provider terms forbid; blocks wider use. Decided 7.12 in multiplayer-own-conversation-kind (operator-configured server API key only, no silent fallback); not implemented.

**Header too tall** for both owner and participant.

**Messages to the wrong conversation.** The maintainer posted into the wrong conversation several times: rail ergonomics, which conversation is current.

**Rail scrolling (desktop).** The rail scrolls in separate sections (shared with you, your turn, running, all conversations, workspaces); with many items each becomes a thin slice that cannot be enlarged. Make the whole rail one scroll area; people with many repositories are hit hardest. In Safari, touchpad scrolling did not work in the rail at all and no scrollbar appeared. phone-rail-nav-crowds-lists covers phones only.

**Notification sounds in Safari on macOS.** Play shows the tab playing audio but nothing is heard; happened during a Zoom call; retest without Zoom.

**Integration status "Käyttöönotossa"** for Microsoft was misleading; integration-state-in-onboarding-label (testing) probably fixed it on main.

**Architecture idea (for discussion, not agreed).** Keys in server settings are visible to the agent. Proposal: the agent gets a sentinel key and a proxy swaps in the real key and enforces a per-user or shared allowlist down to individual API calls (for example read Teams channels, never send). New relative to secret-egress-isolation: the operation-level allowlist.

## Comments

### 2026-12-24T03:20:30Z · @audit

75f58c1bc assessed the findings; e9b7bd6d3 and 3454e72f5 cover server credentials and pictures, not the whole two-person journey. Recheck stale invitations, own bubbles, owner notification, presence, header and rail orientation, scrolling and sound in two sessions. Separate remaining addressing, verbosity and approval choices from reproducible defects before implementation.
