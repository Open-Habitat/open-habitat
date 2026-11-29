# Design: the agent never holds Microsoft tokens

Status: proposal for the maintainer's decision. No code. This changes which
component holds an authority (Microsoft credentials move out of the person's
Unix account), so per root `AGENTS.md` and `internal/AGENTS.md` (`msmcp/`:
"another UID's access, a credential or token copy ... is a new security
decision") it needs an accepted decision before anything is built on it.

## Tiivistelmä

**Suositus: henkilökohtainen tunnistepalvelu omalla Unix-tunnuksellaan.**
Jokaiselle ihmiselle, jolla on Microsoft-yhteys, tehdään toinen, kirjautumaton
järjestelmätunnus (esim. `oh-ms-1001`). Sen alla ajetaan systemd-yksikkö, joka
omistaa Microsoft-tokenit ja ajaa nykyisen natiivin `ms-365-mcp-server`-prosessin.
Ihmisen daemon ja agentit puhuvat sille vain Unix-socketin kautta. Palvelu
tarkistaa jokaisen kutsun ihmisen sallintalistaa vasten ennen Microsoftia.
Sallintalistaa voi muuttaa vain selaimen kautta kirjautunut ihminen
(gatewayn reitti), ei agentti eikä ihmisen oma daemon, koska ne ovat samaa
Unix-tunnusta kuin agentin komentotulkki.

Mitä se estää: tokenin lukemisen ja varastamisen, suorat Graph-kutsut ohi
työkalujen, kirjautumisen jatkumisen agentin istunnon jälkeen ja agentin
oman sallintalistan laajentamisen. Mitä se ei estä: agentti voi yhä tehdä
kaikki sallitut kutsut ja viedä sallitusti luetun sisällön muualle; jo
synkronoidut tiedostot ja keskusteluihin tulleet tiedot jäävät kotihakemistoon;
palvelimen pääkäyttäjä näkee kaiken.

Podman-kontti tai erillinen palvelin eivät tuo tähän lisää rajaa, joka
kannattaisi niiden ylläpidon: raja on Unix-tunnus, ja systemd:n eristys
(`ProtectHome`, `NoNewPrivileges`, oma tila) antaa saman kuin rootless-kontti
ilman kuvien hallintaa. Kustannus on keskisuuri: uusi palvelutyyppi, tunnusten
luonti brokerissa, gatewayn uusi kapea reitti, kirjautumisen siirto ja nykyisten
yhteyksien uudelleenkirjautuminen. Kevyemmät vaihtoehdot ovat `research.md`:n
kohdassa "Making the bypass harder"; ne tekevät ohituksesta hankalampaa mutta
eivät poista sitä.

## What we are protecting against

The threat is the person's own agent: a model that, through prompt injection,
a bad instruction or its own mistake, uses a shell (Pi `bash`, a worker, a
script it writes) to do what the person's Settings forbid. Today that agent
runs as the person's Unix user, and so do the daemon, the native MCP child,
the encrypted MSAL cache and its key (`research.md`, credential table). A
restriction enforced anywhere inside that UID is advice to the agent, not a
boundary.

Out of scope: the server's administrators and root (they can read any
process); a compromised Microsoft account; the person themselves (they are not
restricted, they configure). In scope but only partly solvable: an agent that
misuses calls the person did allow.

## Options compared

| | Where tokens live | Policy enforced by | Agent can read tokens | Agent can widen its policy | Cost |
|---|---|---|---|---|---|
| A. Today + tool policy (`research.md` design A) | Person's home, person's UID | Daemon dispatch and hook (same UID) | Yes | Yes (edit files the daemon reads, or call Graph directly) | Low |
| B. Cache key out of home | Person's home, key delivered at start | Same as A | Yes, with more effort | Yes | Low |
| C. Short-lived narrowed access tokens to the MCP child | Refresh token in a holder under another UID; access token in the person's UID | Holder chooses scopes; daemon filters calls | Access token only, for about an hour, within the narrowed scopes | Not the scopes, if the holder takes policy only from the gateway | Medium-high (holder service anyway) |
| **D. Per-person credential service (recommended)** | Companion system user, outside the home | The service, on every call | No | No, if policy comes only through the gateway | Medium |
| E. D inside rootless podman | Same as D, inside a container | Same as D | No | No | D plus images, registry, rootless runtime per person |
| F. Separate server or shared container for all people | Another machine or one shared service UID | That service | No | No | High; one process holds every person's tokens |

