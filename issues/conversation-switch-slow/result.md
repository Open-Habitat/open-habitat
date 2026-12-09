# Switching conversations takes seconds

## Triage analysis

**Verdict:** a real defect with several causes that multiply each other.
**Severity:** high for people who keep many conversations open while agents
work. A switch takes seconds exactly when the host is busy.
**Affected area:** web conversation store (`web/src/app/conversationStore.ts`,
`conversationJournal.ts`), daemon history read
(`internal/daemon/history_linux.go`, `history_window_linux.go`,
`process_taskfleet_linux.go`), daemon invalidations (`events_linux.go`,
`pi_events_linux.go`, `snapshot_linux.go`), and how the daemon's service
cgroup holds the agent processes it starts.
**Repro status:** reproduced. On the installation, read-only through the
daemon's own history handler on the person's agent socket. In the synthetic lab,
with headless Playwright against the production web build.

### What a switch does

Opening a conversation that the page has not loaded yet sends
`GET /api/v1/agents/<id>/history?messages=100` and shows the feed once that
reply has rendered. The same switch also loads recap, processes, spinoffs and
eligibility, but those fill side panels and the feed does not wait for them.
The store keeps up to 50 conversation windows. Going back to a window it still
holds shows the held entries at once without a new history read, which the lab
confirmed. So the slow case is a conversation whose window is not held, or
whose read is waiting behind other reads.

The daemon answers a page as follows. It discovers every native session by
reading each header (`nativeSessions`, once per request). It hashes the whole
file for `native_revision`. It reads lines backwards until it has 100
conversational messages, decoding every visible entry several times
(`nativeBlocks`, text and reply projections). For each process entry that
names taskfleet runs it starts one `taskfleet run show` subprocess per run, and
all of these share a 500 ms budget. Then it marshals the page, which has no
compression at the gateway.

### Measurements

The installation runs v0.1.9. The history code path has not changed between
v0.1.9 and `main`. It has 689 native sessions, with file sizes p50 335 KB,
p90 1.25 MB, p99 6.1 MB and max 48 MB. Host: 8 cores, 31 GiB, with memory to
spare. The host load average never fell below about 11 while I measured,
because other workers' browser suites and an agent's video render were running.
I could not catch a truly quiet moment. Instead I separated host load from
contention inside the daemon's own cgroup with that cgroup's CPU pressure
(`cpu.pressure`, "some avg10").

**Daemon page read, by file size.** Each figure is a 100-message tail read
through the daemon's handler, at host load 11–20 with daemon-cgroup pressure
under 2 %. Each was repeated three or more times, and the figures did not
change over 15 minutes of 20-second samples.

| native file | page on wire | read time |
|---|---|---|
| 0.16 MB | 0.1 MB | 13 ms |
| 0.34 MB | 0.3 MB | 17 ms |
| 1.3 MB | 1.0 MB | 75 ms |
| 2.6 MB | 0.7 MB | 42 ms |
| 5.1 MB, 32 taskfleet run ids in the page | 0.6 MB | 400 ms |
| 7.9 MB | 0.5 MB | 170 ms |
| 11.4 MB | 1.2 MB | 265–290 ms |
| 14.7 MB | 1.6 MB | 385 ms |
| 48 MB | 0.8 MB | 0.85–1.2 s |

**Where one read's time goes.** I profiled the same handler code in a
throwaway test against the same files: no product code changed, and the test
is not committed. For the 48 MB conversation the backward window read took
948 ms, taskfleet enrichment 61 ms, session discovery 14 ms (689 headers), and
the SHA-256 of the whole file only 21 ms. The 100 newest messages of that
conversation span 44 of its 48 MB, and 43 MB of that is base64 screenshots
inside tool results. 82 % of CPU was in `json.Unmarshal`: 50 % in string
scanning (`ConsumeSimpleString`) and 16 % in `base64Size.UnmarshalJSON`. One
pass over the whole file that parses only the line headers took 40 ms
(≈0.85 ms/MB). The window read spends about 20 ms/MB, roughly twenty times the
cost of looking at the bytes once. Read cost therefore grows with **image bytes
among the newest 100 messages**, not with history length. The 7.9, 11.4 and
14.7 MB files are the same case, with 6.6, 9.4 and 11.9 MB of images in their
tails.

