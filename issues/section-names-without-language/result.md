# Implementation result

The launch part now names the rail's sections in every shipped language when
no interface language is stored, and the agent guides carry the three small
trial findings.

## What changed

- `internal/daemon/agent_interface_linux.go`: with no stored language (the
  default *System* choice resolves to an empty or `system` preference), *The
  person's interface* lists the names of `yours`, `running` and `quiet` in
  every shipped language, in contract order, and says to use the names of the
  language the person writes in, or English when that language is not listed.
  No new browser channel, state or preference was added.
- `internal/cli/agent/SKILL.md`: the recurring-work section says the zone is
  the person's and is not guessed from their language, and that when the zone
  is unknown the agent says which one it used. It also says the person pauses,
  resumes, runs now or deletes a schedule on the Schedules page rather than
  through a command. The handoff paragraph names the interface's handoff words
  for recognition whether or not the experiment is on.
- `internal/daemon/handoff-context.md`: the offer description lists the
  interface's names and button captions for the handoff in English, Finnish,
  Simplified Chinese, Traditional Chinese and Japanese.
- `CHANGELOG.md`: added *Upgrade from 0.1.26* with "Nothing special is needed."
  and extended the existing `[Unreleased]` interface and guide entries.

## Proof

- `TestInterfaceNamesFollowWeb` failed before the fix (the unknown-language
  part lacked every non-English language and the instruction) and passed after.
- `TestHandoffGuideNamesInterfaceWords` and
  `TestScheduleGuideTellsBrowserControlsAndPersonZone` failed before the guide
  edits and passed after. The handoff test also reads the web catalogs' `start`
  labels so the guide names stay tied to the shipped interface.
- Targeted daemon launch-text tests and the full `./internal/cli` focused
  package passed (53.2 s). The full `./internal/daemon` focused package passed
  (1192.4 s); after the review wording fixes, the targeted daemon launch-text
  and cli guide tests were rerun and passed.
- `python3 scripts/validate-project-view.py` passed.
- Independent review with Claude Fable (`claude-fable-5-2`, role finder, call
  `ce31086ff736457b80843a8836113222`, assessment receipt
  `2026-12-25-llm-review-section-names-without-language`) found no blocking
  defects and identified four small gaps: handoff words only in the conditional
  launch part, no English fallback when the written language is unshipped,
  handoff words not tied to web catalogs, and the schedule sentence's
  placement. All four were addressed and the focused checks rerun.

## Limits

- No live installation or model trial was run. The brief forbids trying the
  texts on Haiku and allows DeepSeek Flash if a model trial is wanted; the
  guide changes were verified by contracts and the focused tests instead.
- The daemon still cannot see the browser's resolved interface language when
  the stored setting is *System*. A person writing Finnish in an English
  browser sees English names on screen, while the instruction chooses Finnish
  names from the written language; resolving the browser language would need a
  new channel and was left out as the issue asks.

## Decisions for later review

- **List every shipped language in the unknown-language part.** Choice: name
  the sections in all shipped languages and choose by the language the person
  writes in, with English as fallback. Alternative: teach the daemon the
  browser's resolved language or add a browser channel. Why: the issue asks
  for the smallest way with no new channel, and the daemon cannot see the
  resolved browser or server-default language.
- **Put localized handoff words in both the offer context and the handoff
  paragraph.** Choice: full names and captions in `handoff-context.md`, and the
  five feature names for recognition in `SKILL.md`. Alternative: only the
  conditional launch part, or only the skill. Why: the launch part is read
  when the experiment is on, while the skill also answers a person who names
  the feature while it is off; the duplication is only one short list.
- **Keep schedule controls and zone guidance in the recurring-work section.**
  Choice: one compact sentence each in `SKILL.md`. Alternative: duplicate them
  in `schedule create` and `update` help; `update` help already states the
  browser controls. Why: the guide is read where schedules are described, and
  duplication drifts.
- **Deduplicate English variants was left alone.** Choice: list `en` and both
  English regional tags as the contract orders them. Alternative: collapse rows
  with identical names. Why: the three rows are deterministic and explicit,
  and shortening the fallback text was not worth changing the table's
  contract.
