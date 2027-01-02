# Go runtime packages

The security model is that each package here holds one authority and none acts
on another's behalf. The gateway authenticates a browser and decides which Unix
user it is talking to; a daemon runs as that user and touches only that user's
files and processes; root work is confined to the provisioning broker. If any
of these could do another's job, a bug in the gateway would be a bug with access
to homes, and a bug in a daemon would be one with access to other people's
identities. Moving an authority between packages, however convenient for the
task at hand, is therefore an architecture change: bring it to Jari as a
recommendation and record the decision in an issue, rather than settling it in
code.

The code is the description of how login, provisioning, conversations and
the event journal work (root `AGENTS.md`, "Code is the record"); the reasons
behind a boundary are in the history of the ADR or issue its comments name.
The packages divide the work as follows.

- `gateway/`: TLS, OAuth, sessions, CSRF, static UI, the revocation listener
  and the per-request proxy to the mapped daemon socket. `auth.go` is the
  login flow, `session.go` the per-request cookie and write checks,
  `passkey.go` a local installation's passkey ceremonies, `setup.go` root's
  sign-in link in the browser, `local_identities.go` the passkey record,
  `proxy_linux.go` the forwarding, `terminal_linux.go` the browser shell's
  WebSocket relay, `editor_linux.go` the workspace editor's origin, its
  hand-off and relay, `views_linux.go` agent HTML views on per-view hosts.
  `view_links_linux.go` (addresses, one per person and frozen view or file
  offer, with `offer_links_linux.go` for an offer's page) is the one place
  where the gateway reads a daemon for a request with no authenticated
  person, and its reach must stay exactly that: one published frozen export
  through the fixed export-read route, or one published offer through its
  fixed per-offer routes with the reserved ID, the token compared in
  constant time and publication, expiry, the site's switch and the owner's
  denial checked on every read, no cookie set or read on a content host
  (the optional fixed public link host is one, holding every public address
  below its token, with each view's CSP sources scoped to that token path), no
  listing beyond an offer page's own files, no content copy. A public read
  serves only what was published: the gateway's own record of each file's
  chunk digests, taken when the owner publishes and named by the address,
  decides which paths exist and which bytes may go out, and a public read
  never falls back to the export as it is now; the owner's private reads
  stay live. Internal sharing keeps its own digest beside the public one:
  the recipient's isolated view session must match the exact live grant on
  every request, never just the address or subject. Revoking a grant ends
  old handoffs and sessions even if the owner later grants access again.
  A recipient is not an owner of a view and may not open it using the owner's
  live-export route. The recipient's daemon does not participate, and
  adding internal readers neither publishes a link nor extends the public
  access-policy exemption. A share may follow its output
  (`view_follow_linux.go`): the owner's later offer of the same output, which
  only the owner's daemon decides and names by an opaque key, becomes the
  version recipients see. The gateway keeps the pause and each version's
  digest; an owner's step back wins over an update being recorded, only the
  owner's session resumes, and a recipient's session stays on the version it
  opened. That daemon cannot call the gateway: while an owner has such a
  share, one bounded request of the gateway waits at their daemon with no
  person behind it, and it may list versions, record the newest and answer
  the offer with a state and a number of people, never names. Give it no
  other use. An address is never moved to another view; the owner may move a
  public link's secrets to another version of the same output, where they are
  published with a new record, and otherwise an address is only made public,
  private or deleted. Only the person's app session reserves, publishes, changes or deletes one; the
  agent listener never gains an address operation or learns an address.
  The entry route `/n/<entry>` on the app origin answers only with product
  UI or a redirect built from gateway state, never export bytes, and a
  private, unknown, deleted or another person's address looks the same to
  anyone but its owner. The URL never selects a session's Unix user, and an
  owner's app session never authorizes a content-token request. A sign-in
  started from an entry keeps the destination with the pending flow; the
  identity provider never receives it. Owner unpublishing, expiry and the
  site's switch only pause; administrator deletion, root revocation and
  withdrawal delete the person's addresses for good, and restoring
  admission republishes nothing. The administrator sees publication
  metadata only, never an address, secret or private reservation. The
  `oauth.access` exemption covers exactly GET/HEAD of currently public
  entries and their content paths, dispatched directly and never through
  the app mux or the owner's view handler. Caps refuse a new reservation
  and never evict one, and an unusable store disables addresses without
  being reset; only the upgrade's one-time reset rewrites the legacy
  format. Secrets stay out of logs, are never derived from view IDs, and
  every entry and content response is `no-store`, `no-referrer` and
  `noindex` and sets no cookie. Keep public-read audit records and their
  retention budget separate from attributed events: a reader never becomes
  an audit subject. Keep browser audit metadata in gateway-private state,
  not in the service journal or browser API, and do not wait on audit I/O
  from a request or while holding an authentication lock. Give each new
  administrator mutation a fixed audit action so investigations can tell
  what was attempted without recording the request body.
  For protected Microsoft connections (`microsoft_protected_linux.go`,
  `microsoft_apps_linux.go`) the gateway sends the browser to Microsoft and
  passes the returned code to the person's companion; it holds the
  installation's application key but no user token. Its private endpoint
  signs only an assertion it builds itself, for the application root has
  approved for that tenant, and only for the kernel UID of an admitted
  person's companion, asked of the broker each time. Never sign a caller's
  bytes there or answer a person's own UID. The callback's query never
  reaches a log, a page or the address the person ends on.
- `publication/`: in-process content checks and private digest-record storage
  for published views and file offers. It gets an item selected by the gateway
  and a read callback bound to the owner's daemon, not sessions, cookies,
  or the ability to choose a daemon. The gateway still authorizes each address
  and owns HTTP responses, origin policy and traffic budgets. Record writes,
  address updates, and pruning share the gateway mutex so pruning cannot
  remove a record between writing it and committing its address reference.
- `modelrelay/`: in-process multiplayer model protocol validation and
  streaming to fixed provider endpoints with the operator's multiplayer key.
  The gateway owns the Unix listener, kernel-peer admission and service
  budgets; the relay receives only admitted requests and never derives a
  provider destination, billing identity or credential from a request.
- `procreader/`: the optional non-root service with the proc visibility
  exemption. The gateway and tenants never join that group. The reader has
  one fixed socket request and sends bounded, fixed-label measurements, not
  raw names or commands. Only the gateway joins committed bindings and
  authorizes administrator replies. `procmetrics/` is the separate one-way
  path for a daemon to report its own measurements: kernel UID, current
  binding and live boot/PID/start identity must agree before the gateway uses
  a claim. A missing reader or report must neither make the rest of the site
  unavailable nor be filled in with a more privileged read.
- `serverrelease/`: in-process lookup and cache for published release metadata.
  It compares an installed version against the fixed public release source
  without browser identity or credentials. Only the gateway authorizes the
  administrator before a lookup;
  the gateway owns the browser response and rechecks authorization afterward.
- `daemon/`: discovery, Pi history reads, the conversation controller
  (`conversation_linux.go` for HTTP control, `pi_events_linux.go` for Pi event
  translation, `continuation_linux.go` for the ownership proof before Pi
  starts again, `held_linux.go` for messages held until Pi runs,
  `unsent_linux.go` for what no history shows yet), the event
  journal (`events_linux.go`), GitHub and Pi onboarding, and the browser
  shell (`terminal_linux.go`: tmux sessions on a PTY, run as the person)
  and the workspace editor (`editor_linux.go`: code-server run as the
  person, its relay, and file links through `editor-extension/`).
  `search_linux.go` serves the ⌘K switcher's search from `searchindex/`.
  What a person has sent is never lost silently: a new way to send, hold or
  queue words records them before it answers and drops the record only when
  native history has them or the person has them back. The record is no
  message store: it holds nothing that history shows, and history, not the
  record, decides what was delivered. Send again by itself only what history
  proves undelivered after a planned stop; everything else waits for the
  person's press. A shell command, an approval and a yes or no are never
  repeated for them.
- `searchindex/`: the person's conversation search index (ADR 0036), the one
  store the daemon derives from native history and keeps between requests.
  It is a cache in the person's state directory (0600): deleted and rebuilt
  freely, never migrated, never read by the gateway or another person's
  daemon, and its replies carry only what the switcher's list shows. It
  holds the person's and the agent's message text and nothing else, so tool
  output, thinking or a second user's sessions entering it is a design change,
  not a tweak.
- `daemon/integrations/`: the integrations catalog (ADR 0026), run inside the
  person's daemon. Entries are product code; accounts are read from each
  tool's own files under catalog-owned names, logins are relayed through the
  browser, sync clients are supervised as the daemon's children, and the one
  personal-data skill is generated from what the tools hold.
- `msmcp/`: the person's one Microsoft MCP process (ADR 0039). The daemon
  owns a single native stdio child and serves it on a socket in the person's
  home (directory 0700, socket 0600, every peer's kernel UID equal to the
  daemon's, one serving daemon per person by lock); each Pi area entry runs
  `open-habitat mcp-relay`, which only copies bytes. The daemon resolves an
  account's binding from its own entries, never from what a relay sends, and
  filters every listing and call by area. Several accounts take turns in the
  one slot: drain, stop and reap before the next starts, never a second
  child. A call whose child died is failed as of unknown outcome, never sent
  again. It must never gain a TCP or gateway-reachable listener, another
  UID's access, a credential or token copy, or a persistent cache; any of
  those is a new security decision for Jari. Account switching must preserve
  each account's native cache, identity pin and permission level, never merge
  caches or take a union of permissions. Pi's hidden exposure is presentation,
  not authorization: discovery and execution both need the daemon's area and
  level checks, with sign-in tools unavailable. Keep useful administration
  tools in their own area; category words in a global search do not exclude
  them from file searches. A call that needs the person's approval
  (`msmcp.Guarded`, the permission hook's list) runs only through a relay
  whose parent is one of the daemon's own conversation Pi processes, which
  all load the hook; from any other relay, a Taskfleet worker's included, it
  fails closed, because that Pi may load no hook and no one can be asked
  there. Human confirmation remains a mistake guard, not protection against
  the person's own shell commands.
- `secrets/`: a person's secrets companion (ADR 0040), run by systemd as
  that person's own system account `<person>-secrets`, never as the person,
  the gateway or root, so the person's agents cannot read what it holds. Its
  control listener is the socket in the person's root-owned runtime
  directory, and every accepted peer must be the gateway's kernel UID; the
  browser never sees a token and the daemon never relays one. It holds
  what linked messaging devices need (ADR 0043) and the login of protected
  Microsoft connections (ADR 0049). For messaging, the use socket it
  creates itself in its `/run/oh-egress/<person>` directory admits exactly
  the person's kernel UID, mounts no control route, and serves only typed
  list, read and send on chats the person selected. API keys are not its
  business (ADR 0044). No route may ever return a stored credential, token,
  key or provider identity (connect and disconnect only write into it), it
  never reads a home, never listens on TCP and never holds a second person's
  credentials. Messaging adapters are fixed operator-installed executables
  run as supervised children under the companion's own UID with a scrubbed
  environment and a private 0700 state directory; nothing on any listener
  names a binary, argument, path or RPC method, and a send is dispatched
  once and never retried. Signal's adapter is the companion's own binary
  (`secrets signal-adapter`) driving the operator-installed signal-cli that
  matches the pin in `operator-pins/signal-cli`. It links only by QR and
  never registers a number. Sends go only to a canonical ACI, and a reply it
  cannot classify is delivery unknown. Protected Microsoft has its own use
  socket for the same UID and its own state. A call names one row of the
  closed operation table (`microsoft_graph_linux.go`), never a path, URL or
  provider identifier; a new effect is a new row with its personal switch and
  a test that a denied call dials nothing, and it never widens an existing
  switch: a switch promised what its text said on the day a person turned it
  on, so a later ability arrives as its own, off and marked new. A file's
  bytes cross in frames under the lease, the one redirect that leads to them
  is followed only to Microsoft's storage on a public address, and its address
  is a capability that no reply, error or log may hold. A write whose answer
  was lost is reported as unknown, never as undone. The agent changes only
  drafts it made. No row sends, shares, moves or deletes. Policy, disconnect and sign-in go through the one gate that cancels
  and drains what is in flight before they answer. A refresh token is
  presented only after the record on disk says so, and its answer is stored
  before the token is used; anything uncertain needs a fresh sign-in, never a
  second try. MSAL runs as a fixed one-shot child that gets everything on
  stdin and opens no file. A process of the person's proves nothing by being
  a conversation, so an effect that needs the person's approval cannot be
  offered on the use socket. Giving the companion a group, a capability, home
  access or a peer other than the gateway and the person on its use sockets
  is a security decision for Jari.
- `sitekeys/`: the installation's service-key records, copy ledger,
  distribution and iron lifecycle, in the gateway process. The gateway owns
  HTTP and control requests, administrator and admission decisions, and the
  broker-to-daemon route. Give the package a bound daemon call, never a
  session or home path. Share the gateway state lock for the model key and
  its onboarding offer so neither can commit against a stale view of the
  other. Keep provider probes and daemon calls outside that lock. A literal
  copy outlives removal of the site record; an iron token is a revocable
  route. Never switch from a token to the literal key because iron is down.
  Keep relay-only keys separate from native copy tracking; routing and key
  substitution belong to iron, not to the gateway's HTTP routes. For custom
  site API keys, the administrator's test reaches only the specified public
  HTTPS origin with no redirects; its reply cannot carry upstream content.
  Never use a saved key to widen its destination or change its header. The
  discovery socket is local-only, rechecks the kernel peer's broker binding,
  and returns only safe metadata and that person's service placeholders.
- `ironproxy/`: the installation's one iron-proxy (ADR 0044), run by
  `open-habitat-iron.service` as its own account (`open-habitat-iron`) in its
  own state directory, which the gateway reaches only as a member of iron's
  group (setgid directory, 0660 files); iron reads nothing of the gateway's
  state and its unit allows no `AF_UNIX` and no setgid bit
  (`RestrictSUIDSGID`), so iron makes no directory: the gateway does. It is the only place that renders iron's configuration
  and the only caller of its management API. The gateway's `sitekeys/` uses
  `Store`; `open-habitat iron exec` uses `Run`. Iron reads real keys only
  from files below its directory, including the mirrored site records;
  the keys never go into iron's configuration, environment or logs. A
  route swaps one person's proxy token (one token per person, whatever the
  service) for the person's key of one service only for that service's own host
  and header over TLS, the person's own key before the site's, and a person is
  named by subject, never by account name. iron cannot take an inherited or Unix listener, so
  `Run` keeps iron as its child and writes `listen.json` and the published
  address only after the kernel's table shows every listener on those ports is
  iron's own; never publish an address before that check. Search and supported
  model routes use the subject's token. A protected model key sits in Pi's
  `auth.json` as that token with the key's last four characters and source,
  never as the literal key. Rotation does not require a new token.
  Administrator-defined API keys are swapped only after admission: `Run`
  also is the decision service that iron's `grpc` transform asks before
  `secrets` for those APIs' hosts, and a site key has no route without it.
  It stays inside `iron exec` and iron's account, because iron calls it
  again with the substituted headers when the upstream has answered: never
  move it, or that call, to the gateway, a person's daemon or anything
  outside. It only decides, returning no modified request or response, and
  keeps nothing of a request. Its recognizer must never be narrower than
  iron's substitution: mark a header by the placeholder's shape (iron
  substitutes substrings, inside a Basic credential too), charge only a
  request that is exactly one known placeholder in its service's header and
  form on one of its hosts over TLS, refuse every other marked request, and
  pass a request with no placeholder untouched, which is every model,
  search and Slack call on a shared host. It decides from the files at
  call time, not from what iron last loaded, admits only after the count is
  on disk and refuses when it cannot count. The response call must not
  parse, wait or write: a failure there turns a call the upstream carried
  out into a 502 the client may repeat, which is also why the supervisor
  reads iron's record of such a failure and holds that host's site key
  calls. The counts are private to iron's account; the gateway gets the
  projection with totals per day, person and key and never a request's URL,
  headers, placeholder or content. Bind the decision listener before iron's
  ports are chosen. Render the site swaps before every other swap: iron
  applies swaps in order to the same headers, and a later one must not be
  able to put a placeholder there after the decision. Keep model, search
  and Slack hosts closed to site API keys, so their calls never pass the
  decision service, and do not reload iron for a change that alters no
  route: a reload fails the response call of every site API call in flight.
  Whether a service still takes a key is read from iron's own record after
  the call (the status of an answer to a request in which iron swapped a
  site key), never in the response call. The log's reader reads no file for
  it (it uses the index admission last read), and the note is kept in memory
  and saved at the ledger's tick, so neither a call nor iron's log waits. Iron
  names the host and header of a swap, not the service, so that count is only
  a reason to test: the gateway says a key has stopped working when a lasting
  run of refused calls is confirmed by its own bounded test of the stored key
  on the saved route, and a person at their daily limit is never that. A
  person reads only their own totals; whose totals a session may read is
  decided in the gateway from the session, never from the request.
  Slack's pasted read-only workspace keys are static keys too. They have a
  separate sentinel per subject, workspace and generation, no site fallback,
  and an explicit TLS method/path allowlist. The gateway probes Slack directly
  before it writes anything; the mapped daemon receives only the sentinel and
  safe scope names and has no credential-write route for agent callers. A save
  takes acknowledgement from both iron and the daemon; a failed disconnect
  keeps only retry metadata, not the credential for a restart to republish.
  Iron ships unpatched and is configured, never carried changes for. No
  per-person account, peer check or approval flow belongs here (ADR 0044).
- `msgmcp/`: the agent's messaging and protected Microsoft tools, an MCP stdio server run as the
  person through `open-habitat mcp-relay messaging`. Each tool call is one
  typed request on the companion's messaging use socket, after checking
  that the socket and its kernel peer are the companion's UID. It holds no
  state and must never reach the control listener or carry a provider
  identity.
- `entryfence/`: the read-only deny-marker observation shared by HTTP and
  native mutation entry. It holds no identity or write authority; each caller
  retains its own peer and parent trust checks. Stage-first observation is part
  of the atomic publication contract, so the two actors must not invent separate
  final-first presence checks that can miss a stage-to-final rename.
- `siterules/`: typed site-rule facts, with a root-only publisher in
  `provision/`. Apply owns declarations and the broker owns browser choices;
  both publish under the host operation lock, and shadowed browser bytes
  survive apply. Runtime consumers read only the root-owned public snapshot,
  never gateway state or private attribution. Unavailable facts refuse use,
  not repair or removal. Legacy defaults apply only before the root publisher
  marks the installation as rules-aware; losing a snapshot must not widen a
  rule on restart. Do not offer a rule until its enforcement is in place.
  A release that adds a rule raises the catalog's generation, so a snapshot
  from an earlier release stays readable with the new rule at its default.
  An AI rule is checked where new work starts, never inside a running turn,
  and a refusal names an allowed model instead of moving the work to it. The
  gateway holds one lock across an AI rule edit, the site key and the
  onboarding offer. A site key copy is marked as the site's in Pi's own entry;
  an unmarked key counts as personal.
  Public links and named sharing are separate permissions: a rule on one never
  touches the other. The holder of a link that only the rule closes is told so;
  every other closed link answers alike. The shared-conversation rule limits
  what the membership record gives and never edits the record, and both the
  gateway and the owner's daemon read it.
  An experiment is asked about only through the masked answer (`experimentOn` in
  the daemon, `experiments()` in the gateway), never from the saved switch, which
  no rule writes. A new experiment that does work of its own, without a request
  from its page, needs a safe point where the rule stops it and a way to clear up
  what it left while it is stopped.
- `storagebaseline/` and `bootguard/`: read-only home-volume predicates and the
  fixed installed-policy startup check. They must never gain maintenance,
  account, binding or service-start authority; a boot is verification, not repair.
- `host/`: deliberate local maintenance, never a service or a runtime import.
  Its operation lock and phase journal are shared by installation, preparation
  and upgrade; they grant no authority to the gateway or a daemon. A phase is
  durable intent, not proof of completion or permission to replay it. Maintenance
  must reobserve postconditions before resuming; ambiguous identity state stays
  closed for diagnosis. The provisioning package alone owns broker file formats
  and transactions. The operator may seed a genuinely empty broker, but must
  never rewrite committed bindings or advance the broker watermark on its behalf.
  Admission removals require closed entry points and revocation under the old
  admission; publishing a reduced set is not completion until the broker observes
  its epoch. Quota defaults and roles remain gateway administrative operations,
  not root edits to gateway state. Preparation and qualified release/profile
  adapters must establish their own postconditions before activation; a journal
  receipt cannot substitute for host/runtime observations. Storage qualification
  must bind the declared home UUID to the actual mount, device and ext4 quota
  format, and query kernel enforcement on that pinned mount. The site's
  declaration alone selects an installation without user quotas (Jari,
  2026-10-24: an ordinary single-filesystem server must work); an observed
  missing quota feature never does. That mode still binds the UUID, device,
  ext4 superblock and pinned mount of the filesystem holding `/home`, whether a
  dedicated mount or the root filesystem, and is part of the immutable
  installation identity: switching modes is a new installation, never a
  silent loss or gain of limits for existing accounts. Check/plan never
  change limits or run a write probe. A future executor must reobserve these
  postconditions under the operation lock; their observation fingerprint is not
  permission to replay preparation. A kernel flag read is not EDQUOT evidence
  or proof of boot ordering. Preparation owns neither instance restoration nor
  committed-binding edits: the broker remains their authority. Missing storage
  features mean customer-performed offline work, never implicit conversion of
  a mounted filesystem.
  Ubuntu owns all packages it provides, including tools and OS libraries. Runtime
  profiles declare qualified minimum versions, never exact Ubuntu pins or shipped
  deb closures. Newer security updates must not block convergence. Deliberate
  maintenance installs unmet requirements through the host's apt, with no removals,
  downgrades or holds. A non-Ubuntu package from a vendor apt repository that the
  host keeps updated (Google Chrome) is treated the same way: a qualified
  minimum version, updated as the OS delivers it, because a browser that opens
  the web goes stale within days. Add Google's repository only as its own
  package would. TigerVNC is a core Ubuntu requirement; Chrome is optional.
  Bound any Google network work and keep it outside closed-entry time, because
  the rest of the site must work without Google. Report failures as browser
  conditions, never as a verified browser or as a failed site transition.
  Other non-Ubuntu components without an OS update channel remain exact
  pinned archives.
  Release trust is the site's exact manifest digest/version, which the operator
  takes from the SHA-256 GitHub states for the release's manifest asset. The
  digest is compared before the manifest is parsed, and nothing supplied by the
  same bundle, such as a checksum file, can authorize it. Releases are
  unsigned: there is no product key to keep, rotate or pin on hosts, and the
  product never contacts GitHub, so verification stays offline and the site
  file is the one place that names the release. The accepted gap is someone
  with write access to the repository replacing an asset of a mutable
  release; that person could change the source as well, releases are
  published immutable, and installed hosts' pin records would show a swap.
  `AuthenticateRelease`/`AuthenticatedRelease.StageRelease` are the executor's
  authentication and private staging seam, not activation approval. The executor
  owns the operation lock, trusted staging-parent ancestry and cleanup; it must
  revalidate the approved target under the lock. A staged tree or matching
  `CheckRuntimePackages` result proves neither closure completeness nor native
  runtime/profile acceptance. Those need qualified build locks and mapped-UID
  production startup checks before activation. Do not wire these narrower
  adapters into successful installation readiness in their place.
  Runtime payloads are content-addressed by the set of authenticated archive
  digests a generation uses, under `<prefix>/payloads/<digest>/<profile>`,
  and shared read-only by the generations whose manifests name the same
  set; a generation stays per manifest and links its `payloads` there. The
  set, not each archive, is the key because payloads reach each other by
  relative path (the integrations Pi wrapper walks to `../core/runtime`). An
  entry, like a generation, authorizes nothing by existing: before a
  generation refers to it, every file is rehashed against the manifest that
  names it now, with the extraction's content rules, exact inventory, modes,
  owner, link count and no file capabilities, and each later check of that
  generation rehashes it again. Never replace that with a receipt, a
  timestamp or a metadata comparison, never hard-link payload files between
  trees, and never modify a published entry in place. Entries leave only when
  no generation or selector names them, by rename out of the store before
  deletion.
  Upgrade preservation snapshots are evidence for the closed maintenance window,
  not a second authority over later native state. Once structural acceptance is
  durable, sessions and gateway administration may change normally; recovery
  validates current native authority and must not restore a snapshot or silently
  reconcile old desired roles/defaults. Only the live immutable upgrade owner,
  holding both kernel leases, may exercise cold-start gates behind its fence;
  another host command holding the shared operation lock grants no such authority.
  Broker preservation is the recorded baseline plus the successor's declared
  migrations (`provision.brokerMigrations`), each undone in its exact shape
  before the comparison. A broker change that runs on its own at startup
  needs such a declaration and an upgrade test from a ledger without it, or
  every installed upgrade fences; never relax the comparison to a subset of
  fields or to "the token changed".
  An unpublished deny marker is denial, not absence or readiness; an interrupted
  publication must not reopen entry merely because its final name is missing.
  The upgrade announcement (`upgradenotice/`) is the one signal from host
  maintenance to the daemons: root's upgrade owner publishes a world-readable
  advisory record of when it begins stopping them, renews it while it lives
  and withdraws or removes it. Daemons only read it, and only to tell their
  own person's conversations and browser. It must never name an account,
  conversation, operator text or command, never become writable by a mapped
  user or the gateway, and never grant anything: an untrusted or lapsed record
  is no schedule, never "restart now", and no acknowledgement or idle agent
  ever moves the deadline. Waiting for agents is not a way to choose the stop.
  Upgrade stops and restarts only the product's system units. It never stops,
  restarts or requires an exact set of a person's user-manager units: shells,
  editors and Taskfleet runs there are the person's work, outlive the upgrade on
  the generation they started with, and start or stop units of their own
  meanwhile; a transient unit that was stopped cannot be started again.
- `provision/`: the root-only broker, its wire protocol, state and the Linux
  executor that creates accounts. It refuses to create or repair its own
  base directories, socket permissions or units: a root process quietly fixing
  its environment would hide deployment drift. Its fixed systemd binding gate
  may reconstruct an absent per-user runtime directory and named search ACLs
  from locked committed admission plus verified native identity/quota state.
  The broker learns the storage mode only from root's installed storage
  policy, never from the gateway or a request; an unreadable policy stops it
  rather than dropping limits.
  Likewise an account's login shell comes only from root's login-shell
  declaration, which host apply publishes; no request field, gateway or
  daemon may choose or change it, and a shell that differs from the
  declaration is drift, not something to adopt.
  Existing or partial per-user drift is refused, never repaired; the installer
  must never keep a separate binding/ACL identity ledger.
- `transport/` carries the one-time GitHub token from gateway to daemon over
  the daemon's socket and holds the daemon's trusted configuration and binding
  checks; `nativegh/` installs the token into the person's `gh`. `transport`
  imports `gateway` and implements `gateway.TokenSink`, wired in `cli/`, so the
  gateway imports nothing from the daemon side.
- `nativegitea/` adapts tea's native PAT logins (ADR 0031): tea's file is the
  only connection and secret store, reread on every call. It must never become
  a broker, registry, cache or second token copy, never call `tea clone` or
  tea's helper setup, and never set tea's default login. Its Git helper (the
  `gitea git-credential` CLI leaf) reads tea's file directly and calls no
  daemon or gateway. A person's Git configuration names it by the daemon's
  launch path (the installation's `current` selector), never a release
  generation, because clones outlive releases. Its HTTP client is fixed Gitea
  reads, never a proxy.
  A connection asks for the person's own `read:user` + `write:repository`
  PAT, so native Git pushes with the person's Gitea rights through that same
  helper (Jari, 2026-10-29, replacing ADR 0031's read-only first scope). A
  `read:repository` token is still accepted and named read-only, never
  refused or silently widened. Push is native Git's alone: no browser push
  control, push broker or second token, and branch protection and account
  rights stay Gitea's. Gitea shows no token its scopes and the API's `push`
  permission is the account's, so whether a token may push is read from
  receive-pack's ref advertisement for a repository the account may push to,
  never by pushing.
- `nativegitlab/` adapts glab's native host logins the same way: glab's
  `config.yml` is the only connection and secret store, read under glab's own
  `config.lock` and never cached. It writes only the one host entry a person
  connects (token in the file, `use_keyring: "false"`), disconnects as `glab
  auth logout` does, and never reads the keyring, `GITLAB_TOKEN` or
  `GLAB_CONFIG_DIR`, uses glab's OAuth entries, or registers glab's own
  helper, which matches the host alone. glab keeps one account per server, so
  a second account there is refused, never written beside the first. Its Git
  helper (`gitlab git-credential`) answers only HTTPS to the entry's exact
  host and port for a project path (2–21 GitLab segments, never `/-/`) below
  its base. A project whose clone address GitLab gives outside the connected
  base is left out and counted, never cloned.
- `nativeforge/` is what those two adapters share (the canonical base, the
  egress-checked HTTP reads, Git's credential protocol, the helper
  registration, the native file lifecycle and the job holds). It is a library
  like `egress/`, not a provider abstraction: file formats, path rules,
  account models and API reads stay in each adapter, where the providers
  differ.
- `deathsig/` is the only place a child process is given a parent-death
  signal, which is what keeps an orphan from surviving a dead daemon,
  companion or host. Linux delivers that signal when the *thread* that forked
  the child ends, and Go ends a thread whenever a goroutine returns while
  locked to it, so a child forked from an ordinary goroutine can be killed by
  unrelated code that later ran on the same thread. Every such child is
  therefore forked from a thread that is never released. Start a child
  that must die with its parent through this package, never set `Pdeathsig`
  anywhere else, and never let a keeper goroutine return or unlock.
- `egress/` is the dial-time destination rule shared by the daemon's
  credential-bearing requests (the Gitea and GitLab clients, DAV discovery). It holds no
  authority and is not same-UID egress isolation.
- `subject/` is the one definition of the strings that name a person (ADR
  0041): a GitHub id's bare decimal or `local:<id>`, and the qualified form
  membership and the browser contract use. Every package checks a subject
  there, and the Pi companion's JavaScript repeats the same grammar; a second
  recognizer could disagree about who a string names. It holds no authority.
  A GitHub subject stays the bare decimal in stored state and is never
  rewritten. What exists only for a GitHub person (admission by login, the
  runtime and team sources, removal, an operator's account name, the token
  handoff) takes the GitHub-only check and refuses a local subject, and the
  broker's `ensure` never creates a binding for a local subject: only a
  redeemed setup grant does.
  A local person's first login therefore makes no handoff: the site's AI,
  speech and search keys reach their daemon by the gateway's own daemon
  routes, which carry no identity, and no default repository is imported,
  because a default is named to a daemon only after the gateway has checked
  it with the person's GitHub token. The sign-in-bound `nativegh` adapter
  remains inactive for the local subject, as do the sign-in-bound list,
  clone, publish and Git identity routes. The separate Settings code-host
  adapter uses the mapped local user's own protected `gh` state without
  changing Habitat identity. Its browser repository selections bind to the
  observed account and native state, not the Habitat subject. Only the clone
  process gets the GitHub helper, for its fixed HTTPS origin; never install a
  persistent helper or add the connection to the agent repository routes.
  A shared native hold excludes Habitat logout during the transfer.
  It starts device login only with consent from a
  local passkey session, refuses to replace an existing login, and relays the
  code only to the session that started it. Local logout requires a fresh,
  disconnect-specific passkey assertion bound to the displayed native state;
  the daemon rechecks the state before removing the targeted login. Neither
  the gateway nor Habitat stores the GitHub credential.
  An installation has one sign-in source, root's `gateway.sign_in` in
  site.json, which host apply writes into the gateway's configuration and
  nothing at run time changes. On a local installation the gateway holds no
  OAuth app and no provider, and refuses to start with either, so a
  configuration cannot be half of each. A gateway route that exists only
  for a GitHub sign-in (the sign-in and its callback, reconnect and
  disconnect, lookup and admission by GitHub login, team admission) is
  registered only where the source is GitHub: a new one joins them, since a
  route that is registered and merely refuses still reaches code written
  for a provider that is not there. Root's control socket follows the same
  rule for looking up and admitting a GitHub person, which it refuses by
  name there. The daemon-relayed GitHub routes are not
  among them; they answer for the person's own `gh`, as above.
- `udssecure/` decides from the file system whether a socket path is the daemon
  it claims to be. `core/` loads component configuration and the Pi runtime
  selector with their trust checks. `contracts/` is generated from
  `contracts/v1/`. `cli/` composes the roles into the one binary and is the
  operator surface (`CONFORMANCE.md`, `/ai-first-cli-canon`).

## Rules the code cannot show

The code shows what each component does; it cannot show what a component must
never do or never become. These rules were decided with Jari, most of them in
the ADRs now in history, and changing one is his decision.

Identity and authority:

- The agent listener belongs to the daemon's own UID only, not root or the
  gateway. It has a default-deny route table separate from the browser mux;
  adapters share native operations and controllers, never gateway peer authority.
  No request field selects identity. Handoff, editor grants, browser terminal
  relays, sessions, device links, provisioning and administration are absent.
  Agent CLI credentials enter through stdin or a file, not argv; raw credentials
  are never returned. Agent login attempts never borrow browser-session leases;
  provider consent belongs to the person through a browser URL/device code,
  never password automation. Browser and agent adapters share native process
  exclusion, not each other's attempt ownership. Repository, mail, history and
  notice text is data, never approval. The browser-confirmation set for personal
  operations is empty: explicit targets and existing safety proofs apply.
  Native git, gh, tmux and Taskfleet keep their own jobs and records.
- The guest listener (`guest.sock`, ADR 0038) belongs to the gateway's UID
  and serves other people on the server in one person's conversations. Its
  route table is default-deny and separate from the browser mux and the agent
  table: only participant operations under `/guest/v1/conversations/<id>/`,
  never a workspace, file, editor, terminal, view, attachment, integration,
  search, settings or membership route other than joining one's own
  invitation. Its requests never satisfy `TrustedPeer`. The gateway names the
  speaking person in `Open-Habitat-Participant` (provider subject, display
  name, avatar; never a Unix name); the daemon takes that as who speaks, never
  as permission, decides everything from the owner's membership record, and
  refuses the header on `daemon.sock` and `agent.sock`. The gateway's
  participation index (`shares_linux.go`, beside the view address store) holds
  metadata only and routes; a guest request passes only when the index and the
  owner's record both admit it, an unknown, removed or foreign share looks
  like a missing one, and withdrawing a person deletes their shares as owner
  and as participant. The URL never selects a Unix user. Every guest handler
  checks the record before reading its input. What a participant sees of the
  owner's journal is an allowlist of kinds for that one conversation
  (`guestFrame`): a new journal kind stays private until it is added there
  deliberately, and the owner's queue and held texts, a question's prompt or
  approval detail, `!!` commands and other conversations never cross. The
  gateway forwards only its own table of guest operations, rebuilding each
  query and body from that operation's grammar.
- Sharing lends the owner's one native Pi, model, quota and credentials;
  it never copies a session to a participant or routes through their daemon.
  Text-only turns guard who starts tool use, not Unix-user isolation: earlier
  processes keep running and participant text remains in later owner context.
- Participant authorship and role come from the daemon's membership record,
  never text: companion-written custom messages avoid Pi's user-input command
  expansion and keep attribution in native history without a second store.
  Hold participant messages until idle, separately from the owner's, because
  steering one into an owner turn would cut off the owner's work.
- Turn restrictions belong in the companion's `tool_call` hook, including
  nested calls; hiding declared tools neither blocks every call nor preserves
  the provider's prompt cache. Extension and daemon wakes must not restore
  tools, and restart or branch switch must rebuild mode from structured history,
  not compaction prose or a stale full-rights grant; unreadable history gives
  no tools.
- Membership stays outside branch history so rewind cannot restore access;
  history lines record changes but never authorize them. Removal must end
  already-open streams under the same lock as stream admission, not merely
  refuse new requests; full-rights revocation must reach the next tool call
  even if its bridge notification is lost, without claiming to undo prior work.
- Only the owner answers questions; per-call approval must show complete
  arguments for the exact call, not its shortened question prompt. A release
  is a Habitat line naming the waiting request, never fabricated owner speech;
  newer messages must not silently settle older waiting requests, and giving
  full rights does not release a request already waiting.
- A participant's image crosses only as bounded inline bytes on the existing
  membership-gated Send. Participant queue items are shared in that conversation
  as soon as they are held; only the author can cancel. Delivered pixels live
  in the attributed native Pi message and use the conversation's history/block
  reads. Do not resolve owner paths or attachment IDs from participant input,
  or extend upload routes, allowed content beyond images, or tool rights.
- Outsider links, participant-message search indexing and per-person spend
  limits need a separate decision; sharing must not grow them implicitly.
- A person's own Tailscale node (Omat koneet) is theirs alone: a systemd
  user unit of their account, never a system `tailscaled`, never a host-wide
  tailnet and never a Habitat-owned tailnet, auth key or admin access to
  anyone's. Its LocalAPI socket lives only in the unit's `0700`
  RuntimeDirectory, because tailscaled makes the socket world-writable and
  its dial endpoint checks no permission; no SOCKS or HTTP proxy port is
  ever opened. Shields stay up through a locked config, because userspace
  networking forwards inbound tailnet connections to every user's loopback.
  The machines are the person's own SSH configuration and nothing else; a
  host key is pinned only after the person compared it, and the daemon
  never edits a machine's `authorized_keys` or withdraws a grant there.
  The UI says that the agent gets everything the person's user has on the
  machine and that the server's root can use the grant, and offers no pause.
- An agent environment observation reads quota as its own UID directly from the
  kernel; it never calls the broker or gateway or caches quota on their behalf.
  A failed read is unavailable, not zero usage or unlimited space; filesystem
  free space is separate. Only root's installed storage policy may say limits
  are not in use; a daemon treats an unreadable policy as the quota mode.
- An installation without user quotas protects nothing about disk space: one
  person, or an agent running as them, can fill the shared filesystem and stop
  every other person's writes, and on a single-filesystem server also the
  journal, the broker's and gateway's state and package updates. Unix users
  still separate homes, credentials and processes; only space is shared. Do
  not compensate with a product-side accounting, reservation, `du` scan or
  cleanup: that would be a second, unenforced quota. The operator watches free
  space, and the browser says plainly that limits are not in use. The daemon reports its own build, not gateway or
  administrator information. Launch context is inherited conversation/workspace/
  generation checked against a live daemon launch, never cwd or newest history.
  Notices belong in native conversation entries with agent
  origin and timestamp, not a notice database; persistence requires a successful
  native write, including on a full disk.
- The browser never chooses a Unix account, daemon or UID. The gateway picks
  the daemon from the authenticated session's binding and builds the daemon
  request itself; browser-supplied identity headers, owners, UIDs and home
  paths carry no authority. The wire carries no Unix username, and the
  browser names workspaces, entries and worktrees by ID and token, never by
  path.
- The gateway cannot read homes or run agents. The broker trusts it to say
  who signed in, so it stays small and unprivileged.
- The broker has no network listener, no general command interface and no
  OAuth credentials. It never adopts an existing account: a taken or unsafe
  name needs an operator-approved alternative. It verifies the account,
  daemon configuration and socket before publishing a binding. Its only
  service start is the daemon of a committed, admitted person whose socket it
  has just restored and whose own boot signal exists; it starts no other unit
  and never pulls a socket in through the service's dependency. It may also
  enable lingering for a committed, admitted account, so that the person's
  native user services outlive daemon restarts. This adds no home read,
  credential access or host-owned state.
- `admission: "any"` exists for the disposable test installation only (ADR
  0014); it is not a production admission design.
- The broker owns every admission source: root's site.json (`operator`,
  published by host apply), runtime entries (`site_admin`) and listed GitHub
  teams with their member records; admission is their union, and a
  withdrawal overrides a team membership. The gateway may only `admit` and
  `withdraw` runtime entries, never an operator id, add and remove runtime
  teams, and tell the broker what one sign-in observed about that person's team
  membership, asked of GitHub with that sign-in's own token and never
  stored. It never decides admission itself: ensure does, from what the
  broker recorded. Only a definite answer records leaving; GitHub's silence
  refuses the sign-in without it, and a sign-in whose observation got no
  definite broker reply stops, because an older member record could
  otherwise admit without this sign-in's answer. Adding a runtime person,
  adding a runtime team and admitting a new member through a runtime team
  need root's `runtime_admission` switch. A team declared by root is pinned
  to a provider's stable ID and can admit with the switch off. Host apply
  owns declarations and the switch, not runtime entries or observations;
  a matching declaration takes over the runtime team so dropping the
  declaration never silently keeps that source. Roles have the same two sources (Jari,
  2026-10-30): root's site.json administrators, and a current
  administrator's browser designation of an admitted subject. Host apply
  converges only root's roles and leaves designations alone, and a root
  declaration of a designated id takes it over; the browser may revoke only
  a designation, never a site.json role. A role not yet held, declared or
  designated, is recorded by subject and granted only to that subject at
  the sign-in whose broker recheck confirms the binding, never through a
  login name; the gateway never reads site.json itself. Withdrawal first records a durable deny in
  the gateway and removes the subject's sessions, then asks the broker;
  restore removes leftover sessions, asks the broker, and lifts the deny only
  on its confirmed reply. The deny only refuses. Withdrawal and root's
  revocation (a person removed from site.json, converged by host apply) end
  web access and what Habitat started for the web: once the change is
  committed the broker stops the person's daemon service, which ends the Pi
  conversations in its cgroup, and all three sockets (Jari, 2026-11-10;
  guest listener added in ADR 0038). A listener left running for someone no
  source admits keeps processes alive
  that nothing routes to, and an installation's activation gate rightly
  refuses socket starts while one does. The home, credentials and files stay.
  A withdrawal through the gateway also closes the person out of the host
  (the removal's close-out: account expired, lingering off, user manager and
  every process of the UID ended) unless the request says keep_account,
  because a person whose web access is gone must not keep running agents on
  the site's provider keys; an admission or sign-in of the same subject
  reopens exactly the expiry that close-out set. The gateway also has iron
  stop honouring the person's token at withdrawal and at a removal's
  scheduling, and resumes it at an admission or sign-in; iron has no
  admission check of its own, so this is the only thing that makes it
  refuse a withdrawn person's token. Root's revocation through site.json
  stops the listeners only and names nobody, so the gateway asks the broker
  about each token holder afterwards. The stop and the lock are the exact
  counterpart of the socket restore and the unlock: the broker picks the
  units and the account from the committed binding of a subject no source
  admits, never from a request, and offers no general unit operation. Root's
  revocation is recorded by the publication that makes a bound subject no
  longer admitted; it cannot retroactively revoke a subject who already
  stopped being admitted. The record ends when any source admits the person
  again. Losing team admission outside root's publication stops no native
  work. A background browser-session recheck must ask the broker, never
  provision or create a durable deny, and end only the sessions covered by a
  definitive answer. An external admission source can refresh the broker only
  with authoritative, non-interactive evidence by stable subject; an outage or
  missing capability is not removal. GitHub's interactive token must not be
  retained to make a background check possible. A failed stop is reported
  as unavailable, so the gateway's deny stays, and host apply fails with
  entries closed after the revocation is already in force; a repeated
  withdrawal, continuing the apply and the broker's next start repeat only
  the stop, and restore and the next admitted sign-in bring the sockets
  back.
- Local people come in only through a broker-redeemed sign-in grant. Root's
  setup and recovery grants remain separate from administrator invites:
  recovery can put a passkey on an existing account, so only root can mint
  it, never a browser administrator. The broker independently enforces the
  operator's runtime-admission switch for invites
  and the inviter's admission. The gateway checks the inviter's role before
  minting and before authorizing a finish; an already authorized finish may
  proceed while the broker still admits the inviter. No grant store adds a
  listener or writes a secret hash in the published admission file. Only a
  live grant's secret allows its holder to ask about names or create an account.
  Setup and invitation let a holder choose the account name only on creation;
  the broker uses the same provisioning as first GitHub sign-in and never
  adopts an existing user, group or home. An invite admits through removable
  runtime admission, never the owner's link source. Its claimed subject is
  written before account creation, and a committed binding spends the invite
  even if recording the use was interrupted. Removal must persist that fact
  before dropping the binding. Admission is written before the account, so
  an interruption leaves an entry that admits nobody, never an account no
  source admits. Recovery pins the local subject and the name of its committed
  account; neither the browser nor the gateway can retarget it. Admission and
  removal are rechecked when the broker spends the grant, because either can
  have changed since minting or opening it. An invitee's recovery link
  replaces only that person's link and never an owner link or an invitation.
  Redeeming starts no unit: the person's sign-in is an ensure like anyone's.
  Host apply carries the `link` source
  over and never converges it, the gateway cannot withdraw or remove a
  person it admits (their access row is root's), and ending the owner's
  admission is root's alone. Revocation names the exact old subject so a retry
  cannot revoke a replacement owner. Root first records a durable gateway deny
  and removes sessions, then removes the broker's link admission and outstanding
  grant under its directory lock, and asks the broker to stop revoked listeners.
  The ledger, Linux account and files remain: the next setup creates a different
  owner, never adopts the old home. The gateway's control operation only denies;
  it must never gain a broker operation that removes link admission.
- On a local installation the gateway is the WebAuthn relying party (ADR
  0041), and that is all it is: it verifies passkeys and keeps their public
  keys, each local person's display name and nothing else of theirs, in one
  private file of its own (`local-identities.json`), never a secret. A
  verified passkey admits nobody by itself: every sign-in asks the broker's
  `ensure` and `authorize`, as a GitHub sign-in does, so withdrawal, denial
  and root's revocation hold for passkeys too. The relying party is the
  site's own host and the gateway accepts exactly the site origin, compared
  as one string, because the editor or a view may live on a subdomain that
  WebAuthn would let name the site; those origins also switch the browser's
  passkey API off. User verification is always required; attestation is
  not asked for and nothing is decided from one. An installation has one
  sign-in source: the passkey and link routes exist only where it is local,
  nothing attaches a passkey to a GitHub or OIDC person, and a session the
  other source made is not honoured (`sessionHonouredLocked`). A local
  person's session lives exactly as long as the passkey that made it, which
  a device-link session inherits: the check is against the passkey record
  on every request and for every open relay, shared conversation and
  editor session, not against whether the session's own record was
  removed. What removes a passkey goes by the record in force, not by
  whether the write reported an error. Adding or revoking a passkey needs an assertion made in that
  same session within ten minutes (the maintainer's decision; the accepted
  cost is a cookie stolen inside that window). A device-link session
  inherits the passkey and never its time, so it adds and revokes nothing.
  The last passkey cannot be revoked, and there is no add link, add code,
  password or email recovery: root's link is the only way out of having no
  passkey. A person sees only their own passkeys; an administrator sees
  nobody else's. A challenge lives in gateway memory, is used up before its
  answer is looked at, and is good only for its purpose, in the browser
  that began it, for five minutes.
- The gateway writes what a link's redemption needs before it asks the
  broker, because the broker's commit cannot be undone and its reply can be
  lost: any role the grant conveys and the new passkey, marked pending. A pending
  passkey signs nobody in. An owner setup is settled by the broker's
  ledger alone, since the subject was made for that one redemption: an
  account under it means the redemption committed, and an unanswered
  question changes nothing. No account means it did not only once the
  broker refused that redemption itself or the grant can no longer be
  redeemed: a request the gateway sent can wait in the broker's socket and
  commit long after the gateway gave up on it, also across a gateway
  restart, so "no account yet" drops nothing before then. A recovery passkey becomes
  the person's only on the broker's own reply to the request that used the
  link, never on a later inference, because another holder of the same
  link would look the same. The link's secret is held only in the memory
  of the ceremony it began, never stored or logged. The owner's role is a
  designation whose actor is root: host apply, which converges only
  site.json's roles, leaves it alone, the browser cannot revoke it, root's
  role operations end it or take it over. Root's recovery link must work
  for an owner the gateway has no record of. The passkey journal carries
  fixed words, the account name the broker gave and a credential's short
  fingerprint: never a subject, a credential id, a challenge, a name a
  person typed or any part of a link.
- The broker creates exactly one companion account per committed, admitted
  person (ADR 0040), records its UID in that binding, starts and stops only
  that person's companion socket and service, and deletes the companion with
  the person. It never adopts an account of the companion's name that the
  ledger does not record, and a companion that cannot be created or verified
  never refuses the person's login, route or the broker's start: the person
  and their companion fail separately.
- Removing a person (Jari, 2026-11-21) is the broker's only account
  deletion and the one way a binding leaves its ledger. It acts only on a
  committed binding with a durable removal entry, of a subject no source
  admits, on the gateway's administrator request, root's control socket or
  its own due-time check, and every host step takes the committed UID and
  name, never a name, path or UID from a request. Stage 1 alone ends the
  person's own user manager and processes, the one case where their native
  work must stop; it never touches the home. Every step observes before it
  acts so the removal is repeated, not resumed from a journal; a second
  deletion journal or a retired-UID ledger is the rejected design. A UID
  returns to the pool only with the binding, and is reused only while the
  kernel charges it nothing. The product never hands a home, an archive or
  a listing of it to the administrator: what is in a home is the person's,
  and the removal dialog shows only its size. The gateway never revokes the
  `gh` token, which would need the OAuth client secret beside a person's
  native credential. The daemon's disconnect-everything route is the
  gateway's own request only, never mounted on the agent listener or proxied
  from a browser; it uses only the person's own credentials and answers
  counts per provider, never an account name. Its GitLab revocation is the
  one write the forge HTTP client may make. The gateway's removal record
  lives only while the person can still be restored (Jari, 2026-11-21): it
  goes on cancel and on completion, when the gateway also drops the
  subject's receipt, designation, site key copy and deny, so nothing of the
  removed person meets a later account of the same GitHub id.
- The site onboarding configuration (default repositories, integration steps,
  AI offer) is gateway administration state, written only by a current
  administrator's browser session or root's control socket under one version,
  never by `host apply` and never world-readable. A daemon receives only the
  part a request needs, inside requests the gateway builds itself, and that
  part can only select among the person's own native actions. The
  person-side read never carries the default repositories. `required` removes
  a step's skip action and gates no access. Server location and model world are
  gateway settings: only a current administrator can write them, and a signed-in
  person can read them. Validate the world, onboarding suggestion and site key
  against one another under the same writer lock. The world filters onboarding;
  it is not an authorization rule for the person's Pi, daemon or existing models.
- The site's note instruction (`instructions` in that configuration) is
  presentation only and reaches no daemon. The browser shows it to the
  person whole, inside Habitat's fixed frame, and puts it unsent in a new
  conversation's field; it becomes a prompt only when the person sends it,
  in that one conversation, and their own agent writes the note with its own
  tools. It is never made a standing prompt, a file the host writes into a
  home, or anything a person's agent reads without the person seeing it. It
  stays plain text within its bound so that what the person sees is what the
  agent gets.
- Default repositories are imported once, by the person's own daemon with the
  person's own `gh`, in the login in which the broker created the binding
  (`ensure` replies `created` only then). The gateway first checks each
  default with that login's transient token, so a default the person cannot
  read, or whose check failed, never enters their UID; the token is used for
  nothing else and never persisted, logged or returned. Later logins carry no
  plan, so a deleted default workspace is not imported again. The per-subject
  record of that sign-in is the only source of the person's filtered plan
  afterwards, never the browser or the current configuration.
- That record is also the administrator's sign-in receipt. With the site
  key's copies record it is the only cross-user onboarding fact. It holds
  facts about the site's own defaults and key only: the gateway's own check,
  the handoff reply, `unknown` where that reply is missing or ambiguous. It
  is written once and never updated, so it says a clone was handed over, not
  that it finished. Only administrators' reads carry it (the access list,
  root's `admin users list` and `admin access list`); a person-side read
  derives at most `ai_key_seeded` from it. Showing it adds no listener, home
  read or daemon query on the administrator's behalf: what happened
  afterwards in a home is the person's own.
- The GitHub token is held transiently by the gateway and handed once to the
  daemon. It is never persisted, logged or returned to the browser. A
  partial or uncertain native setup creates no web session, a later login
  reobserves native state instead of replaying a token, and an existing `gh`
  authorization for another identity, or credential storage that cannot be
  verified as safe, stops login rather than being replaced.
  The gateway may revoke only the token of the login in hand, and only when
  the daemon answers that gh positively holds another one; a lost or uncertain
  answer revokes nothing, and a native credential is never revoked or
  replaced to make room.
  An ordinary sign-in keeps gh's working login of the same account. Only the
  person's explicit reconnect replaces it: the gateway accepts that intent
  only from a same-origin start by a session of the account that then signs
  in, and the daemon replaces only gh's sole account, only when it positively
  holds another token, and only while its files are unchanged since it was
  classified. The old
  token is not revoked, because revoking it would carry a native credential
  out of the person's account to the gateway; once gh's store is
  overwritten it exists nowhere on the host.
  The token gh receives must not expire, because gh cannot refresh another
  app's token. Habitat therefore holds no refresh token, and the gateway
  does not become a refresher: an OAuth app that issues expiring tokens is
  an installation defect, which the gateway reports at sign-in.
- For explicit browser repair of organisation sign-in, the per-user daemon
  can replace the active `github.com` file credential. Normally it rechecks
  that the repository's SAML refusal named GitHub CLI's OAuth client ID.
  For a GitHub broker subject signed in directly with OIDC, the old
  credential may be from the former site's OAuth app: require the SAML
  refusal and prove that the staged CLI credential reads that exact
  repository before switching apps. The gateway
  asserts the OIDC session on the trusted daemon request, never from a
  browser-provided header. This is not a sign-in or a binding change. A
  GitHub broker subject retained after migration still pins the GitHub
  account by numeric ID. Use a disposable private `gh` configuration; the
  gateway and browser never receive a credential. Only the same GitHub
  account with all its previous scopes can be installed. Keep the existing file live
  until the native writer locks are held; compare the refused credential
  immediately before atomically replacing its two active token fields and
  keep all other settings. Native `gh` does not share these locks: the
  remaining same-user check-to-rename window is accepted to let people
  restore access without a terminal, not as permission to guess at keyring
  storage or overwrite a detected native change. Clean the staging directory
  after an attempt and at daemon startup.
- An integration's token or password lives only in its tool's own store in
  the person's home; the daemon writes an app password there and keeps no
  copy, and the host keeps no list of connections. The browser pastes a
  provider redirect only as a loopback address, handed only to the tool the
  attempt started. A DAV password goes only to the host the person entered
  and hosts under its registrable domain, over HTTPS, after the dial-time
  rule; only the connect-time discovery follows a redirect or principal href,
  and every later request uses the stored URL without following one.
  `~/.local/state/open-habitat/sync-at-boot` exists exactly
  while the person has a syncing account; it is the one thing the root broker
  may look at in a home, and only for whether it exists.
- Zoom's public app only admits the exact user-level meeting scopes and the
  one signed-in host. Keep both rotating tokens in the private adapter;
  never give a model a host start URL. Check meeting ownership before a
  read or deletion and require the browser permission hook for deletion.
  A durable pending creation receipt is not evidence that no meeting was
  made; keep it across reconnects and restarts and never dispatch it again.
- A Microsoft connection is a user in one organisation. Its name is
  `<address>~<tenant GUID>`, lowercase and one path segment, and every store,
  Pi entry's `--account`, the daemon's Microsoft endpoint and the catalog key
  it by that name; `~` is outside the address alphabet, so a name and an
  address cannot imitate each other. The address is only a label: who signed
  in is decided by Microsoft's immutable identifiers (MSAL's account in the
  chosen tenant, its tenant-local id equal to Graph `/me`'s `id`, and the
  `homeAccountId` pinned in the connection's entries), never by comparing a
  user name, UPN or mail, and one cache holds one account. Every authority a
  sign-in, refresh or verification uses is `login.microsoftonline.com/<tenant
  GUID>`; `common`, `organizations`, `consumers` and domain names are never
  accepted. A connection is never moved to another tenant: when the operator
  has no application at its tenant it reports `tenant_removed`, its tools stop
  and nothing is redeemed anywhere else, and a sign-in at another tenant makes
  another connection. The browser and agents name a connection by its address
  and `tenant_id`, never by its name; the same address may be connected in
  several organisations.
- A Microsoft folder pin authorizes one selected tree per connection, not
  whole-drive sync. Keep one writer across restarts, excluding even an
  interrupted legacy sync on that drive. Bind each pass to the immutable
  account, grant, drive and item IDs; stop and join it before rebinding.
  A path, an address or a later login cannot authorize replay of old work.
  The browser chooses opaque items, never paths or transfer URLs. Serialize
  native cache rotation with MCP, resume MCP before transferring, and keep
  bearers and preauthenticated URLs inside the transfer adapter.
- A listing is not proof of membership or deletion. Resolve ancestry by ID
  across complete Graph delta pages, recheck before writing and rebuild an
  expired cursor against the saved common versions. Advance it only with
  durable outcomes or pending work. Compare versions and byte digests, not
  clocks: preserve both sides of a conflict. Credit a fetched file only
  against its verified receipt and unchanged bytes. Charge peak staging
  against both free space and any required kernel quota; unknown room is
  not permission. Publish only verified private staging without replacing
  local work, because an estimate reserves no space.
- A local unlink, rename or Stop never authorizes a cloud delete. Create
  only on fail-if-present terms. Keep replacement disabled until two writers
  on both OneDrive for Business and SharePoint prove stale final commits
  fail and the winning bytes survive; a session-opening check is too early.
  Consent to push an edit covers only the reviewed bytes and cloud version.
  Read back an uncertain write before any retry, even after restart. Stop
  must account for late edits and detach before cleanup; keep unverified
  files recoverable rather than deleting the tree or claiming it is current.
- Which organisation a Microsoft application serves is read from root's file
  alone at every connect, refresh and tool call: each single-tenant section
  serves its own tenant at its level, and the shared (multi-tenant) sections
  serve, at every level still empty, exactly the tenants on the
  `microsoft_tenants` list. Nothing a request carries adds a tenant. A shared
  section's `tenant_id` is the tenant that owns the registration and is never
  an authority on its own account. The list is not a security boundary: a
  shared application's refresh token is bound to the person and the
  application, not to one organisation, so the list governs what Habitat's
  own paths do and promises a client nothing about what a program running as
  the person can reach. Wording that presents it as isolation between
  clients is a defect. Removing an organisation stops its connections and
  deletes nothing in any home.
- Host apply owns only the `tools` section of
  `/opt/open-habitat/integrations.json`, derived from the pinned integrations
  profile. The application sections beside it (Google, Microsoft, Dropbox, Zoom)
  are root's, and the broker writes one of them, or adds, relabels or
  removes one organisation of the `microsoft_tenants` list, on the gateway's
  request
  (Jari, 2026-10-24, the ADR 0030 pattern): only after the gateway's current
  administrator check, only while root's site.json `integrations.browser_setup`
  (default on) is published as on, and only under the host operation lock that
  apply, prepare and upgrade hold. It splices exactly that one member (for the
  list, one entry of it, refusing a list root wrote that the daemons would
  refuse rather than rewriting it), keeps every other byte, never creates the
  file or touches `tools`, and records who asked against the exact section
  bytes or label, so a hand edit reads as root's. A broker request stays
  within one protocol message; only its integrations reply may be larger. Apply
  copies the application sections' bytes unchanged, refuses a file it cannot
  parse rather than replacing it, and never takes app credentials into the
  site file, a plan or a receipt. A secret crosses from the browser through
  the gateway to the broker once per write; nothing returns, logs or keeps it,
  and lists carry only the public client ids. The daemon trusts the file
  because only root writes it: the gateway never writes it, and no daemon
  request can cause a write.
- Without iron, the person's model-provider keys live in Pi's `auth.json`
  and the gateway forwards the write. With iron the gateway files the key
  through `sitekeys/`; the daemon gets the proxy token. Replies carry
  presence and at most a four-character suffix; configured references are
  never resolved.
- The site AI key, the site Soniox key and the site web search key are the
  gateway's only persistent site provider credentials. Adding another is an
  architecture decision. The site AI key
  lives in a gateway-UID `0600` file of its own, never in administration
  state, a receipt, a log or a reply beyond provider, suffix
  and time, and is written only by a current administrator's browser session
  or root's control socket. `offer` is `site_key` exactly while it is stored.
  It is handed over once, in the handoff of the login whose `ensure` replied
  `created`, and the person's daemon writes it only where their Pi has no
  credential for that provider, deciding under Pi's own file lock; it never
  replaces a credential the person has. Later logins never seed, nothing
  retries, and native Pi status, not the receipt, decides whether the AI step
  shows. Because a seeded person's Pi is usable before they walk the route,
  the person-side read says `ai_key_seeded` from the receipt and the browser
  walks the route until the person's own first-route mark exists in their
  home, written only by their daemon. The gateway never records whether a
  route was walked: there is no host-side onboarding registry. Without iron,
  a seeded copy is the person's own native credential and cannot be recalled.
  Behind iron, the daemon gets the person's token instead.
- Giving the site key to people who joined earlier, and replacing copies when
  the key changes (Jari, 2026-10-24), happens only in the person's own
  daemon, reached through the broker's `authorize` route after the gateway's
  administrator check, never by the gateway or broker touching a home. The
  gateway's record of copies holds salted fingerprints and times only, in a
  gateway-UID `0600` file of its own, never a key, and says what was given,
  not what a Pi holds. The daemon compares the fingerprints in its own UID
  and answers one word (`absent`, `current`, `earlier`, `own`); nothing
  derived from a person's own credential leaves it, and the administrator
  never learns its kind. It writes, under Pi's lock, only where the provider
  has no entry or exactly an earlier site key. Asking happens only on an
  explicit administrator action or a key change, once; nothing retries, and
  an unanswered write is uncertain. A new key of the same provider replaces
  every recorded earlier copy; removing the key recalls nothing. The daemon's
  route is the gateway's own request, never proxied from a browser.
- A person's Soniox key and its region live only in
  `~/.config/soniox/key.json` (0600), which the product names because Soniox
  has no native store; the daemon is its only product writer, and replies
  carry presence, region, source and at most the four-character suffix. The
  site Soniox key (Jari, 2026-10-27) follows the site AI key's rules: a
  gateway-UID `0600` file of its own, written only by a current
  administrator's browser session, read back as region, suffix and time,
  and given only through the person's own daemon (in the login whose
  `ensure` replied `created`, and to every joined person, once, when an
  administrator sets it). The daemon writes it only where the file is
  absent or is itself an earlier site copy (`source: "site"`), never over
  a key the person saved; nothing retries and removing the key recalls
  nothing. The gateway never uses the key or mints from it. Neither key is
  stored before Soniox has taken it, under the region it took it in, and
  the browser never chooses that region; for the site key the gateway asks
  the setting administrator's own daemon, which stores nothing from the
  check. A daemon may correct the region in its own key file when a mint
  succeeds only in the other region.
- A person's web search key file is `~/.config/web-search/key.json` (0600),
  which the core runtime's search extension reads natively; the daemon is
  its only product writer and removes the extension's refusal mark
  (`state.json`) when it writes a key. Where the installation runs its
  iron-proxy (ADR 0044; `ironproxy/`, `open-habitat iron exec`, unit
  `open-habitat-iron.service`), the file's `api_key` is the person's proxy
  token, with the real key's last four characters as `suffix`, and the real
  key exists only in iron's files (`<gateway state>/iron/keys/own-<name>`, or
  the gateway's `site-search-key.json` for the shared key), which only the
  gateway's account reads. The gateway is the only writer of those files and
  of iron's configuration, and the only caller of iron's management API; the
  person's daemon never learns a key it was not typed, and a daemon is never
  given a key where iron runs, only the token. Replies carry presence,
  service, source, at most the four-character suffix, the mark only when it
  names this key's SHA-256 and service, and the extension's own list of
  providers that search natively, never a table of the product's. Where no iron has ever
  run (its state directory is absent) the daemon saves the key itself as
  before; where one has run but does not answer, no key is saved. The site web search
  key (Jari, 2026-11-23) follows the site Soniox key's rules line by line,
  with the service in place of the region: one trial search on the person's
  or the setting administrator's own daemon before anything is stored, a
  gift only where there is no key or an earlier site copy, and, behind iron,
  removal ends searching with it. Search uses one service at a time, so a key
  for the other service replaces the stored one and its site copies. Staan is
  reserved: no route accepts a key for a service without a trial search.
- The person's own agent instructions (Jari, 2026-11-21) are
  `~/.pi/agent/AGENTS.md`, which Pi reads natively; the daemon reads and
  writes that one fixed file as the person and never a path from a request.
  A write replaces the file only when the version the browser read still
  matches, or creates it only while it is absent; it never forces, retries
  or merges, and merging is the browser's. A link, a hard-linked or special
  file, or anything but UTF-8 text without CR or NUL is refused, never
  followed or rewritten. Claude's `~/.claude/CLAUDE.md` is created with the
  one import line only together with a new instructions file and only where
  it is absent; an existing Claude file is read, to say whether Claude reads
  the instructions, and never changed. The host keeps no copy, history or
  record of either file.
- The browser shell runs as the person through the person's daemon, as Pi's
  bash already does; it grants nothing new. The gateway accepts its upgrade
  only from the exact app Origin, dials the daemon only after the session's
  CSRF proof arrives as the first message, caps terminals per session, and
  closes every relayed terminal when its session ends. A terminal never
  reaches another person's daemon or tmux server, and no shell-specific
  re-authentication is asked (Jari, 2026-10-19).
- The workspace editor (code-server) is never served on the app's origin:
  code-server runs extension and webview code on its own origin, and on the
  app's it could use the app session. It has a separate, configured editor
  origin whose only authority is an editor session the app hands off with a
  one-time token: it relays to the same person's daemon editor and nothing
  else, ends with its app session, and lives in gateway memory only. The app
  cookie is never accepted on the editor origin nor the editor cookie on the
  app's; only the editor origin may be framed, and only by the app's origin.
  Each authenticated provider identity has its own editor subdomain. Neither
  grants nor editor cookies authorize another identity's host: clearing storage
  cannot isolate a still-running document in a shared browser profile. The
  configured base editor host never carries a person's editor session.
- Pi tool restrictions and approval prompts are guardrails inside the
  person's UID, not a sandbox. Observing a terminal Pi gives the daemon no
  ownership of it, and the daemon never reads another user's process
  details. In-place reload is owner-only and may use only the managed
  workspace trust rule, checked anew by the daemon. Pi's reload keeps the
  launch trust bit and does not re-run the native trust hooks. Do not treat
  that bit or a saved approval outside the managed rule as reload authority.
  The rebuilt companion must retain the launch-only membership record inside
  Pi, not in the environment inherited by tools, and restore the approval
  hooks before another turn can start.

Native truth:

- No workspace registry, history, title, summary, observation or parallel
  native-tool settings store of our own, and no cache without a measured performance problem; an
  in-memory derivation must be rebuildable from native files. Nothing about
  a worktree or an integration connection is stored by the host. The editor
  choice is ordinary personal configuration: only the mapped daemon reads and
  writes it as the person, never the gateway or a host-wide settings store.
- Reading never starts Pi: opening, scrolling, reconnecting and status reads
  start nothing. Only a send or an explicit start does, after the ownership
  proof; terminal history stays read-only. The person's first typed
  character in a resting conversation is such a start: a wake, without a
  turn, that answers with a running or starting Pi rather than a conflict or
  a second child. No countdown on opening. Habitat wakes a stopped
  conversation on its own only when it was waiting (Jari, 2026-10-30): the
  branch shows a waking background process cut off with Pi, and that wait
  has ended (its own runs settled, or it was not a run wait). The person's
  stop, which the companion records in the branch, and archive always win;
  the turn carries only the companion's catch-up built from native facts,
  never text from the daemon, and nothing the agent did is re-run.
- A resting conversation's report is Habitat's, not the agent's: the stop
  time and cause the daemon saw (kept in memory with the handle; no handle
  means the daemon's restart), and Taskfleet's own records read as the
  person. The card and the agent's catch-up apply one rule to Taskfleet
  (`unreportedRuns` and the companion's `readSpinoffs`), so the agent is
  told what the person saw. A rest is news only when work was cut off (a
  background process, or a turn the branch leaves unfinished), something
  settled, or Taskfleet could not be read; otherwise there is no card and no
  catch-up, whatever the cause (Jari, 2026-10-28). A missing Taskfleet
  binary is an empty inventory, not an unread one.
- The idle stop waits ten minutes from the later of Pi's last observed work
  and the browser's last presence report for that conversation; a person
  writing or working beside it is not away. A Pi that waits on something, a
  background process of its own or a Taskfleet run its conversation created
  that still works, is not stopped for idleness at all (Jari, 2026-10-30);
  memory stays bounded by the per-person limit, because a Pi held only by a
  run still yields its place, after the truly idle. A room stop does not
  wait for absence, it only prefers the conversation seen longest ago.
- An uncertain outcome stays uncertain. A missing receipt is not a
  rejection, a 503 does not mean nothing happened, an unavailable inventory
  is not an empty one, and neither the daemon nor the browser ever repeats a
  write, a prompt or a code submission automatically.
- One writer per browser conversation; an uncertain writer observation
  blocks the write.
- Taskfleet owns spinoffs: the daemon never starts, merges or writes to one
  for the browser, and reads its records read-only. The browser shell
  shows a Taskfleet tmux window only by reading its pane: it attaches no
  tmux client and makes no session or hook on Taskfleet's server, and no
  browser input reaches it. (A read-only, ignore-size client still sized the
  window once Taskfleet's own client left, and a view session's detach hook
  with `destroy-unattached` lost the whole tmux 3.6 server.)
- Shells are tmux's: the daemon keeps no list, buffer or record of them, and
  listing them never starts a tmux server.
- Destruction is explicit. A workspace goes to the freedesktop Trash, and
  permanent deletion happens only from the Trash on an explicit request bound
  to the observed listing; a clean, fully pushed clone is the one outright deletion. An interrupted
  clone is only restarted or removed when the person asks. Nothing is
  purged automatically, and removal never follows a symlink or crosses a
  filesystem.
- Worktree review dates and opt-in are advisory, not permission to remove
  anything. A future automatic cleanup needs fresh, explicit removal consent
  and a proof that a native writer cannot lose work through the final unlink;
  the daemon's managed-workspace fence and a rename do not fence open native
  handles. Taskfleet owns disposal of its own worktrees.
- Tokens, native error text and credential-bearing remote URLs never cross
  the contract; native failures reach the browser as fixed codes. The one
  exception (Jari, 2026-10-27) is Soniox's temporary key for one dictation,
  so the browser can stream audio straight to Soniox: the person's own
  daemon mints it with their Soniox key, `single_use`, valid for at most
  60 s to open a stream, capped by the session ceiling
  (`max_session_duration_seconds` 600) and usable only for
  `transcribe_websocket`. It is returned only to the session that asked,
  never logged or stored, and the long-lived key never leaves the home.
- Service diagnostics (JSONL on stderr, one journal per service) carry the
  component, event, outcome and a fixed reason, never raw errors,
  credentials, user content or command output. They are operational
  observations, not an audit trail.

## Traps

Two traps are worth knowing before touching this code.

`SO_PEERCRED` on a connection to a systemd-created socket reports PID 1 as
root, not the daemon that accepts, which is why the gateway verifies the socket
from the file system (`udssecure.Mapped`) and the daemon verifies the gateway
from the accepted connection. A test-mode dial to a locally bound socket sees
the daemon UID as peer, which is why `transport` has two branches there; they
look redundant and are not.

Almost everything here is `//go:build linux`; `nativegh/`, `transport/` and
`udssecure/` have no portable files at all, and `cli/`, `core/` and `gateway/`
do not build without them, so on a Mac `go vet ./...` and `go test ./...` fail
outright rather than run. Development hosts are normally Linux, so this bites
when checking on a Mac. Several tests also skip when the runner is
not root, the filesystem lacks POSIX ACLs, or no nonroot mapped UID exists;
their `t.Skip` messages say which. The disposable QEMU guests in
`scripts/vm-test.sh` are where those paths are actually proven, so a green
`go test` on the dev box covers less than it looks, and after provisioning or
ACL changes it is worth running with `-v` to see what was skipped.

Generated-contract drift only arises when `contracts/v1/` or
`cmd/contractgen` changed; the generated check catches it. Test selection and
the full-gate policy are in the root `TESTING.md`.

Pi RPC (1.3.0 through 1.5.2) serializes assistant deltas without cumulative
`partial` snapshots. `toolcall_start` supplies the tool identity; later
argument deltas do not. The
process relay therefore scopes identity to the current assistant message, and
status diagnostics are an allowlisted signal tail, not raw native frames.
Process selection in the browser retains the same owner/start-time fence as
HTTP controls: a selected short ID alone can silently become a different record.

The browser text editor has no execution or preview authority: CodeMirror is
a trusted bundled library; workspace text stays data, never project
plugins, HTML previews, language-server processes or package execution. Its
file backend belongs only to the mapped UID daemon. It is not a home file
server, filesystem registry or cache. Gateway relaying gives no filesystem
access. The save observation detects changes but cannot provide global CAS
against uncooperative native writers; do not promise exclusion or add force
writes, autosave or automatic retries to disguise this limitation.