**Contention inside the daemon's cgroup.** During one stretch a conversation
started from the browser was rendering video. Four `ffmpeg` processes ran as
the daemon's children, inside `open-habitat-daemon@<user>.service`, at nice 0.
Daemon-cgroup pressure was about 67 % and host load 35–42. The same reads took
3–4 times longer:

| native file | pressure ≈ 67 % | pressure < 2 % (same host load) |
|---|---|---|
| 1.3 MB | 160–310 ms | 70–90 ms |
| 11.4 MB | 0.58–1.15 s | 0.27–0.30 s |
| 48 MB | 2.1–4.0 s | 0.85–1.1 s |

When the render ended, reads went back to baseline within one sample, while
host load was still 21–42. Load from workers in the tmux cgroup
(`user@.service`, a sibling of the daemon's service, mostly at nice 5) barely
reached the daemon. Load from agents that the daemon runs inside its own cgroup
did.

**What the daemon log shows.** The daemon records only reads of 250 ms or
more. Over about two hours of journal there were 6,769 such history reads, and
985 of them were cancelled by the browser. They come in bursts of 20–28 reads
per second right after `/api/v1/snapshot` requests. In the worst minute there
were 351 slow history reads, adding up to 198 s of read time, so about three
reads ran at every moment. Durations peak sharply at 500–549 ms (2,015 reads,
30 %). That is the 500 ms enrichment budget running out: conductor-style
conversations spend it on taskfleet subprocesses. Snapshots ran p50 609 ms and
p90 890 ms (git 144 ms, taskfleet 106 ms).

**Browser render (synthetic lab).** Headless Chromium on the same loaded host,
production build, a 150-turn tool-heavy fixture (600 entries, 1 MB page),
switching in-app between it and small conversations:

- First open of the long conversation: **487 ms** from route change to paint.
  The history read took 134 ms and main-thread long tasks 189 ms, the longest
  123 ms.
- Back to it while its window was held: 237–278 ms, with no history read.
- Small conversations: 58–136 ms.

Rendering costs a few hundred milliseconds. It is not the seconds.

**Every held window is read again whenever anything writes (lab).** I held
five windows, one long and three small archived ones, and ran a long agent turn
in a sixth conversation for 20 s. Each idle window was read again **23 times**,
once per snapshot, and there were 23 snapshots. The stack trace (unminified
build) is `ConversationJournal.resume → ConversationStore.reconcileStale →
reconnect` on the `sourceChanged` branch. The snapshot cursors were
"equal"/"older", so this is not the reseed path. The cause is
`advanceWindow`: a `snapshot.invalidated` event **without an agent id** calls
`owedRead` on every held window, and the next `reconcileStale` reads all of
them again. Each reread is up to two page reads.

The daemon sends such agent-less invalidations far more often than the name
suggests:

- `pi_events_linux.go` calls `invalidateNative()` (global) for every
  history-changing Pi event of a conversation run from the browser, up to
  4 per second. The daemon knows which session it is.
- `snapshot_linux.go` sends `appendSnapshotRaceInvalidation()` (global) when
  any native write landed during a snapshot. Snapshots take 0.6–1.7 s, and on
  an account where taskfleet workers' Pi sessions write all the time, nearly
  every snapshot overlaps a write. That starts a loop: snapshot, global
  invalidation, every window read again, another snapshot.
- `history_watch_linux.go` sends a global invalidation for directory events,
  which happen every time a worker creates a new session.

With about 25 windows held this gives the bursts of 20–28 reads per second
seen in the log. Each of those reads costs 20 ms/MB of image-heavy tail plus up
to 500 ms of subprocesses. Bursts come every one to three seconds, and the read
for the conversation being opened has to share the CPU with all of them.

### Causes, ranked

1. **The page reads every held window again on every agent-less
   invalidation, and the daemon sends those for writes it could attribute to
   one agent.** This multiplies all daemon history work by the number of held
   windows, up to 50, and keeps the daemon busy whenever any agent on the
   account is working. The switch read waits in that queue. It accounts for the
   log's bursts, its cancellations and most of its slow reads. The daemon has
   no read prioritisation, so the visible conversation's read is just one of 25.
2. **A page read decodes every inline image several times.** It costs about
   20 ms per MB of the newest 100 messages: 0.3–1 s alone for conversations
   with screenshots, and 2–4 s under contention.
3. **Agents run in the daemon's own cgroup at the daemon's priority.** Tool
   processes such as video renders and browsers started from browser
   conversations take CPU from the request path and slow it 3–4 times. Host
   load from workers in other cgroups mattered little.
4. **taskfleet enrichment starts one subprocess per run id, sequentially.**
   Conductor conversations hit the 500 ms budget on every read, and that
   happens in every background reread too.
5. **Smaller costs:** rendering 600 entries (0.2–0.5 s in the lab), a 1–1.6 MB
   uncompressed page (0.3–0.6 s on a 20 Mbit/s link; the gateway does not
   compress), and session discovery on every request (14 ms).

### Is the agent workers' load the main factor?

Host load by itself is not. At load 21–42 the reads stayed at baseline as long
as the daemon's cgroup was not under pressure. CPU contention **inside the
daemon's cgroup** is a 3–4× multiplier. It comes partly from agents the daemon
started there (cause 3) and partly from the page's own rereads (cause 1). The
largest gains come from not creating the load (fixes 1–3 below). Worker CPU
limits help only for agents inside the daemon's cgroup.

### Fix sketches, with expected gains

1. **Read again only what changed (web plus daemon; largest gain).**
   - In `advanceWindow`/`owedRead`: an agent-less invalidation marks only the
     active window's read as owed. Other held windows are marked "owed on
     view" and read once when the person opens them, which is already how the
     view shows a held window: entries first, then catch-up.
   - Make the daemon's Pi-event invalidation agent-scoped
     (`invalidateNativeAgent("pi:"+id)` in `pi_events_linux.go`).
   - Make the snapshot-race signal a "snapshot again" hint that does not count
     as a history change, or have it carry the agents whose files changed
     (the snapshot already stamps session files).
   - Optionally, give each agent in the snapshot a native stamp (size and
     mtime), so the store skips a window whose stamp has not changed.

   Expected: background rereads fall from (held windows × snapshots) to about
   one per actually changed, visible conversation. The 20–28-read bursts and
   most cancellations disappear, and the daemon is idle again when the person
   switches. Under the conditions in the log this alone should bring a cold
   switch down from seconds to the single read's cost.
2. **Conditional page reads.** The browser sends the newest page's
   `native_revision` (`If-None-Match`). The daemon hashes the file
   (≈0.4 ms/MB) and answers 304 before it parses anything. An unchanged window
   then costs almost nothing even when a reread does happen. This complements
   fix 1 and is a contract change in `contracts/v1/`.
3. **Decode the window in one pass, and skip image data.** Parse
   `type`/`id`/`parentId` without decoding the whole line. Decode each visible
   entry once and hand that single decode to the block, text and reply
   projections. Size image `data` by skipping the string instead of
   unmarshalling it. Target 1–2 ms/MB: the 48 MB conversation from about 0.95 s
   to about 0.1 s, the 11 MB one from 0.27 s to about 30 ms (about 10×). A
   benchmark over a synthetic image-heavy tail would guard it.
4. **One taskfleet call per page.** List the runs once (as the spinoffs route
   already does with `listTaskfleetRuns`) and match the run ids, or remember
   runs in terminal states (done, failed, cancelled), which cannot change.
   This removes up to 500 ms from every conductor page and from every
   background reread.
5. **Keep agents' CPU away from the request path (needs a maintainer
   decision, ops plus architecture).** Run Pi conversations and their tool
   children in a child cgroup with a lower `cpu.weight` than the daemon's own
   leaf (`Delegate=yes` on `open-habitat-daemon@.service`), or as an interim
   step lower the Pi process group's priority (nice 5–10) when it starts. Use
   weight, not `CPUQuota`: a quota leaves CPU idle when nobody needs it.
   Expected: under agent CPU load the daemon's reads stay near their unloaded
   times, removing the 3–4× multiplier. This changes the systemd template and
   how the daemon starts processes, so it belongs in an issue or ADR first.