E and F are rejected: E's container adds image lifecycle and a second runtime
without a stronger boundary than D's UID plus systemd sandbox; F concentrates
every person's credentials behind one process, which is exactly the
cross-person reach "Unix users are the security boundary" exists to avoid.
B and C are discussed in `research.md`; C is a subset of D's machinery with
a weaker result.

## D in detail

### Identities and processes

- **Companion user.** For each person with a Microsoft connection, the
  provisioning broker creates a system user `oh-ms-<uid>` (no login shell, no
  home under `/home`, not in the person's group). The broker already owns
  account creation and removal; this is one more account of the same kind,
  created when the person first connects Microsoft and removed with the
  person. The broker does not hold tokens or make calls: its authority does
  not grow beyond "create and remove accounts".
- **Service.** `open-habitat-ms@<uid>.service` (template, like the daemon)
  runs as `oh-ms-<uid>` with `ProtectHome=yes`, `ProtectSystem=strict`,
  `NoNewPrivileges=yes`, `PrivateTmp=yes`, `StateDirectory=open-habitat-ms/<uid>`
  (0700, owned by the companion). It is socket-activated and idles out.
  Inside, it runs the same native `ms-365-mcp-server` the daemon runs today,
  one child at a time per account, exactly as `msmcp` does now; the existing
  mux code moves here rather than being rewritten.
- **Sockets.** Two, each in `/run/open-habitat/ms/<uid>/`:
  - `calls.sock`, mode 0600 with an ACL for the person's UID only. The service
    checks `SO_PEERCRED` equals the person's UID. The person's daemon (and
    therefore the agent, which is the same UID) can list tools and make calls.
  - `control.sock`, reachable only by the gateway's user. Policy changes,
    sign-in start/finish and connection removal arrive here.

### How the agent's calls reach Microsoft

Pi area entry → `open-habitat mcp-relay` (unchanged: copies bytes) → the
person's daemon (area filter, presentation, the browser permission question)
→ `calls.sock` → service: **policy check** (allowed groups, argument checks
such as `search-query` entity types) → native MCP child with the token →
Graph. The answer travels back the same way.

The daemon keeps its area filtering and permission question: they are mistake
guards and presentation. The service's check is the boundary. An agent that
bypasses the daemon and talks to `calls.sock` directly gets the same answer as
through Pi: allowed calls succeed, blocked calls get the same refusal.

Tools that today read or write files in the person's home
(`download-bytes-to-file`, `upload-attachment-from-file`) cannot: the
companion has no access to `/home`. The daemon reads or writes those files as
the person and passes bytes across the socket. That is a behaviour change to
verify per tool before migration, and the daemon must check the paths, since
the agent chooses them.

### Sign-in and refresh

- Sign-in starts from Settings: browser → gateway (session, CSRF) →
  `control.sock` → service starts the device-code flow at the connection's
  level, the gateway relays the code to the browser, and the service polls and
  writes the resulting MSAL cache into its own state directory. The daemon is
  not on this path, because a same-UID process could otherwise start or
  complete sign-ins that the person did not ask for.
- The service refreshes with MSAL as the native server already does; refresh
  tokens never leave the companion's state directory.
- Reconnect, level change and `microsoftWidenTeams` become control operations.
  They must keep the stored policy and never enable new groups silently
  (`research.md`, design A).
- Removal: control operation deletes the cache and policy; the broker removes
  the companion with the person.

### Where the policy lives and who may change it

The allow-list (per connection, groups as in the prototype) is stored by the
service in its state directory. Reads are allowed on both sockets so that
Settings, the daemon and the agent's own tool list can show it. **Writes
only through `control.sock`, i.e. from the gateway on behalf of a browser
session.** This is the decisive point: if the daemon could write the policy,
the agent could too, and the whole design would be back to option A.

This gives the gateway a narrow new operation (forward a person's policy and
sign-in requests to that person's companion service). It is the same kind of
reach the gateway already has towards daemons, it never sees tokens, and
it must refuse to forward to any companion other than the session's mapped
person. It is still an authority change and is the part that most needs the
maintainer's decision.

### What D truly stops

- Reading, copying or exfiltrating access or refresh tokens, so Graph access
  outside the product's tools, and access after the conversation or after the
  person disconnects.
- Calls outside the person's allowed groups, through Pi, a worker, or a
  script talking to the socket directly. Worker calls are covered without the
  browser hook because the service, not the hook, enforces.
- The agent widening its own policy, starting a new sign-in or changing the
  level.

### What D does not stop

- Any allowed call. If mail reading is allowed, the agent can read mail and
  send what it read anywhere its shell can reach. Sending blocked does not
  mean the content cannot leave the server.
- Data already in the home: synced OneDrive folders from earlier releases,
  downloads, conversation history, the search index.
- The person approving something harmful in a permission question, or typing
  a device code that an agent tricked them into requesting (the agent cannot
  start a sign-in in D, but can ask the person to).
- Root, administrators, a bug in the service itself or in the native server.
- Microsoft scopes: the token still carries the full consented grant. D
  hides it; it does not shrink it. Level apps remain the Microsoft-enforced
  ceiling.

### rclone sync

Earlier releases keep OneDrive synced through rclone with tokens in the
person's rclone config. Under D those tokens are a second copy in the home.
Options: (1) retire Microsoft rclone sync at migration and keep Microsoft
files on demand only, as new connections already are; (2) keep sync as an
explicit, labelled exception with its own files-only token; (3) run sync in
the companion writing into the home through an ACL, which gives the companion
write access to the person's files and is rejected. Recommend (1); a person
who needs local sync can keep it as (2) with the Settings note saying the
agent can reach that token.

### Cost

- Code: companion account in the broker (create/remove, boot sync), the
  service binary mode (moving `msmcp`'s child management and the integrations'
  Microsoft login adapter to the service), the gateway forwarder, a contract
  change for policy and sign-in operations, daemon changes from "own child"
  to "client of a socket". Rough size: comparable to the `msmcp` introduction
  plus the sign-in adapter, i.e. several weeks, not days.
- Runtime: one extra small process per active Microsoft person while in use
  (socket activation), Node memory of the native server unchanged (it moves,
  it is not duplicated).
- Tests: the existing `msmcp` and integration tests move with the code; new
  tests for peer-credential checks, the gateway-only policy write and
  "a same-UID process cannot read the cache".

### Operations on our installations

- New system users appear (`oh-ms-<uid>`); operators see them in `getent` and
  quotas do not apply to them (state is small, under `/var/lib`).
- Backup: the credential state is under `/var/lib/open-habitat-ms/`, not in
  the home. A home restore no longer restores Microsoft sign-ins; a server
  restore must include that directory, or people sign in again.
- `open-habitat host check` gains the companion units and directories;
  upgrades restart them like daemons.
- Diagnosis: the native server's logs move to the service's journal; support
  can no longer ask the person to look in `~/.config/ms-365-mcp-server`.

### Migration

1. Ship the policy model first (design A in `research.md`): groups, Settings,
   enforcement in daemon dispatch. It is useful on its own and defines the
   policy the service will later enforce.
2. Introduce the service behind an installation switch. New Microsoft
   connections go to the service; existing ones keep working as today.
3. Move each existing connection by signing in again into the service (a
   cache copy would carry the token through the person's UID one more time and
   leaves the old copy's history in the home; a fresh sign-in is cleaner).
   After success the daemon deletes the old cache, key, pending/previous
   copies and the Microsoft rclone token.
4. Remove the in-home path once no connection uses it. Pre-release: no
   long compatibility period.

## Recommendation and questions

Recommend D, after A. It is the only option where the Settings sentence
"your agent cannot do this" becomes true against a shell-capable agent, and
it keeps the product's own principle (separation by Unix users) rather than
adding a container platform.

Questions for the maintainer:

1. Accept a per-person companion system user created by the broker?
2. Accept the gateway forwarding policy and sign-in operations to that
   person's companion, so that only a browser session can change the policy?
3. Retire Microsoft rclone sync at migration (recommended), or keep it as a
   labelled exception?
4. Is a fresh sign-in for every existing connection acceptable at migration?
