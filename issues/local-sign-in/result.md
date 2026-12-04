# Local sign-in: technical design

## Yhteenveto ylläpitäjälle

1. Suunnitelma on [ADR 0041](../../docs/decisions/adr-0041-local-sign-in.md). Toteutus etenee seitsemässä viipaleessa. Viipale 1 (tunnistemuodot) on tehty; käyttäjälle ei näy vielä mitään.
2. Henkilö voi olla `local:<id>` GitHub-tunnisteen rinnalla. Id on satunnainen eikä kerro henkilöstä mitään. Nimi näkyy muille näyttönimenä.
3. Pääsyavaimet tarkistaa gateway kirjastolla `go-webauthn/webauthn`. Se on uusi iso riippuvuus, joten päätös on sinun.
4. Palvelin tallentaa vain julkiset avaimet, joten niiden vuoto ei päästä ketään sisään.
5. Kaikki sisäänpääsy lähtee rootista. `host sign-in-link` kirjoittaa brokerille kertakäyttöisen, 30 minuuttia voimassa olevan luvan. Tuoreella palvelimella se perustaa omistajan, myöhemmin se palauttaa omistajan tilin ja kertoo tilin nimen.
6. Selain valitsee vain uuden tilin nimen, näyttönimen ja pääsyavaimen. Broker tarkistaa nimen kuten ennenkin eikä koskaan ota olemassa olevaa tiliä. Tämä muuttaa ADR 0030:n linjausta "selain ei päätä tilien nimistä", mutta vain root-linkin haltijan osalta.
7. Omistaja kirjataan brokeriin uutena lähteenä `link` ja ylläpitäjäksi root-nimetyksi designaatioksi. Siksi `site.json`iin ei tarvitse kirjoittaa mitään.
8. Istunnot ja uloskirjautuminen pysyvät ennallaan. Pääsyavaimen poisto katkaisee sillä luodut istunnot. Avaimen lisääminen vaatii, että samassa istunnossa on käytetty avainta enintään 10 minuuttia sitten.
9. Asennus valitsee yhden kirjautumistavan: `gateway.sign_in: "local"` tai `"github"`. Jos kenttä puuttuu, käytetään GitHubia. Ohjeen uusi asennus käyttää `local`ia.
10. Kutsut, yrityskirjautuminen ja lähteen vaihto on päätetty erikseen (`oidc-sign-in`, `proto-sign-in-growth`). GitHubilla tai yritystunnuksella kirjautuvalla ei ole pääsyavainta rinnalla.

## Decisions for later review

- **The device link (ADR 0018 QR, 60 s) stays for local people.** The alternatives were to switch it off for local identities, or to leave it unchanged. It moves a session, not a passkey, and under the `passkeyAt` rule a link session cannot add or revoke passkeys. So it is not the add link that round 2 declined, and removing a shipped feature had no security reason left.
- **A 10-minute recent-passkey window for adding or revoking a passkey,** not a fresh assertion with an existing passkey every time. With a fresh assertion every time, "save a passkey on this device" right after a cross-device sign-in would need a second phone ceremony. The cost: a cookie stolen within 10 minutes of a sign-in could add a passkey, which then shows in the person's list and in the journal.
- **Counter regression on device-bound keys refuses the sign-in.** The alternative was a warning only. Refusing is safe because recovery exists, and synced passkeys (counter 0) are unaffected.
- **A new link replaces any unused earlier one,** so at most one link is live and the latest command counts.
- **Suggested names:** the SSH user is prefilled, as the demo settled. The broker offers up to two free alternatives, `<name>-habitat` first.
- **`gateway.sign_in` absent means GitHub,** so existing sites need no edit. The alternative was a required field, but pre-release policy would allow that later anyway.
- **No migration of GitHub subjects.** A bare decimal stays GitHub's form, and only local subjects are qualified (`local:<id>`).
- **Default repositories are not imported for local people,** because the access check needs a GitHub sign-in token. A GitHub code-host connection belongs to `oidc-sign-in` stage 2.

## Review