6. **Lower priority:** compress JSON at the gateway (check BREACH-style
   exposure first: the history body does not reflect what an attacker sends,
   but it is authenticated content). Cache session discovery per request burst
   (14 ms). Render virtualisation can wait: 600 entries render in about 0.2 s.

Recommended order: 1 → 4 → 3 → 2, and 5 as a proposal for the maintainer.
Fixes 1 and 4 are small and remove most of the load. Fix 3 removes the cost of
image-heavy conversations even on a quiet host.

### Method and limits

- Installation reads were GET only, with `messages=100`, on the agent socket,
  which serves the same `HistoryHandler` as the browser path. No messages were
  sent and no Pi sessions were started or stopped. I picked conversations by
  file-size percentile, plus the files with the most taskfleet run ids. The
  daemon's own request records came from the system journal of the daemon unit.
- I could not time the gateway hop. Without the person's browser session the
  network and TLS share is an estimate from the page sizes.
- The lab ran the production web build (and an unminified build for the stack
  trace) in headless Chromium under `scripts/browser-focused.py`, with
  throwaway specs. The specs and the profiling test are not committed.
  Rendering on the person's own laptop is likely faster than these figures.

## Fixes 1–2

Landed on this branch: fix 1 (read again only what changed) and fix 2
(conditional page reads). Fixes 3 and 4 follow in a later run; fix 5 waits
for its design note.

