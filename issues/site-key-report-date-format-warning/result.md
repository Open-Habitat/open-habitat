# Result

The validators of the site key report, own use and limits, and of the agent instructions, name date formats in their schemas but were made without the format checks, so the schema library warned and skipped them. They now have them. The other validators without the checks were compared with their schemas; only shared definitions they do not read name a format.

## Proof

`siteAPIUse.test.ts` reads own use and the limits table, expects no console warning, and expects an impossible date to be refused. Both cases failed before the fix.
