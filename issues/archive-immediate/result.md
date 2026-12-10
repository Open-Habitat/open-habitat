# Archive is immediate: result

Built as the Heti direction of the round: the row leaves with the click, the
helper read and a known wake are reported in the notice afterward, and the
notice waits for × while it has something to tell.

## What changed

- `App.tsx` `performArchive`: no read and no question before the write. The
  row's `onLeave`, the notice and `mutations.run` happen in the same turn;
  MutationLayer presents the archive over the snapshot. The helper read runs
  in parallel (`useArchiveHelperRead`, one open read per archived
  conversation, dropped on a session change) and fills the notice's detail.
- The notice carries a `seq`, `reading`, `restoring` and `undone` state. Late
  reads, restores and navigation act only on the notice they belong to.
- `ArchiveNotice` has a `hold` that keeps it open without disabling Palauta;
  `busy` now means only that a restore is on its way. Palauta works before the
  host has acknowledged the archive: the row returns at once and the restore,
  with `restore_wakes`, queues behind the archive in MutationLayer.
- A lost archive reply keeps the row away and the notice says it checks until a
  later read settles it. A refusal brings the row back with the reason, and a
  helper read answering afterward does not overwrite it. A restore the host
  has not confirmed neither closes the notice nor navigates.
- Removed: the archive question window (`HelperArchiveConfirm`,
  `useHelperArchiveConfirmation`, focus return, `WakeArchiveRows`) and their
  text. The daemon is unchanged (restore with wakes already existed).

## Measurement

Click to the row leaving the DOM, in the page's own clock with the helper
read held open: under 100 ms asserted in `archive-immediate.spec.ts`.

## Verification

Focused browser specs, all green: `archive-immediate` (new: slow empty reply,
named helpers, refusal with a late read, lost reply, Palauta before the host
answers, three rapid archives, lost Palauta reply), `helper-archive`,
`helper-archive-read-failure`, `scheduled-wake`, `rail-archive`,
`rail-place-toggle`, `archive-row-leaves-once`, `archive-quick-succession`,
and lab `lab-explain-mode`. The fast web checks (2473 tests) pass.
Not run: the whole browser suite, the clean gate, a live pilot.

## Review

Independent `/llm-review` (finder gpt-6-luna, one false-negative pass by
claude-fable-5-2; gpt-6-astra and gpt-6.1-sol were refused by the Codex
account). Level chosen because the change touches MutationLayer-driven state,
queued writes and wake cancellation, though no session, contract, daemon
state or authorization boundary.

Assessed by judgment (the `/assess-findings` file was not produced):

| Finding | Verdict |
| --- | --- |
| An older restore's continuation clears or navigates for a newer notice of the same conversation | Confirmed, fixed: notices carry a `seq`; navigation also needs the person to be where Palauta was pressed |
| A lost Palauta reply was treated as restored | Confirmed, fixed: only the host's confirmation ends the notice |
| A late helper read writes into a newer notice for the same conversation | Confirmed, fixed (`seq`) |
| Own confirmed-by-read restore labelled "restored in another tab" | Confirmed, fixed: `undone` notices just close |
| Palauta queued behind an archive the host then refuses shows "restore failed" instead of the real reason | Accepted: needs a MutationLayer "undoes" flag; the window is the archive's round trip and the row is back either way |
| `archiveInFlight` drops archive, Palauta, archive inside one round trip | Accepted, low |
| The wake undo is single-shot: replacing the notice (a second archive) ends the only way to restore the first conversation's wakes | Decision below |

## Decisions for later review

- **Idle helpers are named too.** The old notice said nothing about idle
  helpers (the question did). With no question, the notice names every live
  helper, plus the unfinished-round note. Alternative: name only busy ones.
  Why: the question was where a person learned helpers went with it.
- **No reading text flicker guard.** The notice says "luetaan avustajia…"
  while the read is open, as the round did, even for the usual ~50 ms read.
  Alternative: show it only after a delay.
- **The notice is held while the read is open**, also with no wake, so a slow
  read cannot answer into a notice that closed. A timed-out read (10 s)
  releases it.
- **Replacing the notice loses the older notice's wake undo and helper
  detail**, as the round decided. Helpers stay findable in the archive row's
  traces; a cancelled wake is not recorded anywhere else, and a plain restore
  later does not bring wakes back. Alternative: keep one notice per
  conversation (stacked, with +N).
- **A restore after the archive was acknowledged returns the row when the host
  confirms** (the rail row list follows host state), not at once. Palauta before
  the acknowledgment returns it at once. The 100 ms target is for leaving.
- **"Restored in another tab"** is shown (Palauta gone, hold released) when the
  snapshot says the conversation is active again with no write of this tab's in
  flight.
- **Specs wait 500 ms** after a UI-created conversation's reply before the
  first archive: the host refuses (`control_uncertain`) an archive inside a
  short window after a fake Pi turn ends, a window the old question hid.
  Real-use exposure is a click within ~300 ms of the button enabling.
- Regenerated the UI reference, which included drift from earlier changes.
