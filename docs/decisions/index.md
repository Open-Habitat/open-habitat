# Decisions

An architecture decision record says what was decided and why while the
decision still waits for its code or for Jari's later review. Once the code
carries it, the record goes to git history (`scripts/from-history.sh
docs/decisions/adr-NNNN-*`) and the rules the code cannot show move into the
nearest `AGENTS.md`. Numbers keep counting up across removed records, so
`ADR 0019` in a comment always names one record. Multiplayer comments
that cite ADR 0038 refer to the original design in git history:

```sh
scripts/from-history.sh docs/decisions/adr-0038-multiplayer-conversations.md
```

For current behavior, read the guest and membership routes in
`internal/daemon/` and the conversation schemas in `contracts/v1/`. Open
questions and implementation work belong in issues.

| Record | Decision |
|---|---|
| [ADR 0024](adr-0024-clone-jobs.md) | Accepted 2026-10-17: a clone is a job of the user's daemon that outlives the request; an interrupted clone is recognised from the filesystem and only removed or restarted explicitly; replaces ADR 0005's completion rules |
| [ADR 0025](adr-0025-worktree-as-a-place.md) | Accepted 2026-10-18: a worktree is a plain Git place holding ordinary browser conversations; agents settle it, the browser shows Git's state, and the daemon lists and removes worktrees with the Trash's safety rules; amends ADR 0010, extends ADR 0019 |
| [ADR 0026](adr-0026-integrations-catalog.md) | Accepted 2026-10-18: integrations are a product catalog of native tools run by the person's daemon; Google, Microsoft, IMAP/SMTP with CalDAV/CardDAV, and Dropbox accounts, several per provider; one daemon-maintained personal-data skill in `~/.agents/skills/`, MCP in `~/.pi/agent/mcp.json`; device-code, pasted-redirect or app-password logins; continuous sync as the person under `~/cloud/<service>/<account>/`, with the broker starting syncing users' daemons at boot; the operator registers the OAuth applications |
| [ADR 0027](adr-0027-agent-cli-route.md) | Accepted 2026-10-21: a separate own-UID daemon listener shares personal operations without gateway or broker authority; native quota reads, explicit launch context, and an agent CLI in the same binary |
| [ADR 0029](adr-0029-installation-baseline.md) | Accepted 2026-10-22: Ubuntu 24.04 amd64/systemd, separate ext4 quota-enforced `/home`, fully pinned releases, one `open-habitat host` operator with read-only check/plan and fix-forward upgrades; target selection amended by 0053 |
| [ADR 0030](adr-0030-site-onboarding-authority.md) | Accepted 2026-10-24: onboarding configuration is gateway administration state reaching daemons only in gateway-built requests; the broker owns two admission sources (`site.json` and runtime `admit`/`withdraw` behind `runtime_admission`); the gateway holds the site AI key and seeds it once at account creation; defaults are imported once by the person's daemon after a gateway access check; the admin sees a sign-in receipt |
| [ADR 0031](adr-0031-native-gitea-connections.md) | Core architecture accepted by Jari 2026-10-24: tea owns per-user Gitea PAT connections; a bounded native-format/API/Git adapter shares that one credential with HTTPS Git; detailed network/CA policy remains proposed and implementation is not yet authorized |
| [ADR 0032](adr-0032-agent-html-views.md) | Accepted 2026-10-25: agents offer HTML views that the person opens in a right-hand panel or an own tab (two buttons on every card); the gateway serves them on an isolated per-view origin through a one-time handoff, from frozen exports the owner's daemon reads; owner only, sharing and public links deferred, live dev servers never shared; amended 2026-11-28: a view may frame its own non-entry pages by URL; amended 2026-12-25: also `data:` and `blob:` documents, and a refused frame leaves the view in place |
| [ADR 0036](adr-0036-conversation-search-index.md) | Accepted 2026-11-15: conversation search is a derived, rebuildable SQLite FTS5 index of the person's and the agent's message text in the person's daemon (`modernc.org/sqlite`, pure Go); names are matched in the browser from the snapshot; one read-only `GET /api/v1/search` |
| [ADR 0040](adr-0040-secrets-companion.md) | Accepted 2026-12-01: each person's isolated credentials live with a companion system account `<person>-secrets` the broker creates and records with the binding; only the gateway reaches its control socket, nothing returns a secret, a companion failure never touches the person's login; amends ADR 0026 for moved connections |
| [ADR 0041](adr-0041-local-sign-in.md) | Accepted 2026-12-04: local sign-in for a server's owner; `local:<id>` beside GitHub subjects, passkeys verified in the gateway with go-webauthn (public keys only), root's `host sign-in-link` writes a single-use 30-minute grant into the broker that sets up the owner (account name chosen in the browser within the broker's rules, new `link` admission source) or recovers them; one sign-in source per site via `gateway.sign_in`, and no passkey beside a GitHub or company sign-in |
| [ADR 0043](adr-0043-linked-messaging-devices.md) | Accepted 2026-12-10: run Signal and WhatsApp linked devices in the person's companion; settings choose visible chats, and an explicit conversation request authorizes one exact send |
| [ADR 0044](adr-0044-keys-behind-one-iron-proxy.md) | Accepted 2026-12-11: one upstream iron-proxy per installation holds API keys; agents hold per-person proxy tokens that iron swaps for the key at the provider's host; best effort against ordinary visibility, not a hostile agent; static keys first, OAuth unchanged; supersedes ADR 0042, narrows ADR 0040 |
| [ADR 0045](adr-0045-release-mirror.md) | Accepted 2026-12-12: operators mirror release files on their own network and deliver the guide and GitHub release metadata separately; upgrade pins amended by 0053 |
| [ADR 0046](adr-0046-model-choice-limits-features.md) | Proposed 2026-12-12: check the effective model route before unattended work and explain refusals without substituting another model |
| [ADR 0047](adr-0047-agent-sets-own-title.md) | Accepted 2026-12-13: the agent titles its own conversation with `open-habitat agent title set --current`; the title stays Pi's session name with a native source entry so a person's rename always wins; the "Luo uusi otsikko" button, `title create` and the daemon's generated-title helper are removed |
| [ADR 0049](adr-0049-microsoft-agent-permissions.md) | Accepted 2026-12-21 on condition that agents cannot read the credentials: one delegated Microsoft app per organisation; the person’s companion holds the login and enforces their choices on every Graph call |
| [ADR 0050](adr-0050-site-rules.md) | Accepted 2026-12-17: operator declarations lock site rules; the broker publishes administrator choices for undeclared rules, and disabling a capability pauses use without deleting data |
| [ADR 0051](adr-0051-upgrade-chain.md) | Superseded by 0053: no upgrade route or withdrawal service |
| [ADR 0052](adr-0052-conversation-owns-what-runs.md) | Accepted 2026-12-24: everything a conversation has running has one owner; an archive names and stops its processes and working workers or refuses, a handoff moves workers and wakes and stops processes with a list for the successor; no registry and no restart by Habitat; direct to everyone, archiving stops a worker after naming it, unread worker state needs a way past the refusal |
| [ADR 0053](adr-0053-newest-release-and-doctor.md) | Accepted 2026-12-24: the administrator agent installs the newest stable release directly; upgrade runs doctor before reopening |
| [ADR 0054](adr-0054-read-position-across-devices.md) | Accepted 2026-12-26: what a person has read lives in their own daemon and is shared across windows and computers; readings merge forward, only *Palauta lukemattomaksi* moves back, and a shared conversation keeps each reader’s position in their own daemon |
| [ADR 0055](adr-0055-side-answer.md) | Accepted 2026-12-26: one side answer beside a running turn is made from a temporary copy of the session up to the last finished answer by a separate read-only Pi run with the conversation’s model and allowance; nothing is stored in the conversation, and the copy goes when the answer ends, the request closes or the daemon restarts |
| [ADR 0056](adr-0056-agent-shows-a-place.md) | Accepted 2026-12-27: an owner can ask their conversation’s agent to show the server browser or explain a named control; the agent offers at most one place per turn and never presses, types or navigates; behind an experiment |
| [ADR 0057](adr-0057-scheduled-conversation-memory.md) | A schedule can return to its latest open private conversation; a correctable native memory note keeps the run in place when context fills |
| [ADR 0058](adr-0058-workspace-sign-in.md) | Accepted in scope 2026-12-29: several sign-ins in one Habitat account; never cross a workspace binding automatically; separate Unix accounts for isolation |
| [ADR 0059](adr-0059-heavy-work.md) | Proposed 2026-12-28: Habitat and Taskfleet share one heavy phase per account, isolated in a user scope |
| [ADR 0060](adr-0060-server-state.md) | Proposed 2026-12-28: the gateway samples the machine, each daemon accounts for its own work, and only the administrator’s table needs a separate process reader |
