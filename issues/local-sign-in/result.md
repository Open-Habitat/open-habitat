# Local sign-in: technical design

## Yhteenveto ylläpitäjälle

1. Suunnitelma on [ADR 0041](../../docs/decisions/adr-0041-local-sign-in.md). Toteutus etenee seitsemässä viipaleessa. Viipaleet 1–3 (tunnistemuodot, ensikirjautuminen ilman GitHub-tokenia, kirjautumistavan valinta) on tehty; käyttäjälle ei näy vielä mitään.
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

## Slice 2: first login without a GitHub token

A local person's daemon now starts, and the gateway has the first login such a person gets. Nothing is user-visible: no route signs a local person in and the broker cannot bind one before slices 4 and 5, so `firstLoginWithoutToken` has no caller outside its tests yet. A GitHub person's first login is unchanged.

What a first login needed from GitHub, and what a local person gets instead:

- **The token handoff is not made.** It stays a GitHub person's only, as slice 1 left it, with no change to its wire. A local person's daemon serves the same listener and refuses every handoff, including one that names its own subject or carries only a seed.
- **The site AI key goes by the route that gives it to people who have already joined** (the gateway's own request to the person's daemon, which carries no identity). The daemon decides under Pi's lock as before and never writes over the person's own credential. The copy joins the site's record of copies, so a later key replaces it.
- **No default repository is imported.** The gateway names a default to a daemon only after checking it with the person's GitHub token, and there is none.
- **The login's record is kept as for anyone:** the site's mode, no defaults, and what became of the AI key. Because the record has no defaults, the person is never shown the site's defaults as their own.
- **The speech and search keys are given as at any first login.**
- **`nativegh` takes a local subject.** Before this the daemon of a local person could not start, because the adapter accepted only a GitHub id. For a local person it runs no `gh` or `git` command, installs and removes nothing, and always observes `disconnected`.
- **The snapshot is valid for a local person.** `auth.provider` may be `local`, and the display name is the account name, not "GitHub user" followed by the id.

### Decisions for later review (slice 2)

- **The site AI key reaches a local person by the existing give route, not by a token-less variant of the handoff.** The alternatives were to make the handoff's token optional for a local subject, or to add a second handoff route that carries only the seed. Both would have put a second request shape on the one route that carries a credential into a person's `gh`, for something the gateway can already do. The cost is one difference from a GitHub first login: the give also replaces an earlier site copy, where the handoff's seed writes only into an empty slot. A newly created account has neither.
- **The receipt's AI key keeps its five words.** The give route's `seeded`, `replaced` and `already_current` are recorded as `seeded`, `kept` as `already_present`, a daemon that was not reached as `failed` and a missing answer as `unknown`.
- **A local person's `gh` login is not their GitHub connection.** The alternative was to treat whatever account their `gh` is logged in to as theirs, which would open the repository list, clones and publishing to them. The host has no way to tell that account is the person's own, and ADR 0041 leaves a GitHub code-host connection to `oidc-sign-in` stage 2. The adapter never runs `gh` for them. The daemon's GitHub routes still ask `gh` who it is and compare that id with the subject, so for a local person they answer as they do for a GitHub person whose `gh` holds someone else's login. Two reads use a person's `gh` with no such comparison, for anyone: a workspace's pull-request status and the check of an organisation's restriction after an agent's failed Git command. They are left as they are, since they act as any tool of the person's would.
- **The observation is a fixed `disconnected`, with no new state.** The browser already shows nothing about a missing GitHub connection to a person whose provider is not GitHub, outside a workspace cloned from GitHub. Slice 6 decides what the GitHub card and the onboarding step show a local person.
- **The snapshot's display name is the Unix account name for a local person.** The daemon does not know the display name the gateway holds, and the id must never be shown. The page's account label can take the gateway's name in slice 6.
- **`firstLoginWithoutToken` does not refuse a GitHub identity.** It is called only by the code that redeems a grant in slice 5.
- **`account-session.schema.json` still says `provider: "github"`,** as after slice 1: no local person has a session before slice 5.

### Review (slice 2)

