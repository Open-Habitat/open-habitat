# Offline outbox: result

Built per the done criteria; the client only, no daemon or contract change. The daemon's duplicate answer for a repeated `command_id` was enough.

## What it does

- `web/src/app/outbox.ts`: per web identity and conversation, one `localStorage` key per queued message (`{command_id, text, reply_to, created}`), sorted by write time. One key per message so adding and removing are single writes that another tab's stale view cannot overwrite (an array under one key was found to lose messages across tabs in review).
- `BrowserConversation.tsx`: while the connection banner's test says the link is down (`serverUnavailable`, `connectionQuiet` or `journalOffline`), or while earlier messages still wait, a plain message goes to the outbox at once and the field is cleared. Bubbles show "Odottaa lähetystä" with Edit (text back to the field, out of the line) and Cancel. The head of the line is handed to the ordinary send path (`tell`: direct send, Pi's queue as a follow-up, or the daemon's held messages) under its own command ID when `tellBlocked` is clear; the outbox item is removed the moment that path has written its own record, so the message is in one place at a time. While the stream is down the host is probed (`/auth/session`) before holding the line, so an environment where only the stream fails still sends.
- Order and tabs: one tab drains, chosen by a Web Lock per conversation; the lock is passed on only when this document has no unanswered send (30 s cap). Anything written while the line is non-empty queues behind it; an attachment message is refused with a notice rather than sent past the line.
- Retry (item 3): a send or queue request that fails in transit (`fetch` rejects) is repeated up to four times, 1/2/4/8 s apart, under the same command ID, only while the connection looks healthy, `sendKey` still names the command, and a fresh status read names the same daemon instance as the first attempt. Otherwise the existing unknown-outcome path (receipt, history verdict) decides.
- Stale warning (item 2): the composer's "not sent" notice clears when availability returns; the wording no longer talks about an "uncertain message" when nothing was sent.
- Sign-in, 401 and identity change wipe the outboxes with the identity's other browser state (`clearOutboxes` in `clearPerson`).
- `web/AGENTS.md` states the exception to "history is never persisted" and the rules above.

## Verification

- New: `web/tests/offline-outbox.spec.ts` (5 specs: offline write and ordered drain with exactly one POST per message, edit/cancel, two tabs, retry under one ID, a message written during the drain goes behind it), `web/src/app/outbox.test.ts` (9), a Composer notice test. The specs were written against the investigation's scenarios; I did not run them against the pre-change client (the test ids they use did not exist there), so "fail before" is by construction only.
- Full web static/unit gate (`--area web`): 294 files, 2511 tests, biome and tsc clean.
- Browser, `OH_BROWSER_WORKERS=3`: offline-outbox, browser-conversation, queued-send, large-send, held-windows-reread, connection-notice, reconnect-recovery, long-pause-composer, ai-sign-in-window, lab-notices-composer, composer-english, native-history, mutation-layer, first-use-ux all pass (`snapshot transport failure leaves editor mounted…` and one `reconnect` clock test each failed once under load and passed on rerun; they do not touch sends). offline-outbox also passed once with `OH_REPLY_DELAY_MS=250`.
- Four tests in `browser-conversation.spec.ts` (`a lost accepted send resolves on reload…`, `a receipt lost on daemon restart…`, `daemon restart loses controller…`, `lost accepted reply recovers…` untouched) asserted exactly one write for a request that failed in transit. They now assert one command ID (retries repeat the same message) and wait up to 40 s for the unknown outcome; `a lost accepted send` no longer expects the text back in the field, because the repeat is answered by the daemon and settles the send.
- Not run: a real lossy network or phone (same limit as the investigation), and the whole browser suite and clean gate (not asked for).

## Review

Level chosen: independent review scoped to loss, duplication and ordering, because it is message delivery state. `/llm-review`'s shape: finder `gpt-6-astra` (other provider than the author), local checks by me, verifier `claude-fable-5-2` on the revised diff (2 model calls, rigor critical). `/assess-findings` was not run as the skill (no `history/` JSON artifact); I applied its axes inline below. Raw output: `/var/tmp/agent-keep/offline-outbox/`.

| Finding | Verdict | Outcome |
|---|---|---|
| Whole-array rewrite of one storage key loses messages across tabs | confirmed, real (localStorage reaches other tabs late) | fixed: one key per message |
| Repeat after a daemon restart could double a message (instance came from the last rendered status) | confirmed in principle | fixed to a status read before each repeat; a restart inside the milliseconds between that read and the repeat remains |
| Probe in the send handler could clear newer composer text | confirmed | fixed: enqueue first, the drain probes |
| Lock handover could reverse order if the draining tab leaves with a request in flight | confirmed, narrow | fixed: lock passed on after the unanswered send ends (30 s cap) |
| Send during a drain overtook the line (`outcomeUnknown` was true while a send was merely in flight) | confirmed (verifier), would have shipped | fixed + spec |
| Attachment message sent while the line is non-empty overtakes it | confirmed | refused with a notice |
| Uncertain/refused head, lead tab leaves: the next tab sends the next message | accepted residual | only across tabs, only when the head's outcome is unknown or refused and the tab leaves; the text is in that tab's field |
| A refused (409) head does not hold the line | accepted residual | the text returns to that field; later messages go; the person resends |

Nothing was filed: the residuals are low-likelihood and have no observed occurrence.

## Decisions for later review

- **Queue only while the link is down; send directly otherwise.** Alternatives: always queue (an outbox in the happy path), or queue only after a failed send. Why: the person sees nothing new when the connection is fine, and a failed request keeps the existing receipt/history recovery that Jari designed for lost replies; queueing after a failed request would have broken it (restart-lost specs).
- **Stream-only outage does not hold messages**: the drain probes the host and sends if it answers. Alternative: treat the banner as a hard stop. Why: an environment that blocks the event stream but not requests would otherwise never send.
- **"After a transport failure" means retry in place, not re-queue.** A failed request can have reached the host; only the receipt or history can say. The retry repeats the same ID only within one daemon instance.
- **401/identity change wipes the queue** (as the done criteria say), although the investigation proposed keeping it on a 401. The messages are the previous session's; a different sign-in must not send them.
- **Drained messages go as follow-ups while a turn runs**, as plain sends otherwise, or held when Pi is not running; their age is not shown. Alternative: show the age and ask. Why: smallest behavior a chat person expects.
- **Edit takes the text back to the field and out of the line** (it goes to the end of the line when sent again); the reply target is not restored on edit.
- **Two tabs**: Web Lock leader; without Web Locks every tab may drain (the daemon answers a repeated ID as the same message, order across tabs is then best effort).
- Retry schedule 1/2/4/8 s (four repeats) is a judgment; constants `sendRetries` and `retryDelay`.
