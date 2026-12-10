# Implementation result

An explicit `section update --section running` now holds while a wake of the conversation is pending, as the default does (the rail change of the wake-defaults issue). The command's reply also tells the truth: `effective_section` (`running` or `yours`), `held_by` (`wake` or `wait`) and, when nothing holds the choice, a `warning`. A check that could not read the live waits says `running_unverified` instead of claiming either. The choice is stored regardless, so work started afterwards can still hold it.

## Decisions for later review

- **Report, not refuse:** an agent may legitimately choose `running` early in a turn and start the wait afterwards, so the command stores the choice and reports the effective section. Alternative: refuse with an error; rejected for that ordering.
- **Wait check:** the reply counts any verified waking process, slightly looser than the rail's own test; the rail decides, and the warning only errs towards "not held" or "unverified" when the inventory is unavailable.
