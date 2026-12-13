## Outcome

A provider’s approaching-limit warning appears on the running turn, outside Show work, with the route, usage window and reported percentage. It is an informational line, not a failed reply. It belongs to the same turn after reload. The terminal quota notice still uses the existing failure classification and presentation.

## Review

Focused self-review plus an independent Claude Fable 5.2 finder and GPT-6 Astra verification. The review caught two consequential interactions: a warning must not break or survive a verified `no_reply`, and an owner-only live warning must not become visible to participants through history. Both paths now preserve those boundaries. A missing provider percentage also cannot spend the dedupe as a spurious 0%. Review and assessment are in `/var/tmp/agent-keep/usage-warning-hidden-in-work/`.

## Decisions for later review

- Record a small Pi custom entry on the active native branch. Pi’s UI notification is transient; a browser-only classifier could have lifted it live but could not reconstruct it after reload. The live journal and saved history now project the same fact and match it by native entry ID. There is no separate history store, and the warning is not sent to the model. Old text-only notifications cannot be recovered from transcripts that never stored them.
- Show the first warning per provider, window and reported reset on each conversation branch. A different window or reset can warn independently. Without a reset, suppress repeats for one hour rather than assuming when a five-hour or weekly window began. Rewind before the warning can make it eligible again. This avoids repeating it on every turn or tracking account usage across conversations.
- Keep the existing warning audience: the owner sees approaching-limit warnings; participants still see terminal limit notices as before. A verified silent turn remains silent after reload, and its hidden warning does not suppress the next visible warning.
- Use explicit provider warnings, not a Habitat threshold derived from ordinary usage counters. The Claude bridge supplies the window, percentage and reset directly. The Anthropic response hook uses explicit warning status and the matching window’s utilization when present. No approaching-warning signal was found on the pinned Codex or Google routes; their terminal handling is unchanged.
