# Result

The Runs summary and visible run dates now show the year when it differs from the browser’s local calendar year. They use the same localized date rule as scheduled wakes, without adding a time to the summary. Schedule pause, creation, change and memory-source dates inherit the fix. The same small day-and-month change also covers conversation context dates, shared-conversation dates, dates on copied site keys, and individual days in site-key usage reports.

## Proof

- Before the change, the new schedule wording tests reproduced the missing year. After the change, the same December run is shown without a year on December 31 and with the year on January 1 in Finnish, US English, UK English, Japanese, Simplified Chinese and Traditional Chinese. A Finnish summary test also checks the previous run shown while a new run is in progress.
- 304 tests passed across the focused schedule words, wake, context, credentials, site-key and catalog files with `TZ=Europe/Helsinki`. TypeScript, Biome and the generated UI reference check passed.
- An ad hoc jsdom render of the real schedule page with synthetic runs confirmed both the Runs summary and the date in the row on either side of local midnight, while it was still December 31 in UTC.

## Limits

The new Chromium case was collected but not executed: an existing browser suite held the shared test lock. The focused command is `./scripts/test-focused.sh --area browser --spec scheduled-runs.spec.ts --tag @schedule-run-year`. No whole browser or Go suite and no live-host verification. No changes to scheduling or stored timestamps.
