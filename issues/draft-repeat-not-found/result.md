# Result: Repeating a saved draft's request finds the draft

An IMAP draft repeat now uses the UID from the first save's receipt, reads
that UID directly and requires the exact `Message-ID` header before reusing
it. A recycled UID or a changed `UIDVALIDITY` therefore cannot return another
draft.

Himalaya 2.2.1's `message add --json` returns only the id and sent flag, and
`imap select --json` does not expose `UIDVALIDITY`, so the receipt keeps the
UID next to the request digest and the raw read's exact header is the proof.
Receipts written by older versions (status byte, digest, no UID) still parse
and are upgraded when the repeat finds the draft.

Without a known UID, the repeat searches Drafts by the draft flag and
`UNDELETED` (not `TEXT`), up to 64 candidates, then reads each candidate raw
and accepts only the exact `Message-ID`. It returns `draft_no_longer_found`
only after a search succeeded and every candidate was readable and did not
match; an error, oversized candidate set or unreadable candidate returns
`draft_outcome_unknown`. A repeat never appends another draft.

## Microsoft check

`microsoft_draft_linux.go` delegates repeats to `mailDraft` in
`runtime/profiles/integrations/microsoft-native.mjs`, which stores the key in
the `OpenHabitatDraftKey` single-value extended property and filters the Drafts
folder on that exact property, also checking `isDraft`. It does not search for
the `Message-ID` or use a text index, and it already returns `unknown` on
multiple results or a next link. No similar assumption was found; only the
callback signature changed to carry the shared receipt.

## Test evidence

- The synthetic IMAP fixture now excludes the `Message-ID` header from `TEXT`
  search (while still searching other headers and the body), so the old code
  failed before the fix: the lost-answer repeat returned `draft_outcome_unknown`
  instead of finding the draft. The fixture also covers a stale UID, a legacy
  65-byte receipt, a first-save repeat that does no search, and an unavailable
  search returning `draft_outcome_unknown`.
- Using the real bundled himalaya 2.2.1 via `OH_TEST_HIMALAYA`, the test drives
  the command line against the fixture server: `himalaya message read --raw 1`
  shows the draft header, `himalaya imap search --text=<Message-ID> --draft
  --undeleted --json` returns no ids, and `--draft --undeleted` returns UID 1.
- Focused Go checks passed:
  `GOFLAGS='-run=^TestDraft' TMPDIR=<scratch> OH_TEST_HIMALAYA=<bundled> ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`
  (includes the Microsoft draft test and runs under `-race`).
- `./scripts/test-web-fast.sh` passed: 365 test files, 3300 tests, static checks
  and typecheck.

## Trying it on a real mailbox

Use an IMAP connection and the real Drafts folder:

1. Save a synthetic draft once with a fresh key, using the same JSON for every
   repeat:

   ```sh
   KEY=$(cat /proc/sys/kernel/random/uuid)
   open-habitat agent mail draft --idempotency-key "$KEY" --input-file - --json <<'JSON'
   {"provider":"imap","address":"person@example.test","to":["other@example.test"],"subject":"draft repeat check","body":"synthetic text"}
   JSON
   ```

2. Repeat the exact command with the same `KEY` and JSON. Both calls should
   succeed with the same `id`; the second has `"reused": true`. Check Drafts
   with `himalaya -c ~/.config/himalaya/open-habitat/person@example.test.toml
   envelope list -m Drafts --json` and confirm there is one copy.

3. To exercise the no-UID fallback on that server, truncate the receipt to its
   old 65-byte form and repeat again:

   ```sh
   D="$HOME/.config/himalaya/open-habitat/.drafts-$(printf '%s' 'person@example.test' | sha256sum | cut -d' ' -f1)"
   F="$D/$(printf 'imap\000%s\000%s' 'person@example.test' "$KEY" | sha256sum | cut -d' ' -f1)"
   truncate -s 65 "$F"
   ```

   The repeat should still return the same `id` with `"reused": true`, and the
   receipt should grow back to include `uid=`. The server may return no result
   for `himalaya imap search --mailbox=Drafts --text=<the draft's Message-ID>
   --draft --undeleted --json`; that is the condition the fixture reproduces.

## Changelog

- Repeating a saved IMAP draft request now finds the existing draft on servers
  whose text search does not cover `Message-ID`, instead of reporting that the
  draft is gone.
