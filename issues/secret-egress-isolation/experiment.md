# Secret egress: companion adoption experiment on iron-proxy

## Lyhyesti

**Henkilökohtainen kumppanitunnus toimii, ja ytimen eristys pitää.** Kokeessa
kaksi keinotekoista henkilöä (`alice`, `bob`) saivat kumpikin oman
`*-secrets`-tunnuksen, jonka alla ajettiin iron-proxy. Kumpikin henkilö sai
kutsuttua valerajapintaa omaa reittiään pitkin, mutta ei pystynyt lukemaan
oikeaa avainta, kumppanin CA-avainta, prosessin muistia tai ympäristöä eikä
käyttämään toisen henkilön reittiä. Pi-tyyppinen Node-prosessi, irrallinen
Taskfleet-tyyppinen työläinen ja `curl` toimivat ilman, että avaimia
kopioitiin minnekään, ja muu verkko pysyi koskemattomana. Kaikki 70 tarkistusta vastasivat
odotuksia.

**iron-proxy kelpaa pohjaksi, mutta ei sellaisenaan.** Sellaisenaan se
kuuntelee vain TCP:tä, joten toinen käyttäjä pääsi suoraan alicen
välityspalvelimeen ja sai alicen avaimen käyttöönsä. Tämän korjasi noin
120 rivin lisäys: Unix-socket-kuuntelija ja kutsujan UID:n tarkistus
(`SO_PEERCRED`). Lisäksi löytyi kolme ylävirran puutetta: sääntö ei sido
porttia (avain lähti sallitun palvelimen väärään porttiin, myös oman
etuvälittäjämme kautta, koska iron ottaa portin pyynnön Host-otsakkeesta), sisäänrakennettu
OAuth-uusinta kaatuu jo toisella uusintakerralla pyynnön kontekstiin eikä
tallenna kierrätettyä refresh-tokenia, ja tiedostolähde jatkaa vanhan arvon
tarjoamista, jos tiedosto katoaa.

**OAuth pidetään kumppanin omassa omistajassa, ei ironissa.** Pieni kumppanin
UID:llä ajettava uusija tallentaa kierrätetyn refresh-tokenin atomisesti ja
vasta sitten julkaisee access-tokenin, jonka iron lisää pyyntöön. Rinnakkaiset
pyynnöt, kaksi samanaikaista uusijaa, kierto, uudelleenkäynnistys, irrotus ja
kaatuminen kesken uusinnan käyttäytyivät oikein: kaatuminen johtaa
uudelleenkirjautumiseen eikä hiljaiseen vuotoon.

**Palvelintason avaimet: oma haltija toimii, yksi yhteinen prosessi ei.**
Sivustotason avain oli omalla `oh-site-secrets`-tunnuksellaan, ja haltija
hyväksyi kutsujan ytimen kertoman UID:n perusteella: alice sai käyttää,
bob ei, eikä kumpikaan voinut lukea avainta. Kun samat henkilökohtaiset avaimet
pantiin yhteen prosessiin, bob käytti alicen avainta pelkällä alicen
sentinelillä. Suosittelen siis konduktorin mallia hieman yksinkertaistettuna:
henkilön asiakas ottaa yhteyden sivustohaltijaan suoraan, ei henkilön
kumppanin kautta. Silloin haltija näkee henkilön oman UID:n.

Sivustohaltijaan saa koota vain avaimia, joihin kaikilla hyväksytyillä on
sama oikeus; eri jäsenjoukoille tarvitaan eri haltijat.

Seuraava askel on tuotteen pieni ensimmäinen viipale (alla). Sitä ennen
ironiin tarvitaan porttisidonta; muut puutteet hoituvat sovittimella. Päätettäväksi jää muutama asia, ks. loppu.

## What was run, and how to rerun it

```sh
./scripts/test-secret-egress.sh --keep-output <file>
```

The script fetches iron-proxy **v0.61.0, commit
`0250cd313d24e45a8f244aed14679cab2bf9c6ce`** (licence **Apache-2.0**,
checked by the script) into a fresh scratch directory, builds it stock and
with [`test/secret-egress/iron-unix-listener.patch`](../../test/secret-egress/iron-unix-listener.patch),
and runs [`test/secret-egress/lab.py`](../../test/secret-egress/lab.py) as
root inside a **networkless rootless Podman container** from the
digest-pinned Playwright image (Node 24, curl, Python, OpenSSL, setpriv). The
container is removed on exit; the host gained no users, CA trust, networking
or services. Run on aarch64; the script builds natively for the host.

