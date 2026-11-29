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
