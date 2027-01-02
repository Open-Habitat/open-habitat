---
created: 2027-01-01
updated: 2027-01-02
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@m365-agent-permissions', '@microsoft-app-unverified']
provenance: agent
source_ref: connections-migration-20270101/microsoft-ask-admin-approval
lane: unlaned
preparation: ready
---

# A person can ask their administrator to approve the Microsoft connection

## Description

When Microsoft answers a person's sign-in with *Need admin approval*, they are stuck: the organisation's approval link is on the administrator's side of Habitat, and the person who tries Habitat first is often not the administrator.

Seen on 1.1.2027 in an organisation's ordinary browser sign-in, on 0.6.0. Every requested permission (`Mail.ReadWrite`, `Calendars.Read`, `User.Read`, `offline_access`, `openid`, `profile`) is marked *Admin consent required: No* in Entra, so that column does not predict the answer; an organisation may forbid its users from consenting at all. What the device-code sign-in in Habitat shows in the same situation has not been checked.

### Expected

The connection dialog recognises the refusal where Microsoft makes it knowable, and otherwise offers the way beforehand: a ready message and approval link that the person can send to their own administrator. The message says in plain words what is asked for and what Habitat can do with it. When the approval has been given, the person continues from where they were.

## Acceptance Criteria

- [ ] What the device-code sign-in shows and returns on this refusal is recorded.
- [ ] A person without administrator rights gets a message and link they can forward from the connection dialog.
- [ ] The link asks for the permissions of the level the person chose, no more.

## Decisions

### 2027-01-02T04:27:20Z · @jari

(via conductor) 2.1.2027 on round 1, translated: "This could be thought of from the point of view that the agent handles it. So the agent can for example draft the message into the e-mail and so on. So let us riff on this with that idea." Next: a round where the agent does the asking with the person.

### 2027-01-02T05:20:53Z · @jari

(via conductor) 2.1.2027 on round 2: **Ikkunasta**. The question said that the help in a conversation (Keskustelussa) comes with it and is built first, and that the agent gives the sign-in code in the conversation only when the person has just asked to connect.