Inside the container, users are plain `/etc/passwd` entries: `alice` and
`bob` (people), `alice-secrets` and `bob-secrets` (companions),
`oh-site-secrets` (site holder). Every process runs under `setpriv` with no
supplementary groups, no capabilities and `no_new_privs`. The "internet" is a
root-owned Python fixture on loopback addresses with TLS from a lab CA:
`api.alpha.test` (ports 443 and 8443, with `/echo` and `/v1/redirect`),
`evil.test`, `badtls.test` (untrusted CA), `issuer.test` (rotating
refresh tokens, family revocation on reuse), `graph.test`,
`site-api.test`, `reflect.alpha.test` and `unrelated.test`. Real values are
random per run and never in the scripts. Every agent-visible response
(headers and body), the companion, front and refresh-owner logs and both
people's homes are scanned for the static keys and for every refresh and
access token the issuer issued, in raw, base64, Basic-auth, hex,
percent-encoded and reversed form; the final scan runs after all groups.

A check marked **gap** passes when the documented limitation is observed; it
fails, and asks for this document to be re-read, if upstream behaviour
changes. Evidence of the final run: `/var/tmp/agent-keep/secret-egress-isolation/lab-output.jsonl`
on the run machine (synthetic values only).

### Tested shape

```text
alice's process (sentinel in its env, companion CA in its own trust bundle)
  ├─ HTTPS_PROXY=127.0.0.1:<port> ─> front (runs as alice; admits only TCP peers
  │                                   whose kernel socket owner is alice)
  │     ├─ credential host:port  ─> /run/oh-egress/alice/proxy.sock  (alice-secrets: iron)
  │     ├─ site host:port        ─> /run/oh-egress/site/proxy.sock   (oh-site-secrets: iron)
  │     └─ anything else         ─> blind tunnel, alice's own network identity
  ├─ curl -x socks5h://localhost/run/oh-egress/alice/proxy.sock   (direct Unix client)
  └─ direct network, no proxy ───────────────────────────────────> unchanged
```

The companion socket directory is `alice-secrets:alice 2750` and the patched
listener also admits only UID `alice`; iron's HTTP, HTTPS and metrics
listeners are Unix sockets in the companion's private 0700 directory. The
site socket is 0666 and admission is the peer-UID list alone.

## Results by question

### 1. Two people, own routes, nothing readable — passed

Both people reached the API through the front and through the direct Unix
client, and the API saw the right person. As `alice`: reading her own and
bob's real key, her companion CA key, the site key and CA key, and her
companion's config failed with EACCES; `/proc/<iron>/environ`, `mem` and
`maps` were EACCES; signalling the companion was EPERM; connecting to bob's
socket was EACCES; bob's front reset the connection. With bob's socket
directory and socket opened to 0777 deliberately, the peer-UID filter still
closed the connection without a byte (defence against a permission mistake).
Asking her own companion to CONNECT to bob's front on loopback was refused.

**Negative control (gap observed):** stock iron-proxy can listen only on
TCP. With alice's stock companion on `127.0.0.1`, `bob` used it with alice's
sentinel and the API answered "alice". Distinct service UIDs do not make a
TCP listener private, as research.md predicted; the Unix-listener patch is
required, not optional.

### 2. Sentinels elsewhere yield no real credential — passed, one gap, one confirmation

No real value reached the agent or any host other than the approved route
for: an unapproved host (via the front it is a blind tunnel carrying only the
sentinel; via the companion socket the allowlist refuses it), a redirect
followed with `--location-trusted`, a Basic-encoded sentinel, a sentinel in
the query or another header, a 70 KB body beyond the 64 KiB buffer limit
(header replacement only, body matching off: the body arrived intact, length
and trailing sentinel included),
an untrusted upstream certificate (502, the fixture saw no request), a Host
header different from SNI (iron answers 400), an accepted CONNECT followed by
a different SNI and Host (403), and CONNECTs to an unapproved host or an IP
literal (403). The `/echo` path on the approved
host was refused by the path rule. Companion and front logs held no real
value; iron's audit names a secret by its file path, not its value.

