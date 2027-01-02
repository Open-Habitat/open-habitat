---
created: 2027-01-02
updated: 2027-01-02
type: improvement
status: in-progress
priority: high
preparation: ready
---

# Tests that read before the product has finished

About half of the failures in the gates of the last seven versions (19 of 39) came from browser and Go tests that read the page or a file before the product had finished, or raced their own helper. Each costs an investigation and often another run of every test, and on a slow machine a new one turns up each time. A few patterns explain most of them: an assertion on a state that a poll refreshes more slowly than the assertion waits; a reply held back with a timer instead of by the test; a click before the page listens; one list of settings kept in two places.

Find the patterns over the whole suites, not only in the specs that have failed, and repair them at their root: shared helpers that wait for the event itself, held responses that the test releases, one source for the settings that search, explanations and tests all list. Tests keep proving what they prove now.

## Acceptance Criteria

- [ ] The recurring patterns are named, with the number of places of each, and a rule or a check keeps new ones from appearing where that is cheap.
- [ ] The specs that failed most often in past gates pass repeatedly under CPU load and reply jitter.
- [ ] No assertion is weakened and no general timeout raised.
- [ ] The suites do not become slower.
