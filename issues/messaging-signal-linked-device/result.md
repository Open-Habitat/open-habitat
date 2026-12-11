# Signal adapter — offline part landed, live qualification pending

The secrets companion now has a real Signal adapter. Nothing has been run
against Signal's service. Signal stays off until an operator installs the
pinned signal-cli, and the live checklist below needs the maintainer's
approval and two disposable accounts.

## What exists now

- **Operator dependency pin: `operator-pins/signal-cli/pin.json`.** It pins
  signal-cli 0.14.11, the upstream GraalVM native build for linux-x86_64:
  artifact and binary SHA-256, size, signing key and install path. Upstream
  ships no Linux arm64 build, so Signal is amd64-only. The operator installs
  the binary themselves; Open Habitat does not ship it.
  `operator-pins/signal-cli/AGENTS.md` covers raising the pin and the upstream
  behaviours the adapter relies on. A test keeps the pin and the Go constants
  in step.
- **Offering and verification** (`internal/secrets/signalcli_linux.go`). Signal
  is offered once `/usr/local/lib/open-habitat/signal-cli` exists. The binary
  must sit in a root-owned chain that nobody else can write, with the pinned
  size and digest. A companion checks this at start and the adapter before
  each launch. A binary that fails shows `runtime_unavailable` (operator
  action), and sign-in and Settings keep working.
- **Adapter** (`internal/secrets/signal_adapter_linux.go`,
  `open-habitat secrets signal-adapter`). It runs as the companion's child in
  the app's private directory.
  - Link: `startLink` gives the QR URI (only `sgnl://linkdevice?…` is
    accepted), then `finishLink`. signal-cli is stopped gracefully before the
    adapter reports `linked`. It never registers a number.
  - Run: a `listAccounts` probe must find exactly one registered account; an
    empty list means the phone unlinked the device, so relink. The session is
    single-account `-a <ACI> jsonRpc --receive-mode=manual` with no
    attachment, story, avatar or sticker downloads and no read receipts.
  - Chats: direct contacts with an ACI, leaving out self, blocked, hidden,
    unregistered and duplicate ACIs, plus disabled group rows. At most 128
    rows, refreshed every 2 minutes.
  - Incoming text: a field allowlist keeps only plain direct text. It must be
    for this account and subscription, from an ACI other than self, with no
    group, attachment, sticker, reaction, edit, sync, story, expiry or
    view-once. Any unknown field drops the message.
  - Send: one request to a canonical ACI, never retried. The outcome is
    `accepted` only for a single SUCCESS result for that ACI. `not_sent` is
    used only for a refusal before dispatch or for server and identity
    failures. Anything else is `delivery_unknown`.
  - Number fallback: when the server calls an ACI unregistered, signal-cli
    re-sends through the stored phone number to whoever holds it now. Before
    dispatch the adapter therefore checks with `listContacts` and
    `getUserStatus` that the number still belongs to the ACI, and refuses the
    send otherwise.
  - Pin drift: state last opened by a newer signal-cli needs relink, never a
    downgrade.
- **Companion changes.** A new link goes straight to `live` with a
  `live.pending` mark, so the directory is never renamed under a running
  native client. The mark is removed on commit, and a restart discards a
  marked device. The send window grew from 3 to 8 seconds.
- **Operator guide.** `docs/operations.md` now has a section "Signal linked
  devices (experimental, off by default)": terms and privacy gate,
  verified install commands, what the installation must add, backup
  exclusion, upgrade, the three-month expiry, emergency stop and licence
  posture.

Units, sockets, accounts and packages are unchanged. `verify-release.sh` and
the unit templates needed no change. An operator installation must add only
the verified binary at the pinned path, outbound HTTPS to Signal, a backup
exclusion for `/var/lib/oh-secrets/*/messaging/`, and a restart of
companions after installing.

## Licence posture

signal-cli is GPL-3.0-only, and its native binary bundles libsignal
(AGPL-3.0) and other libraries. Open Habitat does not redistribute it. The
operator downloads the signed upstream artifact, and the adapter runs it as
a separate program over pipes. Bundling it in a release would make Open
Habitat responsible for the corresponding source and notices of the whole
binary, so it needs its own licence review of the exact artifact.

## Checks

These all passed on the final tree:

- focused Go `internal/secrets` (four runs, three of them with
  `OH_SIGNAL_CLI_BINARY` set) and `internal/cli`;
- `messaging-settings.spec.ts` (8/8, `OH_BROWSER_WORKERS=2`);
- the distinct-UID companion lab;
- Project View validation and `git diff --check`.

Logs are in `/var/tmp/agent-keep/messaging-signal-linked-device/`.

Offline qualification has two layers:

- A scripted stand-in for signal-cli that follows the pinned 0.14.11 shapes
  (man page and release JSON schemas). It covers link, foreign pairing URIs,
  out-of-order replies and interleaved notifications, mismatched account and
  subscription, about 30 unsupported or malformed envelopes, chat filtering
  and bounds, every send-outcome class, signal-cli dying mid-send (no
  resend), pin drift and a probe failure. It also covers the companion
  end-to-end with the real adapter child: link → select → read → send →
  phone-side unlink → relink required, with state removed.
- The real pinned binary run offline (`TestSignalCLIPinnedBinaryOffline`):
  digest, version, the empty-state probe giving relink, out-of-order jsonRpc
  replies, a send with no account classified as not sent (code -32602), and
  an offline link attempt failing without pairing. Every connection goes to
  a closed local port through signal-cli's `--tls-proxy`. The binary also
  showed that its native build exits with status 99 and a crash dump when
  stdin closes; the adapter ignores both.

