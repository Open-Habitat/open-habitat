# Result

The host already said `site_rule`; the administrator's page took every reason it did not know for a missing tool. The row now reads as not offered because of a site rule, and links to that rule when the Rules page is shown to the administrator. The Rules page is an experiment, so without it the row only gives the cause.

## Proof

`ServerIntegrations.test.tsx` covers iCloud and IMAP with and without the Rules page. It failed before the fix with `tool_missing`.

## Decisions for later review

- No link to the experiment that shows the Rules page. A rule can also come from `site.json`, where turning the page on changes nothing.
