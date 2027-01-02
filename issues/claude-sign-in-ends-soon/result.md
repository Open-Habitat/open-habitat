# Result

Prototype round 1 is ready for the maintainer's choice. No product code has changed.

The question is where and how the person meets the end of the sign-in in time. Three directions, in `design-system/prototypes/rounds/2027-01-02-claude-ends-1/` (its `NOTES.md` has the costs, the rules and the implementation list):

1. **Kello**: an item in the top bar's bell a week before, with words beside the bell from two days before.
2. **Käyttöpaikka**: a notice above the field in Claude conversations, and a mark on the schedules whose next run comes after the last sure day.
3. **Koko sivuston rivi**: one strip over every page, which can be put off.

Recommended: Kello with the schedule mark from direction 2. The ended sign-in already speaks in the bell, so the same item only grows more serious, and nothing has to be remembered about putting it off.

## What the view assumes of the host

- The last day that is surely inside the sign-in, from `claude auth status --text`. The JSON has only the later end.
- No day when the line is missing or has an unknown form, and then no notice.

## Not settled

- Whether renewing early disturbs Habitat's working agents. Anthropic's documentation suggests it does not since Claude Code 2.1.318, but it was not tried with a real sign-in. It has to be tried before release.
- Whether a person who does not open Habitat should be told by other means.

## Verification

- `check-round.mjs`: three directions, light and dark, 1440 and 390 px.
- The round's `check-view.mjs`: in a sandboxed frame with Habitat's content policy, both themes, 390, 760, 900, 1280 and 1920 px: every moment, the sign-in and the way back, cancelling, putting off, keyboard and focus, and every visible control.
- One press in the phone's drawer timed out once in the check while the computer was heavily loaded, although the press had taken effect. It did not come back in 428 focused repeats or in two further runs of that part.

## Changelog

None yet: nothing has changed for a person.
