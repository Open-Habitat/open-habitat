# ADR 0042: Use companion-owned credentials from native sessions

**Status:** Superseded by [ADR 0044](adr-0044-keys-behind-one-iron-proxy.md) on 2026-12-11. **Date:** 2026-12-10.

## Context

[ADR 0040](adr-0040-secrets-companion.md) separates each person's credentials
from the Unix user that runs their agents. The broker already provisions the
companion identity and its gateway-only status socket; it does not yet move
any credentials. The adoption experiment qualified the Unix listener with
synthetic tenants and services. It did not qualify systemd, browser sign-in,
real Pi or Taskfleet launches, or Microsoft login. This slice turns those
boundaries into product paths, without waiting for iron-proxy upstream.

## Accounts and listeners

Reuse the recorded `<person>-secrets` non-login system UID, private group and
0700 `/var/lib/oh-secrets/<person>` state. Reuse the broker's committed binding,
collision refusal, reconciliation and removal rules; never adopt an unrelated
account. Root/systemd own the unit templates, runtime parents and identity
inputs. Keep `open-habitat-secrets@.socket` and `open-habitat-secrets@.service`:
the former passes the gateway-only `secrets.sock` under
`/run/open-habitat/users/<person>/` to the latter. The companion retains home
protection, no capabilities or extra groups, and a private umask. Provisioning
handles identity and lifecycle only; it receives no provider secrets.

Add a separate use directory `/run/oh-egress/<person>` below a root-owned
parent, owned by `<person>-secrets:<person>` (2750). Enable only the sockets
needed by a shipped adapter. The companion service owns a peer-checked MCP
use socket and later supervises iron as a child under its own UID. Each use
listener admits only the recorded person UID, not members of a group as such;
a person may traverse/connect but not replace sockets or policy. Iron's other
listeners, if needed, are private Unix sockets. Use must start or reach the
companion after boot without requiring a browser Settings visit. Withdrawal,
removal and upgrade stop the use listeners and child processes as well as
control access. Never reuse an admitted UID before its routes are removed.
Failures leave the connection unavailable, not the person's login, shell or
ordinary network. Unsupported names and account collisions must be visible to
the operator; neither is permission to fall back to unisolated storage.

## Settings and CLI control

Settings calls typed gateway endpoints for start/complete sign-in, status,
write/replace key and disconnect as adapters arrive. The gateway checks the
app origin, session, admission and mutation CSRF protection; it derives the
companion endpoint from the authenticated binding, never a request's person,
socket path or URL. Control connects directly to the systemd socket: the
companion accepts only the gateway's kernel UID before reading. The person's
daemon and the own-UID CLI socket never relay control. Use distinct personal
and site-admin authorization, and bind pending sign-in to the session,
connection and provider; cancellation, expiry or withdrawal invalidates it.
The companion runs provider exchanges and persists results; the browser can
see sign-in instructions and account/status metadata, not provider tokens.

New or replacement keys travel from trusted Settings over the gateway to the
holder in a bounded write-only request; there is no read-back or value in a
status response. Do not retain request bodies, OAuth responses or secret values
in gateway logs, traces, errors or persistent state. The CLI has the same
operations through the authenticated gateway, including server Settings with
admin authorization. Use a client outside the agent's UID boundary. For the
non-secret personal status read only, an existing Settings session with app
Origin and session CSRF is sufficient; there is no separate approval. This
exception does not authorize any future mutation. For a CLI mutation the human
confirms a CLI-displayed code and the target operation in authenticated
Settings; the gateway issues only short-lived, single-use authorization for
that operation and connection, tied to the initiating CLI transaction. This is
not a general Settings session for the CLI. Read keys from stdin on that
client, not flags; never place management credentials in agent-readable state. An agent-controlled browser profile or CLI host is not a
trusted control client. No local bearer is needed for use listeners.

## Microsoft first: native MCP, not HTTP rewriting

Run the existing native Microsoft MCP child, mux and MSAL cache under the
companion. Keep account pins, per-connection caches, scope ceilings and
stop/reap before account switch. The holder takes app/tenant and policy inputs
from protected operator configuration and gateway control, never from Pi's
home config. The use request can select an existing connection and area, not
supply pins, ceilings, cache paths, argv or environment. Launch only the
installed native program with fixed, trusted options.

Peer UID permits use, not guarded send/delete/share. The companion holds the
exact validated call and presents its immutable details through the gateway
for approval in the authenticated person's conversation. The gateway checks
conversation access itself; a supplied conversation identifier is not proof.
A one-shot approval arrives only on gateway control and binds the person,
connection generation, conversation and exact pending call, including any
attached bytes. Execute it at most once; expire or cancel
on denial, timeout, lost authorization or generation change. No process under
the person UID can attest approval. Ship the Microsoft cutover only after this
preserves the guarded browser workflow; until then the old path stays labelled
not isolated. File-bearing calls get bounded byte transfer
through the person side, never companion traversal of a workspace or an
agent-supplied host path. No OAuth token passes back to a relay. Keep native
refresh and durable rotation in the companion; if a crash leaves rotation
uncertain, require fresh sign-in rather than replaying a stale credential.
Disconnect fences new use, stops affected children and invalidates local state;
provider revocation is separate and does not undo an accepted request.

## One static-key route: build our patched iron