### What changed

**Daemon, fix 1.**

- A Pi event that changes native history invalidates only its own
  conversation (`invalidateNativeAgent("pi:"+id)` in `pi_events_linux.go`).
  The file watcher already did this for file writes. Directory events and
  unreadable headers stay global.
- The journal remembers which native generation last changed each agent
  (`agentGen`) and the last change that named no agent (`globalGen`). A
  snapshot that raced native writes (`appendSnapshotRaceInvalidation(before)`)
  now leaves one agent-scoped notice per agent changed since it began, up to
  16. A change without an agent (a workspace write, the GitHub check, a
  directory event), or more than 16 agents, still leaves one global notice.
  The GitHub organisation check keeps its non-native notice
  (`appendSnapshotNotice`).

**Web, fix 1.** In `conversationStore.ts` an invalidation owes a read only
to the window of the open conversation (`visibleId` or the journal's
`activeId`), read after the snapshot as before. Every other window held gets
`owedOnView` and reads once when it is opened (`view()` or `setVisible`).
The view shows its entries first and catches up, as it always has. A
background catch-up that `reconcileStale` cancels is owed the same way.
Stale and failed windows are still read again at reconciliation (recovery,
unchanged), and so are a window's own process notifications and missed
events.

**Contract, daemon and gateway, fix 2.** A tail read may carry
`if_revision=<native_revision>`. The daemon hashes the file with the same
owner, open and identity checks as a page read and answers `304` with no
body before parsing, if the hash matches and the file ends with a complete
record (a trailing partial record is left to a full read, which decides
whether it is being written or was cut by a quota). The gateway lets the
parameter through on tail reads only, validates its shape, and sends the
304 without a `Content-Length`. The parameter is described on
`native_revision` in `contracts/v1/history.schema.json`. The page body did
not change, so an open tab still running an older bundle keeps working, and
a client that never sends `if_revision` gets the page as before.

**Web, fix 2.** The store keeps the newest page each window joined, with
the daemon life it was read in. Tail reads and catch-ups offer it. The pager
sends `if_revision` only for a page whose process events carry no taskfleet
run ids, and on 304 returns the held page. The store applies it like any
read, so missed-event marks, ended turns and streamed entries resolve the
same way they would with a full page.

### Measurements (synthetic lab)

Method, as in the analysis: the production web build in headless Chromium
under `scripts/browser-focused.py` (one worker, no reply jitter), synthetic
host. The page holds five windows: the 600-entry, 1 MB tool-heavy
conversation and four browser-started ones. The fourth is open. Another
agent's session is appended four times a second for 20 s. Then the page
switches in-app to the long conversation three times under the same load.
Host load average 2–7 during the runs. Specs and raw results:
`/var/tmp/agent-keep/conversation-switch-slow/` (`lab-switch-a.spec.ts`,
`lab-switch-b.spec.ts`, `lab-*.json.txt`).

Scenario A, another agent writes:

| build | snapshots in 20 s | history reads | reads of hidden windows | switch read of the long one |
|---|---|---|---|---|
| before (main) | 37 / 41 | 11 / 19 | 2–3 each, long 200s | 200, 24–32 ms |
| after | 35–37 | 0–3 | 0 | 304, 3–6 ms |

Scenario B, the same plus an agent turn running in the open conversation
(2 s steps):

| build | snapshots | history reads | reads of hidden windows | switch read of the long one |
|---|---|---|---|---|
| before | 37 / 38 | 26 / 26 | 3 each (12) | 200, 25–34 ms |
| after | 36 / 37 | 11 / 13 | 0 | 304, 2–18 ms |

