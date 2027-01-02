# Four browser failures before 0.9.0

- **Pending send:** The failed trace already contains the pending bubble at click completion. Native history replaces it before Playwright finds it; the final timeline has the user's message once. This is the intended product behavior. The receipt test now supplies a pending POST response and the matching status without letting Pi record that synthetic command. It observes the explicit recheck starting and finishing before counting POSTs and receipt lookups. A separate native journey checks that the real send appears once, including when history arrives later. Astra reviewed the receipt test and its correction.
- **Microsoft organisations:** `00cbb6461` deliberately replaced the consent refusal block with approval help. The organisation journey now checks the two available approval actions for consent, still checks the ordinary refusals, and audits each dialog. No remaining browser spec selects the old approval prompt.
- **New conversation layout:** `df15afa5f` made recent directory birth times meaningful. The layout test was copying the birth time of a fresh lab directory into its invented workspace inventory. The baseline layout now uses established workspaces, preserving the original hit-target, overflow, text-size and phone keyboard assertions. New-workspace controls have their own browser coverage.
- **Phone rail:** The same fresh-directory metadata introduced an unrelated New section into the rail geometry fixture. The test now leaves that section out by supplying established workspaces. It still checks that Quiet opens automatically when there is room and that a smaller drawer scrolls as one region when the person keeps Quiet open.

## Verification

Ran each original case alone, with one worker and no reply jitter, on the updated main baseline. Pending send passed alone; the other three reproduced the original assertions (missing ordinary refusal for consent, eight workspace buttons instead of six, and Quiet folded). The lab traces show the two extra New controls in the composer and the New section above Quiet in the drawer.

Focused browser checks passed with one worker and 0–60 ms reply jitter: nine ordinary cases (including native message replacement and the dedicated Microsoft approval journey) and four lab cases (all three workspace counts and the phone rail). `scripts/test-web-fast.sh` also passed (370 files, 3,334 tests).

With 4× CPU throttling, 0–250 ms reply jitter and unchanged timeouts, the receipt cases and phone rail passed all three repeats. Microsoft ran out of the case budget in all three runs; the workspace layout ran out of its sign-in or case budget in two of three. None reproduced the original assertion. At 2× CPU throttling with the same jitter and unchanged timeouts, all 18 repeats passed: 12 ordinary and six lab. Each of the four repaired cases passed three times.

## Changelog

None. Browser tests and their synthetic inputs only.
