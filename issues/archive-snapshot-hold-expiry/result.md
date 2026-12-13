# Result

The four-second fixture watchdog could finish the read before the test recorded its release timestamp. In a controlled replay on the old spec, both archive POSTs returned 200, the snapshot showed both archives, and each row had gone from present to absent once. Waiting for that response before recording the timestamp reproduced the gate's five-second `settled` timeout: no further read was required by the app.

The case now admits one page request into each hold, checks that the fixture released it after the writes, and asserts the exact response instead of looking for any later snapshot. The multi-write fixture owns that window and has a twelve-second abandonment watchdog, with a matching write-deadline allowance scoped to armed synthetic snapshot reads. It reports an expired hold separately from a stale archive response. Neither the assertion budgets nor the product deadlines changed. Final archived state, absence of the archive error, and `[true, false]` per row are still required.

## Verification

```sh
umask 077
timeout 12m ./scripts/test-focused.sh --area browser --spec archive-row-leaves-once.spec.ts
OH_REPLY_SEED=37b4cb2d5ce68a5e OH_REPLY_DELAY_MS=0 timeout 12m ./scripts/test-focused.sh --area browser --spec archive-row-leaves-once.spec.ts
(cd web && OH_BROWSER_WORKERS=1 OH_REPLY_SEED=37b4cb2d5ce68a5e OH_REPLY_DELAY_MS=250 timeout 12m python3 ../scripts/browser-suite-lock.py --label archive-snapshot-repeat -- npx playwright test tests/archive-row-leaves-once.spec.ts --reporter=line --repeat-each 3)
timeout 12m ./scripts/test-focused.sh --area browser --spec archive-immediate.spec.ts --tag 'a lost reply keeps the row away'
```

All passed, including all three jitter repetitions and the other caller of the snapshot hold. Temporary diagnostics using the zero-jitter replay command were removed: delaying the second write by 4.5 seconds passed with the multi-write hold; deliberately letting the short hold expire failed at release with HTTP 409 and `expired`; returning `active` for an archived row in the exact held response failed the archive-state assertion after an ordinary release.

This changes only test code and tracker evidence. No product behavior or release runtime inputs changed. The clean release gate was not rerun here.
