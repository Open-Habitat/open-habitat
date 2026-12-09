# Analysis result

[Analysis and proposal](analysis.md) trace the report against `e9adbff22303`. Recommendation: let confirmed waking waits keep progress replies in **Käynnissä** by default, with explicit `yours` for human action or attention. The issue stays open with preparation `pending`; no behavior or installed guidance changed.

## Decisions for later review

- **First slice:** infer from a verified waking wait, not every owned live Taskfleet run. Run ownership is useful for attribution, but it doesn't promise a follow-up. This leaves uncovered workers and some older ordinary jobs on the current rule.
- **Real questions:** preserve native question precedence and use the existing `yours` choice for prose requests instead of classifying text or requiring a tag on every turn. That reduces routine agent work but cannot guarantee that an unmarked prose question remains in **Sinun vuorosi**. Reassess coverage before widening the default.
- **Location:** derive from existing observations and apply in the rail projection rather than persisting a second kind of section choice. That prevents a one-time default from outliving the work and leaves current ownership boundaries in place.

## Checks and review

Checked the repository source and installed `open-habitat agent section update --help` and `open-habitat agent wake create --help`. Checked staged whitespace with `git diff --cached --check`, issue metadata with `issuectl doctor --json`, and project documentation with `python3 scripts/validate-project-view.py`. Source-based self-review only: the diff changes issue Markdown and preparation metadata, not sessions, a contract, daemon state, or an authorization boundary. No Go/browser tests or live behavior verification apply to this change; the analysis lists tests for a future implementation.
