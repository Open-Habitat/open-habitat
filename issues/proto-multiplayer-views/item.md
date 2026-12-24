---
created: 2026-12-08
updated: 2026-12-24
type: task
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/proto-multiplayer-views
lane: unlaned
preparation: pending
related: ['@multiplayer-live-test-findings']
---

# Prototype: the multiplayer views as a whole

## Description

Maintainer request 8.12.: the multiplayer work so far (owner card, participant strip, take-back card, bubbles, and the open plans for joined conversations in the rail, remembered tool approval, multiplayer as its own conversation kind on a server-owned model, participant screenshots) was built and planned piece by piece. One prototype round shows every multiplayer view together so the maintainer can see and steer the whole: today's state and directions for the planned parts. Related: multiplayer-conversations-in-rail, multiplayer-remember-tool-approval, multiplayer-own-conversation-kind, multiplayer-participant-images, multiplayer-take-back-prototype.

## Decisions

### 2026-12-09T03:20:27Z · @jari

(via conductor) Jari 9.12.: the 8.12. rounds stepped back from the agreed design. What was agreed stands: configuration round 2 direction 3 Oma osio; starting round 3 direction 2 Ketä kutsut; the multiplayer button as a word (round 5 Sanana) on the renewed workspace header (C2a) on the workspace front page, where a multiplayer conversation starts. Continue the per-area rounds from there, one area each: (a) how multiplayer conversations look in the left rail; (b) the people-handling views: no extra 'Vain sinä / Kutsu' bar on top of the conversation, but people either in the header or as a chip, with menus from there for people and other configuration. Live-test findings feed those rounds.

### 2026-12-09T03:27:38Z · @jari

(via conductor) Jari 9.12.: order of the remaining multiplayer areas, one at a time with a discussion after each: 1 name (discussion, no prototype), 2 left rail, 3 people handling (header or chip, menus), 4 participant's view (rights vs turn, stop), 5 messages among several people (whom the agent answers, collapsing agent output, catch-up on joining), 6 addressing (@-mentions), 7 approvals per conversation, 8 presence and notifications, 9 screenshots, 10 removal and corner cases. The order may change as the work goes on; each round's report ends by asking what to prototype next.

### 2026-12-09T03:41:01Z · @jari

(via conductor) Jari 9.12., step 1 name: the feature stays Moninpeli (English: Multiplayer). No rename.

### 2026-12-09T04:23:25Z · @jari

(via conductor) Jari 9.12., people round 1: Siruna is better than the header, but try the chip in the chip row above the text box (where the workers/agents and terminal chips are) instead of the composer's tool row. Riff that.

### 2026-12-09T04:24:08Z · @jari

(via conductor) Jari 9.12., people round 1 answers: one menu for people and the multiplayer settings (model, remembered approvals) is right. A participant may see who else has full rights. The phone-title question concerned the header placement and is moot with the chip.

### 2026-12-09T04:53:12Z · @jari

(via conductor) Jari 9.12., people round 2: direction 2 Merkki (people icon and count as the last chip of the row above the text box, green dot when someone else is present; looks the same full or empty). The people-handling design is settled. Conductor default, revisit if needed: a participant's chip row shows only the people chip, not the owner's background work. Next: step 4, the participant's view.

### 2026-12-09T19:33:39Z · @jari

(via conductor) Jari 9.12., participant view round 1: when a participant's request needs tools, the agent should stop there and wait for the owner, not carry on. Today the round shows the waiting request as a block in the middle of the thread while the conversation moves past it. Riff: the pending request is the conversation's current blocking state at the end of the thread (for owner and participant) until the owner decides.

### 2026-12-09T20:06:01Z · @jari

(via conductor) Jari 9.12., participant view round 2: direction 2 Kentässä (the pending request docked above the composer; owner decides there, participant sees it waits and may withdraw it; other messages queue and are visible to all at once; after the decision one line remains and the agent continues). Conductor defaults for the round's open questions, revisit if needed: messages during the wait queue; a participant may withdraw their own pending request; the owner's own message also queues. Next: step 5, messages among several people.

### 2026-12-09T20:33:52Z · @jari

(via conductor) Jari 9.12., step 5 round 1: no special design for messages among several people. Every message is an ordinary user message (with the sender's name); several messages while the agent works are simply steering messages to the agent. Drop the step 5 directions. New need from this: the agent does not always have to answer; it needs a 'null' operation to acknowledge silently that it has nothing to say (filed as agent-silent-acknowledge).

### 2026-12-10T18:04:11Z · @jari

(via conductor) Jari 10.12.2026, step 8 round 1: direction 1 Palkissa is the clearest as a whole. The 'Uutta, kun olit poissa' divider from direction 2 is good but belongs in every conversation, not only multiplayer: split it into its own feature and prototype it (opening a long conversation with many new messages should be able to scroll to it) -> proto-new-since-away. Next round here: riff on the status in the left rail, i.e. how it looks there when some conversation asks you for permission (approval waiting).

### 2026-12-10T18:18:42Z · @jari

(via conductor) Jari 10.12.2026, step 8 round 2 (lupa-palkissa-1): direction 1 Merkki is clearly the best, and the mark's yellow colour is good. Next: one inventory round of every agent status mark and how each is shown, including the new multiplayer states -> proto-status-marks.

### 2026-12-22T12:47:28Z · @conductor

Jari 22.12.2026 on round moninpeli-kuvakaappaus-1: neither direction as drawn; too heavy. A participant attaches a screenshot exactly as in any other conversation: the same attach, paste and drop controls and chip in the composer, no audience or model warnings and no review sheet.

## Comments

### 2026-12-21T21:22:22Z · @audit

Next area: step 9, participant screenshots. `moninpeli-kokonaisuus-1` showed one sketch, not a choice; `SharedConversation.tsx` still calls text-only `sendGuest`. Compare only where the participant reviews one screenshot and its audience: inline above the field versus a review sheet. On desktop and phone show paste/pick, caption, remove, unsupported model, queued/cancelled and delivered as seen by sender and owner. Before Send make clear who can see it and which model receives it. No general files or added tool access.

Keep Merkki in the chip row, Kentässä for a blocking request and ordinary named messages, even where production still uses `OwnerPeopleBand`. Keep Kasvot on the rail (`dd7607ba4`); status marks and the unread divider have their own rounds. `multiplayer-participant-images` owns delivery, `multiplayer-remember-tool-approval` owns approval scope. Leave removal and edge cases for step 10.

### 2026-12-21T21:39:05Z · @agent

Step 9 round 1 is ready for Jari's choice: design-system/prototypes/rounds/2026-12-21-moninpeli-kuvakaappaus-1/ (NOTES.md). Recommendation: direction 1, review in the message field. Open conflict: multiplayer-participant-images keeps a queued screenshot sender-only, while the 9.12. choice shows queued messages to everyone at once; the round follows the latter and asks.

### 2026-12-24T03:20:30Z · @audit

1931ed0c1 explored screenshots; the later ordinary-attachment decision landed in 3454e72f5. The combined prototype sequence is unfinished. Prototype removal and edge cases next, covering a queued message and a waiting request when membership ends. Keep addressing and remembered permission choices explicit; do not reopen screenshot design.