- **Gap: iron's rules do not bind the port, and the front cannot fix it.**
  `hostmatch` strips the port, and iron builds the upstream URL from the
  inner request's Host header after checking only that its host part matches
  SNI. Through the companion socket the credential went to
  `api.alpha.test:8443`. Through the front too: a CONNECT to the approved
  `api.alpha.test:443` followed by `Host: api.alpha.test:8443` delivered the
  real key to port 8443. (A plain curl to `:8443` through the front sent
  only the sentinel, because the front tunnels unknown `host:port` blind.)
  Port binding has to be enforced inside iron before a static-key route is
  safe against a hostile agent; a second port on an approved host is a
  realistic risk wherever a provider runs a debug or echo service.
- **Confirmed: approved routes must exclude reflecting endpoints.** A route
  deliberately approved for a reflecting host returned the real key to the
  agent. iron does not redact responses; route policy is the defence.
- **Configuration detail:** iron evaluates the allowlist once for the CONNECT
  (empty path) and again inside the tunnel, so a path-restricted route needs
  an extra CONNECT-only rule; the inner requests still meet the path rule.

### 3. OAuth refresh — iron lacks the seam; the companion-owned owner passed

iron's own `refresh_token` grant (3a):

- 16 concurrent cold-start requests caused exactly one refresh (passed).
- **Gap, an upstream bug:** the second refresh failed with "context
  canceled". `tokenSourceFor` in `internal/transform/oauth/grant.go` builds
  the token source with the first request's context, so once that request
  ends every later refresh fails until the source credential changes (still
  present on upstream main at research time `c33848a`). Fix:
  `context.WithoutCancel`.
- **Gap:** the rotated refresh token is never written back to the source;
  after a restart iron replayed the stale one, the issuer saw reuse and
  revoked the family, and the route failed closed (502, `require: true`).

So iron's token machinery is not a restart-safe delegated-OAuth owner, and
forking it was not attempted. As research.md proposed, OAuth stays with a
native owner in the companion. The experiment's owner
([`refresher.py`](../../test/secret-egress/refresher.py), 0600 state under
`alice-secrets`) refreshes off the request path under an exclusive lock,
persists the rotated refresh token (write, fsync, rename, fsync directory)
before publishing the access token, and iron injects that token from a file
source with a 1 s ttl (3b):

- two owners started at once caused one refresh; 16 concurrent requests
  caused none; rotation persisted generation 2; a restarted owner used the
  latest persisted token with no reuse at the issuer (all passed);
- the agent could not read the state or the published access token;
- after disconnect (sampled about 2 s later with a 1 s ttl; the bound itself
  was not measured) the upstream saw only the non-credential tombstone and
  the provider grant was revoked;
- a crash after the issuer rotated but before persistence led, on the next
  run, to `reauth_required`, the stored refresh token removed and requests
  refused. That is the correct failure, but it means a re-sign-in; a
  provider without reuse revocation would allow one retry instead.
- **Gap:** iron's file source keeps serving the last good value when a
  re-read fails, so deleting the published token does not fence. The owner
  therefore overwrites it with a tombstone; an upstream option to fail
  closed would be cleaner.

For Microsoft this confirms the research recommendation: move the native MCP
and its MSAL cache into the companion rather than feed MSAL through iron.

### 4. Pi-like process, Taskfleet-like worker, CLI — passed

A Node 24 process reading a sentinel from its environment, as Pi does, used
`fetch` with `NODE_USE_ENV_PROXY=1` and `NODE_EXTRA_CA_CERTS` and reached
both the API (as alice) and an unrelated host. A launcher wrote a worktree
and run metadata and started a double-forked worker in its own session; the
worker's curl reached the API through the proxy and the unrelated host
directly. curl worked through the front, through the Unix socket and with no
proxy at all. Nothing in alice's home, the worktree or the worker's captured
environment held a real value, and the system trust store did not contain
the companion CA. Proxy and CA settings are per process; nothing global
changed. The real Pi binary and real Taskfleet were not run.

### 5. Server/organisation-level keys — the proposal holds, with one simplification

The site holder (`oh-site-secrets`, its own iron and key) served `alice`
(admitted by UID) and closed the connection for `bob`; neither could read
the site key; the site audit log names the caller as `uid:22001`. No
process held both people's tokens.

The comparison was built too: one process holding both people's keys behind
one socket admitting both UIDs. `bob` sent alice's sentinel and the API
answered "alice". Sentinels are not secrets, and iron has no per-caller
route binding, so **one server-level process for personal credentials loses
the cross-person guarantee.** Adding per-UID route binding to iron would
restore it only in software, inside one process holding everyone's tokens,
which is the concentration the companion design exists to avoid.

