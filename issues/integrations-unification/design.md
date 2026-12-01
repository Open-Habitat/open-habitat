# One standard way to build an integration

## Lyhyesti

Integraatioita on nyt kolmetoista (IPRally mukaan lukien), ja ne on rakennettu
viidellä eri tavalla. Pohja on kuitenkin jo yhteinen ja hyvä: tunnisteet ovat
aina vain työkalun omassa tiedostossa ihmisen kotihakemistossa, Habitat ei pidä
omaa listaa yhteyksistä, ja agentti saa ohjeensa yhdestä taidosta. Näitä ei
tarvitse muuttaa. Erot ovat kerroksissa niiden päällä:

- **Tila näytetään neljällä eri sanastolla.** Sähköposti- ja pilviyhteyksillä on
  palvelukohtainen tila, Gitealla ja GitLabilla omansa, GitLabin tunnisteella
  vanhenemispäivä ja IPRallyn työ tuo MCP-yhteyksille neljännen
  (`sign_in`). Ihminen ei näe yhdestä paikasta, milloin kirjautuminen päättyy.
- **Sama teko kysyy luvan yhdessä paikassa ja toisessa ei.** Microsoft-tilillä
  sähköpostin lähetys ja poisto kysyvät ihmiseltä. Gmaililla, IMAP-postilla,
  Jiralla ja Trellolla sama teko menee läpi kysymättä.
- **Kortteja on neljä erilaista** (tili, Apple, Gitea, GitLab), ja jokainen uusi
  palvelu lisää omia poikkeuksiaan yhteiseen 3 400 rivin komponenttiin.
- **Uusi palvelu koskee liian montaa tiedostoa.** IPRallyn oma kuvaus on 74
  riviä, mutta sen lisääminen muutti 44 tiedostoa, koska palvelun nimi on
  kirjoitettu käsin sopimukseen, järjestyslistoihin, taitoon ja käyttöliittymän
  teksteihin.

Ehdotan, että integraatio kuvataan jatkossa yhdellä kuvauksella, jossa on kaksi
valintaa: **miten kirjaudutaan** (neljä tapaa) ja **miten agentti pääsee
tietoon** (neljä tapaa). Kaikki muu on yhteistä: yksi elinkaari, yksi
tilasanasto, yksi kortti ja ikkunaperhe, yksi ohjepohja agentille ja yksi sääntö
siitä, mikä kysyy luvan. Tavallisin uusi integraatio on "etä-MCP ja OAuth", ja
sen pitäisi olla yksi kuvaus, yksi tekstitiedosto ja yksi testi.

Airtable olisi tässä mallissa pieni: lukutaso on yksi kuvaus IPRallyn polulla.
Kirjoitustaso ei ole samalla vaivalla tehtävissä, jos poistojen pitää kysyä
lupa, koska suora MCP-yhteys ei pysty kysymään. Se on yksi alla olevista
päätöksistä.

Seuraavaksi: prototyyppikierros yhteisestä kortista, yhdistämisikkunasta,
vanhentuneen kirjautumisen tiloista ja listasta, ja sen rinnalla kaksi
ensimmäistä siirtoaskelta, jotka eivät muuta mitään näkyvää. Päätökset ovat
lopussa, jokaisella suositus.

## Status and scope

Design proposal from reading the code at `b684a4025` and the IPRally work in
progress (one commit ahead of main, `feat: connect IPRally patent search
through native Pi MCP OAuth`). No product code changed. Nothing here moves an
authority between gateway, daemon and broker; two of the decisions at the end
would, and are marked.

"Integration" below means what a person connects in Settings › Integrations so
that their agent can reach data elsewhere. Model-provider keys, the speech key,
the site web-search key and the GitHub sign-in are not integrations in this
sense, even where they draw a card on the same page: they have other owners
and other rules (`internal/AGENTS.md`).

## 1. Inventory

Thirteen providers, read from `internal/daemon/integrations/` and
`web/src/components/`. IPRally is as its in-progress commit has it.

### Sign-in and credentials