An independent `/llm-review` ran at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`), followed by `/assess-findings`. It found four defects, and all four are fixed in the ADR:

- sign-in now goes through the broker's `ensure`, which activates sockets;
- the owner designation is persisted before redemption, so a crash cannot lose the role;
- the stolen-cookie window is stated honestly;
- device-link sessions cannot add passkeys.

Nothing was dropped and no follow-up issues were filed.

## Slice 1: subject forms

`internal/subject` is now the one place that recognizes a person's subject, and a local subject is carried wherever a GitHub one is. Nothing is user-visible: no gateway code produces a local subject yet, and the broker cannot bind one before slice 4.

What landed:

- **The validator.** A subject is a GitHub id's canonical decimal or `local:` and 26 characters of lowercase base32, exactly as the ADR proposes. Membership and the browser contract use the qualified form, `github:<decimal>` or the same `local:<id>`. `oidc:` is refused everywhere until it is built. The Pi companion's JavaScript repeats the grammar, since it cannot import Go.
- **Broker.** Requests, replies, the operator admission list, bindings, root's revocation record, login-shell subjects and actors carry a local subject. `ensure` of a local subject never creates a binding, whatever admits it, the test installation's open admission included.
- **Daemon configuration and transport.** A configuration names a person from either source and its provider must be that subject's own. The GitHub token handoff refuses a local person on both sides.
- **Gateway.** Sessions, administration state (roles, designations, denies, quotas, conversation limits, receipts, key copies), view addresses and the share index accept a local subject. Root's `admin role update`, `admin storage update` and `revoke subject` take one.
- **Daemon.** Membership records, guest requests and the companion's lines and grants carry a local member.
- **`site.json`.** `identities.admission`, `identities.administrators` and `login_shell.subjects` take a local subject; the site schema says the same.
- **Contracts.** Every subject pattern in `contracts/v1/` takes both forms; generated Go and TypeScript are regenerated.

Existing GitHub state is not rewritten. Fixtures written in the earlier formats load unchanged in the broker (every admission source, a revocation, a removal, a recorded companion), the gateway (session store and administration record, with the same browser identity) and the daemon (membership record).

### Decisions for later review (slice 1)

- **The broker's `id` carries the whole subject, and `provider` must agree with it.** The ADR proposed `provider: "local"` with the bare id. Replies, actors, bindings and state files name people by one string and no provider, so a bare local id on the request alone would need a translation at the wire and a second written form. The provider is kept as a check: a caller that means a GitHub person cannot pass a local one, and the reverse.
- **The same holds for the daemon's configuration and the gateway's identity:** `provider: "local"` with `subject: "local:<id>"`. The daemon's derived identifiers (`wid_`, `ws_`, `obs_`) are now made from the qualified subject, which is byte for byte what they were made from for a GitHub person, so no identifier changes.
- **What exists only for a GitHub person refuses a local subject for now:** runtime admission and withdrawal, team records, removal, an operator's `account_names` entry and the token handoff. Each carries or is confirmed by a GitHub login. How the owner is withdrawn or removed belongs to slices 4 and 5, with the `link` source; opening those operations here would have decided it by accident. A local administrator may be the actor of all of them.
- **A local `ensure` carries neither a name candidate nor a default limit,** since it creates nothing; the broker refuses a request that has either.
- **Membership subjects are now canonical.** `github:0` and a leading zero were accepted by the old pattern and are refused. The gateway only ever wrote canonical ids, so no stored record is affected.
- **A session record's provider must be its subject's own, and only a GitHub person has a session with method `github`.** The store used to check only that the subject was non-empty. One invalid record makes the gateway discard the whole store, so this matters at upgrade: every subject in a store came through the callback's canonical check, and the earlier-format fixture loads.
- **Two bounds grew for the longer subject.** The broker's login-shell declaration may be 8 KiB instead of one 4 KiB message, and the per-person conversation-limits reply may use the larger reply frame the integrations page already uses. Full pages of the other lists were measured with the longest local subjects and fit as they are.
- **A local person without a display name is not offered as someone to invite, and has no avatar.** Their id must never be shown, and GitHub's avatar address does not apply. Slice 5 gives every local person a display name.
- **`account-session.schema.json` still says `provider: "github"`,** and the daemon snapshot still writes "GitHub user". Both describe a signed-in person, which no local person can be before slice 5.
- **The runtime verification contract is unchanged.** `site.go` is in its pinned source, so the reviewed source digest was refreshed; the change is to the subject lists of the site declaration, not to release verification.

### Review (slice 1)

The change crosses the broker wire and an authorization boundary, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`.

- **One finding, confirmed and fixed.** Broker initialization still bounded the first admission file by one 4 KiB message, which 97 or more local subjects exceed, so a fresh installation declaring that many could not initialize its broker. It now uses the file's own bound, with a test of the largest list. The verifier reproduced the failure and the fix by running that test both ways.
- **The verifier's question about the broker boundary found nothing:** no request on the gateway socket creates an account or binding for a local subject, runs a GitHub-only operation on one, or confuses providers, forms or ordering, and no GitHub request parses differently than before.
- Nothing was dropped and no follow-up issue was filed.