Offline qualification does not prove linking, delivery or provider
interoperability.

For the later pin relocation, the release audit found the cache key and
committed build snapshot consume `runtime/`; the packaging and host
verifiers needed no change. Synthetic release preparation confirms that a
Signal pin edit reuses the runtime archives and writes a fresh manifest.
The focused `internal/secrets` checks also pass with the relocated pin.
No native runtime build or live Signal test was needed for the relocation.

## Live checklist (needs maintainer approval and two disposable accounts)

Preconditions:

- Terms, privacy and account-risk review done and recorded.
- Explicit authorization from the maintainer.
- Two disposable Signal accounts, A as the "person" and B as the
  counterpart, on phones that hold nobody's real chats.
- A test installation (amd64) with the binary installed per
  `docs/operations.md`.

1. Settings shows the Signal tile. **Show QR** displays a code; scan it in A's
   Signal › Linked devices. The phone lists "Open Habitat", and Settings
   moves to chat selection with no chats selected.
2. Let the code expire, and cancel once. The phone must show no extra device,
   and no stage directory may remain under
   `/var/lib/oh-secrets/<person>/messaging/signal/`.
3. B appears in the chat list after it is in A's contacts (record how long
   that takes, and whether a non-contact chat partner appears). A group A is
   in shows as disabled.
4. Before selecting B, B sends text: `read_chat` must not return it. Select B,
   then B sends text: `read_chat` returns it as external data. Check that
   attachments, a sticker, a reaction, an edit, a view-once and a
   disappearing message from B are all absent. Check that B's phone shows
   delivered but not read.
5. `send_message` to B: B receives exactly one message, and the tool reports
   `accepted`. Turn off networking on the host, then send: the result is
   `not_sent` or `delivery_unknown`, B's phone shows at most one message, and
   nothing is sent again after networking returns or the companion restarts.
6. Restart the companion: the device comes back with no picks. Selecting B
   again works, and text B sent while the companion was down is not
   returned.
7. Remove "Open Habitat" on A's phone: Settings shows relink required, the
   tools list nothing, and the state directory is gone. Relink works.
8. Disconnect in Settings: the state is deleted. Record whether the phone
   still lists the device; the guidance tells the person to remove it.
9. Record the signal-cli process's resident memory per person, and whether
   `listAccounts` ever returned an empty list while A was still linked.
10. Note-to-self and B changing their number are out of scope; record what
    happens without enabling either.

## Decisions for later review

- **Move the pin out of the runtime source tree.** A separate operator-pin
  directory makes the distribution boundary visible in the tree. A special
  release-path exception would leave the pin among build inputs and require
  every consumer of the runtime pathspec to remember the exception.
- **Native build rather than JVM build.** The native build is one file with
  one digest and needs no Java runtime. Ubuntu 24.04's openjdk-25 is in
  universe. The JVM build would need a pinned JRE and a digest over about 90
  jars, and is no more portable: both are x86_64-only on Linux. The cost is
  amd64-only Signal and the native image's crash dump on exit.
- **Creating the install directory is what offers Signal.** The alternative
  was a separate `site.json` switch and a host-apply step. The directory is a
  deliberate, Habitat-specific operator act and needs no new configuration
  surface. A failed check shows operator action rather than hiding the app.
- **The adapter is the companion's own binary as a separate child that runs
  signal-cli.** The alternative was translating JSON-RPC inside the
  companion. A separate child keeps the companion's generic pipe protocol,
  bounds signal-cli twice, and matches the planned WhatsApp adapter.
- **A `listAccounts` probe before each session.** signal-cli has no
  logout notification. After an authentication failure it marks the account
  unregistered and exits, and the next probe lists nothing. The cost is a
  second process start and account check per adapter start.
- **The provider's server receive time decides backlog,** not the sender's
  clock. The server time is not under a remote sender's control.
- **Outgoing messages synced from the phone are dropped.** The companion
  would attribute them to the peer. Only incoming text from the selected
  peer is kept.
- **Self-chat is not offered.** The adapter has not proven correct support
  for it (ADR 0043).
- **At most 128 rows, direct chats first in label order, and groups fill
  what is left.** The contract and frame limits are 128. An account with
  more contacts does not see the rest. Raising the limit touches the
  contract, the companion and the frame bound.
- **Number-fallback guard instead of disabling sends.** A verified binding is
  cached for 10 minutes per peer, and a small check-to-send window remains.
  The real fix is upstream: a send addressed to an ACI should never
  re-resolve through a number.
- **The send window grew from 3 to 8 seconds.** It sits inside the relay's
  and the use listener's 10 seconds. A slower provider reply is delivery
  unknown.
- **A new link goes to `live` with a mark instead of `pending`.** Renaming
  the directory under a running native client breaks its absolute paths
  (found in review).
- **Default trust mode (trust on first use).** A changed safety number makes
  a send fail as not sent until the person verifies it. The adapter never
  passes `--trust-new-identities always`.

## Remaining work

- The live checklist above, after approval.
- `messaging-pi-entry`: the person's Pi configuration still does not
  register the messaging tools.
- Upstream: report signal-cli's number fallback for ACI-addressed sends, so
  the guard can be removed.
- Former picks as inactive suggestions after relink, unchanged from the
  foundation.
- Memory limits for signal-cli processes, once the live run has measured
  them.
