---
created: 2026-12-31
updated: 2026-12-31
type: feature
reporter: jari
status: testing
priority: high
preparation: ready
lane: unlaned
---

# Calendar through the protected Microsoft connection

_Source: chat:2026-12-31/first-own-site-setup_

## Description

The protected Microsoft connection reaches files and mail but not the calendar, so a person who wants their agent to know their day has to use the older Microsoft 365 connection. That one signs in with a device code. In an organisation with Entra's security defaults on, the sign-in is refused with error 530035, and allowing it takes a Conditional Access licence. Reported from the guided setup of a small company; the same obstacle is likely wherever security defaults are on.

The protected connection signs in through the browser with an authorization code and the installation's certificate, which worked in the same organisation for mail. ADR 0049 already defines the calendar for it: reading, private appointments without attendees, and invitations only with approval. This is its next slice.

## Acceptance Criteria

- [x] An agent can list the person's events for a period, with recurring ones expanded and times in the person's zone, read one event, and see when they are free
- [ ] Creating, changing and deleting a private appointment without attendees is a separate switch, off by default; an event that has or may notify attendees is refused with a reason until the approval route exists
- [x] Calendar reading is off after an upgrade until the person turns it on; the switch says plainly what it shows, private events included
- [x] An organisation that has not consented to the calendar keeps files and mail working, and the person and the administrator see what is missing and where to consent
- [x] Denied and malformed requests make no call to Microsoft; a second Unix user never reaches the connection
- [x] The setup guide names the new permission and the renewed consent
- [x] A trial in a real organisation with security defaults on is written down, and marked as not done until it is

[Result and real-tenant trial steps](result.md). Private appointment changes are deferred; this result is for the read slice.
