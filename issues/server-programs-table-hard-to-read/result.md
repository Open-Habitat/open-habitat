# Programs on the server: result

The administrator’s roster keeps its places while readings continue to update. Hovering, keyboard focus, a touch inside the roster until the next tap outside, or any expanded account holds the order. The table leaves a blank-reading slot if an account disappears while held, rather than moving the next account under the pointer. Account and program slots are not a cache of old readings. Sorting or searching is deliberate and takes effect immediately; a fresh visit starts with the largest memory reading first. System services stay below the account rows under their own heading.

## Decisions

- **When to move:** while nobody is interacting, refresh the order for membership changes or a reversed pair at least 100 MB, 0.1 processor cores, 0.1 MB/s, or one item of work apart in the selected column. Sort by actual, not displayed, readings; missing readings alone do not reorder the table. The memory gap is large enough that accounts tens of megabytes apart do not trade places as they fluctuate.
- **Units:** decimal MB to the nearest whole megabyte below 1 GB, GB to one decimal from 1 GB, and `<1 MB` for a positive reading below 1 MB. Zero is `0 MB`. Approximate totals still carry the estimate mark. CPU and disk retain their existing units and precision.
- **Dashes:** “A dash (–) means no reading is available. It does not mean zero.” The disk column stays in place even when it has no readings; the table does not turn a resting daemon’s missing report into a measured zero.
- **Account names — partly met:** the parent chose to keep ADR 0060’s disclosure boundary. The gateway uses an available display name or the broker’s known GitHub handle before falling back to provider and number. It does not look up names at an external provider on each reading. The verified-address store is private and is not shown in Users and access, so it is not another fallback. “Other accounts” are explained as Linux accounts on the server that no one signs in to through Habitat. A Linux login name would help an administrator match anonymous or numbered rows to a host account they can investigate, but it would also identify the Unix accounts behind bound people and reveal the names of unbound host accounts that were previously anonymous. Leave that change for a separate disclosure decision. The existing system-service flag supports the service section; it does not prove which service accounts belong to Habitat specifically.

## Verification

- Focused gateway census tests passed: known name/handle preference, no Unix name in the reply, account slots retained across readings but not across a binding change, fresh process keys, paging and administrator-role checks.
- The focused Chromium census spec passed (10 passed, one optional previous-prototype comparison skipped). The two new interaction cases passed three times each. One advances the live readings with a row focused and checks that it keeps both focus and position, then checks pointer hover, open accounts, manual sorting and return to the page. The other taps the table at 390 px and checks that values update without moving the row until a tap outside.
- TypeScript, focused Biome checks, catalog tests, contract drift and the regenerated agent UI reference passed. Copy is updated in all interface languages. No live installation or physical phone was used.

Captured and inspected the Finnish roster with ten synthetic rows in both themes. At 390 px the account labels, memory values, service section and legend fit without horizontal scrolling. The local captures are not committed:

- `/var/tmp/agent-keep/server-programs-table/roster-1280-light.png`
- `/var/tmp/agent-keep/server-programs-table/roster-1280-dark.png`
- `/var/tmp/agent-keep/server-programs-table/roster-390-light.png`
- `/var/tmp/agent-keep/server-programs-table/roster-390-dark.png`
