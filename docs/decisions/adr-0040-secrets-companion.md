# ADR 0040: Each person's isolated credentials live with a secrets companion account

**Status:** Accepted; first step implemented. **Date:** 2026-12-01.
**Decider:** Jari, accepting the secret-egress research's six recommendations,
the per-person companion account and the four experiment decisions on
2026-12-01. This record states the boundary he accepted and the choices made
in its first implementation.

## Context

An agent runs as its person's Unix user, so every credential stored in that
home is readable by it: an integration's encrypted token cache sits next to
its key. Habitat's goal is that agents keep using external services without
holding the real API keys or OAuth tokens, while their other work and network
access stay unrestricted. Encryption in the same UID, a sentinel in the
agent's environment or a TCP proxy port do not separate anything; only a
different kernel UID does. The bounded experiment (two synthetic people,
their companions, a site holder, pinned iron-proxy with a Unix-socket
listener patch) showed that per-person companion UIDs hold the cross-person
boundary and that one process holding several people's credentials does not.

This amends ADR 0026 (integration credentials live in the person's home) for
the connections that move, and extends the provisioning broker's authority
described in `internal/AGENTS.md`.

## Decision

1. **One companion system account per person, `<person>-secrets`.** It is
   created by the root broker beside the person's committed binding, under the
   ledger lock, with `useradd --system`: its own group, no members, no
   supplementary group, home `/nonexistent`, shell `/usr/sbin/nologin`. Its
   UID is recorded in the binding as `companion_uid` (system range, never a
   person's UID, never another person's companion). An account of that name
   the ledger does not record is never adopted. A person's name never takes
   the `-secrets` suffix. The companion is never the person, the gateway or
   root, so the person's agents cannot read its files, memory or environment,
   and no single process holds more than one person's credentials.
2. **A companion failure never touches the person.** Creating, verifying or
   starting a companion runs off the sign-in path and after the person's own
   sockets at broker startup; a failure is a fixed broker guard and an
   inactive companion, never a refused login or a broker that will not start.
   A binding committed before companions existed gets one at the next broker
   start or sign-in.
3. **Only the gateway controls a companion.** Its control socket
   (`open-habitat-secrets@<person>.socket`, `secrets.sock` in the person's
   root-owned runtime directory, companion:`open-habitat-gateway` 0660) is
   bound only after a root check (`secrets-activation-check`) verifies the
   committed binding, the recorded companion account and both units'
   effective properties. The companion admits only the gateway's kernel UID
   and closes every other peer before reading. The browser never sees a
   token and the daemon never relays one. No control route returns a stored
   credential, token or key; connect and disconnect write into the companion
   only. Nothing listens on TCP.
4. **The companion runs Habitat's own service**
   (`open-habitat secrets exec --person <person>`, unit
   `open-habitat-secrets@.service`) with `ProtectHome=yes`, no capabilities,
   `NoNewPrivileges` and private state in `/var/lib/oh-secrets/<person>`
   (0700, systemd's `StateDirectory`). It reads no home. Pinned iron-proxy,
   carrying the Unix-listener and peer-UID patch, becomes this service's
   supervised child under the same UID when the first static-key route
   arrives, together with its release packaging; it is not shipped before
   it has a route.
5. **Lifecycle follows the person.** The companion stops with the person's
   listeners on withdrawal or root revocation, and its processes, state and
   account are deleted in the person's removal, by descriptor and only when
   the account is exactly the recorded one. Host upgrade stops companion
   instances so they restart on the new release.
6. **Accepted for later steps, not yet built:** Microsoft's native MCP and
   its MSAL cache move into the companion with a fresh sign-in, and legacy
   copies in the home are removed or labelled "not isolated"; OAuth refresh
   stays with a native owner in the companion, persisting a rotated refresh
   token before using it, and a crash between rotation and persistence ends
   in a fresh sign-in; the per-person front for `HTTPS_PROXY` clients runs as
   the person; shared site credentials live with one site holder per set of
   people who may use them, reached by the person's client directly so the
   holder sees the person's own UID.

## Consequences

- The broker gains exactly: creating and deleting one companion account and
  its state per committed person, recording its UID, and starting and
  stopping that person's companion socket and service. It still receives no
  provider secret and opens no network listener.
- Each person costs one more system account. The companion service starts
  only when the gateway connects.
- A person name longer than 24 bytes has no companion name and so no
  companion; such a person keeps credentials in the home as before.
- Admin and root remain outside this boundary, and a person who signs in from
  an agent-controlled browser gives that agent the session; this protects
  credentials from agents, not from the server's administrators.
- Nothing about a person is "secret-isolated" until a connection actually
  lives in the companion; each connection's custody is stated separately.