After the fix, every read during the load was of the open conversation.
Hidden windows were not read at all, and each switch back to a held window
read once and got a 304. Switch-to-paint stayed 100–390 ms in both builds:
a held window shows its entries before its read, and the synthetic host's
reads are fast. The lab shows the load removed, not the seconds of the
pilot installation. There the removed rereads were 20–28 a second, each
up to 1 s, and they were what made a cold switch wait. The installation
runs v0.1.9, so its figures come after the next release (see below).

### Tests

- Go: `TestSnapshotRaceSignalNamesTheChangedAgents` (agent-scoped, global
  and over-limit race notices; no notice without a change) and
  `TestHistoryTailReadUnchangedSinceRevision` (304 without a parse, a
  changed or partial file read in full, invalid combinations refused).
  Gateway allowlist cases in `history_path_test.go`.
- Web unit: background windows are read once when opened, not at
  snapshots; the newest page is offered only in its daemon life; the pager
  sends and honours `if_revision`, skips pages with taskfleet runs, and
  refuses an unasked 304. The two store tests fail on the previous store.
- Playwright `held-windows-reread.spec.ts` (`@browser-conversation`): a held
  long conversation is not read while another agent writes and reopens with
  one 304. It fails on the previous store (a read at the snapshots).

### How to confirm after the next release

With several conversations open in one tab, the daemon log's history reads
should no longer come in bursts of 20–28 a second after snapshots while
agents work. Reopening an unchanged conversation should show up as a short
read with status 304. Switching to a conversation not yet held should take
about one read, not seconds, while agents work.

### Decisions for later review

- **Background windows defer agent-scoped invalidations too, not only
  agent-less ones.** The brief named agent-less ones. Once Pi events became
  agent-scoped, a running agent's held but hidden window would otherwise be
  read at every snapshot (about once a second), the same storm for one
  window. The stream keeps such a window's entries current anyway, and
  the read on opening catches up what the stream does not carry.
  Alternative: defer only agent-less ones. Not chosen because it keeps up
  to one full read per second per working hidden conversation.
- **The race notice names agents instead of becoming a hint that does not
  count as a history change.** A hint without an agent would need a new
  `reason` value in the event contract, which older tabs' closed schema
  rejects. Naming agents needs no contract change and still lets the open
  conversation catch up if its own write raced the snapshot. Bound: 16
  agents per snapshot, then global.
- **No per-agent native stamp in the snapshot.** The conditional read makes
  an unneeded reread cost a hash (about 0.4 ms/MB) instead of a parse, which
  covers what the stamp would have saved without another snapshot field.
- **The conditional read is a query parameter and a 304, not
  `If-None-Match`/`ETag`.** The gateway copies no browser headers to the
  daemon by design, and an extra field in the page body would break older
  tabs. Alternative: a 200 with an `unchanged` body (a schema change).
- **Pages with taskfleet run ids are never revalidated.** Their spinoff
  state comes from `taskfleet run show`, outside the file, and the view
  presents it as current. Conductor conversations therefore still read in
  full until fix 4 makes enrichment cheap. Alternative: let the daemon fold
  enrichment state into the validator (needs the enrichment, which is fix 4's
  cost).
- **A page read before the first snapshot takes that snapshot's daemon
  life.** A cold open reads before the stream has a life. Without this its
  first page is never offered. The only wrong case is a daemon restart in
  the second between that read and the snapshot, when an unchanged file
  could keep the older daemon's projection until it changes or the window
  is evicted.

## Fixes 3–4

Landed on this branch: fix 4 (taskfleet enrichment) and fix 3 (one cheap
pass over image data). All four approved fixes are now in; fix 5 waits for
its design note.

### What changed

**Fix 4, daemon.** `readProcessSpinoffs` remembers each row it projected for
a run that is *settled*: ended (`done`, `failed`, `cancelled`) and reported
by `run show` with no retained-work observation at all, which taskfleet
does only after verifying that neither branch nor worktree exists. Taskfleet
refuses to merge, salvage or resume such a run, and without a branch its
`landed` comes from the recorded merge report, so the reply cannot change. The memory is keyed by home,
parent conversation and run id, holds only the projected row, is cleared
when it reaches 4096 rows and is lost with the daemon. Runs that are live or
keep work are read every time, now up to four at once within the same
500 ms budget, in the order the event names them. The same function serves
the process inventory, which benefits the same way.

