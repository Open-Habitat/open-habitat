# Prototype round 1

`design-system/prototypes/rounds/2026-12-21-vain-keskusteluun-tilaukset-1/`; its `NOTES.md` has the reasoning and lab states.

**Axis:** where the chat-only limit appears before the person opens a plan.
`ChatOnlyUses` in the dialog, the connected row's mark, the model picker and
enforcement are the same in all three.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Vasta ikkunassa | The list carries no mark; the dialog says it before the key is saved. | Comparing plans means opening each one. |
| 2 Oma ryhmä | Restricted plans sit under one *Vain keskusteluihin* heading with one sentence. | Two more lines; Kimi Code moves after the unrestricted plans. |
| 3 Kolmio napissa | A triangle in the plan's button explains on hover, focus and touch. | Reads as a fault; the words are hidden; one button has two touch targets, and touch help departs from `design.md`. |

**Recommendation:** direction 2.

**Found:** when the server lists Western models first, both restricted plans
are inside the closed *Muut palvelut: kiinalaiset* fold, so the mixed row
appears at once only with the other two server settings.

**Host data assumed:** none beyond the registry's `interactive_only`.

**Questions for Jari:** which direction; and in direction 2, whether the
explaining sentence stays under the heading (recommended: yes).

**Checks:** `check-round` passes with 88 captures (three directions, light and
dark, 1440 and 390 px). `capture.mjs` also passes: the triangle's explanation
opens by hover, keyboard focus and touch, closes by Escape, a second tap or a
tap outside, and never stays over the dialog. Its captures at DSF 2 are in
`/var/tmp/agent-keep/2026-12-21-vain-keskusteluun-tilaukset-1/captures/`. The built page is the untracked
`design-system/prototypes/dist/2026-12-21-vain-keskusteluun-tilaukset-1/offline.html`.
