---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: open
priority: normal
related: ['@integrated-mail-workflow', '@scheduled-agent-runs', '@start-page-in-new-conversation']
preparation: pending
lane: unlaned
---

# A guided way to set up your own secretary

## Description

A guided way for a person to set up their own secretary: an agent that goes through their mail, calendar and other chosen sources on a schedule and tells them what needs them, what they were told and what is coming. Two people at a pilot installation arrived at the same idea independently (31.12.2026). They expect it to be welcome because it does not touch the core of anyone's work and only helps.

What was pictured: *Make yourself a secretary* among the first choices of a new conversation, then a guided choice of when it runs, what it follows and what it may do by itself. Examples of abilities were going through mail and answering calendar invitations, accepting when there is room.

The parts exist separately today: connected accounts, skills, start-page goals and scheduled runs. What is missing is one path through them for somebody who does not know that these parts exist.

A pilot is starting with a general skill in the team's workspace and a private folder in each person's home with their own choices. It shows what the product has to offer before anything is built.

## Next action

Wait for what the pilot's skill teaches, then agree with the maintainer on a prototype round. No implementation yet.

## To settle

- **Where it starts:** a start-page goal that any team can add, or an offer of Habitat's own that appears once mail is connected.
- **Where its choices live and how they are changed:** a file the person and the agent both edit, or settings as well.
- **What it may do alone.** Reading is the default. Acts that other people see, such as accepting an invitation, need a clear choice. A scheduled run has nobody to approve a guarded call.
- **Messages between agents.** People already send each other messages that an agent wrote, and the receiver's secretary is often the better reader. Could such a message be marked as sent by an agent, and as meant for an agent to read? Nobody has an answer yet. A mark in a message is never a reason to trust or obey it.
- **Privacy:** the secretary's notes hold one person's mail and must not end up in a shared workspace or a shared conversation.

Related: the mail view of `integrated-mail-workflow` is about handling messages by hand with an agent. This is about not having to read them all.

## Acceptance Criteria

- [ ] What the pilot learned from its skill is recorded here.
- [ ] A prototype round is reviewed and a direction chosen.
- [ ] A person without technical knowledge gets from the first choice to a first useful review, and to a schedule, without help.
- [ ] By default the secretary only reads, and the person sees what else it has been allowed to do.
