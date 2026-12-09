---
created: 2026-12-09
updated: 2026-12-09
type: improvement
reporter: conductor
status: untriaged
priority: normal
provenance: chat
source_ref: chat:conductor-0812/service-unavailable-uniform
---

# One way to show that an external service is not answering

## Description

Maintainer 9.12.: when an external service (GitHub, Microsoft, Google, any integration or model provider) does not answer, Habitat should react the same way everywhere, with one generic error pattern, instead of each integration designing its own. Inventory how the product shows unreachable services today and propose one pattern. Not scheduled; design first.
