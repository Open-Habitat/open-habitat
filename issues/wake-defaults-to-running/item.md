---
created: 2026-12-10
updated: 2026-12-10
type: improvement
reporter: jari
status: done
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/wake-running
lane: unlaned
closed: 2026-12-10
closed_by: agent
---

# A pending wake keeps the conversation in Käynnissä by default

## Description

Maintainer request (10.12.2026), extending the agreed default of agents-misplace-rail-section (option 1): when the agent has set a wake (open-habitat agent wake create) that is still pending, the default section after its reply is Käynnissä, like verified live waits. The agent still decides: it raises Sinun vuorosi explicitly when it asks something or has a result to read, and can choose quiet when asked. When the wake fires, is cancelled or cannot be verified, today's default applies. Update the shipped agent guidance (it currently says a turn that only waits for a wake sets quiet) and related issue wake-hides-question-in-quiet.
