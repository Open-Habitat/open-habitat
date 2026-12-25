# Session 24.–25.12.2026 (overnight)

## Shipped

- **v0.1.26** published and installed on both pilot installations: host checks 27/27, site rules at revision 2, `doctor` without findings, the SharePoint write check on the customer pilot. Two disclosed browser-test exceptions, both fixed on main.
- **Taskfleet 0.36.0**: messages to working Claude workers, a successor with one command and the outcome `handed-over`, a notice when a worker's context grows, cancel with children, one retry of a lost launch, resumable home upgrades.
- **On main for v0.1.27**: ADR 0052 accepted and its slices 1, 2 and 5 (archive and handoff name and stop processes and workers), a waiting helper kept, a worker chain as one row, the last archive press decides, quoting a sent agent message, the explain card on a phone, sharing search for unspaced names, two layout fixes, one test repair.
- The translation review pages for Chinese and Japanese are public.

## Still running at the handoff

`taskfleet-0360-pin`, `handoff-moves-open-questions` with `jatkumo-late-opening-keeps-source`, `translation-corrections-by-email`, `refusal-reason-in-log`.

## Not proven

None of the v0.1.27 work has been tried on a real installation. The Slack fix waits for a real token.

## Lessons

- A worker follows its brief. Two of the night's corrections were faults in the brief: one contradicted the accepted ADR about helpers, one asked for a change that a written rule spoke against. Asking for contradictions in the report caught the first.
- Changing workers in the middle of a job worked three times. The message of the old worker, without a length limit, was enough; the hand-made parts went wrong (a session path), which is why the command exists now.
- An order written into a plan by an agent, without a reason, was obeyed as if it were a decision.
- Every independent review found real defects; the later rounds found fewer and smaller ones.
