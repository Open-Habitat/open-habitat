package cli

import (
	"fmt"
	"sort"
	"strings"

	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

type helpSpec struct {
	path, description, example string
	flags                      []string
}

var helpSpecs = []helpSpec{
	{"host config path", "Inspect the site selector and fixed trusted release, key and operation paths; no environment overrides", "host config path --json", []string{"--site"}},
	{"host config show", "Read the effective site and its provenance; protected references only, never secret contents", "host config show --site /etc/open-habitat/site.json --json", []string{"--site"}},
	{"host check", "Read-only site/host checks; optional browser problems are warnings; blocked exit 1 has error.result.data", "host check --site /etc/open-habitat/site.json --json", []string{"--site"}},
	{"host browser check", "Verify the optional server Chrome without writes or network; can run without root", "host browser check --json", nil},
	{"host browser install", "As root, add or repair optional Chrome without restarting services; live uses --output=jsonl (SIGINT 130, SIGTERM 143)", "host browser install --dry-run --json", []string{"--dry-run", "--output=jsonl"}},
	{"host audit show", "Root only: show retained gateway security events and anonymous public reads counted by UTC day and link ID", "host audit show --json", nil},
	{"host owner revoke", "Root only: end the named local link owner's Habitat access, sessions and daemon without deleting their Linux account, home or native user processes. Ends outstanding recovery links. Retry the same subject after failure; the next sign-in-link can set up a new owner. Find the subject with admin access list --json", "host owner revoke local:aaaaaaaaaaaaaaaaaaaaaaaaaa --dry-run --json", []string{"--dry-run"}},
	{"host plan", "Read-only observation fingerprint and typed qualification checks; approve only an approvable plan", "host plan --site /etc/open-habitat/site.json --json", []string{"--site"}},
	{"host sign-in-link", "Root only: make a sign-in link (30 minutes, one use). Without --person, set up or recover the owner on a local or OIDC installation. On a local installation, --person <linux-account> recovers that admitted local account, never creates one. A new link ends an earlier one for the same account only. The link is a credential, printed once; give it privately to the verified recipient", "host sign-in-link --person example-guest --dry-run --json", []string{"--site", "--person", "--dry-run"}},
	{"host apply", "Install or converge the qualified declared site under the operation lock; same-input continuation and verified no-op repeat; live form requires --approved-plan and --output=jsonl (not --json)", "host apply --site /etc/open-habitat/site.json --dry-run --json", []string{"--site", "--approved-plan", "--dry-run", "--output=jsonl"}},
	{"host upgrade", "Stage an authenticated named successor, then invoke its immutable owner_binary to perform explicitly approved maintenance; fixed-forward only", "host upgrade --site /etc/open-habitat/site.json --dry-run --json", []string{"--site", "--approved-plan", "--approve-maintenance", "--approve-interruption", "--lead-time", "--immediate", "--dry-run", "--output=jsonl"}},
	{"host prepare", "Plan and execute bounded EDQUOT preparation, numeric-GID policy files and disruptive proc/logind/polkit restarts; verified session_restarting continuation uses a fresh preview approval; no listener instance or host activation; real form requires --approved-plan, --approve-disruption and --output=jsonl", "host prepare --site /etc/open-habitat/site.json --dry-run --json", []string{"--site", "--approved-plan", "--approve-disruption", "--dry-run", "--output=jsonl"}},
	{"host operation show", "Read root-only durable phase intent, not proof of host action completion", "host operation show 00000000000000000000000000000001 --json", nil},
	{"agent history list", "Discover native histories, or read/export one explicit conversation", "agent history list --output histories.jsonl --json", []string{"--conversation", "--output"}},
	{"agent history-block show", "Read a revision-bound block; export all remaining chunks to JSONL", "agent history-block show --conversation pi:00000000-0000-4000-8000-000000000001 --entry entry1 --block 0 --revision rev_example --output block.jsonl --json", []string{"--conversation", "--entry", "--block", "--revision", "--offset", "--output"}},
	{"agent receipt show", "Read the original command acknowledgement, not turn completion", "agent receipt show --conversation pi:00000000-0000-4000-8000-000000000001 --command 00000000-0000-4000-8000-000000000002 --json", []string{"--conversation", "--command"}},
	{"agent process list", "Read owned process inventory and owner-generation/token fences", "agent process list --conversation pi:00000000-0000-4000-8000-000000000001 --output processes.jsonl --json", []string{"--conversation", "--output"}},
	{"agent process show", "Read a selected process output tail with both ownership fences", "agent process show --conversation pi:00000000-0000-4000-8000-000000000001 --process proc_abcd --owner-generation GENERATION --process-token pt_1000 --output output.jsonl --json", []string{"--conversation", "--process", "--owner-generation", "--process-token", "--tail-lines", "--output"}},
	{"agent process stop", "Stop exactly the selected process; --force requests immediate kill", "agent process stop --conversation pi:00000000-0000-4000-8000-000000000001 --process proc_abcd --owner-generation GENERATION --process-token pt_1000 --json", []string{"--conversation", "--process", "--owner-generation", "--process-token", "--force", "--dry-run"}},
	{"agent process delete", "Clear only finished process records of the selected owner generation", "agent process delete --conversation pi:00000000-0000-4000-8000-000000000001 --owner-generation GENERATION --finished-only --json", []string{"--conversation", "--owner-generation", "--finished-only", "--dry-run"}},
	{"agent attachment create", "Register bytes in the native attachments directory (1..20 MiB)", "agent attachment create --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent attachment show", "Download registered bytes into a private new file, never inline", "agent attachment show --attachment 00000000-0000-4000-8000-000000000001 --output image.png --json", []string{"--attachment", "--output"}},

	{"agent calendar list", "Read a period across connected CalDAV calendars, expanding repeating events", "agent calendar list --from 2027-03-01 --to 2027-04-01 --timezone Europe/Helsinki --json", []string{"--from", "--to", "--timezone", "--account"}},
	{"agent calendar show", "Read a CalDAV event or unexpanded series, including its current version", "agent calendar show --account person@example.test --calendar /calendars/home/ --event /calendars/home/example.ics --timezone Europe/Helsinki --json", []string{"--account", "--calendar", "--event", "--timezone"}},
	{"agent calendar create", "Create one CalDAV event with a replay key and no replacement of existing data", "agent calendar create --account person@example.test --calendar /calendars/home/ --title Example --start 2027-03-15 --end 2027-03-16 --idempotency-key example-123 --dry-run --json", []string{"--account", "--calendar", "--title", "--start", "--end", "--description", "--location", "--idempotency-key", "--attendees", "--allow-notices", "--dry-run"}},
	{"agent calendar update", "Change an event only at the version you read", `agent calendar update --account person@example.test --calendar /calendars/home/ --event /calendars/home/example.ics --timezone UTC --if-match '"version-1"' --title Updated --dry-run --json`, []string{"--account", "--calendar", "--event", "--timezone", "--if-match", "--title", "--start", "--end", "--description", "--location", "--occurrence", "--series", "--allow-notices", "--dry-run"}},
	{"agent calendar delete", "Delete an event only at the version you read", `agent calendar delete --account person@example.test --calendar /calendars/home/ --event /calendars/home/example.ics --timezone UTC --if-match '"version-1"' --dry-run --json`, []string{"--account", "--calendar", "--event", "--timezone", "--if-match", "--occurrence", "--series", "--allow-notices", "--yes", "--dry-run"}},
	{"agent integration list", "Read native accounts and sync state; no login tokens", "agent integration list --json", nil},
	{"agent site-api list", "List the site's shared API services with the proxy address, CA file and each service's routing facts", "agent site-api list --json", nil},
	{"agent question answer", "Answer the observed pending native question in a conversation", "agent question answer --conversation pi:00000000-0000-4000-8000-000000000001 --input-file - --json", []string{"--conversation", "--input-file", "--dry-run"}},
	{"agent question cancel", "Cancel the observed pending native question in a conversation", "agent question cancel --conversation pi:00000000-0000-4000-8000-000000000001 --input-file - --json", []string{"--conversation", "--input-file", "--dry-run"}},
	{"agent integration-login create", "Start an own-UID OAuth sign-in for a mail, calendar or cloud provider and give the person the URL or device code", "agent integration-login create --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent integration-login show", "Observe own-UID OAuth attempt, never a browser lease", "agent integration-login show --json", nil},
	{"agent integration-login approval", "Read Microsoft's organisation approval link, app ID, what a level allows in words and what Unverified means; never writes or starts a sign-in", "agent integration-login approval --level read --json", []string{"--level", "--tenant-id", "--account-type"}},
	{"agent integration-login update", "Submit the person's answer to an own-UID OAuth attempt", "agent integration-login update --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent integration-login delete", "Cancel an own-UID OAuth attempt; not grant revocation", "agent integration-login delete --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent pi-login create", "Start Pi's device-code sign-in and give the person the URI and code", "agent pi-login create --json", []string{"--dry-run"}},
	{"agent pi-login show", "Observe the exact own-UID Pi attempt from create", "agent pi-login show --attempt 00000000000000000000000000000001 --json", []string{"--attempt"}},
	{"agent pi-login delete", "Cancel the exact own-UID Pi sign-in attempt; not logout", "agent pi-login delete --attempt 00000000000000000000000000000001 --json", []string{"--attempt", "--dry-run"}},
	{"agent claude-login create", "Start the Claude subscription sign-in and give the person the browser URL", "agent claude-login create --json", []string{"--dry-run"}},
	{"agent claude-login show", "Read own-UID Claude attempt or native subscription presence", "agent claude-login show --json", nil},
	{"agent claude-login update", "Submit the one-time Claude code the person returned", "agent claude-login update --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent claude-login delete", "Cancel an own-UID Claude sign-in attempt; not logout", "agent claude-login delete --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent google-login create", "Start the Google AI Ultra plan sign-in through Pi and give the person the browser URL", "agent google-login create --json", []string{"--dry-run"}},
	{"agent google-login show", "Read own-UID Google attempt or native plan sign-in presence", "agent google-login show --json", nil},
	{"agent google-login update", "Submit the callback address Google sent the person's browser to", "agent google-login update --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent google-login delete", "Cancel an own-UID Google sign-in attempt; not sign-out", "agent google-login delete --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent mail inboxes", "Read the newest messages from all connected inboxes without marking them read", "agent mail inboxes --json", nil},
	{"agent mail folders", "Read the folders and their roles across connected mailboxes", "agent mail folders --json", nil},
	{"agent mail draft", "Save an IMAP or Microsoft draft once, without sending", "agent mail draft --idempotency-key 00000000-0000-4000-8000-000000000001 --input-file - --json", []string{"--idempotency-key", "--input-file", "--dry-run"}},
	{"agent integration-account create", "Connect an IMAP or CalDAV/CardDAV account with a password", "agent integration-account create --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent integration-account update", "Change a connected account's password, sending settings or IMAP folder role", "agent integration-account update --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent integration-account delete", "Remove a password account from this account's native state", "agent integration-account delete --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent credential list", "Read Pi credential presence, never keys or references", "agent credential list --json", nil},
	{"agent credential update", "Save a literal API key for a registered model provider from protected raw input", "agent credential update --provider anthropic --secret-file - --json", []string{"--provider", "--secret-file", "--dry-run"}},
	{"agent credential delete", "Remove one provider's API key from native Pi auth if not held by the key proxy; subscriptions unchanged", "agent credential delete --provider openai --json", []string{"--provider", "--dry-run"}},
	{"agent code-host create", "Connect a Gitea or GitLab account with the person's personal access token", "agent code-host create --provider gitea --base-url https://gitea.example.test --secret-file - --json", []string{"--provider", "--base-url", "--secret-file", "--dry-run"}},
	{"agent code-host update", "Replace the token of one code-host connection with a new token of the same account", "agent code-host update --connection gitea_0123456789abcdef01234567 --secret-file - --json", []string{"--connection", "--secret-file", "--dry-run"}},
	{"agent code-host check", "Ask the server whether the stored token still works and may push; writes nothing", "agent code-host check --connection gitea_0123456789abcdef01234567 --json", []string{"--connection"}},
	{"agent code-host repair", "Register Git's credential helper again for a connection whose git state is not registered", "agent code-host repair --connection gitea_0123456789abcdef01234567 --json", []string{"--connection", "--dry-run"}},
	{"agent code-host delete", "Remove one connection's local tea or glab login; the token is not revoked on the server", "agent code-host delete --connection gitlab_0123456789abcdef01234567 --json", []string{"--connection", "--dry-run"}},
	{"agent speech-key show", "Read whether the person has a dictation (Soniox) key: presence, region, source (own or site) and at most its last four characters", "agent speech-key show --json", nil},
	{"agent speech-key update", "Save the person's own Soniox dictation key from protected raw input", "agent speech-key update --secret-file - --json", []string{"--secret-file", "--dry-run"}},
	{"agent speech-key delete", "Remove the dictation key file; dictation stops until a key is saved again", "agent speech-key delete --json", []string{"--dry-run"}},
	{"agent slack-key list", "List verified Slack workspace and user IDs through HTTPS Settings, from a trusted client outside the agent account; never returns a token", "agent slack-key list --origin https://app.example.org --session-file SESSION.json --json", []string{"--origin", "--session-file"}},
	{"agent slack-key update", "Verify and save a read-only Slack User OAuth Token behind iron; run only from a trusted client outside the agent account", "agent slack-key update --origin https://app.example.org --session-file SESSION.json --workspace TDEMO --user UDEMO --secret-file - --json", []string{"--origin", "--session-file", "--workspace", "--user", "--secret-file", "--dry-run"}},
	{"agent slack-key delete", "Disconnect a Slack workspace locally; revocation at Slack remains manual", "agent slack-key delete --origin https://app.example.org --session-file SESSION.json --workspace TDEMO --json", []string{"--origin", "--session-file", "--workspace", "--dry-run"}},
	{"agent slack channels", "List public and private channels, DMs and group DMs visible to the connected Slack user", "agent slack channels --workspace TDEMO --json", []string{"--workspace", "--cursor"}},
	{"agent slack history", "Read a page of history from a visible Slack channel or DM", "agent slack history --workspace TDEMO --channel CDEMO --json", []string{"--workspace", "--channel", "--cursor"}},
	{"agent slack thread", "Read replies to a Slack message by timestamp", "agent slack thread --workspace TDEMO --channel CDEMO --thread 123.000001 --json", []string{"--workspace", "--channel", "--thread", "--cursor"}},
	{"agent slack search", "Search Slack messages, channels and people as the connected Slack user", "agent slack search --workspace TDEMO --query project --json", []string{"--workspace", "--query", "--cursor"}},
	{"agent experimental list", "List this release's experimental features and your saved switches", "agent experimental list --json", nil},
	{"agent experimental update", "Change your own experimental switch; use an id from list and exactly one of --on or --off", "agent experimental update microsoft-folder-pin --on --json", []string{"--on", "--off", "--dry-run"}},
	{"agent recap-settings show", "Read the conversation recap settings Pi keeps in its settings.json", "agent recap-settings show --json", nil},
	{"agent recap-settings update", "Replace the recap settings with a complete document (every field of show's settings)", "agent recap-settings update --input-file - --json", []string{"--input-file", "--dry-run"}},
	{"agent conversation list", "List the rail's native-history conversations, including archived and not-yet-written ones, with title and lifecycle (live/resting/archived); never starts Pi", "agent conversation list --output conversations.jsonl --json", []string{"--output"}},
	{"agent conversation create", "Start a conversation; lost replies are uncertain, inspect list before acting", "agent conversation create --workspace ws_example123 --json", []string{"--workspace", "--title", "--provider", "--model", "--thinking", "--worktree", "--dry-run"}},
	{"agent conversation resume", "Resume after the existing native ownership and one-writer proof", "agent conversation resume --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation", "--dry-run"}},
	{"agent conversation stop", "Stop the daemon-owned Pi and its managed background processes (process tool)", "agent conversation stop --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation", "--dry-run"}},
	{"agent conversation delete", "Close only a fresh empty daemon-owned conversation, also one whose Pi never started", "agent conversation delete --conversation pi:00000000-0000-4000-8000-000000000001 --empty-only --json", []string{"--conversation", "--empty-only", "--dry-run"}},
	{"agent conversation update", "Set a title, archive from an explicit observation, or archive your own conversation after the reply", "agent conversation update --current --archived true --after-turn --json", []string{"--conversation", "--workspace", "--title", "--archived", "--previous-archive", "--observation-token", "--stop-process", "--stop-worker", "--end-sharing", "--skip-workers", "--dry-run", "--current", "--after-turn"}},
	{"agent archive show", "Read the native archive state and freshness token", "agent archive show --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation"}},
	{"agent continuation show", "Read native continuation eligibility without starting Pi", "agent continuation show --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation"}},
	{"agent message withdraw", "Take back a message still held by Habitat before handoff to Pi", "agent message withdraw --conversation pi:00000000-0000-4000-8000-000000000001 --message-id 00000000-0000-4000-8000-000000000002 --json", []string{"--conversation", "--message-id"}},
	{"agent message create", "Send, steer or follow up on an explicit own conversation", "agent message create --conversation pi:00000000-0000-4000-8000-000000000001 --idempotency-key 00000000-0000-4000-8000-000000000002 --text-file - --json", []string{"--conversation", "--idempotency-key", "--text-file", "--delivery", "--quote", "--dry-run"}},
	{"agent queue show", "Read status including queued and held messages", "agent queue show --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation"}},
	{"agent queue delete", "Clear the native queue or cancel held messages with --held", "agent queue delete --conversation pi:00000000-0000-4000-8000-000000000001 --idempotency-key 00000000-0000-4000-8000-000000000002 --json", []string{"--conversation", "--idempotency-key", "--held", "--dry-run"}},
	{"agent turn interrupt", "Interrupt the active turn without stopping Pi", "agent turn interrupt --conversation pi:00000000-0000-4000-8000-000000000001 --idempotency-key 00000000-0000-4000-8000-000000000002 --json", []string{"--conversation", "--idempotency-key", "--dry-run"}},
	{"agent handoff show", "Read the current personal conversation's offer as shown to the person, or why no card is visible; changes nothing", "agent handoff show --current --json", []string{"--current"}},
	{"agent handoff create", "Offer the person a prepared opening prompt for this conversation's next phase; only the person can start it", "agent handoff create --current --title 'Next phase' --preview 'Review the draft.' --text-file handoff.txt --idempotency-key 00000000-0000-4000-8000-000000000001 --json", []string{"--current", "--title", "--preview", "--text-file", "--idempotency-key", "--provider", "--model", "--thinking"}},
	{"agent title set", "Title the current conversation without a separate model call; a person's name wins", "agent title set --current --title 'Weekly report' --idempotency-key 00000000-0000-4000-8000-000000000001 --json", []string{"--current", "--title", "--idempotency-key", "--dry-run"}},
	{"agent recap show", "Read the latest native recap", "agent recap show --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation"}},
	{"agent recap create", "Generate a native recap; inspect recap show after an uncertain reply", "agent recap create --conversation pi:00000000-0000-4000-8000-000000000001 --json", []string{"--conversation", "--dry-run"}},
	{"agent model resolve", "Resolve a Taskfleet pre-launch request (protocol JSON on stdin and stdout)", "agent model resolve < request.json", nil},
	{"agent model list", "Read native Pi catalog and global defaults without starting Pi", "agent model list --json", nil},
	{"agent model update", "Select global defaults for future conversations; omitted thinking is preserved", "agent model update --provider openai-codex --model gpt-5.5 --thinking medium --json", []string{"--provider", "--model", "--thinking", "--dry-run"}},
	{"agent browser status", "Read browser state, windows, socket_path/ws_path, default download directory and skill_command", "agent browser status --json", nil},
	{"agent browser goto", "Open an own tab in the signed-in context and wait for navigation load; --tab reuses an explicit tab", "agent browser goto https://example.com --json", []string{"--tab", "--timeout-seconds", "--dry-run"}},
	{"agent browser text", "Read loaded page text (bounded to 200000 characters)", "agent browser text --tab 0123456789ABCDEF0123456789ABCDEF --json", []string{"--tab", "--frame", "--timeout-seconds"}},
	{"agent browser links", "Read loaded page links (bounded to 2000)", "agent browser links --tab 0123456789ABCDEF0123456789ABCDEF --json", []string{"--tab", "--frame", "--timeout-seconds"}},
	{"agent browser frames", "List the tab's frames (main document 0, iframes including cross-site ones) with the index, id and URL that --frame takes", "agent browser frames --tab 0123456789ABCDEF0123456789ABCDEF --json", []string{"--tab", "--timeout-seconds"}},
	{"agent browser click", "Real mouse click on one CSS or whitespace-normalized text match, or at explicit viewport coordinates", "agent browser click --tab 0123456789ABCDEF0123456789ABCDEF --text Save --within dialog --json", []string{"--tab", "--selector", "--text", "--within", "--x", "--y", "--frame", "--expect-download", "--name", "--timeout", "--timeout-seconds", "--dry-run"}},
	{"agent browser type", "Replace input/textarea value or contenteditable editing-host text from a UTF-8 file or stdin; never submits", "agent browser type --tab 0123456789ABCDEF0123456789ABCDEF --selector 'input[name=query]' --text-file query.txt --json", []string{"--tab", "--selector", "--text-file", "--frame", "--timeout-seconds", "--dry-run"}},
	{"agent browser upload", "Set local files on exactly one input[type=file] in the tab, iframes included; read as you, at most 32 files, 32 MiB each and 64 MiB in total; never submits", "agent browser upload --tab 0123456789ABCDEF0123456789ABCDEF --selector 'input[name=attachments]' --file receipt.pdf --file notes.txt --json", []string{"--tab", "--selector", "--file", "--frame", "--timeout-seconds", "--dry-run"}},
	{"agent browser screenshot", "Save a PNG in the default download directory; refuses existing names", "agent browser screenshot --tab 0123456789ABCDEF0123456789ABCDEF --name page.png --json", []string{"--tab", "--name", "--timeout-seconds", "--dry-run"}},
	{"agent browser download", "Fetch original HTTP(S) response using Chrome credentials (64 MiB max), never print the PDF viewer", "agent browser download https://example.com/receipt.pdf --tab 0123456789ABCDEF0123456789ABCDEF --name receipt.pdf --json", []string{"--tab", "--name", "--timeout-seconds", "--dry-run"}},
	{"agent browser tabs", "List page targets in the existing browser", "agent browser tabs --json", []string{"--timeout-seconds"}},
	{"agent browser close", "Close only the explicitly selected tab, not the browser", "agent browser close --tab 0123456789ABCDEF0123456789ABCDEF --json", []string{"--tab", "--timeout-seconds", "--dry-run"}},
	{"agent browser eval", "Evaluate JavaScript in the signed-in page; ask before consequential actions", "agent browser eval document.title --tab 0123456789ABCDEF0123456789ABCDEF --json", []string{"--tab", "--frame", "--timeout-seconds", "--dry-run"}},
	{"agent browser start", "Start the person's server browser if it is not running; it stops after a day unused", "agent browser start --json", nil},
	{"agent browser request", "Ask the person to handle one window (sign-in, MFA code); the window id comes from status; --clear withdraws the request", "agent browser request --text \"Enter the confirmation code\" --window 0123456789ABCDEF0123456789ABCDEF --json", []string{"--text", "--window", "--clear"}},
	{"version", "Show binary and skill provenance", "version --json", nil},
	{"config path", "Locate personal native settings (or explicit operator component)", "config path --json", []string{"--component"}},
	{"config show", "Inspect non-secret configuration and sources", "config show --json", []string{"--component"}},
	{"doctor", "Check personal setup, or inspect the server with --host (read-only by default)", "doctor --host --json", []string{"--component", "--host", "--site"}},
	{"gateway exec", "Run the gateway service", "gateway exec --config /etc/open-habitat/gateway.json --verbose", []string{"--config"}},
	{"daemon exec", "Run the per-user daemon with both activated sockets", "daemon exec --config /etc/open-habitat/daemon.json --verbose", []string{"--config"}},
	{"daemon browser-host", "Run the person's server browser; their daemon starts it as them with every path chosen", "daemon browser-host --dir /run/user/1000/open-habitat/browser --xvnc /usr/bin/Xtigervnc --chrome /opt/google/chrome/google-chrome --profile /home/a/.local/share/open-habitat/browser/profile --cache /home/a/.cache/open-habitat/browser", []string{"--dir", "--xvnc", "--chrome", "--profile", "--cache", "--idle-seconds", "--block-host"}},
	{"broker exec", "Run the root provisioning broker", "broker exec --verbose", nil},
	{"secrets status", "Read personal companion status through the HTTPS gateway; trusted Settings session and CSRF JSON on stdin only, outside the agent account", "secrets status --origin https://app.example.org --json", []string{"--origin"}},
	{"secrets signal-adapter", "The secrets companion's Signal child: speaks the companion's pipe protocol on stdio and drives the verified operator-installed signal-cli in the current directory; run only by the companion", "secrets signal-adapter", nil},
	{"secrets exec", "Run a person's secrets companion as its own account <person>-secrets, on its activated gateway-only control socket (systemd unit open-habitat-secrets@.service)", "secrets exec --person alice", []string{"--person"}},
	{"iron exec", "Run the installation's one iron-proxy (ADR 0044) as its service account: prepare its state directory and CA, publish the tunnel address and CA certificate, then start the pinned iron-proxy beside this binary (systemd unit open-habitat-iron.service)", "iron exec", []string{"--state-dir", "--run-dir", "--iron"}},
	{"admin readiness show", "Inspect privileged readiness", "admin readiness show --json", nil},
	{"admin settings show", "Inspect host settings", "admin settings show --json", nil},
	{"admin settings update", "Update host name or default quota", "admin settings update --name Example --dry-run --json", []string{"--name", "--default-limit-bytes", "--dry-run"}},
	{"admin onboarding show", "Read the site onboarding configuration and its version: repositories {mode, defaults}, integrations [{provider, required}], ai_account {offer}, instructions {text, hidden} (the site's instruction to a new person's agent in the onboarding note conversation, and the Habitat note questions it hides: language, style, ask, own)", "admin onboarding show --json", nil},
	{"admin onboarding update", "Replace the whole site onboarding configuration when --expected-version is current; affects only onboardings that start afterwards", "admin onboarding update --file onboarding.json --expected-version 3 --dry-run --json", []string{"--file", "--expected-version", "--dry-run"}},
	{"admin ai-key show", "Read whether the site holds an AI key: provider, its last four characters and when it was set, never the key; with the AI offer and onboarding version", "admin ai-key show --json", nil},
	{"admin ai-key copies", "List joined people with the site key copy the site gave each (provider, last four characters, when, whether it is the current key) and how many allowed people have not signed in; what their Pi holds now is checked only by seed", "admin ai-key copies --json", nil},
	{"admin ai-key set", "Store the site AI key and make the AI offer site_key; new people's Pi gets a copy at the sign-in that creates their account, never over a key they have; a new key also replaces every copy the site gave of an earlier key of the same provider, in those people's own credentials; the key's own account pays; read from a file or stdin, never argv", "admin ai-key set --provider anthropic --key-file - --dry-run --json", []string{"--provider", "--key-file", "--dry-run"}},
	{"admin ai-key delete", "Remove the site AI key and set the offer new people get instead; copies already given stay with their people until the key is revoked at the provider, and a later key replaces them", "admin ai-key delete --offer all --dry-run --json", []string{"--offer", "--dry-run"}},
	{"admin ai-key seed", "Give the stored site key to one joined person: their own daemon writes it into their Pi credentials only where they have none for its provider or exactly an earlier site copy, never over their own key or subscription; --dry-run asks their daemon what it would do and writes nothing", "admin ai-key seed --github-id 583231 --dry-run --json", []string{"--github-id", "--dry-run"}},
	{"admin ai-key move", "Where the server keeps API keys behind its key proxy (open-habitat-iron.service), move one joined person's provider keys out of their Pi credentials behind it: each literal key is filed with the proxy and replaced in their Pi by their proxy token, only where Pi still holds exactly that key; a site key copy is replaced by their token, a subscription or a key that is not literal is left alone; --dry-run names the providers it would move and writes nothing", "admin ai-key move --github-id 583231 --dry-run --json", []string{"--github-id", "--dry-run"}},
	{"admin access list", "List who may sign in: site.json (operator), runtime (site_admin) and GitHub team admissions with state, actor and time, the listed teams, administrators, unconfirmed withdrawals and scheduled removals (--state removing), and OIDC migration email status without addresses", "admin access list --state joined --json", []string{"--state"}},
	{"admin access lookup", "Resolve a GitHub login to its numeric id through GitHub's public users API; organisations and bots are refused", "admin access lookup --login octocat --json", []string{"--login"}},
	{"admin access add", "Admit a GitHub id at runtime, or restore a withdrawn one to the same Unix account; refused while site.json identities.runtime_admission is false", "admin access add --github-id 583231 --dry-run --json", []string{"--github-id", "--dry-run"}},
	{"admin access remove", "Withdraw a runtime-admitted id's web access and stop its daemon; its iron token stops working, and its Unix account is locked (SSH, cron, user manager, lingering and processes end) unless --keep-account; files stay and a restore undoes all of it; site.json admissions are refused", "admin access remove --github-id 583231 --dry-run --json", []string{"--github-id", "--keep-account", "--dry-run"}},
	{"admin access remove-person", "Remove a person for good: sign them out, disconnect their services and close them out of the host now, then delete their home, files and Unix account after 14 days, or at once with --now; --login must name the id; nothing is handed to anyone; site.json people and administrators are refused", "admin access remove-person --github-id 583231 --login octocat --dry-run --json", []string{"--github-id", "--login", "--now", "--dry-run"}},
	{"admin access cancel-removal", "Cancel a person's removal before their data is deleted; access stays withdrawn (restore it with admin access add) and disconnected services stay disconnected", "admin access cancel-removal --github-id 583231 --dry-run --json", []string{"--github-id", "--dry-run"}},
	{"admin rules list", "Read effective site rules and their sources and administrator attribution (root only); makes no changes", "admin rules list --json", nil},
	{"admin integrations list", "List the Google, Microsoft and Dropbox app credentials in integrations.json: client id, whether daemons use it, and who set it when; secrets are never shown", "admin integrations list --json", nil},
	{"admin integrations set", "Have the broker write one provider's app registration, replacing any there; Zoom takes only its public --client-id; the secret is read from a file or stdin, never argv; refused while site.json integrations.browser_setup is false or host maintenance runs", "admin integrations set --provider google --client-id 704213598812-example.apps.googleusercontent.com --client-secret-file - --dry-run --json", []string{"--provider", "--client-id", "--client-secret-file", "--tenant-id", "--dry-run"}},
	{"admin integrations clear", "Have the broker remove one provider's app credentials; people can no longer connect or sign in again with that provider", "admin integrations clear --provider dropbox --dry-run --json", []string{"--provider", "--dry-run"}},
	{"admin integrations tenants list", "List the organisations the shared (multi-tenant) Microsoft applications may serve, in order, with who set each label when; the list governs this server's own connect, refresh and tool paths and is not a security boundary", "admin integrations tenants list --json", nil},
	{"admin integrations tenants add", "Have the broker add an organisation to the allowed list, or relabel it in place; every person on the server can read the label; refused while site.json integrations.browser_setup is false or host maintenance runs", "admin integrations tenants add --tenant-id e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903 --label \"Client One\" --dry-run --json", []string{"--tenant-id", "--label", "--dry-run"}},
	{"admin integrations tenants remove", "Have the broker take an organisation off the allowed list: its connections stop on this server at their next use; nothing is deleted or revoked, and adding it back resumes them", "admin integrations tenants remove --tenant-id e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903 --dry-run --json", []string{"--tenant-id", "--dry-run"}},
	{"admin integrations consent-link", "Compute, for one organisation, each configured shared Microsoft level's admin-consent link for its administrator; read-only, and the server cannot tell whether they approved", "admin integrations consent-link --tenant-id e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903 --json", []string{"--tenant-id"}},
	{"admin users list", "List bound host users, each with the onboarding receipt of the sign-in that created the account", "admin users list --json", nil},
	{"admin role update", "Update a subject's administrator role", "admin role update 123 --administrator true --dry-run --json", []string{"--administrator", "--dry-run"}},
	{"admin storage list", "Inspect host user quotas", "admin storage list --json", nil},
	{"admin storage update", "Update a subject's hard quota", "admin storage update 123 --limit-bytes 1073741824 --dry-run --json", []string{"--limit-bytes", "--dry-run"}},
	{"maintenance enter", "Enter maintenance", "maintenance enter --idempotency-key example --dry-run --json", []string{"--idempotency-key", "--dry-run"}},
	{"maintenance leave", "Leave maintenance", "maintenance leave --idempotency-key example --dry-run --json", []string{"--idempotency-key", "--dry-run"}},
	{"revoke subject", "Revoke a bound subject as root", "revoke subject 123 --json", nil},
	{"gitea git-credential", "Git credential-helper protocol for tea's native Gitea PAT logins: Git appends get, store or erase; get prints username/password only to Git for one unique HTTPS host:port, base path and username match; store and erase keep nothing", "gitea git-credential get", []string{"--login"}},
	{"gitlab git-credential", "Git credential-helper protocol for glab's native GitLab token logins: Git appends get, store or erase; get prints username/password only to Git for the one HTTPS host:port glab holds a token for, a project path below its base and its own username; store and erase keep nothing", "gitlab git-credential get", nil},
	{"mcp-relay zoom", "MCP stdio transport for the connected Zoom account, run by Pi from mcp.json; the person's daemon owns the sign-in and serves the meeting tools", "mcp-relay zoom", nil},
	{"mcp-relay microsoft", "MCP stdio transport for one area of one connected Microsoft account, run by Pi from the account's area entry in mcp.json: copies Pi's stdio to the person's own daemon endpoint, which owns the one Microsoft process and serves only that area's tools; stdout is MCP, not JSON output", "mcp-relay microsoft --account person@example.test --area files", []string{"--account", "--area"}},
	{"skill list", "List version-matched skills and companions", "skill list --json", nil},
	{"skill print", "Read a bundled skill or companion without installing: operator, agent, browser, workers, connections, machines, mac-notes-reminders", "skill print agent --json", nil},
	{"skill install", "Install operator, agent or browser skill, with the agent's companions (workers, connections, machines, mac-notes-reminders), to native runtime layouts", "skill install agent --target ./skills-example --dry-run --json", []string{"--agent", "--target", "--dry-run", "--force"}},
	{"agent notice create", "Send an agent notice through the native conversation writer; persistence is explicit", "agent notice create --current --text Blocked --idempotency-key 00000000-0000-4000-8000-000000000001 --json", []string{"--conversation", "--current", "--text", "--text-file", "--idempotency-key", "--dry-run"}},
	{"agent wake create", "Schedule a wake for your own conversation at --at with --note, so Habitat gives you a future turn when the person asks for a reminder or you need to follow up", "agent wake create --current --at 2026-11-19T09:00:00+02:00 --note Remind-to-remove-backup-2024 --idempotency-key 00000000-0000-4000-8000-000000000003 --json", []string{"--current", "--at", "--note", "--idempotency-key", "--dry-run"}},
	{"agent wake list", "List your conversation's wakes in every status (--current) or every pending wake of the person (--all)", "agent wake list --current --json", []string{"--current", "--all", "--output"}},
	{"agent wake update", "Move a pending wake of your own conversation or change its note", "agent wake update wk_0123456789abcdef --current --at 2026-11-20T09:00:00+02:00 --json", []string{"--current", "--at", "--note"}},
	{"agent wake delete", "Cancel a pending wake of your own conversation, for example when the conversation made it moot", "agent wake delete wk_0123456789abcdef --current --json", []string{"--current"}},
	{"agent wake due", "Fire the person's wakes that are due; the person's own systemd timer runs this, and it fires nothing that is not due", "agent wake due --json", nil},
	{"agent schedule create", "Make a recurring scheduled run for the person from the conversation where they asked for it", "agent schedule create --name README-tarkistus --prompt-file - --every weekly --days mon --time 06:00 --zone Europe/Helsinki --idempotency-key 00000000-0000-4000-8000-000000000004 --json", []string{"--current", "--name", "--prompt-file", "--every", "--days", "--day", "--time", "--zone", "--workspace", "--model", "--fallback-model", "--notify", "--conversation-mode", "--idempotency-key", "--dry-run"}},
	{"agent schedule list", "List the person's schedules as the Schedules page shows them: cadence in fields and words, next run, state, new, maker, last change and last run", "agent schedule list --json", []string{"--workspace", "--output"}},
	{"agent schedule show", "Show one schedule with its runs, newest first", "agent schedule show sch_0123456789abcdef --json", []string{"--current"}},
	{"agent schedule update", "Change one of the person's schedules when they ask; the change records this conversation", "agent schedule update sch_0123456789abcdef --every weekly --days tue --time 06:00 --json", []string{"--current", "--name", "--prompt-file", "--every", "--days", "--day", "--time", "--zone", "--workspace", "--model", "--fallback-model", "--notify", "--conversation-mode", "--state", "--dry-run"}},
	{"agent schedule delete", "Delete one of the person's schedules when they ask; its runs stay as ordinary conversations", "agent schedule delete sch_0123456789abcdef --json", []string{"--current", "--dry-run"}},
	{"agent schedule due", "Start the person's scheduled runs that are due; the person's own systemd timer runs agent wake due, which does the same", "agent schedule due --json", nil},
	{"agent schedule-run list", "List a schedule's runs newest first: number, due and start time, state (waiting, running, done, asks, failed, skipped), reason and conversation; --current lists the runs of the schedule this conversation is a run of, to compare with earlier runs", "agent schedule-run list --current --limit 5 --json", []string{"--schedule", "--current", "--limit", "--output"}},
	{"agent schedule-run create", "Start a schedule's run now using its conversation choice, when the person asks; refused while its previous run is still going", "agent schedule-run create --schedule sch_0123456789abcdef --json", []string{"--schedule", "--dry-run"}},
	{"agent place show", "When the person asks, show one named place, control or task in the current conversation", "agent place show --current --target server-browser --json", []string{"--current", "--target", "--item-id"}},
	{"agent section update", "Choose the rail section for your own conversation before your final reply; idempotent and lasts for this turn", "agent section update --current --section running --json", []string{"--current", "--section"}},
	{"agent run update", "Take Taskfleet runs over into your own conversation, for example when continuing from a TODO file", "agent run update --current --run 01m53wnktnxb4w2xgdd79a66de --run 01m521vczarx5bkx086n64t1t2 --json", []string{"--current", "--run", "--dry-run"}},
	{"agent notice list", "Read the latest 200 native conversation notices", "agent notice list --current --json", []string{"--conversation", "--current", "--output"}},
	{"agent view offer", "Offer a readable HTML file or a directory as a frozen view the person opens beside the conversation or in a tab", "agent view offer --current --source /var/tmp/report.html --title Quarterly-results --idempotency-key 00000000-0000-4000-8000-000000000002 --json", []string{"--workspace", "--source", "--entry-file", "--title", "--change", "--conversation", "--current", "--idempotency-key", "--dry-run"}},
	{"agent view list", "List the person's frozen views, newest first", "agent view list --json", []string{"--output"}},
	{"agent view remove", "Remove one frozen view's export; its cards and links or shares showing it end", "agent view remove --view vabcdefghijklmnopqrstuvwxyz --dry-run --json", []string{"--view", "--dry-run"}},
	{"agent file offer", "Offer readable files as a frozen copy the person previews and downloads in a conversation card", "agent file offer --current --source /var/tmp/report.pdf --title Quarterly-results --idempotency-key 00000000-0000-4000-8000-000000000003 --json", []string{"--workspace", "--source", "--title", "--change", "--conversation", "--current", "--idempotency-key", "--dry-run"}},
	{"agent file list", "List the person's file offers, newest first", "agent file list --json", []string{"--output"}},
	{"agent file remove", "Remove one file offer's frozen copy; its card and any share still showing it end", "agent file remove --offer-id fabcdefghijklmnopqrstuvwxyz --dry-run --json", []string{"--offer-id", "--dry-run"}},
	{"agent environment show", "Read own quota, capacity, daemon version, the site's public origin for links and whether it shows views", "agent environment show --json", nil},
	{"agent workspace list", "Discover native workspaces", "agent workspace list --json", []string{"--output"}},
	{"agent work show", "Read what stopping your daemon would cut: conversations with a turn, a command, Habitat's own work or running background processes, and handle-less jobs; never starts Pi", "agent work show --json", nil},
	{"agent conversation show", "Read an explicit live record or verified inherited context", "agent conversation show --current --json", []string{"--current", "--conversation"}},
}