A first login gives an account its keys and the change touches the gateway, daemon and `nativegh` boundary, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`.

- **The finder's one finding was a race in a new test,** which read its log while the speech and search gives were still writing to it. The race-enabled gateway suite had failed on it too. The test's log is now locked.
- **The verifier was asked one question about the boundary and found no way through it:** for a local subject the adapter runs no command and installs, reads or removes no token; the handoff neither sends nor accepts a request; the first login writes only to the daemon it was given; and nothing changes for a GitHub subject.
- **It found that this section and the new rule in `internal/AGENTS.md` claimed too much:** the daemon still runs a person's `gh` outside the adapter. Both now say what holds (the decision above).
- **Two smaller points were taken:** the adapter refuses a local person's commands where every command passes, not only at each entry point, and the first login's comments state its precondition (the broker's identity for the new binding) and both of its waits.
- **Left as it is:** a removal of the site AI key that lands during a give's daemon call still leaves that copy behind, on record. Every give has had this window and the GitHub first login's is wider. No issue was filed, because nothing has been observed.
- Nothing was dropped.

## Slice 3: sign-in source

An installation now names its sign-in source, and one that names `local` is checked, applied and started without a GitHub OAuth app. Nothing is user-visible on an existing installation: with no `gateway.sign_in`, or with `github`, the site file is read as before, `gateway.json` is byte for byte what it was, and every route is there. A `local` installation serves its pages and signs nobody in until slices 4 and 5.

What landed:

- **`site.json`.** `gateway.sign_in` is `github` or `local`; absent means `github`. A GitHub site declares its three `gateway.oauth_` keys as before. A local site must not declare any of them, an empty one included. The schema says the same with `if`/`then`/`else`, and the drift test runs both ways through every combination.
- **`host check`.** It refuses `local` on an origin a browser reads as an IP address, at `$.gateway.origin`: a literal IPv4 or IPv6 address, and a host whose last label is a number (`127.1`, `0x7f.1`), which browsers turn into one. The schema cannot say this, so it is a declared parser-only rule in the drift test.
- **`host apply`.** A local site has no OAuth secret file: none is read, observed as a protected reference or bound into a plan. Its `gateway.json` carries `sign_in: "local"`, the origin and no part of an OAuth app.
- **Gateway start.** With `local` the gateway takes no client id, secret, callback or provider and refuses to start with any of them, so a configuration cannot be half of each. It repeats the address check on its own origin. An unknown source does not start. A test starts the gateway on exactly what host apply writes, for both sources.
- **Routes.** On a local installation these are not registered and answer as a path the gateway never had: `/auth/github/start` (with it reconnect), `/auth/github/callback`, the access routes `lookup`, `add`, `teams/add` and `teams/remove`, and `/api/v1/account/github/disconnect`. Session, sign-out, the device link and the remaining access routes are there.
- **`GET /api/v1/site/sign-in`** is public and answers `source: "github"` or `"local"`, with its contract `site-sign-in.schema.json`. Nothing in the browser reads it yet.
- **Operator guide.** `docs/operations.md` describes the key, what each source requires, the address rule and that the source is chosen before the first sign-in.

### Decisions for later review (slice 3)

- **A local site must not declare the OAuth keys at all,** not merely leave them unused. The alternative was to accept and ignore them, so that a site could be switched by one key. An ignored secret file would still be a protected reference `host check` could fail on, and a site that carries an OAuth app it does not use says two things about who signs people in.
- **The gateway's configuration object keeps the name `oauth`,** with `sign_in` inside it, and a GitHub site's object does not name its source. Renaming it would have rewritten every installed `gateway.json` and the operator guide's `oauth.` keys for no change in behaviour, and writing `sign_in: "github"` would have made every existing installation's next apply see a changed gateway configuration.
- **The site sign-in route is built here, not in slice 6.** The ADR proposes it for the login card. It is the one read of the source the browser will have, it is two fields, and with it the route tests cover both modes from outside.
- **Which routes are GitHub-only.** Those whose work needs the OAuth app or a GitHub sign-in: the ADR's list (team admission, admitting by login, reconnect) and disconnect, which demands a GitHub sign-in made in the last five minutes. Withdrawing, forgetting, removing and the role routes stay, because they act on people who are already there. The daemon-relayed GitHub routes (repository list, clones, publish, checkout observation) stay too: slice 2 settled what they answer for a local person, and the page still reads them until slice 6 decides what it shows.
- **Root's commands are not narrowed.** `admin access add --login` and the team commands reach the gateway's control socket, not a route, and on a local installation they fail with the existing "GitHub lookup unavailable" answer, because there is no provider. Admitting a GitHub id by number still works and admits someone who cannot sign in. A clearer refusal belongs with slice 4, which gives root's CLI its local commands.
- **`site.json` lists are not checked against the source.** A local site may still name GitHub subjects in `identities.admission`, `administrators` and `account_names`, and switch on `runtime_admission`. They are inert there. Refusing them would be a second rule about the same key for no protection.
- **Switching sources is documented as unsupported, not refused.** The alternative was to pin the source in the installed immutable record, as the storage mode is. A site that has signed nobody in may reasonably be re-declared, and the move of a person between sources is `oidc-sign-in`'s decision. After a switch from `github` to `local`, GitHub sessions already in the store keep working until they expire or are ended, and such a session can still hand itself to another device through the device link. An installation that was local from the start has no such session.
- **The address rule follows the browser, not Go's parser.** `net.ParseIP` alone would let `https://127.1` through, which a browser opens as `127.0.0.1`. The rule is written twice, in `internal/host` and `internal/gateway`, as the other origin rules are, with the same table of cases on both sides.
- **A local site's origin host is written in ASCII.** A browser maps a host written otherwise through IDNA before it decides whether it is an address, and fullwidth digits arrive at one. The rule does not repeat IDNA; it refuses such a host, and an internationalized name is declared in its `xn--` form. Nothing that worked is refused: the gateway compares the request's host with the declared origin byte for byte, and browsers send the ASCII form.
- **A GitHub site file that is wrong twice may name its errors in another order.** The three `gateway.oauth_` keys are optional to the parser that reads the file and required by the validation that follows it, so a site that lacks one and has a second defect now reports the other defect first. Which sites are accepted, and the path and rule for a site whose only defect is the missing key, are unchanged.
- **`localhost` and single-label hosts are allowed for `local`.** WebAuthn accepts them, and a development host uses them.
- **The token sink is still required at gateway start in both modes,** although no local sign-in delivers a token. Leaving it unset would have put a nil behind code paths that only the type system keeps apart.
- **The runtime verification contract is unchanged.** `site.go` is in its pinned source, so the reviewed source digest was refreshed; the change is to the gateway declaration and its validation, not to release verification.

