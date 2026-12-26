---
created: 2026-12-25
updated: 2026-12-26
type: bug
reporter: jari
status: open
priority: high
related: ['@server-browser-hard-to-find', '@explain-mode-unnoticed']
lane: unlaned
preparation: pending
provenance: chat
source_ref: chat:2026-12-22/users-meeting
---

# A first-time person does not find how to start a conversation

People opening Open Habitat for the first time at a pilot installation do not find where a conversation is started (maintainer's observation from a users' meeting, 22.12.2026). What they find is the button for a new workspace, which they need rarely or never. Those who build the product have forgotten what the first look is like.

The maintainer's idea is a large, clear plus for a new conversation. It is an idea to try, not a decision on the design.

## Next action

Every choice of the maintainer is made; the decisions are below. The plus, the usual workspaces, a person's own list and `#` are implemented in @workspace-quick-choices and @new-conversation-plus. What one comes to without a front page (`design-system/prototypes/rounds/2026-12-26-ilman-etusivua-1`, version 3) is implemented together with the page of workspaces, whose content has a round of its own (@server-browser-hard-to-find). This issue closes when a first-time person has been seen to start a conversation.

## Acceptance Criteria

- [x] The maintainer has chosen a direction from a prototype.
- [ ] A person who has never seen the product can start a conversation without being told where, and does not take a new workspace for it.

## Comments

### 2026-12-25T07:55:32Z · @conductor

icon-wish-looks-like-message-field belongs to the same first look: settle it with the chosen direction.

### 2026-12-26T15:24:50Z · @conductor

What follows from version 3, chosen by the conductor and open to the maintainer's change:

- Arriving in the last open conversation does not alone mark it read; it becomes read when the person uses the window. The rule is shared with read-position-across-devices.
- After archiving, the next waiting conversation opens, otherwise an empty field, as the version shows.
- The round's three smaller questions follow its recommendations: a waiting row on the page of workspaces shows *Seuraavaksi*, the first message may create the workspace `muistiinpanot`, and *Lähetä ja jää tähän* comes later.

## Decisions

### 2026-12-25T10:40:58Z · @jari

(via conductor) 25.12.2026, on round 1: it is between the plus (direction 1) and the message field (direction 2). The problem is which workspace the conversation goes to; riff on that.

### 2026-12-26T05:19:03Z · @jari

(via conductor) 26.12.2026, on round 2: split this into two separate threads, each with its own prototypes. In one there is a text field on the front page where one can write a message. In the other, separate thread is the plus button on the left. When both have been thought about separately, we see how they can be combined.

### 2026-12-26T06:57:14Z · @jari

26.12.2026, round 3 of the plus: go on with direction 1, **Heti kirjoittamaan**. Next to riff on: changing the workspace before the first message. The choice above the field is good in principle, but a person can have twenty workspaces, of which about five are in ordinary use and one is what they usually work on.

### 2026-12-26T12:44:38Z · @jari

26.12.2026, round 4: **Vakiopaikat**, and with it `#` in the message: when the first message starts with `#`, the field completes the name of a workspace to change to. Next to riff on: how one chooses the workspace that is the default, and which workspaces are among the quick choices. The most used ones can be the starting point.

### 2026-12-26T12:49:22Z · @jari

26.12.2026: with a page of workspaces chosen, the front page is really the same thing as a new conversation. He asks whether a separate front page, or its button, is needed at all. Not decided; to be seen in a round that puts the plus, the page of workspaces and the arrival together. Round 3 of the front page's field (thread A) is therefore not chosen from as it stands.

### 2026-12-26T12:52:58Z · @jari

26.12.2026, on the front page: with a *Uusi keskustelu* button there, the front page can in a way be that, and hardly needs to be anything else. The two cases he sees are archiving, after which one lands somewhere, and starting up; both could go to a new conversation. So the leaning is version 1 of the round without a front page (*Uusi keskustelu* as the arrival), still to be seen in the prototype. For the worker making it: show archiving and starting up in version 1 exactly so, and say what speaks against it.

### 2026-12-26T15:24:50Z · @jari

26.12.2026, the round without a front page: version 3, **Siihen, missä olit**, is the best of these (the recommendation was version 1). He also really likes the list of what is waiting that comes into view on a phone. This replaces his earlier leaning towards version 1.

### 2026-12-26T15:29:12Z · @jari

26.12.2026, round 5 of the plus: **Omassa listassa** (the recommendation was version 1). It is enough and good now; it can go to implementation. No further round.
