# Result

A goal started from the workspace page uses its Pi model and optional thinking level before either default. If that choice is unavailable, the daemon tries the workspace default and then the personal default. The picker identifies a goal-sourced model; a fallback produces one plain startup notice. The page parser rejects malformed fields but does not check model availability.

Focused race-enabled Go checks passed for parsing, model precedence, the Pi catalog and schedules. Web and contract checks passed. The goal-model and editor-preview browser specs passed three focused runs each with two workers, covering Finnish and English. An earlier unfiltered daemon run was stopped in favor of the focused final checks; no full-gate or live-server result is claimed.

Independent contract and daemon review used one finder and a targeted verifier. Assessment fixed missing schema registration in the editor preview, distinguished catalog failure from model absence, and made the notice describe the historical startup choice. No follow-up issue was filed.

## Decisions for later review

- `thinking` requires `model`. Applying an isolated thinking level to an inherited model would leave the intended model/level pairing ambiguous.
- Goal settings apply to a new conversation created by that goal, not an already-created conversation with an editable draft. The alternative would change a model the person may already have chosen.
- An unavailable goal falls through automatically, even if the personal default had a previous refusal; the ordinary start chooser remains unchanged. This honors the requested fallback rather than inserting another decision between the goal and its conversation.
- An unsupported thinking level makes the authored pair unavailable. Dropping only the thinking level would start a different choice than the author requested.