### Review (slice 3)

The change decides which sign-in the gateway runs and what it starts with, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`.

- **The finder's one finding was confirmed and fixed.** The address rule judged the host as Go parsed it, so an address written with fullwidth digits or an ideographic full stop, which a browser reads as `192.0.2.1`, passed `host check` for `local`. Both validators now refuse a host written outside ASCII (the decision above), with the cases in both tables and in the schema drift test. The assessment rates the failure rare, which by its rules would not earn a fix; it was kept because it makes the rule the ADR states hold as written, at six lines a side.
- **The verifier was asked about the boundary and found no way through it.** On a local installation the only calls on the absent provider are in the sign-in's start and callback, which are not registered; every other use is a checked type assertion whose callers handle the miss; no route and no operation on root's control socket starts or completes a GitHub sign-in; a session is written only by the unregistered callback and by a device link from a session that is already live. For a GitHub installation `gateway.json`, the protected references, the routes and what the gateway accepts at start are unchanged, and the site sign-in route is new.
- **It found the changed order of errors** for a site file that is wrong twice (the decision above). Left as it is: restoring the order would need the tokenizing parser to know the source before the gateway object ends.
- **Its two other observations are the decisions above** on sessions after a switch and on root's admission by number.
- Nothing was filed as a follow-up issue: neither finding has an observed occurrence or needs a design of its own.
- **Not run:** the web unit checks. The worktree has no web dependencies installed, and the only change under `web/` is the regenerated contract file (a fingerprint and one unused type), which `scripts/check-generated.sh` covers.