func init() {
	for _, spec := range workspaceCommandSpecs {
		helpSpecs = append(helpSpecs, helpSpec{"agent " + spec.key, spec.description, "agent " + spec.example + " --json", strings.Fields(spec.flags)})
	}
}

func helpRequested(args []string) bool {
	for _, a := range args {
		if a == "--help" || a == "-h" || a == "help" {
			return true
		}
	}
	return false
}
func commandHelp(args []string) (any, error) {
	path := []string{}
	for _, a := range args {
		if a == "--help" || a == "-h" || a == "help" {
			continue
		}
		path = append(path, a)
	}
	key := strings.Join(path, " ")
	matches := []helpSpec{}
	children := map[string]bool{}
	var exact *helpSpec
	for _, spec := range helpSpecs {
		if key == spec.path {
			v := spec
			exact = &v
		}
		if key == "" || spec.path == key || strings.HasPrefix(spec.path, key+" ") {
			matches = append(matches, spec)
			suffix := strings.TrimSpace(strings.TrimPrefix(spec.path, key))
			if suffix != "" {
				children[strings.Fields(suffix)[0]] = true
			}
		}
	}
	if len(matches) == 0 {
		return nil, usage(fmt.Sprintf("unknown help command path %q", key))
	}
	subs := []string{}
	for s := range children {
		subs = append(subs, s)
	}
	sort.Strings(subs)
	flags := []any{helpFlag("--json"), helpFlag("--verbose"), helpFlag("--help")}
	if key == "" {
		flags = append(flags, helpFlag("--version"))
	}
	examples := []any{}
	for _, spec := range matches {
		examples = append(examples, map[string]any{"description": spec.description, "argv": append([]string{"open-habitat"}, strings.Fields(spec.example)...)})
	}
	description := "Open Habitat: personal agent operations and explicit operator services"
	if exact != nil {
		description = exact.description
	} else if group := groupHelpDescription(key); group != "" {
		description = group
	}
	if exact != nil {
		commandFlags := exact.flags
		if key == "doctor" {
			commandFlags = doctorHelpFlags(commandFlags)
		}
		if key == "host upgrade" {
			commandFlags = directHelpFlags(commandFlags)
		}
		for _, f := range commandFlags {
			if f == "--conversation-mode" && experimental.Withheld(experimental.ScheduleContinuationID) {
				continue
			}
			flag := helpFlag(f)
			if f == "--conversation-mode" {
				flag["description"] = "fresh starts a new conversation each run; continue returns to the latest eligible conversation. Requires the continuing schedules experiment. Omit on update to keep the current choice."
				flag["possible_values"] = []string{"fresh", "continue"}
			}
			if key == "host upgrade" && directUpgradeAvailable {
				switch f {
				case "--direct":
					flag["description"] = "Trial only: select, verify and install the newest stable release directly without naming a predecessor"
				case "--metadata-dir":
					flag["description"] = "Trial only: trusted directory of dated official release metadata for an offline handoff"
				case "--asset-dir":
					flag["description"] = "Trial only: verified asset tree with <tag>/<asset> paths; online GitHub download when omitted"
				case "--selected-at":
					flag["description"] = "Trial only: RFC3339 UTC observation time paired with --metadata-dir"
				}
			}
			if f == "--dry-run" {
				flag["description"] = dryRunHelpDescription(key)
			}
			if f == "--target" && key == "agent place show" {
				delete(flag, "default")
				flag["description"] = "Required product target; never a selector, URL or person's label. send-attachment guides sending a question with a file; share-output guides sharing an output with a chosen person."
				flag["possible_values"] = []string{"server-browser", "server-browser-button", "attach-file", "model-picker", "send-attachment", "share-output"}
			}
			if f == "--item-id" && key == "agent place show" {
				flag["description"] = "Required only for share-output: exact view_id or offer_id of an output you offered in this conversation"
			}
			if key == "doctor" {
				switch f {
				case "--host":
					flag["description"] = "Inspect the server as root without changing it; cannot be combined with --component"
				case "--site":
					flag["description"] = "Site declaration for --host (defaults to /etc/open-habitat/site.json in read-only mode; required for --repair)"
				case "--repair":
					flag["description"] = "Trial only: doctor --host --repair --site PATH --dry-run --json previews bounded repairs to the selected release. Live repair requires the plan, maintenance approval, applicable interruption approval, and --output=jsonl."
				}
			}
			if key == "host sign-in-link" && f == "--site" {
				flag["description"] = "Optional absolute site declaration used for the sign-in source and public origin; no environment override"
				flag["default"] = "/etc/open-habitat/site.json"
			}
			if key == "agent mail draft" && f == "--dry-run" {
				flag["description"] = "Refused as dry_run_unsupported: the live mailbox and key determine whether a draft already exists."
			}
			if key == "agent mail draft" && f == "--input-file" {
				flag["description"] = "Draft JSON (maximum 64 KiB), from redirected stdin (-) or a private own-user file. See command details for fields."
			}
			if key == "agent attachment create" && f == "--input-file" {
				flag["description"] = "Required: regular file or - for stdin containing raw attachment bytes, 1 byte to 20 MiB; not JSON"
			}
			if key == "agent attachment show" && f == "--output" {
				flag["description"] = "Required: new private file for binary attachment bytes, not JSONL; never overwrites or prints bytes inline; - is not supported"
			}
			if key == "agent conversation create" {
				switch f {
				case "--provider":
					flag["description"] = "Optional model provider override; requires --model; omit both to inherit native defaults"
				case "--model":
					flag["description"] = "Optional native model ID override from model list; omit to inherit native defaults"
				}
			}
			if f == "--provider" && strings.HasPrefix(key, "agent credential ") {
				flag["description"] = "Required provider whose API key Pi stores; subscriptions are separate"
				flag["possible_values"] = providerregistry.KeyIDs()
			}
			if key == "agent integration-login approval" {
				switch f {
				case "--level":
					flag["description"] = "Required Microsoft account level; the link and app ID are that level's own application"
					flag["possible_values"] = []string{"full", "nosend", "drafts", "read"}
				case "--tenant-id":
					flag["description"] = "Optional organisation Directory (tenant) ID GUID from integration list, when the server serves several organisations"
				case "--account-type":
					flag["description"] = "Optional account type; personal reports that a personal Microsoft account has no organisation administrator to approve it"
					flag["possible_values"] = []string{"work", "personal"}
				}
			}
			if f == "--provider" && key == "admin ai-key set" {
				flag["description"] = "Required API-key route for the server's onboarding model world; regional routes have distinct IDs"
				flag["possible_values"] = providerregistry.SiteKeyIDs()
			}
			if strings.HasPrefix(key, "agent wake ") {
				switch f {
				case "--all":
					flag["description"] = "List every pending wake of the person instead of --current's wakes"
				case "--at":
					flag["description"] = "Wake time: RFC 3339 with an explicit offset or Z, in the future (for example 2026-11-19T09:00:00+02:00); a bare local time is refused"
				case "--note":
					flag["description"] = "What to do when woken, 1–1000 bytes; you receive it at the wake and the person sees it in the conversation, not on the rail row"
				case "--idempotency-key":
					flag["description"] = "UUID naming this wake; repeating create with it after a lost reply returns the stored wake, a different time or note is refused"
				}
			}
			if strings.HasPrefix(key, "agent schedule") {
				if d, ok := map[string]string{
					"--name":            "The schedule's name in the person's language, 1–80 bytes without quotes or angle brackets; each run's conversation is named after it and the day",
					"--prompt-file":     "The prompt every run starts with, 1–8000 bytes of UTF-8 from a file or - for stdin: write it so an agent can follow it unattended, and say when to compare with the previous run",
					"--every":           "daily, weekdays, weekly (with --days) or monthly (with --day); daily is the finest step",
					"--days":            "Weekdays for --every weekly, comma-separated: mon,tue,wed,thu,fri,sat,sun",
					"--day":             "Day of the month for --every monthly, 1–28",
					"--time":            "Wall-clock HH:MM on a 24-hour clock in --zone",
					"--zone":            "IANA zone, such as Europe/Helsinki; the time stays the same across daylight saving",
					"--workspace":       "ws_ ID of the workspace each run starts in; create defaults to this conversation's",
					"--model":           "Available PROVIDER/MODEL from agent model list; omit on create to use the native default at run time, omit on update to keep the choice, or pass an empty value to reset it",
					"--fallback-model":  "Optional PROVIDER/MODEL used when the schedule's own model cannot be used at the start; must differ from it; omit on update to keep it, or pass an empty value to clear it",
					"--notify":          "always: every finished run rises to Your turn (default); attention: Quiet unless the run asks or fails",
					"--state":           "paused stops runs until active again",
					"--idempotency-key": "UUID naming this schedule; repeating create with it after a lost reply returns the stored schedule, a different schedule is refused",
					"--schedule":        "sch_ ID from schedule list",
					"--current":         "The current conversation; schedule commands take it from the launch context anyway",
					"--limit":           "Runs to list, 1–60 (default 20)",
				}[f]; ok {
					flag["description"] = d
				}
				switch f {
				case "--every":
					flag["possible_values"] = []string{"daily", "weekdays", "weekly", "monthly"}
				case "--notify":
					flag["possible_values"] = []string{"always", "attention"}
				case "--state":
					flag["possible_values"] = []string{"active", "paused"}
				}

			}
			if f == "--provider" && key == "agent code-host create" {
				flag["description"] = "Required code host; later commands take it from the connection ID"
				flag["possible_values"] = []string{"gitea", "gitlab"}
			}
			if f == "--secret-file" && strings.HasPrefix(key, "agent code-host ") {
				flag["description"] = "The person's personal access token (Gitea: read:user and write:repository; GitLab: read_api and write_repository), maximum 1024 printable ASCII bytes and one trailing newline; regular own-UID mode 0600 file or - for redirected stdin; never argv/environment"
			}
			if f == "--secret-file" && key == "agent speech-key update" {
				flag["description"] = "The person's own Soniox API key, 16–256 bytes and one trailing newline; regular own-UID mode 0600 file or - for redirected stdin; never argv/environment"
			}
			if f == "--secret-file" && key == "agent slack-key update" {
				flag["description"] = "Slack User OAuth Token (xoxp-…), in an own-UID mode 0600 file or - for redirected stdin; never argv, agent chat, or environment"
			}
			if f == "--session-file" && strings.HasPrefix(key, "agent slack-key ") {
				flag["description"] = "Own-UID mode 0600 JSON with the trusted client's session and csrf; do not copy it to the agent account"
			}
			if f == "--input-file" && key == "agent recap-settings update" {
				flag["description"] = "Complete recap settings JSON (level short|standard|thorough|custom|off, delay_seconds 60–3600, model provider/id or null for automatic, never Fable or Opus, words 10–80, next_words 4–25, messages 4–128, history_tokens 2000–32000, message_tokens 250–4000, response_tokens 128–2048, first_after_turns 1–10), at most 1024 bytes; own-UID mode 0600 file or - for stdin"
			}
			if f == "--provider" && strings.HasPrefix(key, "admin integrations ") {
				flag["description"] = "Required provider whose app credentials change; microsoft_nosend, microsoft_drafts, microsoft_read and dropbox_app_folder are the applications of a narrower account level, and microsoft_shared and its levels the multi-tenant applications for the allowed organisations"
				flag["possible_values"] = integrationapps.Providers
			}
			if strings.HasPrefix(key, "agent calendar ") {
				if description, ok := calendarFlagDescriptions[f]; ok {
					flag["description"] = description
				}
			}
			if f == "--idempotency-key" && key == "agent message create" {
				// The key must outlive the shell that made it: a retry with a
				// fresh key is a second message, not a recovery.
				flag["description"] = "UUID naming this one message; make it before the command and print it (KEY=$(cat /proc/sys/kernel/random/uuid); echo \"key $KEY\"), because the shell forgets it; after an uncertain result (timeout, no reply) or a refusal that says nothing was sent (message_not_admitted, undelivered_messages, conversation_archived, quote_not_found) run the command again with that printed key and the same text and delivery: a message already taken answers with its outcome and is not sent twice; other text under the key is refused (idempotency_conflict)"
			}
			if f == "--quote" && key == "agent message create" {
				flag["description"] = "Message id (UUID) of a message this conversation sent or received on its current branch, including one still pending, queued or held for Pi; print the result of message create whole so a later --quote can find its message_id"
			}
			if f == "--idempotency-key" {
				if list, ok := map[string]string{"agent notice create": "agent notice list --current", "agent view offer": "agent view list", "agent file offer": "agent file list"}[key]; ok {
					// The key must outlive the shell that made it: a retry with a
					// fresh key is a second card, not a recovery.
					flag["description"] = "UUID naming this one intent; make it before the command and print it (KEY=$(cat /proc/sys/kernel/random/uuid); echo \"key $KEY\"), because the shell forgets it; a retry of the same intent passes that printed key with the same content, never a new one; after an uncertain result (timeout, no reply) read " + list + " before retrying"
				}
			}
			if f == "--workspace" && (key == "agent view offer" || key == "agent file offer") {
				flag["description"] = "Own conversation workspace ws_ ID the offer belongs to; defaults to the launch context's workspace with --current"
			}
			if f == "--source" && key == "agent file offer" {
				flag["description"] = "Absolute path, or path relative to the current working directory as in any shell command, readable as the person; file or directory, repeatable up to 20; a file keeps its name, a directory its folders (one directory alone is the package); symlinks and special files refuse the offer, hidden entries in a directory are skipped; at most 200 files and the site's per-offer byte limit (512 MiB by default)"
			}
			if f == "--title" && (key == "agent conversation create" || key == "agent conversation update") {
				flag["description"] = "Explicit title, 1–160 UTF-8 bytes without control characters or surrounding whitespace; the agent cannot override it with title set. On update, use instead of archive options"
			}
			if f == "--stop-process" && key == "agent conversation update" {
				flag["description"] = "Repeatable exact running process-tool instance the person agreed to stop, as ID:process_token from agent process list; archive is refused with process_stop_required until every running instance is named"
			}
			if f == "--stop-worker" && key == "agent conversation update" {
				flag["description"] = "Repeatable exact unfinished Taskfleet worker the person agreed to stop or working round of a named helper they agreed to interrupt, as RUN_ID:ROUND from taskfleet run list (the round shown for a named helper, 0 for an ordinary worker); archive is refused with worker_stop_required until every unfinished worker and working helper round is named; a helper between rounds is never named or touched"
			}
			if f == "--end-sharing" && key == "agent conversation update" {
				flag["description"] = "Repeatable exact person whose access or pending invitation the person agreed to end, as a qualified subject such as github:1001 from the archive refusal details; archive is refused with sharing_end_required or another stop_required code carrying participants until every person in the shared conversation is named; restoring never brings them back"
			}
			if f == "--after-turn" {
				flag["description"] = "Archive after the current reply is saved; use only with --current --archived true, when the person asks"
			}
			if f == "--skip-workers" && key == "agent conversation update" {
				flag["description"] = "Archive without stopping any Taskfleet worker or interrupting any helper round, including when their state could not be read; the archive reply says workers_skipped, and Restore does not start them"
			}
			if f == "--title" && key == "agent file offer" {
				flag["description"] = "Always supply a short descriptive title in the person's language, not a filename; plain text, 1–200 UTF-8 bytes; defaults to the file or directory name if omitted; required with several --source"
			}
			if f == "--login" && key == "admin access lookup" {
				flag["description"] = "Required GitHub login to resolve to its numeric id; read-only"
			}
			if strings.HasPrefix(key, "agent browser ") {
				switch f {
				case "--tab":
					flag["description"] = "Explicit page target id from goto/status; required except for goto, which opens an own tab by default"
				case "--name":
					flag["description"] = "Unused filename (not a path), up to 200 bytes, in status.default_download_directory; never overwrites"
					if key == "agent browser click" {
						flag["description"] = "With --expect-download only: unused filename in the default download directory; omit to use Chrome's suggested filename"
					}
				case "--expect-download":
					flag["description"] = "Wait for the first Chrome download from the selected frame after the click, including blob URLs; returns path, bytes and detected mime_type. Use only when the click should start one download."
				case "--selector":
					flag["description"] = "CSS selector matching exactly one element; at most 4096 bytes; use this flag or a positional selector, not both"
					if key == "agent browser upload" {
						flag["description"] = "CSS selector matching exactly one enabled input[type=file] across the main document and all its iframes (cross-site included), or only in the --frame frame; at most 4096 bytes; positional or --selector, not both"
					}
				case "--text":
					if key == "agent browser click" {
						flag["description"] = "Exact case-sensitive accessible name or visible text of one visible enabled control (button, link with or without href, button/link/tab/menuitem roles, or an element with onclick, tabindex or cursor:pointer), ignoring hidden copies, searching nested open shadow roots but not closed roots; Unicode whitespace (including NBSP) is collapsed and trimmed on both sides; at most 4096 bytes; exclusive with CSS or coordinates; zero or multiple matches refuse with counts and candidates (exit 1)"
					}
				case "--x", "--y":
					flag["description"] = "Nonnegative CSS-pixel offset from the viewport's top left (frame-local with --frame). Requires both --x and --y; no selector, --text or --within. No auto-scroll. For tab coordinates, use screenshot and divide image offsets by the screenshot scale (image pixels per CSS pixel, normally devicePixelRatio)."
				case "--frame":
					flag["description"] = "Act inside one frame of the tab instead of the main document: an index or 32-character id from agent browser frames, or otherwise a case-sensitive substring of an iframe's URL; prefer the id, which survives the frame's own navigation; an index can change whenever the page's frames change; zero or several matching frames refuse with candidates (exit 1); click translates its point to the tab and refuses when anything covers the iframe there; url/title in the result stay the tab's, frame names the frame"
				case "--within":
					flag["description"] = "Only dialog is accepted, with --text: search the topmost visible open [role=dialog] or dialog[open]; no fallback to the page if absent"
					flag["accepted_values"] = []string{"dialog"}
				case "--file":
					flag["description"] = "Repeatable path of one regular file you can read (relative to the current directory as in any shell command); symlinks are followed with your rights; directories, devices and FIFOs refuse; the file's name, type and bytes reach the page, never its path; at most 32 files, 32 MiB each and 64 MiB in total"
				case "--text-file":
					flag["description"] = "UTF-8 text file or - for stdin, at most 64 KiB; used verbatim including trailing newlines; never submits"
				case "--timeout":
					flag["description"] = "Alias for --timeout-seconds; use one or the other"
				case "--timeout-seconds":
					flag["description"] = "Whole CDP operation deadline, 1–120 seconds; an expired action may have acted, never replay automatically"
					flag["default"] = 30
				case "--dry-run":
					flag["description"] = "Refused as dry_run_unsupported: browser actions cannot truthfully be previewed"
				}
			}
			flags = append(flags, flag)
		}
	}
	if key == "agent workspace update" {
		for _, hidden := range []string{"true", "false"} {
			description := "Hide a workspace using a fresh observation from workspace show"
			if hidden == "false" {
				description = "Unhide a workspace using a fresh observation from workspace show"
			}
			examples = append(examples, map[string]any{"description": description, "argv": strings.Fields("open-habitat agent workspace update --workspace ws_example123 --hidden " + hidden + " --observation-token obs_example --json")})
		}
	}
	if key == "agent browser click" {
		examples = append(examples, map[string]any{"description": "Click a point on a canvas", "argv": strings.Fields("open-habitat agent browser click --tab 0123456789ABCDEF0123456789ABCDEF --x 160 --y 90 --json")})
	}
	arguments := []any{}
	switch key {
	case "agent browser goto", "agent browser download":
		arguments = append(arguments, map[string]any{"name": "url", "required": true, "description": "Absolute HTTP(S) URL without embedded credentials; before or after flags"})
	case "agent browser click", "agent browser type", "agent browser upload":
		description := "Exactly one CSS selector, positional or --selector, not both; before or after flags"
		if key == "agent browser click" {
			description += "; mutually exclusive with --text or --x/--y; click refuses hidden or covered elements"
		}
		arguments = append(arguments, map[string]any{"name": "selector", "required": false, "description": description})
	case "agent browser eval":
		arguments = append(arguments, map[string]any{"name": "javascript", "required": true, "description": "JavaScript expression (up to 64 KiB), before or after flags; awaited if a Promise; same ask-first rule as clicks"})
	case "agent experimental update":
		arguments = append(arguments, map[string]any{"name": "id", "required": true, "description": "Exact experimental feature id from agent experimental list"})
	case "host operation show":
		arguments = append(arguments, map[string]any{"name": "operation_id", "required": true, "description": "Exact 32-character lowercase hexadecimal durable operation ID"})
	case "agent conversation show":
		arguments = append(arguments, map[string]any{"name": "pi:UUID", "required": false, "description": "Explicit live controller record; mutually exclusive with --current"})
	case "gitea git-credential", "gitlab git-credential":
		arguments = append(arguments, map[string]any{"name": "operation", "required": true, "possible_values": []string{"get", "store", "erase"}, "description": "Appended by Git; request attributes arrive on stdin"})
	case "skill print":
		arguments = append(arguments, map[string]any{"name": "name", "required": true, "possible_values": skillPrintNames})
	case "skill install":
		arguments = append(arguments, map[string]any{"name": "name", "required": true, "possible_values": skillInstallNames})
	case "admin role update", "admin storage update", "revoke subject":
		arguments = append(arguments, map[string]any{"name": "subject", "required": true, "description": "A person's subject: a canonical positive decimal GitHub id, or local:<id> for a person who signs in locally"})
	}
	details := helpDetailFor(key)
	stringsOrEmpty := func(v []string) []string {
		if v == nil {
			return []string{}
		}
		return v
	}
	return envelope(map[string]any{"name": "open-habitat", "command_path": append([]string{"open-habitat"}, path...), "description": description, "subcommands": subs, "flags": flags, "args": arguments, "examples": examples, "input": stringsOrEmpty(details.Input), "reply": stringsOrEmpty(details.Reply), "if_reply_lost": stringsOrEmpty(details.Lost), "refusals": stringsOrEmpty(details.Refusals), "exit_codes": map[string]string{"0": "success (including help/version)", "1": "caller or domain error", "2": "system or internal error", "130": "SIGINT", "143": "SIGTERM"}}), nil
}
func helpFlag(name string) map[string]any {
	v := map[string]any{"long": name, "description": name, "default": nil, "env": nil, "possible_values": []string{}, "deprecated": false, "takes_value": true}
	// Value-taking options are the default; these are the parser's switches.
	switch name {
	case "--json", "--verbose", "--help", "--version", "--dry-run", "--allow-notices", "--series", "--yes", "--expect-download", "--force", "--finished-only", "--current", "--all", "--on", "--off", "--clear", "--now", "--keep-account", "--approve-maintenance", "--approve-interruption", "--approve-disruption", "--immediate", "--deletion", "--checkout", "--merged-only", "--interrupted-only", "--empty-only", "--held", "--host", "--repair", "--skip-workers", "--after-turn":
		v["takes_value"] = false
	}
	switch name {
	case "--keep-account":
		v["description"] = "Withdraw web access without locking the Unix account: SSH, cron, the user manager and lingering stay as they are"
		v["default"] = false
	case "--on", "--off":
		v["description"] = "Enable or disable the named experimental feature; exactly one of --on and --off is required"
		v["default"] = false
	case "--approve-maintenance":
		v["description"] = "Explicitly approve the maintenance window for a real host upgrade; does not approve interruption of native work"
		v["default"] = false
	case "--approve-interruption":
		v["description"] = "Additionally approve interruption of observed native work and persistent service activators; does not override unavailable inventory"
		v["default"] = false
	case "--lead-time":
		v["description"] = "How long before the stop begins its time is announced to running agents and browsers, 1m..60m; the stop begins at that deadline whatever agents are doing; grants no approval"
		v["default"] = "2m"
	case "--immediate":
		v["description"] = "Emergency: begin the stop without announcing a countdown; mutually exclusive with --lead-time; grants no approval"
		v["default"] = false
	case "--approved-plan":
		v["description"] = "Exact current 64-character lowercase observation plan ID; required without --dry-run; never bypasses qualification; stale IDs are refused"
	case "--output=jsonl":
		v["description"] = "Versioned stdout progress and exactly one terminal event; required for live host maintenance, mutually exclusive with --json"
	case "--site":
		v["description"] = "Required absolute strict version-1 site file; source=flag; root-owned private regular file, trusted parents; no environment/includes/overrides"
	case "--person":
		v["description"] = "Exact committed Linux account name, not a display name or subject; local sign-in only. Omit to set up or recover the owner."
	case "--owner-generation":
		v["description"] = "Exact owner_generation from process list, not a conversation ID"
	case "--process-token":
		v["description"] = "Exact process_token from the selected process list row; never reuse after a record changes"
	case "--process":
		v["description"] = "Selected native proc_ ID; owner generation and process token are also required"
	case "--tail-lines":
		v["description"] = "Output tail length, 1..2000"
		v["default"] = 100
	case "--offset":
		v["description"] = "Block byte/base64 offset (0..512 MiB)"
		v["default"] = 0
	case "--block":
		v["description"] = "Zero-based history block index, 0..127; required"
	case "--revision":
		v["description"] = "Native revision from the history entry; changed revisions refuse block reads"
	case "--command":
		v["description"] = "Original message command UUID; acknowledgement is not turn completion"
	case "--attachment":
		v["description"] = "Registered attachment UUID; binary downloads require --output"
	case "--source":
		v["description"] = "Absolute path, or path relative to the current working directory as in any shell command, readable as the person; HTML file, or a directory exported with --entry-file; symlinks and special files refuse the offer, hidden entries are skipped; at most 500 files and 50 MiB"
	case "--entry-file":
		v["description"] = "The .html file the view opens, relative to a --source directory; for a file it may only repeat the file's name"
	case "--title":
		v["description"] = "Always supply a short descriptive title in the person's language, naming the subject and useful iteration, not a filename; plain text, 1–200 UTF-8 bytes; defaults to the HTML filename if omitted, not the document's <title>"
	case "--change":
		v["description"] = "Optional: one line on what is new since the previous offer from the same source, in the person's language; plain text, 1–200 UTF-8 bytes. If the person shares this output, the recipients see it, so write nothing meant for the person alone"
	case "--view":
		v["description"] = "Exact view_id from agent view list"
	case "--offer-id":
		v["description"] = "Exact offer_id from agent file list"
	case "--workspace":
		v["description"] = "Explicit own ws_ ID from workspace list; required for creation, archive changes and renaming"
	case "--name":
		v["description"] = "Workspace directory name beneath native src; 1–255 UTF-8 bytes, no slash/control characters or leading dot/hyphen"
	case "--display-name":
		v["description"] = "Display override up to 255 UTF-8 bytes; update accepts empty string to clear it"
	case "--entry":
		v["description"] = "Exact history entry key, registry entry or Trash entry from its matching observation, never a path"
	case "--repository":
		v["description"] = "Exact GitHub owner/repo, never a URL or credentials"
	case "--job":
		v["description"] = "Exact 32-character lowercase hexadecimal clone job ID from clone create/list"
	case "--deletion":
		v["description"] = "Read native deletion checks without removing anything; not a reservation"
		v["default"] = false
	case "--checkout":
		v["description"] = "Observe the local import destination rather than remote repository metadata"
		v["default"] = false
	case "--merged-only":
		v["description"] = "Remove only the exact merged set named by --listing-token; forbids single-entry flags"
		v["default"] = false
	case "--all":
		v["description"] = "Empty only the exact Trash set named by --listing-token; forbids entry/confirmation"
		v["default"] = false
	case "--interrupted-only":
		v["description"] = "Explicitly remove the interrupted --repository destination; forbids --job"
		v["default"] = false
	case "--mode":
		v["possible_values"] = []string{"full", "blobless"}
	case "--disposal":
		v["description"] = "Workspace: trash|permanent; worktree: remove|commit|force|prune"
	case "--confirmation":
		v["description"] = "Exact typed name for permanent Trash deletion or forced worktree removal"
	case "--listing-token", "--user-observation-token":
		v["description"] = "Fresh token from the matching native listing; never infer or reuse across targets"
	case "--git":
		v["description"] = "Initialize Git in the new workspace; requires an explicit true or false"
		v["possible_values"] = []string{"true", "false"}
	case "--hidden":
		v["description"] = "Hide (true) or unhide (false) the workspace; requires an explicit value"
		v["possible_values"] = []string{"true", "false"}
	case "--archived":
		v["description"] = "Archive (true) or restore (false) the conversation; requires an explicit value"
		v["possible_values"] = []string{"true", "false"}
	case "--previous-archive":
		v["possible_values"] = []string{"active", "archived"}
	case "--observation-token":
		v["description"] = "Fresh token from the matching archive/workspace/worktree observation; checked again on write"
	case "--worktree":
		v["description"] = "Create a browser worktree conversation, not a Taskfleet run; 1–40 lowercase alphanumeric/hyphen characters"
	case "--delivery":
		v["possible_values"] = []string{"send", "steer", "follow-up"}
		v["default"] = "send"
	case "--empty-only":
		v["description"] = "Required opt-in: only a fresh, provably empty daemon-owned conversation may close; one holding an undelivered message is refused (undelivered_messages) until it is delivered or taken back"
		v["default"] = false
	case "--held":
		v["description"] = "Cancel daemon-held messages instead of clearing Pi's queue"
		v["default"] = false
	case "--provider":
		v["description"] = "Required model provider from model list"
		v["possible_values"] = providerregistry.IDs()
	case "--model":
		v["description"] = "Required native model ID from model list; repeat the current provider/model to change only thinking"
	case "--thinking":
		v["description"] = "Optional default thinking level; must be supported by the selected model; omission preserves native thinking settings"
		v["possible_values"] = []string{"off", "minimal", "low", "medium", "high", "xhigh", "max"}
	case "--conversation":
		v["description"] = "Explicit own pi:UUID target; mutually exclusive with --current"
	case "--text":
		v["description"] = "Plain agent text, 1–4096 UTF-8 bytes; mutually exclusive with --text-file"
	case "--base-url":
		v["description"] = "Required HTTPS address of the Gitea or GitLab server (with a path when it is served below one), at most 2048 bytes"
	case "--connection":
		v["description"] = "Exact gitea_ or gitlab_ connection id from integration list (gitea.connections or gitlab.connections)"
	case "--attempt":
		v["description"] = "Exact 32-lowercase-hex Pi attempt_id returned by create; stale IDs never select a successor"
	case "--input-file":
		v["description"] = "Protected command JSON (no action), maximum 8192 bytes (question: 66000); regular own-UID mode 0600 file or - for redirected stdin; a file given by path is not deleted afterwards"
	case "--secret-file":
		v["description"] = "Raw literal secret, maximum 256 bytes; regular own-UID mode 0600 file or - for redirected stdin; never argv/environment; a file given by path is not deleted afterwards"
	case "--text-file":
		v["description"] = "Read UTF-8 from FILE or - for stdin; notice maximum 4096 bytes, message maximum 65536 raw bytes and 66000 encoded request bytes"
	case "--login":
		v["description"] = "Optional tea login name that narrows the match; never selects a login whose HTTPS host:port, base path or username differs from Git's request"
	case "--account":
		v["description"] = "The connected Microsoft account's address, as Habitat wrote it in the area entry; a claim the daemon checks against its own records, never a credential"
	case "--area":
		v["description"] = "The account's topic area"
		v["possible_values"] = []string{"mail", "calendar", "contacts", "files", "admin"}
	case "--message-id":
		v["description"] = "The UUID returned by agent message create; --conversation names its receiver"
	case "--idempotency-key":
		v["description"] = "Explicit UUID for notice/view-offer/file-offer/message/control intent; spent control IDs are refused, never replayed; never use a new key to retry uncertain work"
	case "--output":
		v["description"] = "Export to a new private (0600) FILE.jsonl: never replaces an existing file, is removed if the export fails halfway, and stdout reports path and count; or - for JSONL records only on stdout, even with --json (an empty row list writes nothing). Omit --output for the normal inline result. A failed stream may be partial: check exit status"
	case "--host":
		v["description"] = "Inspect the server"
	case "--component":
		v["possible_values"] = []string{"gateway", "daemon"}
		v["description"] = "Explicit operator component; omit for personal native configuration"
	case "--config":
		v["description"] = "Required trusted service configuration path"
	case "--agent":
		v["possible_values"] = []string{"claude", "pi", "codex", "all"}
		v["default"] = "all"
	case "--target":
		v["description"] = "Skill installation base directory"
		v["default"] = "."
	case "--run":
		v["description"] = "Required, repeatable (at most 20): a full 26-character Taskfleet run id of your own, as run_id in taskfleet run list or a handoff; not a prefix or helper name"
	case "--section":
		v["description"] = "Required rail section for your own conversation"
		v["possible_values"] = []string{"yours", "running", "quiet"}
	case "--current":
		v["description"] = "Resolve inherited OPEN_HABITAT_CONVERSATION_ID, OPEN_HABITAT_WORKSPACE_ID and OPEN_HABITAT_LAUNCH_GENERATION against the daemon"
	case "--administrator":
		v["description"] = "Grant (true) or revoke (false) the administrator role; requires an explicit value"
		v["possible_values"] = []string{"true", "false"}
	case "--file":
		v["description"] = "Onboarding JSON from FILE or - for stdin, at most 7680 bytes; admin onboarding show output (envelope or data) is accepted, its version must equal --expected-version"
	case "--key-file":
		v["description"] = "Required: FILE or - for stdin holding one literal key for --provider; one trailing newline is ignored; never passed in argv"
	case "--offer":
		v["description"] = "Required: what new people are offered once the site key is gone"
		v["possible_values"] = providerregistry.OnboardingOffers()
	case "--client-id":
		v["description"] = "Required public client id: Google's ends in .apps.googleusercontent.com, Microsoft's Application (client) ID is a GUID, Dropbox's is the App key"
	case "--client-secret-file":
		v["description"] = "Required for google, dropbox and dropbox_app_folder: FILE or - for stdin holding the client secret (Dropbox App secret); one trailing newline is ignored; never passed in argv"
	case "--tenant-id":
		v["description"] = "Required for microsoft, microsoft_nosend, microsoft_drafts and microsoft_read: the organisation's Directory (tenant) ID GUID; the app is single tenant, so common, organizations and consumers are refused"
	case "--github-id":
		v["description"] = "Required canonical numeric GitHub id, as admin access lookup prints it; a login is never accepted here"
	case "--state":
		v["description"] = "Show only entries in this state"
		v["possible_values"] = []string{"allowed", "joined", "withdrawn"}
	case "--expected-version":
		v["description"] = "Required version printed by admin onboarding show (0 before the first save); a newer stored version refuses the write with version_conflict"
	case "--json", "--verbose", "--dry-run", "--force", "--finished-only":
		v["default"] = false
	}
	return v
}
func helpText(out any) string {
	data := out.(map[string]any)["data"].(map[string]any)
	var b strings.Builder
	fmt.Fprintf(&b, "%s\n%s\n", strings.Join(data["command_path"].([]string), " "), data["description"])
	if subs := data["subcommands"].([]string); len(subs) > 0 {
		fmt.Fprintf(&b, "Subcommands: %s\n", strings.Join(subs, ", "))
	}
	for _, f := range data["flags"].([]any) {
		v := f.(map[string]any)
		name := v["long"].(string)
		if v["takes_value"] == true && !strings.Contains(name, "=") {
			value := "value"
			if choices := v["possible_values"].([]string); len(choices) > 0 {
				value = strings.Join(choices, "|")
			}
			name += " <" + value + ">"
		}
		fmt.Fprintf(&b, "  %s  %s\n", name, v["description"])
	}
	for _, e := range data["examples"].([]any) {
		v := e.(map[string]any)
		fmt.Fprintf(&b, "Example: %s\n", strings.Join(v["argv"].([]string), " "))
	}
	for _, section := range []struct {
		heading, field string
	}{
		{"Input", "input"},
		{"Reply", "reply"},
		{"If the reply is lost", "if_reply_lost"},
		{"Refusals", "refusals"},
	} {
		lines, _ := data[section.field].([]string)
		if len(lines) == 0 {
			continue
		}
		fmt.Fprintf(&b, "%s:\n", section.heading)
		for _, text := range lines {
			for _, line := range wrapHelpText(text, 78) {
				fmt.Fprintf(&b, "  %s\n", line)
			}
		}
	}
	b.WriteString("Exit codes: 0 success; 1 caller/domain error; 2 system/internal error; 130 SIGINT; 143 SIGTERM.\n")
	return strings.TrimSuffix(b.String(), "\n")
}

// wrapHelpText wraps paragraph text for a terminal, keeping explicit newlines
// and indenting continuation lines by nothing (the caller supplies the indent).
func wrapHelpText(text string, width int) []string {
	out := []string{}
	for _, paragraph := range strings.Split(text, "\n") {
		words := strings.Fields(paragraph)
		if len(words) == 0 {
			out = append(out, "")
			continue
		}
		line := words[0]
		for _, word := range words[1:] {
			if len(line)+1+len(word) > width {
				out = append(out, line)
				line = word
			} else {
				line += " " + word
			}
		}
		out = append(out, line)
	}
	return out
}