Keep the source pin and ordered patch set in `runtime/iron-proxy/`. Start at
v0.61.0, commit `0250cd313d24e45a8f244aed14679cab2bf9c6ce`, from the adoption
experiment. Use `runtime/builder/` for the pinned Go toolchain build, verifying
the source commit and locked dependencies before applying patches. Record the
source, patch and artifact identities and include Apache-2.0 notices in the
release. Qualify this build first; ship it in the verified runtime payload only
when the first route lands, per ADR 0040. Never download or patch code at service
startup. Requalify the boundary on a re-pin; contribute fixes through the
appropriate upstream disclosure path without making release depend on it.

Carry Unix listeners with kernel UID admission and UID audit, port-aware rules
that bind the upstream origin to the authorized CONNECT authority, and the
OAuth token-source context fix (do not retain a canceled request context;
bound outgoing exchanges separately). Treat fatal startup failure as unhealthy.
The OAuth fix does not add durable rotation and iron does not own OAuth in
this slice. For the static route use a fixed HTTPS origin, exact port and
reviewed path/method, normal upstream certificate verification and substitution
in one configured header only. Require a live secret and TLS; no upstream
redirect or alternate origin may inherit the credential. Exclude reflectors,
credential minting and local/control endpoints. Recheck policy on inner
requests. Replace or disconnect by fencing the old serving generation and
closing its streams; do not rely on deleting a source file to invalidate an
in-memory value. No generic operation-level policy UI in this slice.

The per-person HTTPS front runs as the person, not the companion. Unix clients
can use the peer-checked socket directly; the loopback HTTPS adapter checks the
kernel socket owner per connection and forwards protected authorities only to
the expected Unix holder. Reserve the loopback listening socket with systemd for the binding's active
lifetime and pass it to the person-owned front. Verify it before launches and
fail protected routes closed on missing or ambiguous ownership or holder
failure; a stopped front must not release its port to a different person. Other HTTPS traffic is blind tunneled as the person; ordinary
direct access remains unchanged, with no plaintext HTTP proxy and no global
trust or networking change. A hostile process of the same UID can disrupt its
own front; the front never carries the actual key, and the holder still checks
UID and destination.

At process start the managed Pi launcher and Taskfleet worker launcher both
resolve the current non-secret connection metadata (including site routes when
available), local `HTTPS_PROXY`, sentinel in the tool's normal key variable,
and process-specific CA bundle including normal public trust. A front maps a
protected authority to exactly one holder; reject overlapping personal and
site authorities in this slice rather than guessing from a sentinel. Configure the
actual clients' proxy/CA options at exec, including Node's startup options;
do not assume an old tmux server, worker or shell inherited current settings.
The launcher verifies the published trust material comes from the holder's
authorized generation; the CA signing key stays private with the holder and
signs only for configured credential authorities. Adapters under the same
companion UID are in the same trust boundary, not isolated from each other. No
real value goes in an environment, run record or worktree. A sentinel is a
placeholder, not authorization. Restart managed processes when trust or routing
configuration changes; the holder fences revoked access independently of that
restart.

## Existing installations and site credentials

Use the release's `host plan`, `host upgrade` and `host check` workflow. Operators
of declarative installations add the shipped unit and tmpfiles definitions and
allow the broker to create and reconcile the non-login accounts from its ledger;
do not pre-create accounts, grant extra groups, widen socket ACLs, install a
system CA or expose new ingress. Reload systemd and verify effective ownership,
units, boot reconciliation and access before enabling routes. Document the
procedures in the release that changes them. Protect companion backups with
their matching UID ledger and access controls; runtime sockets are not backup
state.

Plan cutover per connection and report missing or unready companions before
changing any state. Explicitly label the old path not isolated while it is
still in use; never restore it as an automatic fallback after cutover. Disable
old credential writers and stop old children before switching. Do not
import the legacy grant or its encryption key: ask the person to sign in again
(or enter a newly issued static key) from trusted Settings or CLI. Remove
obsolete managed caches, cache keys and pending/previous copies. Explicitly
label any retained native, sync (including Microsoft rclone) or backup copies
as **not isolated**; stop legacy sync for a migrated connection rather than
feed it the fresh grant. Never imply isolation for a person or their whole
installation. Separately report that a prior grant may still be valid until
revocation is confirmed; fresh sign-in changes custody, not prior validity.
Tell operators what requires reconnect and which legacy copies remain. Where
provider-wide revocation is needed, revoke before signing in again; issue a
new static key rather than re-enter the old one. Local deletion cannot invalidate
an already copied value. On partial upgrade keep the migrated route unavailable
rather than restoring home copies; fix forward.

When a real shared key is needed, provision a separate site holder account,
private state, control listener and Unix use listener per distinct membership
set. Settings and CLI write through admin-gated gateway control. A person's
front connects directly to the holder so it sees the person's kernel UID.
Every admitted person can use every credential in that holder, so do not mix
membership sets or store personal keys there. The operator owns holder
accounts, units and admission policy; use reserved holder names outside the
person and companion namespaces. Policy names committed bindings, not raw
UIDs. Broker withdrawal/removal must fence holder membership and existing
streams before reuse of the numeric UID, refusing reuse if fencing cannot be
confirmed. Retiring a holder stops listeners and clears its state and grants
before the operator removes its identity.
