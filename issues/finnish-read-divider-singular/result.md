# Result

The Finnish divider uses `1 viesti, luettu` once the only new message is read. It still uses `2 viestiä, luettu` for multiple read messages and keeps the unread fraction unchanged.

The production catalog test checks the full Finnish strings for totals and unread counts of 1/0, 2/0, 1/1 and 3/1. The host-backed return tests cover the divider staying attached and the jump disappearing after the last unread row is seen. The exact singular wording is covered by the catalog test, not a live-host test.
