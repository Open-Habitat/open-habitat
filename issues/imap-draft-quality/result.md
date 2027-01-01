# Result

Use `open-habitat agent mail draft --idempotency-key <UUID> --input-file - --json` for new mail and replies. The existing connection supplies the account; the generated personal-data guide gives the command without a new sign-in. It never uses SMTP.

A connection keeps a small write-ahead receipt for each key. An identical retry looks in Drafts for the saved Message-ID; a changed request is refused. Two simultaneous calls cannot both append. A caller that finds the first busy can retry with the same key. If the original write was not confirmed and the message cannot be found, the result stays unknown and no new draft is written. If a previously confirmed draft is no longer identifiable, it is not recreated. A person’s edits are never overwritten: an edited draft with the same identifier can still be returned.

| Finding | Where it is handled |
| --- | --- |
| Duplicate drafts | Habitat owns the key, receipt and mailbox lookup. The mail program performs the native APPEND only once. |
| Sender’s name | The existing Himalaya `display-name` setting supplies the name if present and is kept on password renewal. Without an account name, use the address alone. |
| Missing draft flag | The command uses Himalaya’s existing `message add --flag draft seen` so both flags go with APPEND. Automatic draft flags on native `compose/reply --save` and exposing IMAP special-use roles in the shared mailbox listing belong upstream. |
| Missing reply attribution | Habitat supplies the original’s decoded author and date to Himalaya’s existing literal `--quote-headline`; Himalaya still builds the thread headers and quotation. A native automatic attribution default belongs upstream. |
| Server hostname in Message-ID | Habitat gives the draft a stable Message-ID under the sender’s domain. Himalaya’s generic Message-ID default or a native override belongs upstream. |

The tests use the pinned Himalaya against a local TLS IMAP stand-in: an APPEND accepted before its answer is lost, recovery in another process, simultaneous attempts, non-ASCII sender and subject, draft flags, safe headers, a quoted reply, an edited draft and a removed draft. The focused race run passed, and the Astra review returned no confirmed finding. No live mailbox or desktop mail program was used. The run output has a no-send live-check script.

## Decisions for later review

- Keep receipts until disconnect. This keeps retries safe even after permanent deletion without choosing an expiry after which an old key could create again. A receipt contains a key-derived filename, a digest of the request and a status byte, not mail content. This guarantee is for the same managed connection, not other clients or separate installations.
- Prefer the server’s Drafts role or an existing native Drafts alias; fall back to a selectable mailbox literally named Drafts. If none can be identified, don't append. The name is optional account data; no new connect field was added.

## Found on an installed server, 2027-01-02

The daemon's reply lacked `schema_version`, so the command reported an invalid daemon response after saving the draft. An agent took that for a failure and made the draft again with new keys. The tests had read the reply without the command line's own check. The reply now carries the version, and the handler test requires it.