| Integration | Sign-in | Who redeems the code | Credential lives in | Refreshed by | Operator app needed |
| --- | --- | --- | --- | --- | --- |
| Microsoft 365 | Device code | The daemon, into MSAL's cache | `~/.config/ms-365-mcp-server/open-habitat/…`, and rclone's config for synced libraries | The MCP child and rclone, each its own | Yes: one Entra app per level, per organisation or shared |
| Google | Pasted redirect (`http://localhost`) | The daemon | gog's file keyring and rclone's config (one consent, two stores) | gog and rclone, each its own | Yes |
| Dropbox | Pasted redirect (fixed port) | The daemon | rclone's config | rclone | Yes: Full and App folder apps |
| Atlassian (Jira, Confluence) | Pasted redirect (Pi's callback) | Pi | `~/.pi/agent/mcp-auth.json` | Pi, at next use | No |
| Trello | Same | Pi | Same | Pi | No |
| IPRally | Same | Pi | Same | Pi | No |
| IMAP/SMTP mail | Form with app password | Nobody: the password is the credential | himalaya's per-account TOML | Never expires; replaced by hand | No |
| CalDAV, CardDAV | Form with app password | Nobody | A curl config per account | Same | No |
| Apple (iCloud) | One form, one app-specific password | Nobody | The three stores above; Apple is a view over them | Same | No |
| Gitea | Form with personal access token | Nobody | tea's config | Never | No |
| GitLab | Form with personal access token | Nobody | glab's config | Never; the token has an end date | No |

### How the agent reaches it, and what limits it

| Integration | Agent reaches it through | Levels | Level is enforced by | Calls that ask the person first |
| --- | --- | --- | --- | --- |
| Microsoft 365 | Our relay: up to six MCP areas per connection (`ms-mail` …), one native child per person | Full, no sending, drafts, read | The provider (which app signed in) | 25 named calls: send, delete, share. Refused outside a browser conversation |
| Google | `gog` CLI; Drive files synced under `~/cloud/` | Full, read | The provider (scopes) | None |
| Dropbox | Synced files under `~/cloud/` | Full, app folder, read | The provider (app and scopes) | None |
| Atlassian | Pi's remote MCP entry, direct | Read, full | Nobody: Pi may accept wider scopes than asked | None |
| Trello | Same, up to nine connections | Read, full | Nobody, as above | None |
| IPRally | Same, one connection | None (search only) | — | None |
| IMAP/SMTP | `himalaya` CLI | None | — | None |
| CalDAV, CardDAV | `curl` with a config file | None | — | None |
| Gitea, GitLab | `git` through a credential helper, `tea` / `glab` | None; the token's scopes decide | The provider (token scopes) | None |

### Status, Settings card, agent text, tests

| Integration | Status the page shows | Does opening the page call the provider | Expiry shown | Card | Agent text | Go tests |
| --- | --- | --- | --- | --- | --- | --- |
| Microsoft 365 | Per service: 10 states and 13 failure reasons | Yes, and it may refresh the token | No | `AccountCard` with organisation, level, grant list | Section in the personal-data skill | about 100 |
| Google | Same vocabulary | Yes, four probes | No (a test-mode app's weekly expiry shows only after it happens) | `AccountCard` plus `GoogleConnectHelp` | Same skill | 18 |
| Dropbox | Same | Yes | No | `AccountCard` | Same skill | 10 |
| Atlassian, Trello | Same vocabulary, read from Pi's file | No; never refreshes | With IPRally's work: `sign_in.expires_at`, `renews` | `AccountCard`, keyed by MCP server name | Same skill | 15 |
| IPRally | Same | No | Yes | Same, plus own text file | Same skill | new file |
| IMAP, CalDAV, CardDAV | Same vocabulary | Yes | Not applicable | `AccountCard` with a password form | Same skill | 6 |
| Apple | Composed from the three above | Yes | Not applicable | `AppleCard` | Via the three | 2 |
| Gitea | Own: `api` (9 values) and `git` (5 values) | No; only an explicit Check | No | `GiteaCard` | Agent CLI skill, static | in `nativegitea` |
| GitLab | Own, plus a token view | Token description only | Yes: "expires in N days" | `GitLabCard` | Agent CLI skill, static | in `nativegitlab` |

### What is already one way, and stays

- Credentials only in the tool's own store in the home; the host keeps no
  copy, no list of connections and no record of the chosen level. Whether a
  connection exists and what it may do is read from the tool's files and the
  provider's grant (`catalog_linux.go`, `grant_linux.go`).
- One generated skill, written by the daemon from what the tools hold.
- One sign-in relay with attempts, leases per browser session and fixed
  failure codes (`relay_linux.go`); no gateway callback, no per-person TCP
  listener.
- One set of routes and one agent CLI surface for the catalog providers
  (`integration list`, `integration-account`, `integration-login`).

### Differences that have no good reason

1. **Four status vocabularies.** Service `state` + `failure`; Gitea `api` +
   `git`; GitLab's token view; and now `sign_in`. The first mixes two
   questions in one field: "does the sign-in still work" (`login_expired`,
   `credentials_rejected`) and "are the files in step" (`syncing`,
   `sync_failed`, `quota_full`). A connection's sign-in state is repeated on
   each of its services, and the card derives "needs sign-in" by scanning
   them (`needsSignIn` in `web/src/app/integrations.ts`).
2. **Expiry is known in three places and shown in one and a half.** GitLab
   shows days left. Pi MCP connections will show an end time. Google,
   Microsoft and Dropbox show nothing until a probe fails.
3. **Opening the page costs differently.** Password, Google, Microsoft and
   Dropbox connections are probed over the network on every list read, and
   Microsoft's probe can rotate a token. Pi MCP and code-host connections are
   read from files. Neither choice is written down as the rule.
4. **The same act is guarded for one provider only.** Sending mail asks at
   Microsoft and does not at Gmail or IMAP; deleting asks at Microsoft and
   not in Jira, Trello, CalDAV or a synced folder. The skill's prose is the
   only guard elsewhere.
5. **A level means three things.** For Microsoft, Google and Dropbox it is a
   boundary the provider enforces. For Atlassian and Trello it is what the
   sign-in asked for, and the skill has to warn that the tools may do more.
   The pill on the card looks the same.
6. **Connection identity is overloaded.** The contract's `address` is an
   email address, or `open_habitat_trello_2`, and its pattern is edited for
   every new MCP provider. Microsoft adds `tenant_id` beside it; code hosts
   use `gitea_<hash>` in another list.
7. **Disconnect revokes or does not, by accident of history.** Removing one
   connection never revokes. A level change revokes at Dropbox (after) and
   Google (before). Removing the whole person revokes Google, Dropbox and
   GitLab. The remove dialog says "not revoked" for all.
8. **Four card components and per-provider branches in the shared one**
   (`account.provider === "google"`, Microsoft's files-only note, Apple's
   placement after Microsoft in the Go list handler).
9. **Provider names are hard-coded in many layers.** Contract enums for
   provider, service and missing tool; the `address` pattern; `providerOrder`
   and `Production()`; `piMCPOf` and `validCatalogAddress` switches; the
   skill's list of kinds and its description sentence; UI copy maps, icons
   and settings index. IPRally: 74 lines of provider, 44 files changed.
10. **Code hosts are described to agents elsewhere.** The personal-data skill
    lists Jira and Trello but not the person's Gitea or GitLab; those are in
    the static agent CLI skill, which cannot say which servers are connected.
11. **Agent text has no common shape.** Only IPRally's says what to do when
    the sign-in has expired. Only Microsoft's says what asks first. Only
    some say what access the connection has.
12. **Feature gating differs.** IPRally is behind an experimental switch;
    Atlassian and Trello were and are not; code hosts appear only where the
    tool is installed.

## 2. The unified model

### An integration is two choices and a description

Today's five styles come from two independent choices. Making them explicit
gives the "kinds" without forcing Google, which uses two of them, into one box.

**How the person signs in** (four methods, all existing):

| Method | Used by | Note |
| --- | --- | --- |
| `oauth_paste` | Google, Dropbox, Atlassian, Trello, IPRally, Airtable | The provider's page ends on a loopback address the person pastes back |
| `oauth_device` | Microsoft | A code typed at the provider; nothing comes back through us |
| `secret_form` | IMAP, CalDAV, CardDAV, Apple, Gitea, GitLab | App password or personal token typed into a form |
| (composed) | Apple | One form that writes several `secret_form` connections |

**How the agent reaches each service** (four reaches):

| Reach | What it is | Used by | Can a call be refused or asked about |
| --- | --- | --- | --- |
| `mcp_direct` | A remote MCP entry in Pi's own configuration; Pi holds the token | Atlassian, Trello, IPRally | No. Pi talks to the provider itself |
| `mcp_relay` | Our stdio relay to the person's daemon, which owns the upstream and filters by area | Microsoft | Yes: listing and calling pass the daemon |
| `cli` | A pinned CLI with its own store | Google (gog), mail (himalaya), DAV (curl), code hosts (git, tea, glab) | No. It is the person's shell |
| `files` | A directory under `~/cloud/` kept by a supervised sync client | Dropbox, Google Drive, earlier Microsoft libraries | No |

The common new integration is `oauth_paste` + `mcp_direct`: "remote MCP with
per-person OAuth". IPRally's work has made that path general (per-provider
authorization endpoint, optional levels, stored expiry). This design builds
on it and does not change it.

### One catalog entry shape

An entry is data plus the few functions its tool needs. For the remote-MCP
kind it is data only:

```text
id, order, experimental switch
sign_in:      method, and for oauth: endpoint to relay, scopes per level
connections:  max, native name pattern
levels:       id, what it requests, enforced_by: provider | request_only
services:     id, reach, access rule from the grant
guarded:      the calls that ask first (mcp_relay only)
skill:        kinds, the phrase for the skill's description, body sections
needs:        tools, operator application
```

Three consequences:

- **The contract stops enumerating providers.** `provider`, `service` and the
  connection id become bounded strings; the list reply carries each
  provider's method, levels, services and reaches. The UI keeps only copy
  (names, sentences, help) per provider, in one text file each.
- **Every connection has an opaque `id`** (`google:<address>`,
  `microsoft:<address>~<tenant>`, `trello:2`, `gitea:<hash>`) and a separate
  display `label`. The browser sends the id back and never composes one.
  `address` and `tenant_id` remain as display facts.
- **Order, skill kinds and validation come from the entries**, not from
  switches beside them.

### One lifecycle

Every connection goes through the same five moves, whatever its kind:

| Move | What happens | Same for all | Varies by entry |
| --- | --- | --- | --- |
| Connect | Warning, level (if any), sign-in step, optional follow-up, done | Dialog frame, attempt lease, failure codes | The sign-in step's body; follow-up (folder choice) |
| Change level | Same dialog from the level step, for an existing connection | One "Change access" action | Whether the old grant is ended before or after |
| Renew | Same dialog from the sign-in step, level kept | One action, one label per method ("Sign in again", "Replace password", "Replace token") | Whether the tool can renew silently first |
| Expired | The card shows it; agents are told to stop and point to Settings | Status vocabulary and skill sentence | How it is detected |
| Disconnect | Stop what runs, remove the native entry and credential, rewrite the skill | Dialog, what the reply says was kept | Synced folders (keep or Trash); provider-side instructions |

Disconnect gets one honest rule: **removing a connection ends it at the
provider where the provider has a call for that and the daemon holds the
person's own token to make it; otherwise the dialog says where the person
removes it themselves.** Today's code already has the revocation calls for
Google, Dropbox and GitLab and uses them only on whole-person removal.
A failed revocation does not block the local removal; the reply says which
happened.

### One status vocabulary

Two questions, answered separately.

**The connection's sign-in** (one value per connection):

| Value | Meaning | Card |
| --- | --- | --- |
| `ok` | Usable now | Quiet, with "until <time>" when an end is known |
| `renews` | Stored access has ended and the tool holds what renews it at next use | Quiet: "Renews when used", with "Renew now" |
| `expiring` | A known end is near and nothing renews it (a token with an end date) | Warning with days left and the renew action |
| `sign_in_required` | Expired without renewal, rejected, or revoked | Primary "Sign in again" |
| `blocked` | Not the person's to fix: operator application missing or changed, organisation no longer served, administrator consent needed | Explanation, no sign-in button |
| `unknown` | Could not be read | Neutral, with Check |

With `expires_at` whenever the tool's own files say it, `reason` for the two
attention states (today's `failure` codes that are about sign-in), and
`observed`: `stored` or `live`.

**Each service's reach** (one value per service): `ok`, `unreachable`,
`not_granted`, `unknown`. A `files` service adds a `sync` object with
today's sync states, progress and reasons, unchanged.

Gitea's `api` and GitLab's token view map onto the first table; `git`
(helper registered, shadowed, foreign) is a service reach reason. Today's
`state` enum splits cleanly: `credentials_rejected` and `login_expired` move
up to the connection; the sync values move into `sync`.

**One rule for reading status:** listing reads the tools' files and never
calls a provider or rotates a credential. A live check is a separate,
per-connection request, which the page starts itself after the list is drawn
for kinds whose check is safe, and which the Check button always starts. A
kind without a safe check (Pi MCP: checking would start Pi and may rotate a
refresh token) stays at `stored` and says so. This makes the page fast with
many connections and removes token rotation from page loads.

### One credential rule

Unchanged, and now stated once for all kinds: **the credential is written by
the tool or, where the tool cannot take a browser sign-in, by the daemon
straight into the tool's own store; one owner refreshes it; nothing else
holds a copy.** New entries may use: the tool's own sign-in (Pi MCP),
a daemon-completed PKCE exchange into the tool's store (Google, Dropbox), or a
typed secret written into the tool's config. A confidential client secret per
installation, a gateway-held token or a refresh broker is not available to an
entry; it is a separate architecture decision.

### One guarded-call policy

The rule for **what** asks the person first, for every integration:

1. something that reaches another person at once in the person's name
   (send, reply, forward, post, invite, cancel a meeting);
2. a deletion;
3. sharing or changing who can see something.

An ordinary edit does not ask. That matches the existing Microsoft set and
the decision recorded for Airtable (no question for a single-record change).

The rule for **where it can be enforced** is what today's differences come
from, and the policy states it plainly instead of hiding it:

- Only `mcp_relay` can ask and can refuse a call from a worker, because only
  there does the call pass the daemon. The question is a mistake guard, not a
  boundary.
- With `mcp_direct`, `cli` and `files` nothing can ask. The boundary is the
  level, when the provider enforces it, and the agent text says what it must
  leave to the person.
- So an integration whose write level includes guarded acts either uses
  `mcp_relay`, or offers that level with the dialog saying "the agent can
  also delete and send; nothing asks first". The level pill carries the
  difference: provider-enforced levels look as today; a `request_only` level
  says so.

This leaves Gmail and IMAP sending without a question, as now, because `gog`
and `himalaya` are CLIs. Closing that gap means moving those services to an
MCP reach, which is a product decision of its own (decision 3).

The guarded set and its hook become entry data when a second `mcp_relay`
integration exists; until then `msmcp.Guarded` stays where it is.

### One agent-instruction template

One skill stays. Each connection's section has the same parts in the same
order, and the daemon writes the common ones so they cannot be forgotten:

1. **What and whose**: provider, label, which account or organisation.
2. **How to reach it**: the namespace, command line or directory, from the
   entry's reach.
3. **What it may do**: the observed level, and for a `request_only` level the
   sentence that it is not a ceiling. Generated.
4. **What asks first, what is the person's call**: generated from the guarded
   set for `mcp_relay`; for the other reaches the fixed sentence that nothing
   asks and what to leave to the person.
5. **When it stops working**: stop, tell the person, renew in Settings ›
   Integrations, never start a sign-in or go around it. Generated; today only
   IPRally has it.
6. **Using it well**: the entry's own craft text (IPRally's search advice,
   Microsoft's "pick the area first", the DAV request recipes).

The skill's description sentence and its list of data kinds are assembled
from the entries' phrases. Code-host connections get sections too, so the
skill names the servers the person actually connected; the agent CLI skill
keeps the commands.

### One Settings card and dialog family

**Card** (replaces `AccountCard`, `AppleCard`, `GiteaCard`, `GitLabCard`):

```text
[mark] Provider name            [level pill]   [primary action when needed] [⋯]
       label · organisation
       sign-in line: ok until … / renews when used / expires in N days / sign in again
  service row   what the agent gets            reach or sync status
  service row   …
  ▸ details: granted permissions, technical names, where to manage it at the provider
```

The menu holds Check, Change access, Renew and Disconnect. An entry may add
one extra row or action where its tool needs it (Git helper repair, Stop
first sync, a not-yet-connected Apple service). It may not add its own card.

**Dialogs**: one frame, three entry points (connect, change access, renew)
that start at different steps of the same sequence: warning and level →
organisation (Microsoft) → sign-in step (paste, device code or form) →
follow-up (folders) → result. One failure step with the fixed reasons. One
disconnect dialog.

**List**: connected first, then what can be added. With thirteen and more
providers the "add" part needs grouping or search; that is a prototype
question.

### What each integration becomes

| Integration | Sign-in | Reach | What changes | What stays special, and why |
| --- | --- | --- | --- | --- |
| Atlassian, Trello, IPRally | `oauth_paste` | `mcp_direct` | Become data entries of one kind; levels marked `request_only` | Nothing |
| Airtable | `oauth_paste` | `mcp_direct` | New data entry | Base list detail, later |
| Microsoft 365 | `oauth_device` | `mcp_relay` (+ `files` for earlier libraries) | Card, status and skill parts from the shared frame | Organisations and one application per level; the one-child slot; identity pinning; name migration. All are Microsoft's tenancy and consent model |
| Google | `oauth_paste` | `cli` + `files` | Same | One consent feeding two stores; ending the old grant before a level change, because Google ends all tokens at once; the operator's API-enable help |
| Dropbox | `oauth_paste` | `files` | Same | App folder as a separate application and directory |
| IMAP, CalDAV, CardDAV | `secret_form` | `cli` | Same | DAV discovery and the dial-time host rule |
| Apple | composed | via the three | A grouped card in the shared frame | It is a composition, not a tool: one password, three connections |
| Gitea, GitLab | `secret_form` | `cli` (git helper) | Card, status vocabulary and skill section shared; their routes may stay | Repository lists feeding clone; the helper's repair; a token is never refreshed |
| File sync | — | `files` | Sync state moves under the service | The supervisor, first pass, quota and safeguards: a subsystem, not a kind of sign-in |

## 3. UI surfaces to prototype

One round, synthetic accounts, Finnish and English, light and dark, desktop
and phone, using production components where they exist.

1. **The unified card.** One frame drawn for six connections that differ as
   much as possible: Microsoft (organisation, four levels, six services),
   Google (files syncing), IPRally (one service, no level), Trello (second
   connection, `request_only` level), Apple (grouped), GitLab (token with an
   end date, Git helper row).
   Open: does the sign-in line sit in the header or as the first row; how a
   `request_only` level differs from an enforced one without a paragraph of
   text; whether actions are buttons or a menu on phone; how much of the
   grant list is behind "details".
2. **Connect and change-access dialog.** The same frame with each sign-in
   step: paste, device code, form; with and without a level choice.
   Open: whether the level choice and the agent warning are one step or two;
   how a write level whose deletions nothing asks about is worded; whether
   "change access" for an existing connection needs the warning again.
3. **Expired and renew.** Every sign-in value on the card: ok with an end
   time, renews when used, expiring in N days, sign-in required (expired,
   rejected, revoked), blocked (operator or organisation), unknown.
   And the same seen from a conversation: what the agent's reply looks like
   when a call fails for an expired sign-in, with a link to the card.
   Open: whether an expiring or expired connection shows anywhere outside
   Settings (the settings rail, a notice); how far ahead "expiring" starts.
4. **The list.** Three connected and twelve available; nothing connected
   (first visit); inside onboarding (compact).
   Open: grouping of the available ones (by what the data is, or
   alphabetical with search); whether experimental providers are marked in
   place or live only behind their switch; where site-level cards (web
   search) go so that they do not read as a person's connection.
5. **Disconnect.** What is removed here, what remains at the provider, with
   the three variants: ended at the provider, could not be ended, cannot be
   ended from here (with where to do it); synced folders kept or moved to
   Trash.

Not in this round: the folder choice and sync progress (unchanged), the
permission question (unchanged), operator setup pages.

## 4. Migration plan

Small steps, each shippable alone. Value first, and nothing visible changes
before the prototype is chosen.

| # | Step | Value | Risk | Needs |
| --- | --- | --- | --- | --- |
| 0 | IPRally lands as it is | The first provider on the general remote-MCP path | Its own | In progress; this plan starts from its result |
| 1 | Prototype round (section 3) | Fixes the card, dialog and status wording before any contract change | None | — |
| 2 | Remote-MCP providers as data: Atlassian, Trello and IPRally become entries of one type; `providerOrder`, `Production()`, `piMCPOf`, `validCatalogAddress` and the skill's kinds are derived from the entries | The next remote-MCP provider is one entry | Low: behaviour identical, existing tests cover it | Step 0 |
| 3 | Agent-instruction template: generated common parts (access, what asks, when it stops), entry-declared kinds and description phrase; code-host sections | Every agent knows what to do at an expired sign-in and what its access is | Low; the text is read by agents, so the maintainer reads it before it ships | Step 2 |
| 4 | Contract: connection `id` and `label`; connection-level `sign_in` for every kind (generalising IPRally's field); service `reach` and `sync`; provider and service ids as bounded strings with the provider's description in the list reply | One status vocabulary; the schema no longer changes per provider | Medium: contract and every card consumer change together; independent review | Steps 1, 2 |
| 5 | The shared card and dialog frame in `web/`: `AccountCard` first, then Apple, Gitea and GitLab onto it; per-provider copy into one text file each | One card; smaller shared component | Medium: wide UI surface, many specs | Steps 1, 4 |
| 6 | Status reads: list from files only, live check as its own request | Fast page; no token rotation on page load | Medium: touches Microsoft's and Google's check paths | Step 4, decision 2 |
| 7 | Disconnect ends the grant where it can | The dialog tells the truth per provider | Low to medium: uses the existing revocation calls | Decision 5 |
| 8 | Airtable, read level | A new integration built in the standard way | Low | Steps 2–5 |
| 9 | Remote upstream for `mcp_relay` (guarded calls for a remote MCP) | Write levels that ask before deleting, for Airtable and later Atlassian and Trello | High: new transport, single refresh owner to prove | Decision 4; its own design |

Steps 2 and 3 can start beside the prototype round. Steps 4 and 5 wait for
it.

### Airtable on this model

- **Entry**: `oauth_paste` + `mcp_direct`, endpoint `https://mcp.airtable.com/mcp`,
  Airtable's authorization endpoint, several connections with opaque names,
  one service (records and structure, read), the four read scopes from the
  Airtable design, no operator application.
- **Level**: read only in the first version. Which bases it reaches is chosen
  on Airtable's consent page; the card's details link there.
- **Guarded calls**: none, because nothing is written.
- **Agent text**: the template's generated parts plus Airtable's craft text
  from its design (discover bases, use ids, follow pagination, reads use the
  API allowance).
- **Card and dialogs**: the shared ones; no Airtable-specific surface in the
  first version. The base list from the Airtable prototype round is a later
  "details" addition.
- **Record writes**: a second level. Under the guarded-call rule its deletions
  should ask, which `mcp_direct` cannot do. So writes arrive either with step
  9, or earlier as a `request_only` level that says nothing asks (decision 4).
  Either way it is not "the same effort" as reading.

Most of the Airtable design's adapter, area split and per-write question
belong to step 9 and are not needed for the read level.

## 5. Decisions for Jari

1. **Hyväksytäänkö malli: kirjautumistapa × pääsytapa, yksi kuvaus per
   integraatio?**
   Suositus: kyllä. Vaihtoehto on nimetä viisi kiinteää "lajia", jolloin
   Google (komentorivi ja synkronoidut tiedostot) ja Microsoft (välitys ja
   vanhat synkronoidut kirjastot) eivät mahdu yhteen lajiin.

2. **Saako Integraatiot-sivun avaaminen enää kutsua palveluntarjoajaa?**
   Suositus: ei. Lista luetaan tiedostoista, ja elävä tarkistus on oma,
   yhteyskohtainen pyyntönsä, jonka sivu käynnistää itse piirrettyään listan.
   Hinta: tila on sekunnin pari "tallennettu" ennen kuin se on "tarkistettu".
   Vaihtoehto: nykyinen sekakäytäntö, jossa osa yhteyksistä tarkistetaan aina
   ja osa ei koskaan.

3. **Pitääkö Gmailin ja IMAP-postin lähetyksen kysyä lupa kuten Microsoftin?**
   Suositus: ei nyt. Kirjataan sääntö (lähetys, poisto ja jakaminen kysyvät
   siellä, missä kutsu kulkee daemonin kautta) ja sanotaan muualla ohjeessa ja
   ikkunassa suoraan, ettei mikään kysy. Vaihtoehto on siirtää Google ja IMAP
   MCP-välityksen taakse; se on iso työ ja muuttaisi sen, miten agentti näitä
   käyttää. Otetaan esiin, jos pilotissa sattuu vahinko.

4. **Kirjoittava taso suoralla MCP-yhteydellä (Airtable, ja jo nyt Atlassian
   ja Trello): rakennetaanko etävälitys vai sanotaanko rehellisesti, ettei
   mikään kysy?**
   Suositus: Airtable aloittaa vain lukien. Atlassianin ja Trellon Täysi-taso
   merkitään "pyydetty, ei rajattu" -tasoksi, ja ikkuna sanoo, että agentti
   voi myös poistaa eikä Habitat kysy. Etävälitys (askel 9) suunnitellaan
   vasta, kun kirjoittava Airtable tai Jira on jollekin oikeasti tarpeen. Se
   on uusi kuljetus, ja sen pitää todistaa, että tunnisteen uusii vain yksi
   omistaja.

5. **Päätetäänkö yhteys palveluntarjoajalla, kun se poistetaan Habitatista?**
   Suositus: kyllä aina, kun palvelussa on siihen kutsu ja daemon voi tehdä sen
   ihmisen omalla tunnisteella (Google, Dropbox ja GitLab jo osaavat; IPRally
   ja Atlassian selvitetään). Muuten ikkuna kertoo, mistä ihminen poistaa sen
   itse. Vaihtoehto: nykyinen, jossa yksittäinen poisto ei koskaan päätä
   yhteyttä mutta koko käyttäjän poisto päättää.

6. **Yksi taito kaikille yhteyksille, myös koodipalveluille?**
   Suositus: kyllä, ja nimi `personal-data` pysyy toistaiseksi. Taito kertoo
   myös liitetyt Gitea- ja GitLab-palvelimet. Nimi ei enää kuvaa sisältöä
   (patentit, Jira), mutta agentti valitsee taidon kuvauslauseesta, ei
   nimestä. Vaihtoehto: nimetään uudelleen samalla, kun pohja tehdään.

7. **Koodipalvelut samaan korttiin ja tilasanastoon?**
   Suositus: kyllä kortin, tilan ja taidon osalta. Niiden omat reitit ja
   repolistat saavat jäädä, koska ne palvelevat myös kloonausta.

8. **Paluu sovelluksen julkisen osoitteen kautta liittämisen sijaan** (IPRallyn
   suunnitelman ehdotus; koskisi kaikkia etä-MCP-yhteyksiä).
   Tämä on valtuusmuutos: yhdyskäytävä alkaisi kuljettaa kolmannen osapuolen
   valtuutuskoodeja. Suositus: yksi päätös kaikille, ja vasta kun IPRallyn
   pilotti näyttää, onko liittäminen oikea este. Prototyyppikierros piirtää
   liittämisvaiheen niin hyväksi kuin se voi olla.

9. **Kokeelliset integraatiot**: ovatko uudet integraatiot aina ensin
   kokeellisen kytkimen takana?
   Suositus: kyllä, kunnes joku on kirjautunut oikealla tilillä, ja kytkin on
   kuvauksen kenttä eikä erillistä koodia.
