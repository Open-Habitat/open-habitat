# Pinned signal-cli

`pin.json` records the one signal-cli release the secrets companion's Signal
adapter accepts. The constants in `internal/secrets/signalcli_linux.go` must
match it, and a test fails when they do not.
Keep this pin outside `runtime/`: changing an operator-installed binary
must not invalidate Habitat's runtime archives. Open Habitat does not build,
download or ship signal-cli. It is GPL-3.0 and its native build bundles
libsignal (AGPL-3.0) and other libraries. Shipping it would bring the
corresponding-source and notice obligations for the whole binary into every
release. The operator downloads the upstream
artifact and installs the verified binary at `install_path`, as
`docs/operations.md` describes. Bundling it later is a licence review of the
exact artifact, not a change to this file.

The pin is the upstream GraalVM native build for linux-x86_64: one file,
one digest, and no Java runtime to pin beside it. Upstream publishes no
native or bundled libsignal build for Linux arm64, so Signal is offered only
on amd64 installations. Moving to the JVM build would need a pinned JRE 25
and a digest over the whole library tree.

## Raising the pin

signal-cli warns that releases older than about three months may stop
working, because Signal's servers change incompatibly once the official
clients expire. Raise the pin at least every release cycle, and at once when
upstream fixes a security issue or a server compatibility break.

1. Read the upstream release notes and the changes to `man/signal-cli.1.adoc`
   and `man/signal-cli-jsonrpc.5.adoc` since the pinned tag. Download the
   native tarball, its `.asc` and the release's `json-schemas` tarball.
   Verify the signature with the key in `signing_key`, then compute the
   tarball and extracted binary digests and the binary's size.
2. Diff the JSON schemas the adapter decodes against the pinned release:
   `message-envelope`, `data-message`, `send-message-result`,
   `recipient-address` and `contact`. A new field in an envelope or data
   message is dropped until it is reviewed and allowed in
   `signalMessage`. A new send result type is delivery unknown until
   it is classified in `signalSendOutcome`.
3. Update `pin.json` and the constants together. Then run the focused
   `internal/secrets` checks with `OH_SIGNAL_CLI_BINARY` naming the
   extracted binary, which runs `TestSignalCLIPinnedBinaryOffline` against
   the real binary without contacting Signal.
4. A release that changes linking, receive, send, contact listing or
   storage migration also needs the live checklist in the Signal issue's
   history repeated on disposable accounts, with the maintainer's approval.

The adapter relies on these upstream behaviours, so recheck them on every
raise:

- Link by QR with `startLink` and `finishLink` in multi-account `jsonRpc`.
  Never use `register`, `verify` or `addDevice`.
- `listAccounts` loads only registered accounts. A device the phone removed
  is marked unregistered and disappears from the list, which is the
  adapter's relink signal.
- Single-account `jsonRpc` with `-a <ACI>` serves an account with or without
  a phone number. It ends when the server rejects the device's
  authentication.
- In `--receive-mode=manual` nothing is received before `subscribeReceive`.
  Receive notifications carry the subscription id and the account as its
  number, or as its ACI when it has no number.
- Replies arrive out of order. A send that was dispatched always carries
  its results in the reply or in the error's `data.response`.
- Read receipts are sent only with `--send-read-receipts`, which the adapter
  never passes.
- When the server answers that an ACI is unregistered, `send` re-resolves the
  recipient's stored phone number and sends again to whoever holds that
  number now. The adapter cannot switch this off. Before dispatching it
  therefore refreshes the peer's contact row and, if the row has a number,
  checks with `getUserStatus` that the number still belongs to that ACI. A
  release that drops the fallback for ACI-addressed sends lets that check
  go.

signal-cli migrates its store forward only. The adapter records in each
state directory the version that last opened it. A state opened by a newer
version than the pin needs relink rather than a downgrade.
