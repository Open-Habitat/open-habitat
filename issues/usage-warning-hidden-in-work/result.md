## Outcome

A provider’s approaching-limit warning appears on the running turn, outside Show work, with the route, usage window and reported percentage. It is an informational line, not a failed reply. It belongs to the same turn after reload. The terminal quota notice still uses the existing failure classification and presentation.

## Review

Focused self-review plus an independent Claude Fable 5.2 finder and GPT-6 Astra verification. The review caught two consequential interactions: a warning must not break or survive a verified `no_reply`, and an owner-only live warning must not become visible to participants through history. Both paths now preserve those boundaries. A missing provider percentage also cannot spend the dedupe as a spurious 0%. Review and assessment are in `/var/tmp/agent-keep/usage-warning-hidden-in-work/`.

## Verification

- The pinned Pi/Claude regression failed before the patch: the SDK warning produced only the generic `extension_ui_request`. With the patch, it emits a native marker before reply completion and does not repeat it when Pi restarts in the same window. All eight bridge/usage tests passed, including explicit Anthropic status, elapsed fallback and silent turns.
- Three focused Chromium runs each passed both the approaching-warning and terminal-limit cases. The new case holds the history read and the reply, checks the visible warning while work stays collapsed, then checks the saved turn after reload. The final web suite passed 2,589 tests. Contract validation and generated Go contracts passed; the built core archive passed the host release verifier.
- The first daemon run read host key-proxy readiness and failed an unrelated credential fixture. That failure reproduced on unmodified main (`@immoderately-ambiguous-lace`). A mount-namespace retry isolated readiness but could not represent two editor tests’ permission fixtures. The isolated run passed the focused native warning, silent-turn and guest regressions. The full race-enabled daemon run passed on `b327e8324` with the warning patch: only `ironRunDir` in the test binary was linked to an empty test directory, retaining the ordinary user and filesystem privileges. After integrating `985d9e23e`, the warning patch differed only in generated contract fingerprints. The final web, contracts, three browser runs and focused race-enabled daemon run (136 tests and subtests) passed on the combined tree. No live provider or deployment was used.

## Decisions for later review

- Record a small Pi custom entry on the active native branch. Pi’s UI notification is transient; a browser-only classifier could have lifted it live but could not reconstruct it after reload. The live journal and saved history now project the same fact and match it by native entry ID. There is no separate history store, and the warning is not sent to the model. Old text-only notifications cannot be recovered from transcripts that never stored them.
- Show the first warning per provider, window and reported reset on each conversation branch. A different window or reset can warn independently. Without a reset, suppress repeats for one hour rather than assuming when a five-hour or weekly window began. Rewind before the warning can make it eligible again. This avoids repeating it on every turn or tracking account usage across conversations.
- Keep the existing warning audience: the owner sees approaching-limit warnings; participants still see terminal limit notices as before. A verified silent turn remains silent after reload, and its hidden warning does not suppress the next visible warning.
- Use explicit provider warnings, not a Habitat threshold derived from ordinary usage counters. The Claude bridge supplies the window, percentage and reset directly. The Anthropic response hook uses explicit warning status and the matching window’s utilization when present. No approaching-warning signal was found on the pinned Codex or Google routes; their terminal handling is unchanged.