**Fix 4, web and contract.** `revalidates()` in `conversationPager.ts`
offers `if_revision` for a page with taskfleet runs when every run id of
every process event has a spinoff row in that event that merged (status
`done`, `landed`, state `merged`, `preserved: false`). A merged row's label
does not depend on kept work. A run missing from the event (taskfleet did not
answer in time), a live run, or an ended run that did not merge still makes
the page read in full. The `native_revision` description in
`contracts/v1/history.schema.json` says so. No field was added: the page
bytes are unchanged.

**Fix 3, daemon.** `slimNativeLine` (`history_slim_linux.go`) scans a
record once and replaces the `data` string of every object whose `type` is
`"image"` with its decoded size as a number. Every decode of the window read
(`nativeWindow`) and the whole-file read (`decodeNativeStream`) then works on
the slim record: the header (`type`/`id`/`parentId`), the entry, and all the
block, text, reply and shared projections. `nativeBlocks` takes an image's
size from the number when `nativeEntry.slim` is set. A content (block) read
still keeps the original line, because it serves the picture itself. The
scan leaves the record untouched whenever it cannot decide as encoding/json
would: an escaped key, a key matching `type`/`data` only case-insensitively,
an escaped type, image data that is not a string or is not a valid JSON
string, a second `type` member (encoding/json keeps a string when a later
duplicate is `null`), or a malformed record. Strings are skipped with
`bytes.IndexByte`, keeping the closing quote's position across escapes so
an escape-heavy text costs one pass. `reverseLines` finds newlines with
`bytes.LastIndexByte`.

### Measurements

`BenchmarkNativeWindowImageTail` (`history_slim_golden_linux_test.go`): a
synthetic 30 MB session of 110 tool-heavy turns, each with a 200 KB
screenshot in a tool result, some pictures in prompts and extension
messages; a 100-message tail read. The "before" reader is the same benchmark
run in a checkout of the commit before fix 3. Same host, load average 4–7,
`-benchtime 20x`, two runs each, after the review fixes:

| reader | time per read | ms/MB of file | allocated |
|---|---|---|---|
| before (decode every record whole) | 256–259 ms | 8.5 | 158 MB |
| after (slim records) | 44–46 ms | 1.4–1.5 | 38 MB |

About 0.35 ms/MB of what remains is the SHA-256 for `native_revision`, which
fix 2 needs; the rest is reading the bytes and the one scan. The analysis
measured the old reader at about 20 ms/MB on the pilot installation's busier
host; the same ratio puts the 48 MB conversation near 0.15 s and the 11 MB
one near 40 ms.

Fix 4 on this host: `taskfleet run show` costs about 7 ms per run quiet
(32 runs ≈ 0.2 s, sequentially); under load that is what ran out the
500 ms budget. After the first read, a conductor page whose runs have
landed starts no subprocess, and a held page of such a conversation now
revalidates with a 304 like any other.

### Tests

- `TestHistoryReadsMatchTheWholeRecordGolden`: page, small page, before
  page, content read, tail and whole-file reads of synthetic sessions with
  screenshots, tool-heavy turns, a branch, odd image records, a torn final
  record and a broken record. `testdata/history-slim-golden.json` was
  written by the previous reader (per entry: key, kind, page bytes length and
  hash); the new reader gives the same bytes.
- `TestSlimNativeLineKeepsTheProjection` and `FuzzSlimNativeLine`: for each
  record, the slim record is valid exactly when the original is and projects
  to the same entry (also `full`, skill, shared-conversation marks and the
  header). Fuzzed for 2 + 2.5 minutes (about 1.5 million inputs) without a
  finding after the review fixes; the review's duplicate-`type: null`
  record is in the corpus and fails without the guard.
- `TestProcessTaskfleetRemembersSettledRuns`: a settled run is read once;
  live runs, kept runs and a run whose branch could not be checked (an
  observation with both flags false) every time; order kept; another
  conversation never takes a remembered row.
- Web unit: `revalidates a page whose taskfleet runs all merged, and no
  other` (merged, no runs; failed, unmerged, running, kept, missing
  `preserved`, missing row, missing event list, a second unanswered run).

### Review

Independent `/llm-review` (gpt-6-astra as finder, claude-fable-5-2 as
verifier probing the fixed code), then `/assess-findings`: four confirmed
findings, all fixed on this branch: a duplicate `type: null` that changed an
image projection, an unverifiable taskfleet observation remembered and
revalidated as settled, and two quadratic paths in the scan (many escapes in
one string, many images in one record; now linear: 80 000 escapes 0.6 ms,
80 000 images 6.6 ms). The verifier's own 3.9-million-record differential
found no other difference. Its one residual, not made concrete: a deleted
branch name recreated by hand could flip `landed` on a remembered row
until the daemon restarts.

