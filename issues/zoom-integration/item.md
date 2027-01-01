---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: normal
related: ['@integrations-unification']
provenance: agent
source_ref: connections-migration-20270101/zoom-integration
lane: unlaned
preparation: ready
---

# Agents make Zoom meetings through a connection

## Description

An agent can make the meeting invitation but not the meeting: there is no Zoom connection. The maintainer named this himself when moving his own agents' separate tools to Habitat's connections (1.1.2027).

### What it has to do

- Create, list, show and delete the person's own meetings, and fetch the invitation text.
- The main use: a calendar invitation made with its Zoom meeting in one go, the link in the location field, and the link, meeting ID and passcode in the description.
- A repeated attempt makes neither a second meeting nor a second invitation, also after a lost reply.

### To settle

- How the site registers its Zoom app, which scopes it needs, and whether people of other Zoom accounts can connect to it without Zoom's review.
- Which operations need the person's approval. Inviting other people already does.
- Whether the calendar part belongs to each calendar connection or to the agent's guide.

Build it as a provider in the standard way of `integrations-unification`.

## Acceptance Criteria

- [ ] A person connects their Zoom account in Settings, and an agent makes, lists and deletes a meeting.
- [ ] One request gives a calendar event with a working meeting in it, and repeating it changes nothing.