**Recommendation:** personal credentials in each person's companion; shared
credentials in one site holder under its own system user; **the person's
client reaches the site holder directly** (the front routes site hosts to the
site socket), not through the person's companion. Direct, the holder sees
the person's kernel UID and admission is a UID list or group. Chained
through companions, it would see only companion UIDs and need a mapping it
must trust, iron would terminate TLS twice, and iron's `upstream_proxy` is
global rather than per route. The chained variant was reasoned about, not
built.

The patch admits callers per listener, not per credential, and the shared
process above shows what that means: **everyone admitted to a holder can use
every credential in it.** One site holder is therefore right only for
credentials every admitted person may use. Credentials with different
membership (two organisations, a team key) need separate holders, each with
its own UID list, until iron has per-credential caller authorization. A
site credential that can mint further credentials still needs a route that
excludes those endpoints.

## What iron needs

| Need | Kind | Size and status |
| --- | --- | --- |
| Unix-socket listeners with `SO_PEERCRED` UID allowlist, peer UID in audit, live socket never taken over | upstream patch | written and tested here (`listenaddr` package, three call sites); propose upstream |
| Port in host rules, and upstream port bound to the CONNECT target | upstream patch | not written; required before a static-key route faces a hostile agent |
| Non-zero exit after a fatal listener error | upstream fix | observed: v0.61.0 logs the error and exits 0, which defeats `Restart=on-failure` |
| OAuth token source must not use the request context | upstream bug fix | one line (`context.WithoutCancel`); report upstream |
| File source: option to fail closed instead of serving stale | upstream option | not written; tombstone workaround in the owner |
| Persist rotated refresh tokens | not needed | OAuth stays in the companion's native owner |
| Per-person front for `HTTPS_PROXY` clients; refresh owner; route config | Open Habitat adapter | fixtures here in Python; product would be Go |

The front relies on reading the kernel's socket owner for a loopback TCP
peer (`/proc/net/tcp`, the table `sock_diag` exposes). It answers decision 6
in research.md without a bearer bridge: SDKs keep `HTTPS_PROXY`, identity
stays kernel-attested. Residual: another UID can bind the person's front port
first. It then gets no credential (it lacks the companion CA key, so the
client's TLS fails for credential hosts), but it sees blind-tunnel metadata
and any plain `HTTP_PROXY` traffic, and can deny service. Not tested;
mitigated by starting the front before agent sessions and checking the
listener owner, or by keeping clients on the Unix socket where they can.

## Recommended first product slice

1. Provisioning creates `<person>-secrets`, `/var/lib/oh-secrets/<person>`
   (0700) and `/run/oh-egress/<person>` (`<person>-secrets:<person>`, 2750),
   and a system unit running the patched iron with Unix listeners only.
2. Gateway-only control route to the companion for connect, status and
   disconnect; the browser never sees tokens and the daemon never relays them.
3. Microsoft: move the native MCP and MSAL cache into the companion with
   fresh sign-in (research.md decisions 3–4); iron is not in this path.
4. One static-key HTTP route through iron, once iron binds the port, with
   exact host, port and path routes, `require: true`, `require_tls`, and the front for `HTTPS_PROXY`
   clients; Pi and Taskfleet get the proxy, sentinel and CA bundle at
   process start.
5. Site holder only when the first shared credential exists, one holder per
   set of people who may use the same credentials.

## Limits

No systemd units, boot ordering, gateway control route, provisioning broker,
browser sign-in, real Pi or Taskfleet binary, real provider or Microsoft
login was exercised. The front and refresh owner are lab fixtures, not
product code. All people share one network namespace inside one container;
`ptrace` was covered only through `/proc` reads and signals. The
port-squatting residual and the chained site variant were not tested.
Throughput and memory were not measured.

## Decisions left for the maintainer

1. **Who runs the front:** the person (as tested; holds nothing, blind
   tunnels use the person's own identity) or the companion (cannot be
   killed by the agent, but blind tunnels would leave under the companion's
   identity). Recommended: the person.
2. **Carry the iron patch until upstream accepts it,** or wait for upstream.
   Recommended: carry it, pinned, and propose it upstream with the port-rule
   and OAuth-context fixes.
3. **Site holder reached directly by people** (recommended) or through
   companions.
4. **Crash between rotation and persistence ends in re-sign-in.** Accept,
   or add a recovery path such as keeping the previous token for a provider
   that allows one retry. Recommended: accept; it is rare and visible.
