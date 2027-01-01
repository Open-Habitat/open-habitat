# Result

Use the same keyed draft command as IMAP: `open-habitat agent mail draft --idempotency-key <UUID> --input-file - --json`. Its Microsoft new-message write sets `from` using the pinned connection’s current mailbox address. Replies still use Graph’s native reply draft endpoint, with a marker on the draft. The command consults the existing tenant, site level and Mail.ReadWrite grant; it never sends. The guide offers it on existing writable connections. The old unkeyed new-message and reply tools are not offered on the managed mail relay.

Before a write, Habitat reserves the key under that connection. A repeat with identical input reads Drafts for the marker; different input under the same key is refused. If the first write may have happened but search cannot confirm it, the command does not create another draft. It does not update, resend or restore an edited, sent or deleted draft. A new key deliberately starts a new draft and should be used only after checking.

Two focused stand-ins covered the boundary. The catalog fixture used the own-UID handler and checked the site and grant refusals, one write when two calls overlap, recovery after the adapter loses the write reply, refusal of changed content, removal, and cleanup on disconnect. The Microsoft native fixture exercised the pinned MSAL cache and synthetic Graph: a mailbox address different from its sign-in label, non-ASCII content, a single POST on a lost response, lookup by the marker, the reply request, and the absence of writes on read-only shared consent. The focused race run passed, and the Astra review returned no confirmed finding. No live mailbox was used. The run output has a no-send live-check script.

## Decisions for later review

- A mailbox signed in as the connection is the sender even if its primary mail address differs from the sign-in label. The delegated shared-mail tools are read-only today; no delegated shared writes were added. Reply-all, forwarding, sending and the separate protected Microsoft connection are unchanged.
- Verify that production Graph keeps the extended property on `createReply` and indexes it in Drafts; the stand-in cannot prove this. If lookup fails, the receipt still prevents a second create. Verify the From field and editability in a desktop client as well.
