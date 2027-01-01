# Managed create-only upload: ready for a live check

`upload-file-from-path` takes a local path, the drive and parent folder IDs, a new name, and `confirm: true`. It uses the same files entry and native scopes as the existing session tool. Microsoft gets the bytes in sequential ranges; Habitat reads the committed item back by ID before reporting `saved`. The managed route never returns the session URL. It never requests replacement and distinguishes a visible existing item from a conflict with no visible item (a possible unfinished session). If the final reply is lost or read-back does not match, it reports `unknown` rather than guessing or retrying. Failed transfers get a bounded cancellation attempt; an unconfirmed cleanup can leave a name unavailable.

Only readable regular files from 1 byte to 64 MiB are supported. Habitat checks for changes before sending each range and stops before commit if it sees one. Once the final range is in flight, it cannot take those bytes back; if the file changed during that last step, a verified success says that the later local edits were not included. SharePoint transfers require a preauthenticated URL on the verified folder's exact SharePoint host. The managed route does not send a bearer to the transfer host or follow redirects. SharePoint URLs that require a separate SharePoint token are not supported.

The parent chose to ship create-only. `create-upload-session` remains callable with its existing responses for scripts; the guide keeps the explicit small-file replacement route by item ID and ETag. Managed replacement remains open in [the follow-up](../microsoft-safe-managed-file-replacement/item.md): a creation-time `If-Match` is not proof that the same version will still be checked when the final range commits. Pins are unchanged.

## Proof

- The full integration package now checks that the generated skill recommends the managed create-only tool, rules out overwrite fallback, and requires checking the destination before retrying an uncertain upload. This was a stale assertion, not a transfer failure.
- A stand-in using the pinned Microsoft tool handlers and the real files socket created a file, read it back, then tested the same name again: 409, `already_exists`, and no second PUT. The separate TLS transfer fixture checked byte-for-byte ranges and the unchanged request target, a lost final reply, 401, 409, 412, expiry, redirect refusal, cleanup, source changes, cancellation and connection withdrawal.
- Focused Go tests passed with `-race` for the Microsoft mux, integration and permission-hook cases, including the generated skill checks. One Astra review found no concrete blocker in the inspected source; the pinned stand-in closes the gap it noted between the separate mux and transfer tests.
- No Microsoft account was used. Run `output/check-upload.py` from the worker's run output against the landed build and a disposable destination. It prints only statuses, checks that a duplicate is refused and reads the first item back again. For a live multi-range check, use a local file larger than 10 MiB. The disposable file remains for inspection and normal cleanup.

## Live check, 2027-01-01

On 0.7.0 the managed upload failed with a real account: Microsoft answered 400 to every session. The request named the file both in the address and in the item, and SharePoint refuses that; the same request without the item's name opened a session at once. The stand-in had accepted both forms, so it now accepts only the address. The protected connection's create had the same body and is repaired with it, untried with a real account.

The repaired transfer code was then run against a real SharePoint library, through the installed relay: an 11.5 MB file was saved in two ranges and read back in five seconds, and the same name again was refused as `already_exists` with nothing replaced.