### How to confirm after the next release

Open a conversation whose recent turns hold many screenshots: it should
open in a fraction of a second also when not held. Open a conductor
conversation that started many workers, switch away and back: the daemon
log should show its history read as a short 304 rather than a read near
500 ms. Reads of 500–549 ms should no longer cluster in the daemon log.

### Decisions for later review

- **Remember settled runs, not "list once and match".** `taskfleet run list`
  carries neither `landed` nor `preserved_work`, nor the resident and open
  ask state that the row's `state` needs, and on a large account it costs
  more (about 90 ms and 3.5 MB here) than a few `run show` calls. So a list
  could not replace the per-run reads. Alternative: a per-page list plus
  shows for terminal runs; it would add a call without removing one.
- **"Terminal" alone is not settled.** A failed or done run that still keeps
  its branch or worktree can be salvaged or merged and change its row, so it
  is read every time. Neither is `preserved: false` enough: taskfleet reports
  an unverifiable observation with both flags false when a branch probe
  fails (the review found this), so only a reply with no observation counts.
- **The browser revalidates only merged runs.** It cannot see whether a
  `preserved: false` row stood on an unverifiable observation, so an ended,
  unmerged run might later show kept work. A merged row's label does not
  depend on kept work. Conductor pages are mostly merged runs; a page with a
  failed or cancelled run is read in full, which the daemon's memory keeps
  cheap. The remaining gap: someone committing by hand to a merged worker's
  branch while taskfleet could not check it; the held page then shows
  "merged" until the conversation's file changes.
- **Run state is not folded into `native_revision`.** The revision is the
  file's hash and binds block reads and continuations to the file; mixing
  taskfleet state in would change its meaning everywhere. Instead the
  browser revalidates only pages whose runs are all settled, which it can
  see from the page, so the 304 cannot hide a change.
- **Unsettled runs are read four at a time.** It keeps a first read of a
  conductor page within the budget; four short subprocesses at once are not
  a load worth limiting further.
- **The projections were not merged into one decode.** After the image data
  is gone, the remaining decodes of a record cost a few percent of the read
  (encoding/json about 5 % of CPU in the benchmark). Merging the block,
  text, reply and fifteen-odd notice projections into one decode would touch
  every projection for little gain and more risk on every read path. A tail
  of very large text tool outputs still pays several decodes per record;
  that is the place to look if one turns up slow.
- **The slim marker is a number in place of the string, flagged on the
  entry.** An in-band marker that a real record could also contain would
  misreport a size; the flag makes the number mean a size only in records
  the scan produced, where every image's data was replaced.


## Unit D: current in-app switch, cold and retained

Measured on the production web build in the synthetic lab before changing
product code. The seeded workspace adds 48 native Pi histories to the lab's
four, including two with 1,200 tool-heavy turns each (14,400 records per
history, roughly 15 MB each). Every target is a real native JSONL read, not a
mock API response. Cold means the target has never opened in this tab, not
that the OS filesystem cache was dropped. Warm means switching back to a
retained read-only window in the same tab. No agents were running. Browser
throttling and seeded reply jitter do not simulate daemon CPU contention.

The opt-in `lab-switch-benchmark.spec.ts` records the time from the switcher
click to the first animation frame with the target header and to the first
frame with the target's last reply in the feed. Distinct content identifies
both targets; seeing the previous feed is not a successful switch. One cold
switch and three warm returns per capture. The throttled capture uses
`OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=switch`.

| Capture | Cold shell / history (ms) | Warm shell / history, in order (ms) |
|---|---:|---|
| Before, ordinary | 132 / 459 | 351 / 351, 254 / 254, 276 / 276 |
| After, ordinary | 171 / 468 | 338 / 338, 300 / 300, 271 / 271 |
| Before, throttled | 1451 / 2293 | 1998 / 1999, 1187 / 1188, 1345 / 1345 |
| After, throttled | 744 / 1753 | 1580 / 1580, 2682 / 2683, 1497 / 1497 |

