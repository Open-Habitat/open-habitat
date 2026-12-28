# Result

A turn whose Changes data arrives after the opening wait no longer moves the
reply being read. The last settled turn reserves the collapsed row only when
its already-read tool calls show a file change, so a turn without changes shows
no blank row while its snapshot is held. When a late Changes card lands under
the last reply, the follower keeps that reply's position instead of taking the
new card as a reason to scroll past it. A layout repair's programmatic scroll
also no longer captures a different reading row while another card is arriving.

## Verification

`web/tests/turn-changes.spec.ts` holds the `rewind?turn=` Changes reads for
three seconds in a long live conversation and checks the last reply stays at
the same position and the end stays flush at 1440, 1024 and 390 px, for a reader
at the end and for one scrolled into the middle. The reply is on screen while
the reads are still held. A turn without changes is checked at the same three
widths: it has no reserved row during the hold, shows no gap below its reply,
and keeps the same reply position when the earlier cards arrive.

The new cases passed three repeats each under `OH_CPU_THROTTLE=2`,
`OH_REPLY_DELAY_MS=250` jitter and `OH_TIMEOUT_SCALE=2` (27/27). The full
`web/tests/turn-changes.spec.ts` passed 20 cases with one opt-in screenshot case
skipped. `scripts/test-web-fast.sh` passed all 3,160 unit and component tests after rebasing onto main,
including biome and typecheck. The generated UI reference was refreshed and
verified with `scripts/generate-ui-reference.py --check`. No installation was
changed and no interface text was added.

## Changelog

Late Changes cards arriving after a conversation reload no longer move the last reply the person is reading, and a turn without changes no longer reserves a blank row.
