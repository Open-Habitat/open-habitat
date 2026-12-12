## Part 2: proposed decision

[ADR 0046](../../docs/decisions/adr-0046-model-choice-limits-features.md)
awaits Jari's review before prototyping. This proposal does not enforce the
restriction or change which routes are offered.

## Decisions for later review

- Check the job's effective route rather than disabling delegation for the
  whole chat. A profile can override a workspace default in either direction.
  Leave running workers alone because a parent switch does not change them.
- Keep inherited schedules dynamic rather than freezing today's model. Pause
  on refusal and require resume rather than retrying indefinitely or spending
  automatically when the default changes again.
- Ask Taskfleet for a generic launch check rather than trusting agent advice
  or copying the registry. Only the launcher sees the selected command on
  retries and resident rounds. Require a concrete choice when native model
  selection cannot be established rather than guessing which plan will pay.
- Skip an automatic helper tied to a restricted chat instead of letting the
  current cross-provider search charge another account. Honor an independent
  eligible recap choice because the person chose it for that purpose.