These are individual observations, not a latency guarantee. The throttled
cold sample was faster after batching layout reads, but the samples overlap
in ordinary runs and the warm tail still goes past two seconds under stress.
Three more throttled runs after the change measured 630–726 ms to the
cold shell, 1483–1629 ms to the first reply, and 1274–2926 ms for warm
returns (`check-bench-1.log` through `check-bench-3.log`).
The cold history GET itself took 152 ms in the throttled baseline; it did
not start until 1421 ms after the click and the target reply landed at
2293 ms. Under ordinary conditions it started at 125 ms and finished at
279 ms, with history at 459 ms. Retained history painted from memory: the
read-only view still makes its existing conditional tail check (304), not a
full history read. This is separate from the controlled conversation's
warm-return invariant.

Browser Resource Timing, completed requests in the capture window; durations
in ms. Warm ranges aggregate the three returns. Raw rows preserve each path,
start, duration, HTTP status and decoded bytes. Requests crossing the sample
boundary can be absent or attributed to a previous transition; slow recap or
periodic requests aren't evidence that history waited for them.

| API GET (IDs and queries omitted) | Before ordinary cold / warm | Before throttled cold / warm | After ordinary cold / warm | After throttled cold / warm |
|---|---:|---:|---:|---:|
| Server facts (two per switch) | 5–20 / 3–19 | 5–397 / 6–408 | 4–19 / 2–18 | 6–397 / 6–397 |
| Workspace terminals | 6 / 5–7 | 159 / 5–241 | 6 / 5–6 | 161 / 5–240 |
| File offers | 6 / — | 203 / — | 5 / — | 204 / — |
| Eligibility | 46 / 34–55 | 219 / 135–297 | 58 / 47–53 | 218 / 135–137 |
| History tail (200 cold, 304 warm) | 154 / 23–38 | 152 / 113–241 | 107 / 14–37 | 171 / 114–240 |
| Processes | 7 / 4–7 | 111–291 / 50–251 | 5 / 4–5 | 292 / 49–251 |
| Spinoffs | 18 / 10–18 | 332 / 79–378 | 18 / 12–16 | 352 / 78–317 |
| Recap | — / — | 1636 / — | — / — | 1636 / — |
| Native block reads (command arguments) | 25 at 21–147 / — | 24 at 139–836 / — | 25 at 33–174 / — | 20 at 125–659 / — |
| Account preferences | — / 4 | — / 37 | — / 3 | — / 31–163 |
| Active device | — / — | 65 / — | — / — | — / 245 |
| Account storage | — / — | 236 / — | — / — | 33 / 257 |
| Browser status | — / — | — / 232 | — / — | — / 75 |

Raw `SWITCH` rows and Chromium CPU profiles are in
`/var/tmp/agent-keep/conversation-switch-slow/` (`before-*-final.log`,
`after-*.log`, `*-profile.json`). To rerun, set `OH_SWITCH_PROFILE` to a
private evidence directory and run the opt-in spec through `test-focused.sh`
with one worker and a timeout. The profile covers the whole sequence; it
helped locate geometry reads but is not a causal breakdown of the timings.

### Change and review

The Chromium profile sampled rail-edge geometry reads as a hot path on these
switches. Read rail geometry before writing the decorative edge attributes,
drop the pre-reveal edge pass, and measure each row once for both edge counts.
Reading the post-reveal position keeps chips and shading in step with keyboard
and pointer navigation. This removes layout work, not an API call. Native
session handling, wire data, identity, authorization, daemon state, timeline
contents, scroll restoration, and loading presentation are unchanged.
Focused diff review checked layout ordering and the CSS consumers (shading
only); no independent session/contract/daemon review was triggered. Focused
web checks passed (2,476 tests), as did 33 focused browser cases covering
native history, reading position, rail behavior, and the controlled warm
return. The opt-in throttled benchmark passed three additional runs.
No live pilot verification was performed.

### Decisions for later review

- **Batch geometry rather than defer the rail.** Moving it to a later frame
  would allow stale edge chips or a selected row briefly hidden. The same-frame
  calculation leaves reveal and rendering behavior intact. Do not treat this
  narrow optimization as resolution of the original pilot report; verify a
  busy pilot separately.
- **Do not suppress the command-argument fan-out in a speed patch.** The cold
  history mounts command cards that start bounded reads after useful history.
  Moving those reads to disclosure would change when previews are complete.
  First profile server contention and consider sharing native scan work while
  preserving the same results, freshness, and bounds.
- **Prototype, don't ship, a different cold-open presentation.** Compare the
  current loading state with an immediate target header plus a quiet history
  placeholder, and an alternative that explicitly labels retained content
  during the switch. In both, a late reply must not appear under the wrong
  conversation and keyboard focus and reading position must remain clear.
