---
created: 2026-12-31
updated: 2026-12-31
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@memory-pressure-visible', '@busy-processor-is-not-a-warning']
preparation: ready
lane: unlaned
---

# The table of all programs moves under the pointer and leaves accounts unnamed

_Source: chat:2026-12-31/server-programs-recording_

## Description

Seen in a recording of an administrator using *Server* › *Programs on the server* for the first time. The page works: accounts are listed, open to their programs, and follow the machine. Four things made it harder to read than it need be:

- **Rows change places while one reads.** The table sorts by memory on every reading. Two accounts whose memory differed by some tens of megabytes swapped places within ten seconds, next to the pointer that was opening them one by one.
- **Accounts without a name.** *Other account 1* and *Other account 2* use 0.4 GB and nothing says what they are, and accounts that have never been named show as *GitHub 9100000002*.
- **Zeros that say nothing.** Small accounts all read *≈0.0* GB, so half the table is the same number.
- **A dash that is not explained.** *Work*, processor and disk show *–* for some rows and *0* for others, and an account's *0* turns into *–* when its daemon goes to rest.

## Acceptance Criteria

- [x] Rows keep their places while the pointer or focus is in the table or an account is open; the order is refreshed when the person sorts, returns to the page, or a difference is large enough to matter
- [ ] An account shows the best name the server knows (Linux account name as the last resort, not a provider's number alone), and accounts that belong to Habitat's own services are named or grouped as such. **Partly met:** the table uses known display names and handles and groups system services. Linux login names remain outside the disclosure boundary; see [Decisions](result.md#decisions).
- [x] Small amounts are readable, for example in megabytes
- [x] What a dash means can be read on the page
