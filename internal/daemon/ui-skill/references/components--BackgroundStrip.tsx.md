# components/BackgroundStrip.tsx

Generated from web/src/components/BackgroundStrip.tsx; do not edit.

```tsx
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import {
  type ProcessRecord,
  processLabel,
  processLive,
  recordExit,
} from "../app/processes";
import type { Agent } from "../app/snapshot";
import { liveHelper, type Spinoff } from "../app/spinoffs";
import { workerChains } from "../app/workerChain";
import { blockedHelperRefusal } from "../app/workerRefusals";
import {
  askable,
  handledFailure,
  type RequestPhase,
  unfinished,
} from "../app/workerRequests";
import { checksWord, prName, workClause } from "../app/workSentence";
import { formatDate, textNow, useText } from "../i18n";
import { backgroundStripText } from "../text/backgroundStrip";
import { factsText } from "../text/facts";
import { spinoffStateText } from "../text/spinoffState";
import { workerRefusalText } from "../text/workerRefusal";
import { ControlButton, LinkRow } from "./ControlElements";
import { Icon, type IconName } from "./Icon";
import {
  type BackgroundKind,
  InterruptedProcesses,
  ProcessMark,
  useProcessView,
} from "./ProcessTray";
import { ServiceFailureRow } from "./ServiceFailureRow";
import { SpinoffContext } from "./Spinoffs";
import { WarningBanner } from "./WarningBanner";
import { WorkerMark } from "./WorkerMark";
import "./BackgroundStrip.css";
import { clauseComma, factSeparator, listComma } from "../i18n/facts";
import { isImeKey } from "./ime";

// Merkit (Jari 16.10.2026, round 2026-10-16-taustatyo-riff): two small pills
// above the composer, one for the agent's spinoffs and one for its processes.
// At rest a pill says only whether something of its kind runs (icon and
// count) and whether a spinoff needs the person (a red ball per unfinished
// worker, until its branch and worktree are gone). A pill opens a floating panel with the two kinds as tabs; a
// process opens in a window. The process pill has no corner cue for a
// waited process (Jari 27.10.2026): a tiny bell read as a clock, and the
// top bar already says the agent waits. Its sentence names what it waits on.
// A `taskfleet run wait` belongs to its spinoff, never a process row.
//
// Pisteet (Jari 26.10.2026, proto-background-waits direction 3): the spinoff
// pill shows one mark per working spinoff instead of a count, drawn by
// WorkerMark: a waited one breathes (awaited), an unwaited one only turns, so
// a wait the agent forgot is visible on the closed pill. Not waiting is a
// fact, never an error. A live run in another state (Taskfleet doubts its
// supervisor, or it waits on its parent) keeps a muted mark; the dashed ring
// is a run of unknown state, not a missing wait. The closed pill must never
// read as "no workers" while one is live.
//
// Kerro agentille (Jari 28.–29.10.2026, proto-ended-worker-lifecycle round 3,
// Vanhempi): an ended row is listed while its branch or worktree exists (the
// daemon's list), an unfinished one carries a red ball, and its button sends
// the parent conversation a request to look at it. While the request is
// handled the ball is a ring and the second line says where it is. A row
// whose branch and worktree are gone shows why for a moment, then folds away.
// The pill shows a ball per waiting row and a ring per handled one, and
// Käsittele kaikki beside it sends one request for every waiting row.

/** How the conversation that started the workers takes their requests. */
export interface WorkerAsk {
  /** Each handled row's phase, read from the receiving conversation. */
  phases: Record<string, RequestPhase>;
  /** Why the conversation cannot take a request now. */
  blocked?: string;
  /** This conversation, or a new one when the browser cannot write here. */
  target: "here" | "new";
  send: (runs: Spinoff[]) => void;
  /** Opens the conversation a row's request went to, when not this one. */
  open?: (run: Spinoff) => void;
  /** Why the last request was not sent. */
  problem?: string;
}
/** A pressed row reads as sent until the conversation shows the request. */
const PRESS_GRACE = 8000;
/** How long a row whose work is gone stays to say so before it folds. */
const LEAVE_MS = 1500;

const duration = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const t = textNow(factsText);
  return s < 60
    ? t.seconds(s)
    : s < 3600
      ? t.minutes(Math.floor(s / 60))
      : t.hoursMinutes(Math.floor(s / 3600), Math.floor(s / 60) % 60);
};
const clock = (ms: number) =>
  formatDate(ms, { hour: "2-digit", minute: "2-digit" });

export interface SpinoffItem {
  run: Spinoff;
  /** Every worker of this row's chain, oldest first. */
  members?: Spinoff[];
  /** 1-based position of the active worker in its chain. */
  workerIndex?: number;
  chainKey?: string;
  live: boolean;
  wait?: ProcessRecord;
  /** The agent's turn resumes when this spinoff settles. */
  waited: boolean;
  attention: boolean;
  /** A named worker's round report the person has not opened yet. */
  unseen?: boolean;
}
/** Above this many marks the pill counts each kind instead. */
const MAX_MARKS = 5;
/** Working without a recognized wait; absence of a ring makes no stronger claim. */
const unwaited = (marks: SpinoffItem[]) =>
  marks.filter((i) => !i.waited && i.run.state === "working");

/** Everything the strip knows about each kind, derived in one place. */
export function backgroundFacts({
  runs,
  spinoffsStale,
  processes,
  foregroundRunIDs = [],
  interrupted,
  availability,
  reason,
  failed,
  agentIdle,
  piNotRunning = false,
  seen,
}: {
  /** Avustajat is on: live named workers leave the Workers pill for theirs. */
  /** Rounds of each named worker the person has seen, by run id. */
  seen?: ReadonlyMap<string, number>;
  runs: Spinoff[];
  spinoffsStale: boolean;
  processes: ProcessRecord[];
  foregroundRunIDs?: string[];
  interrupted: number;
  availability?: "available" | "unavailable";
  reason?: string | null;
  failed: boolean;
  agentIdle: boolean;
  piNotRunning?: boolean;
}) {
  // The daemon joins a running wait to its run ids; Taskfleet may not answer.
  const waits = processes.filter((p) => p.run_ids.length && processLive(p));
  const known = new Set(runs.map((r) => r.run_id));
  // A chain is one row; its active worker's facts stand for it.
  const chainItems = workerChains(runs).map((chain) => ({
    run: chain.active,
    members: chain.members,
    workerIndex: chain.index,
    chainKey: chain.key,
  }));
  // A run the list did not name (it could not be read) keeps the state the
  // daemon read for the wait itself, so a live waited run is not drawn as
  // one of unknown state.
  const waitOnly: Spinoff[] = waits.flatMap((p) =>
    p.run_ids
      .filter((id) => !known.has(id))
      .map((id) => {
        const detail = p.spinoff?.find((r) => r.run_id === id);
        return {
          run_id: id,
          title: detail?.title || id,
          state: detail?.state ?? "unknown",
          created_at: new Date(p.started_at).toISOString(),
          preserved: detail?.preserved ?? false,
          branch: "",
          worktree: "",
          source_branch: "",
          summary: "",
        };
      }),
  );
  // Only a wait whose end starts a turn is the agent waiting (the daemon's
  // waiting_on rule); any running wait can still be stopped from its row.
  const waking = (p?: ProcessRecord) => p?.wakes_agent === true;
  const all: SpinoffItem[] = [
    ...chainItems,
    ...waitOnly.map((run) => ({
      run,
      members: [run],
      workerIndex: 1,
      chainKey: run.run_id,
    })),
  ].map((item) => {
    const run = item.run;
    const live = [
      "working",
      "idle",
      "waiting_parent",
      "unknown",
      "handed_over",
    ].includes(run.state);
    const matching = waits.filter((p) => p.run_ids.includes(run.run_id));
    // An earlier non-waking observer must not hide a newly started waking
    // wait (or put Stop on that older observer instead).
    const wait = matching.find(waking) ?? matching[0];
    return {
      ...item,
      live,
      wait,
      waited: live && (waking(wait) || foregroundRunIDs.includes(run.run_id)),
      attention: unfinished(run),
    };
  });
  // Avustajat (proto-named-workers): a named worker that still works in
  // rounds has its own chip. One that ended is an ordinary ended worker:
  // what is left of it is a branch for the Workers pill's requests.
  const spin = all.filter((i) => !liveHelper(i.run));
  const help = all
    .filter((i) => liveHelper(i.run))
    .map((i) => {
      const r = i.run.resident;
      return {
        ...i,
        unseen:
          !!r &&
          r.round_state === "waiting" &&
          r.rounds > (seen?.get(i.run.run_id) ?? 0),
      };
    });
  const live = [
    ...spin.filter((i) => i.waited),
    ...spin.filter((i) => i.live && !i.waited),
  ];
  const records = processes.filter((p) => p.run_ids.length === 0);
  const available = availability === "available";
  // The conversation has no running Pi (stopped, or starting because a send
  // starts it, ADR 0020): a missing process bridge is then no connection
  // problem, and the waiting bubble already says what happens.
  const stopped = reason === "pi_not_running" || piNotRunning;
  const liveProcs = records.filter(processLive);
  return {
    help: {
      items: help,
      // Quiet when every one waits with nothing new: the chip is muted.
      busy: help.filter(
        (i) =>
          i.unseen || i.waited || i.run.resident?.round_state === "working",
      ).length,
      working: help.filter((i) => i.run.resident?.round_state === "working")
        .length,
      unseen: help.filter((i) => i.unseen).length,
      present: help.length > 0,
    },
    spin: {
      items: spin,
      live,
      // One mark per live spinoff; its look says waited, working without
      // a wait, or another state.
      marks: live,
      ended: spin.filter((i) => !i.live),
      // The count says "työskentelee": unknown and parent-waiting runs are
      // listed with their own labels but not counted as working.
      working: spin.filter((i) => i.run.state === "working").length,
      attention: spin.filter((i) => i.attention).length,
      present: spin.length > 0,
      stale: spinoffsStale,
    },
    proc: {
      records,
      live: [
        ...liveProcs.filter((p) => p.wakes_agent),
        ...liveProcs.filter((p) => !p.wakes_agent),
      ],
      ended: records.filter((p) => !processLive(p)),
      waited: agentIdle && liveProcs.some((p) => p.wakes_agent),
      available,
      // Without a running Pi there is nothing to observe; saying so only
      // repeats what sending a message changes.
      present:
        records.length > 0 ||
        interrupted > 0 ||
        ((failed || availability === "unavailable") && !stopped),
      known: available,
    },
  };
}

/** Enough to reserve space, not to draw a badge before the detailed read. */
export function hasKnownWorkers(agent?: Agent) {
  return !!(
    agent?.spinoffs_working ||
    agent?.spinoffs_idle ||
    agent?.worker_attention
  );
}

export function BackgroundStrip({
  agentIdle,
  piNotRunning,
  ask,
  assets,
  predecessorRuns,
  reserveWorkerRow = false,
}: {
  /** Keep the badge row steady while the first worker read runs. */
  reserveWorkerRow?: boolean;
  /** Last known predecessor rows, shown without controls until their owner is read. */
  predecessorRuns?: readonly Spinoff[];
  /** The conversation's views and files chip, beside the workers; the strip
   * stays for it when nothing runs in the background. */
  assets?: ReactNode;
  agentIdle?: boolean;
  /** No Pi runs yet for this conversation (stopped, starting or failed). */
  piNotRunning?: boolean;
  /** Absent: this view cannot send the workers' requests anywhere. */
  ask?: WorkerAsk;
}) {
  const txt = useText(backgroundStripText);
  const view = useProcessView();
  const spinoffs = useContext(SpinoffContext);
  const [pressed, setPressed] = useState<Record<string, number>>({});
  const [leaving, setLeaving] = useState<{ run: Spinoff; at: number }[]>([]);
  const [askNotice, setAskNotice] = useState("");
  const listed = useRef<Spinoff[]>(undefined);
  const panelOpen = useRef(false);
  const [endedOpen, setEndedOpen] = useState<Record<BackgroundKind, boolean>>({
    spin: false,
    help: false,
    proc: false,
  });
  const pills = useRef<Partial<Record<BackgroundKind, HTMLButtonElement>>>({});
  const inventory = view?.inventory;
  const interrupted = (inventory?.interrupted ?? []).filter(
    (p) => p.run_ids.length === 0,
  );
  const ownRuns = spinoffs?.data?.runs ?? [];
  const carriedRuns =
    predecessorRuns?.filter(
      (run) => !ownRuns.some((own) => own.run_id === run.run_id),
    ) ?? [];
  const carried = (run: Spinoff) => carriedRuns.includes(run);
  const facts = backgroundFacts({
    runs: [...ownRuns, ...carriedRuns],
    spinoffsStale:
      carriedRuns.length > 0 ||
      !!spinoffs?.stale ||
      (!!spinoffs?.data && spinoffs.data.availability !== "available"),
    processes: inventory?.processes ?? [],
    foregroundRunIDs: inventory?.foreground_run_ids ?? [],
    interrupted: interrupted.length,
    availability: inventory?.availability,
    reason: inventory?.unavailable_reason,
    failed: !!view?.failed,
    agentIdle: !!agentIdle,
    piNotRunning: !!piNotRunning,
    seen: spinoffs?.helpersSeen,
  });
  const now = Date.now();
  const phaseOf = (r: Spinoff): RequestPhase | undefined =>
    ask?.phases[r.run_id] ??
    (now - (pressed[r.run_id] ?? 0) < PRESS_GRACE ? "sent" : undefined);
  // Waiting for a request: the red balls and Käsittele kaikki.
  const free = facts.spin.ended.filter(
    (i) => !carried(i.run) && unfinished(i.run) && !phaseOf(i.run),
  );
  const handled = facts.spin.ended.filter(
    (i) => askable(i.run) && phaseOf(i.run),
  );
  // A row that came back (a partial read, a resumed run) is no longer leaving.
  const back = (r: Spinoff) =>
    [...facts.spin.items, ...facts.help.items].some(
      (i) => i.run.run_id === r.run_id,
    );
  // A named worker that leaves says so under its own chip: stopped.
  const asHelper = (r: Spinoff) => !!r.resident;
  const allLeaving = leaving.map((l) => l.run).filter((r) => !back(r));
  const shownLeaving = allLeaving.filter((r) => !asHelper(r));
  const helpLeaving = allLeaving.filter(asHelper);
  const kinds = (["spin", "help", "proc"] as const).filter(
    (k) =>
      facts[k].present ||
      (k === "spin" && shownLeaving.length > 0) ||
      (k === "help" && helpLeaving.length > 0),
  );
  const panel = view?.panel && kinds.includes(view.panel) ? view.panel : null;
  panelOpen.current = panel === "spin";
  const data = spinoffs?.data;
  useEffect(() => {
    // A partial read proves a row left only when it reports the discard.
    if (!data) return;
    const before = listed.current;
    listed.current = data.runs;
    if (!before) return;
    const discarded = new Set(data.discarded_run_ids);
    const gone = before.filter(
      (r) =>
        (data.availability === "available" || discarded.has(r.run_id)) &&
        !data.runs.some((n) => n.run_id === r.run_id),
    );
    const at = Date.now();
    if (gone.length)
      setLeaving((old) => [...old, ...gone.map((run) => ({ run, at }))]);
  }, [data]);
  useEffect(() => {
    if (!leaving.length) return;
    const due = Math.min(...leaving.map((l) => l.at)) + LEAVE_MS;
    const timer = window.setTimeout(
      () => {
        const now = Date.now();
        const gone = leaving.filter((l) => l.at + LEAVE_MS <= now);
        setLeaving((old) => old.filter((l) => !gone.includes(l)));
        const runs = gone
          .map((l) => l.run)
          .filter((r) => !listed.current?.some((n) => n.run_id === r.run_id));
        const t = textNow(backgroundStripText);
        if (panelOpen.current && runs.length)
          setAskNotice(
            runs.length === 1
              ? t.leftOne(runs[0].title || runs[0].run_id)
              : t.leftMany(runs.length),
          );
      },
      Math.max(0, due - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [leaving]);

  // Only these acknowledgements expire; request failures have separate owners.
  useEffect(() => {
    if (!askNotice) return;
    const timer = window.setTimeout(() => setAskNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [askNotice]);
  // The press's own grace ends: the row reads from the conversation again.
  const graceEnd = Math.max(0, ...Object.values(pressed)) + PRESS_GRACE - now;
  useEffect(() => {
    if (graceEnd <= 0) return;
    const timer = window.setTimeout(
      () => setPressed((p) => ({ ...p })),
      graceEnd,
    );
    return () => window.clearTimeout(timer);
  }, [graceEnd]);
  const request = (runs: Spinoff[]) => {
    if (!ask || ask.blocked || !runs.length) return;
    ask.send(runs);
    const at = Date.now();
    setPressed((p) => ({
      ...p,
      ...Object.fromEntries(runs.map((r) => [r.run_id, at])),
    }));
    setAskNotice(ask.target === "new" ? txt.wentToNew : "");
  };
  const requestRef = useRef(request);
  requestRef.current = request;
  // The worker view's own Kerro agentille returns here and sends from here,
  // once this conversation can take it.
  const pending = spinoffs?.request;
  const pendingRun = data?.runs.find((r) => r.run_id === pending);
  const pendingReady =
    !!pendingRun && askable(pendingRun) && !!ask && !ask.blocked;
  const setPanelRef = useRef(view?.setPanel);
  setPanelRef.current = view?.setPanel;
  useEffect(() => {
    if (!pending) return;
    if (pendingReady && pendingRun) {
      spinoffs?.setRequest?.(undefined);
      setPanelRef.current?.("spin");
      requestRef.current([pendingRun]);
      return;
    }
    // A conversation that does not become able to take it says why on the
    // row's own button instead.
    const timer = window.setTimeout(() => {
      spinoffs?.setRequest?.(undefined);
      setPanelRef.current?.("spin");
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [pending, pendingReady, pendingRun, spinoffs?.setRequest]);
  const close = () => {
    const kind = panel;
    view?.setPanel(null);
    if (kind) queueMicrotask(() => pills.current[kind]?.focus());
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    // Escape closes the floating panel and returns focus to its pill; an
    // open process window handles its own Escape first.
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isImeKey(e) && !e.defaultPrevented)
        closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panel]);
  useEffect(() => {
    // The finished part opens by itself where the red dot points.
    if (panel === "spin" && facts.spin.attention)
      setEndedOpen((o) => (o.spin ? o : { ...o, spin: true }));
  }, [panel, facts.spin.attention]);
  if (!view || !kinds.length)
    return assets ? (
      <section
        data-testid="background-work"
        className="ah-bg-strip"
        aria-label={txt.background}
      >
        <div className="ah-bg-wrap">
          {/* biome-ignore lint/a11y/useSemanticElements: A labelled group of disclosure pills, not a form fieldset. */}
          <div
            data-testid="background-badges"
            className="ah-bg-badges"
            role="group"
            aria-label={txt.background}
          >
            {assets}
          </div>
        </div>
      </section>
    ) : reserveWorkerRow && spinoffs && !data && !spinoffs.stale ? (
      <div className="ah-bg-strip" aria-hidden="true">
        <div className="ah-bg-wrap">
          <div className="ah-bg-badges" />
        </div>
      </div>
    ) : null;
  const reason = inventory?.unavailable_reason;
  const unavailable =
    view.failed || !reason || reason === "error"
      ? txt.unavailable.failed
      : (txt.unavailable[reason] ?? txt.unavailable.failed);
  const sentence = (kind: BackgroundKind) => {
    if (kind === "help")
      return [
        txt.help.head(facts.help.items.length),
        ...facts.help.items.map((i) =>
          txt.help.one(
            i.run.resident?.name || i.run.title || i.run.run_id,
            helperWord(i).text,
          ),
        ),
      ].join(clauseComma());
    if (kind === "spin") {
      const f = facts.spin;
      return [
        txt.spin.head(f.working),
        f.live.length > f.working
          ? txt.spin.other(f.live.length - f.working)
          : "",
        f.marks.length
          ? [
              f.marks.some((i) => i.waited)
                ? txt.spin.waited(
                    f.marks
                      .filter((i) => i.waited)
                      .map((i) => i.run.title || i.run.run_id)
                      .join(listComma()),
                  )
                : "",
              unwaited(f.marks).length
                ? txt.spin.unwaited(unwaited(f.marks).length)
                : "",
            ]
              .filter(Boolean)
              .join(clauseComma())
          : "",
        f.attention ? txt.spin.unfinished(f.attention) : "",
        handled.length ? txt.spin.handled(handled.length) : "",
        f.ended.length ? txt.ended(f.ended.length) : "",
      ]
        .filter(Boolean)
        .join(clauseComma());
    }
    const f = facts.proc;
    if (!f.known)
      return interrupted.length
        ? txt.proc.cutOff(interrupted.length)
        : txt.proc.unknown(unavailable);
    return [
      txt.proc.head(f.live.length),
      f.waited
        ? txt.proc.agentWaits(
            f.live
              .filter((p) => p.wakes_agent)
              .map((p) => p.name)
              .join(listComma()),
          )
        : "",
      f.ended.length ? txt.ended(f.ended.length) : "",
      interrupted.length ? txt.proc.cut(interrupted.length) : "",
    ]
      .filter(Boolean)
      .join(clauseComma());
  };
  const icon: Record<BackgroundKind, IconName> = {
    spin: "branch",
    help: "bots",
    proc: "terminal",
  };
  const label: Record<BackgroundKind, string> = {
    spin: txt.workers,
    help: txt.helpers,
    proc: txt.processes,
  };
  const number = (kind: BackgroundKind) =>
    kind === "help"
      ? String(facts.help.items.length)
      : kind === "proc" && !facts.proc.known
        ? interrupted.length
          ? String(interrupted.length)
          : "?"
        : String(
            kind === "spin" ? facts.spin.items.length : facts.proc.live.length,
          );
  const askButton = (
    runs: Spinoff[],
    label: string,
    testid: string,
    className = "ah-bg-tell",
  ) =>
    ask ? (
      <ControlButton
        data-testid={testid}
        size="inline"
        variant="secondary"
        className={className}
        isDisabled={!!ask.blocked}
        title={
          ask.blocked ??
          (runs.length > 1
            ? txt.askMany(runs.length, ask.target === "new")
            : txt.askOne(ask.target === "new"))
        }
        onPress={() => request(runs)}
      >
        <Icon name="message" />
        <span>{label}</span>
      </ControlButton>
    ) : null;
  const ended = (kind: BackgroundKind, n: number, rows: ReactNode) =>
    n ? (
      <>
        <div className="ah-bg-endhead">
          <ControlButton
            data-testid="ended-runs"
            variant="quiet"
            size="inline"
            className="ah-bg-endfold"
            aria-expanded={endedOpen[kind]}
            onPress={() => setEndedOpen((o) => ({ ...o, [kind]: !o[kind] }))}
          >
            <Icon name="forward" className="ah-bg-chev" />
            <span>{txt.ended(n)}</span>
            {kind === "spin" && free.length && !endedOpen.spin ? (
              <span
                className="ah-bg-attn-dot"
                role="img"
                aria-label={txt.attention}
              />
            ) : null}
          </ControlButton>
          {kind === "proc" && endedOpen.proc ? (
            <ControlButton
              data-testid="clear-finished-processes"
              variant="quiet"
              size="inline"
              className="ah-bg-clear"
              isDisabled={!view.canControl || view.pending}
              onPress={() => void view.control()}
              title={txt.clearTitle}
            >
              <Icon name="trash" />
              <span>{txt.clear}</span>
            </ControlButton>
          ) : null}
          {kind === "spin" && free.length > 1
            ? askButton(
                free.map((i) => i.run),
                txt.handleAll(free.length),
                "ask-all",
              )
            : null}
        </div>
        {endedOpen[kind] ? (
          // biome-ignore lint/a11y/useSemanticElements: A labelled group of rows, not a form fieldset.
          <div
            className="ah-bg-group"
            role="group"
            aria-label={txt.endedGroup(label[kind])}
          >
            {rows}
          </div>
        ) : null}
      </>
    ) : null;
  // Rivi (Jari 27.10.2026, proto-worker-panel direction 1): two lines per
  // worker. The second line says in words what the row means for the agent
  // ("agentti odottaa" / "agentti ei odota") or how the run ended, so the
  // panel needs no legend; then the harness and profile, and the repository
  // only when the worker works in another one than this conversation.
  const spinRow = (i: SpinoffItem, gone = false) => {
    const r = i.run;
    const phase = !gone && askable(r) ? phaseOf(r) : undefined;
    const word = gone
      ? { text: txt.gone, tone: "ok" as const }
      : phase
        ? phaseWord(phase, ask?.target ?? "here")
        : stateWord(i);
    const chainSize = i.members?.length ?? 1;
    const when =
      i.live &&
      (r.state === "working" ||
        r.state === "idle" ||
        r.state === "waiting_parent")
        ? duration(Date.now() - Date.parse(r.created_at))
        : r.ended_at && Number.isFinite(Date.parse(r.ended_at))
          ? clock(Date.parse(r.ended_at))
          : "";
    const agent = runAgent(r);
    // Worker-row sentence: what the worker has
    // produced, right after the state word, so a narrow row cuts the agent
    // first. A landed run's work is in its source branch: no facts.
    const work =
      !gone && !phase && r.state !== "merged"
        ? spinoffs?.work?.get(r.run_id)
        : undefined;
    const clause = work && workClause(work);
    const pr = work?.pull_request;
    const checks = pr && checksWord(pr);
    return (
      <div
        className="ah-bg-row"
        data-kind="spin"
        data-state={r.state}
        data-chain={chainSize > 1 ? i.chainKey : undefined}
        data-worker={chainSize > 1 ? i.workerIndex : undefined}
        data-workers={chainSize > 1 ? chainSize : undefined}
        data-attention={i.attention || undefined}
        data-waited={i.live ? i.waited : undefined}
        data-phase={gone ? "gone" : phase}
        data-leaving={gone || undefined}
        key={i.chainKey ?? r.run_id}
      >
        <button
          data-testid={`spinoff-${r.title || r.run_id}`}
          type="button"
          className="ah-bg-main"
          disabled={carried(r)}
          onClick={() => spinoffs?.open(r)}
          title={txt.openWorker}
        >
          <span className="ah-bg-mark" aria-hidden="true">
            {gone ? (
              <Icon name="check" className="ah-bg-gone" />
            ) : phase ? (
              <RequestMark phase={phase} />
            ) : i.live ? (
              <WaitMark item={i} />
            ) : (
              <WorkerMark
                kind={
                  unfinished(r)
                    ? "unfinished"
                    : r.state === "merged"
                      ? "merged"
                      : "unmerged"
                }
              />
            )}
          </span>
          <span className="ah-bg-lines">
            <span className="ah-bg-line">
              <span className="ah-bg-name">
                {r.title || r.run_id}
                {chainSize > 1 ? (
                  <span className="ah-bg-task">
                    {factSeparator()}
                    {textNow(spinoffStateText).workerOrdinal(
                      i.workerIndex ?? 1,
                    )}
                  </span>
                ) : null}
              </span>
              {when ? <span className="ah-bg-meta">{when}</span> : null}
            </span>
            <span className="ah-bg-sub" data-testid="spinoff-facts">
              <span className="ah-bg-word" data-tone={word.tone}>
                {word.text}
              </span>
              {clause ? (
                <>
                  <span className="ah-bg-sep" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className="ah-bg-work"
                    data-testid="spinoff-work"
                    data-tone={clause.tone}
                  >
                    {clause.text}
                  </span>
                </>
              ) : null}
              {pr && checks ? (
                <>
                  <span className="ah-bg-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="ah-bg-pr" data-testid="spinoff-pr">
                    {prName(pr)}
                    {checks.text ? (
                      <>
                        {" "}
                        <span className="ah-bg-check" data-tone={checks.tone}>
                          {checks.text}
                        </span>
                      </>
                    ) : null}
                  </span>
                </>
              ) : null}
              {agent && !phase && !gone ? (
                <>
                  <span className="ah-bg-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>{agent}</span>
                </>
              ) : null}
              {r.other_repository && !phase && !gone ? (
                <>
                  <span className="ah-bg-sep" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className="ah-bg-repo"
                    data-testid="spinoff-repository"
                    title={txt.otherRepository}
                  >
                    {r.other_repository}
                  </span>
                </>
              ) : null}
            </span>
          </span>
        </button>
        {!carried(r) && i.wait ? (
          <ControlButton
            data-testid="stop-wait"
            className="ah-bg-stop"
            size="inline"
            variant="quiet"
            aria-label={txt.stopWait(r.title || r.run_id)}
            title={txt.stopWaitTitle}
            isDisabled={!view.canControl || view.pending}
            onPress={() => i.wait && void view.control(i.wait)}
          >
            <Icon name="stop" />
          </ControlButton>
        ) : !carried(r) && ask && phase ? (
          <ControlButton
            data-testid="request-show"
            className="ah-bg-tell"
            size="inline"
            variant="quiet"
            onPress={() =>
              ask.target === "new" && ask.open ? ask.open(r) : close()
            }
          >
            <span>{ask.target === "new" ? txt.open : txt.show}</span>
            <span className="ah-bg-wide">{txt.conversation}</span>
          </ControlButton>
        ) : !carried(r) && ask && !gone && askable(r) ? (
          askButton([r], txt.tell, "ask-agent")
        ) : (
          <span className="ah-bg-gap" aria-hidden="true" />
        )}
      </div>
    );
  };
  // Avustajat (proto-named-workers round 2, riff 3): a named worker's row
  // is a worker row with its name and task, its rounds, and in words where
  // its round stands and what it last reported. It opens the worker's own
  // read-only view; the person writes to it only through the main agent,
  // so the row has no request or stop of its own.
  const helpRow = (i: SpinoffItem, gone = false) => {
    const r = i.run;
    const res = r.resident;
    const refusal =
      !gone && r.state !== "unknown" && res?.round_state === "refused"
        ? blockedHelperRefusal(spinoffs?.data, r.run_id)
        : undefined;
    const word = gone
      ? { text: txt.help.ended, tone: "ok" as const }
      : helperWord(i);
    const line = res?.report?.split("\n").find((l) => l.trim()) ?? "";
    const detail =
      !gone && res && res.round_state !== "working" && res.rounds > 0 && line
        ? txt.help.report(res.rounds, line.trim())
        : "";
    return (
      <div
        className="ah-bg-row"
        data-kind="help"
        data-state={r.state}
        data-round={gone ? "ended" : res?.round_state}
        data-unseen={i.unseen || undefined}
        data-waited={i.waited || undefined}
        data-leaving={gone || undefined}
        key={r.run_id}
      >
        <button
          data-testid={`helper-${res?.name || r.run_id}`}
          type="button"
          className="ah-bg-main"
          disabled={carried(r)}
          onClick={() => spinoffs?.open(r)}
          title={txt.help.open}
        >
          <span className="ah-bg-mark" aria-hidden="true">
            {gone ? (
              <Icon name="check" className="ah-bg-gone" />
            ) : (
              <HelperMark item={i} />
            )}
          </span>
          <span className="ah-bg-lines">
            <span className="ah-bg-line">
              <span className="ah-bg-name">
                {res?.name || r.title || r.run_id}
                {res?.name && r.title ? (
                  <span className="ah-bg-task"> · {r.title}</span>
                ) : null}
              </span>
              {res?.rounds ? (
                <span className="ah-bg-meta">
                  {txt.help.rounds(res.rounds)}
                </span>
              ) : null}
            </span>
            <span className="ah-bg-sub" data-testid="helper-facts">
              <span className="ah-bg-word" data-tone={word.tone}>
                {word.text}
              </span>
              {detail ? (
                <>
                  <span className="ah-bg-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="ah-bg-detail" data-testid="helper-report">
                    {detail}
                  </span>
                </>
              ) : null}
            </span>
          </span>
        </button>
        {refusal && (
          <ControlButton
            data-testid="helper-refusal-link"
            size="inline"
            variant="quiet"
            onPress={() => {
              const row = document.getElementById(refusal);
              if (!row) return;
              view?.setPanel(null);
              requestAnimationFrame(() => {
                row.focus({ preventScroll: true });
                row.scrollIntoView({ block: "nearest" });
              });
            }}
          >
            {textNow(workerRefusalText).seeRefusal}
          </ControlButton>
        )}
        {i.wait && !gone ? (
          <ControlButton
            data-testid="stop-wait"
            className="ah-bg-stop"
            size="inline"
            variant="quiet"
            aria-label={txt.stopWait(res?.name || r.title || r.run_id)}
            title={txt.stopWaitTitle}
            isDisabled={!view.canControl || view.pending}
            onPress={() => i.wait && void view.control(i.wait)}
          >
            <Icon name="stop" />
          </ControlButton>
        ) : (
          <span className="ah-bg-gap" aria-hidden="true" />
        )}
      </div>
    );
  };
  const helpPanel = (
    <>
      {facts.spin.stale ? (
        <ServiceFailureRow
          status="handling"
          announce="status"
          message={txt.taskfleetRead}
        />
      ) : null}
      {/* biome-ignore lint/a11y/useSemanticElements: A labelled group of rows, not a form fieldset. */}
      <div className="ah-bg-group" role="group" aria-label={txt.help.running}>
        {facts.help.items.map((i) => helpRow(i))}
        {helpLeaving.map((run) =>
          helpRow({ run, live: false, waited: false, attention: false }, true),
        )}
      </div>
    </>
  );
  const procRow = (p: ProcessRecord) => {
    const live = processLive(p);
    const exit = live ? undefined : recordExit(p);
    const meta =
      p.status === "running"
        ? duration(Date.now() - p.started_at)
        : [
            processLabel(p),
            exit?.tone !== "ok" && p.exit_code !== null
              ? txt.code(p.exit_code)
              : "",
            exit?.tone === "err" && p.signal ? p.signal : "",
          ]
            .filter(Boolean)
            .join(factSeparator()) +
          (!live && p.ended_at ? ` · ${clock(p.ended_at)}` : "");
    return (
      <div
        className="ah-bg-row"
        data-kind="proc"
        data-state={p.status}
        data-tone={exit?.tone}
        key={p.process_token}
      >
        <button
          data-process-id={p.id}
          data-testid="process-open"
          type="button"
          className="ah-bg-main"
          aria-haspopup="dialog"
          onClick={() => view.select(p)}
        >
          <span className="ah-bg-mark" aria-hidden="true">
            <ProcessMark process={p} />
          </span>
          <span className="ah-bg-name ah-bg-mono">{p.name}</span>
          <code className="ah-bg-cmd">{p.command_preview}</code>
          <span className="ah-bg-meta">{meta}</span>
        </button>
        {live && p.wakes_agent ? (
          <span
            className="ah-bg-wake"
            role="img"
            aria-label={txt.waitsThis}
            title={txt.waitsThisTitle}
          >
            <Icon name="bell" />
          </span>
        ) : null}
        {live ? (
          <ControlButton
            data-testid="stop-process"
            className="ah-bg-stop"
            size="inline"
            variant="quiet"
            aria-label={txt.stop(p.name)}
            title={txt.stopTitle(p.name)}
            isDisabled={
              !view.canControl || view.pending || p.status === "terminating"
            }
            onPress={() =>
              void view.control(p, p.status === "terminate_timeout")
            }
          >
            <Icon name="stop" />
          </ControlButton>
        ) : (
          <span className="ah-bg-gap" aria-hidden="true" />
        )}
      </div>
    );
  };
  const order = (i: SpinoffItem) =>
    unfinished(i.run) && !phaseOf(i.run) ? 0 : phaseOf(i.run) ? 1 : 2;
  const spinPanel = (
    <>
      {spinoffs?.workNote ? (
        <ServiceFailureRow
          data-testid="spinoff-work-note"
          status={spinoffs.workNote.href ? "waiting" : "info"}
          message={spinoffs.workNote.text}
          action={
            spinoffs.workNote.href ? (
              <LinkRow kind="inline" href={spinoffs.workNote.href}>
                {txt.connectGitHub}
              </LinkRow>
            ) : undefined
          }
        />
      ) : null}
      {facts.spin.stale ? (
        <ServiceFailureRow
          data-testid="background-stale"
          status="handling"
          announce="status"
          message={txt.taskfleetRead}
        />
      ) : null}
      {facts.spin.live.length ? (
        // biome-ignore lint/a11y/useSemanticElements: A labelled group of rows, not a form fieldset.
        <div
          className="ah-bg-group"
          role="group"
          aria-label={txt.workersRunning}
        >
          {facts.spin.live.map((i) => spinRow(i))}
        </div>
      ) : (
        <p className="ah-bg-empty">{txt.noWorkers}</p>
      )}
      {ended("spin", facts.spin.ended.length + shownLeaving.length, [
        ...[...facts.spin.ended]
          // Waiting rows first, then the ones being handled, then the rest.
          .sort((a, b) => order(a) - order(b))
          .map((i) => spinRow(i)),
        ...shownLeaving.map((run) =>
          spinRow({ run, live: false, waited: false, attention: false }, true),
        ),
      ])}
    </>
  );
  const procPanel = (
    <>
      {!facts.proc.known &&
      inventory?.unavailable_reason !== "pi_not_running" ? (
        <p data-testid="process-unavailable" className="ah-bg-unavail">
          {txt.unavailableNote(unavailable)}
        </p>
      ) : null}
      {interrupted.length ? (
        <InterruptedProcesses processes={interrupted} />
      ) : null}
      {facts.proc.live.length ? (
        // biome-ignore lint/a11y/useSemanticElements: A labelled group of rows, not a form fieldset.
        <div
          className="ah-bg-group"
          role="group"
          aria-label={txt.processesRunning}
        >
          {facts.proc.live.map(procRow)}
        </div>
      ) : facts.proc.known ? (
        <p data-testid="process-empty" className="ah-bg-empty">
          {txt.noProcesses}
        </p>
      ) : null}
      {ended("proc", facts.proc.ended.length, facts.proc.ended.map(procRow))}
    </>
  );
  return (
    <section
      data-testid="background-work"
      className="ah-bg-strip"
      aria-label={txt.background}
    >
      <div className="ah-bg-wrap">
        {panel ? (
          <div className="ah-bg-pop">
            <Tabs
              selectedKey={panel}
              onSelectionChange={(key) =>
                view.setPanel(String(key) as BackgroundKind)
              }
            >
              <div className="ah-bg-tabs">
                <TabList aria-label={txt.background} className="ah-bg-tablist">
                  {kinds.map((kind) => (
                    <Tab
                      data-testid={`background-tab-${kind === "proc" ? "process" : "spinoff"}`}
                      id={kind}
                      key={kind}
                      className="ah-bg-tab"
                    >
                      <Icon name={icon[kind]} className="ah-bg-kind-ic" />
                      {label[kind]}
                      <span className="ah-bg-tab-n">{number(kind)}</span>
                    </Tab>
                  ))}
                </TabList>
                <ControlButton
                  data-testid="close"
                  className="ah-bg-x"
                  size="inline"
                  variant="quiet"
                  aria-label={txt.close}
                  onPress={close}
                >
                  <Icon name="cross" />
                </ControlButton>
              </div>
              {kinds.map((kind) => (
                <TabPanel id={kind} key={kind} className="ah-bg-pop-body">
                  {kind === "spin"
                    ? spinPanel
                    : kind === "help"
                      ? helpPanel
                      : procPanel}
                </TabPanel>
              ))}
            </Tabs>
          </div>
        ) : null}
        {/* biome-ignore lint/a11y/useSemanticElements: A labelled group of two disclosure pills, not a form fieldset. */}
        <div
          data-testid="background-badges"
          className="ah-bg-badges"
          role="group"
          aria-label={txt.background}
        >
          {kinds.map((kind) => {
            if (kind === "help")
              return (
                <ControlButton
                  data-testid="background-helpers"
                  data-count={facts.help.items.length}
                  data-working={facts.help.working}
                  data-unseen={facts.help.unseen}
                  key={kind}
                  size="inline"
                  presentation="pill"
                  ref={(node) => {
                    if (node) pills.current.help = node;
                  }}
                  className={`ah-bg-badge ah-bg-chip${facts.help.busy ? "" : " idle"}`}
                  data-kind="help"
                  aria-expanded={panel === "help"}
                  aria-label={sentence("help")}
                  title={sentence("help")}
                  onPress={() =>
                    view.setPanel(panel === "help" ? null : "help")
                  }
                >
                  <Icon name="bots" className="ah-bg-kind-ic" />
                  {facts.help.items.length ? (
                    <HelperMarks items={facts.help.items} />
                  ) : null}
                </ControlButton>
              );
            const f = facts[kind];
            const idle =
              kind === "proc" && !facts.proc.known
                ? !interrupted.length
                : kind === "spin"
                  ? !facts.spin.live.length
                  : !f.live.length;
            return (
              <ControlButton
                data-testid={`background-${kind === "spin" ? "spinoffs" : "processes"}`}
                data-working={
                  kind === "spin" ? facts.spin.working : f.live.length
                }
                data-count={number(kind)}
                data-waited={
                  kind === "spin"
                    ? facts.spin.marks.filter((i) => i.waited).length
                    : undefined
                }
                data-unwaited={
                  kind === "spin"
                    ? unwaited(facts.spin.marks).length
                    : undefined
                }
                data-unfinished={kind === "spin" ? free.length : undefined}
                data-handled={kind === "spin" ? handled.length : undefined}
                key={kind}
                size="inline"
                presentation="pill"
                ref={(node) => {
                  if (node) pills.current[kind] = node;
                }}
                className={`ah-bg-badge${idle ? " idle" : ""}`}
                data-kind={kind}
                aria-expanded={panel === kind}
                aria-label={sentence(kind)}
                title={sentence(kind)}
                onPress={() => view.setPanel(panel === kind ? null : kind)}
              >
                <Icon name={icon[kind]} className="ah-bg-kind-ic" />
                {kind === "spin" &&
                (facts.spin.marks.length || free.length || handled.length) ? (
                  <>
                    {facts.spin.marks.length ? (
                      <WaitMarks marks={facts.spin.marks} />
                    ) : null}
                    {free.length || handled.length ? (
                      <EndedMarks
                        phases={handled.map((i) => phaseOf(i.run))}
                        waiting={free.length}
                      />
                    ) : null}
                  </>
                ) : (
                  <span className="ah-bg-n">{number(kind)}</span>
                )}
              </ControlButton>
            );
          })}
          {assets}
          {kinds.includes("spin") && free.length
            ? askButton(
                free.map((i) => i.run),
                free.length > 1 ? txt.handleAll(free.length) : txt.handle,
                "ask-all-pill",
                "ah-bg-tell ah-bg-pill-tell",
              )
            : null}
        </div>
      </div>
      {spinoffs?.data?.availability === "available" &&
      !spinoffs.stale &&
      spinoffs.data.runs.some((r) => r.awaiting_input) ? (
        <WarningBanner
          data-testid="worker-waiting-notice"
          tone="neutral"
          subject="workers"
        >
          {txt.waitingNotice}
        </WarningBanner>
      ) : null}
      {view.notice || ask?.problem || askNotice ? (
        <WarningBanner
          data-testid="background-notice"
          subject="worker-request"
          tone={ask?.problem ? "danger" : "neutral"}
          lifetime={
            view.notice || ask?.problem ? "condition" : "acknowledgement"
          }
        >
          {view.notice || ask?.problem || askNotice}
        </WarningBanner>
      ) : null}
    </section>
  );
}

/** The row's second line opens with this: what it means for the agent, or
 * how the run ended. */
export function stateWord(i: SpinoffItem): {
  text: string;
  tone: "wait" | "ok" | "err" | "muted";
} {
  const txt = textNow(backgroundStripText).state;
  const r = i.run;
  const kept = r.preserved ? txt.kept : "";
  if (r.state === "handed_over") {
    const state = textNow(spinoffStateText);
    const word = r.successor_run_id ? state.handedOver : state.waitingSuccessor;
    return i.waited
      ? { text: txt.waitedWith(word), tone: "wait" }
      : { text: word, tone: "muted" };
  }
  if (r.state === "merged")
    return r.preserved
      ? { text: txt.mergedKept, tone: "ok" }
      : { text: txt.landed, tone: "ok" };
  if (r.state === "failed")
    return handledFailure(r)
      ? { text: txt.failedHandled, tone: "muted" }
      : { text: txt.failed(kept), tone: "err" };
  if (r.state === "unmerged")
    return {
      text: txt.unmerged(kept),
      tone: r.preserved ? "err" : "muted",
    };
  const state =
    r.state === "waiting_parent"
      ? txt.waitingParent
      : r.state === "idle"
        ? r.awaiting_input
          ? txt.awaitingInput
          : txt.idle
        : r.state === "unknown"
          ? txt.unknown
          : "";
  if (i.waited)
    return {
      text: state ? txt.waitedWith(state) : txt.waited,
      tone: "wait",
    };
  // Waiting for the main agent is not a request for the person.
  return {
    text: state || txt.notWaited,
    tone: r.state === "idle" ? "wait" : "muted",
  };
}

/** A handled row's second line: where its request is. */
export function phaseWord(
  phase: RequestPhase,
  target: WorkerAsk["target"],
): { text: string; tone: "busy" | "wait" } {
  const txt = textNow(backgroundStripText).phase;
  const where = target === "new" ? txt.inNew : txt.inHere;
  if (phase === "queued") return { text: txt.queued, tone: "busy" };
  if (phase === "sent")
    return {
      text: target === "new" ? txt.sentNew : txt.sent,
      tone: "busy",
    };
  if (phase === "answer") return { text: txt.answer(where), tone: "wait" };
  if (phase === "acting") return { text: txt.acting(where), tone: "busy" };
  return { text: txt.checking(where), tone: "busy" };
}

/** A turning ring while the agent has the request, a still one while it
 * waits for the person's answer (the rail's Odottaa sinua). */
function RequestMark({ phase }: { phase?: RequestPhase }) {
  return <WorkerMark kind={phase === "answer" ? "answer" : "checking"} />;
}

/** The pill's ended marks: a request ring or an unfinished-work diamond. */
function EndedMarks({
  phases,
  waiting,
}: {
  phases: (RequestPhase | undefined)[];
  waiting: number;
}) {
  return (
    <span className="ah-bg-marks" aria-hidden="true">
      {phases.slice(0, 3).map((p, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical marks in a fixed order.
        <RequestMark phase={p} key={`r${n}`} />
      ))}
      {phases.length > 3 ? `+${phases.length - 3}` : null}
      {Array.from({ length: Math.min(waiting, 3) }, (_, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical marks in a fixed order.
        <WorkerMark kind="unfinished" key={`b${n}`} />
      ))}
      {waiting > 3 ? <span className="ah-bg-more">+{waiting - 3}</span> : null}
    </span>
  );
}

const harnessName = { pi: "Pi", claude: "Claude" } as const;
/** "Pi · nopea": the worker's agent and Taskfleet profile, when known. */
function runAgent(r: Spinoff) {
  const name =
    r.harness === "pi" || r.harness === "claude" ? harnessName[r.harness] : "";
  // A profile named after its harness repeats it ("Claude · claude").
  const profile =
    r.profile && r.profile.toLowerCase() !== name.toLowerCase()
      ? r.profile
      : "";
  return [name, profile].filter(Boolean).join(factSeparator());
}

/** Keep the worker's state visible even when the parent waits for it. */
function WaitMark({ item }: { item: SpinoffItem }) {
  const state = item.run.state;
  return (
    <WorkerMark
      kind={
        state === "working" || state === "idle" || state === "waiting_parent"
          ? state
          : state === "handed_over"
            ? "waiting_parent"
            : "unknown"
      }
      waited={item.waited}
    />
  );
}

function WaitMarks({ marks }: { marks: SpinoffItem[] }) {
  if (marks.length <= MAX_MARKS)
    return (
      <span className="ah-bg-marks" aria-hidden="true">
        {marks.map((i) => (
          <WaitMark item={i} key={i.run.run_id} />
        ))}
      </span>
    );
  // Count identical marks without losing either the state or the wait ring.
  const groups = new Map<string, { item: SpinoffItem; count: number }>();
  for (const item of marks) {
    const key = `${item.run.state}:${item.waited}`;
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { item, count: 1 });
  }
  return (
    <span className="ah-bg-marks" aria-hidden="true">
      {[...groups].map(([key, { item, count }]) => (
        <span className="ah-bg-marks" key={key}>
          <WaitMark item={item} />
          {count}
        </span>
      ))}
    </span>
  );
}

/** A named worker's round in words: under way, reported and not yet seen,
 * waiting for the main agent, or resting after Taskfleet's idle expiry. */
export function helperWord(i: SpinoffItem): {
  text: string;
  tone: "wait" | "busy" | "ok" | "muted";
} {
  const t = textNow(backgroundStripText);
  const r = i.run.resident;
  let word: { text: string; tone: "wait" | "busy" | "ok" | "muted" };
  if (!r || i.run.state === "unknown")
    word = { text: t.state.unknown, tone: "muted" };
  else if (r.round_state === "working")
    word = { text: t.help.working(r.rounds + 1), tone: "busy" };
  else if (r.round_state === "refused")
    word = { text: t.help.refused(r.rounds + 1), tone: "wait" };
  else if (i.unseen) word = { text: t.help.reported(r.rounds), tone: "wait" };
  else if (r.round_state === "dormant")
    word = { text: t.help.dormant, tone: "muted" };
  else word = { text: t.help.waiting, tone: "muted" };
  if (r?.unlanded)
    word = { ...word, text: `${word.text} · ${t.help.unlanded}` };
  return i.waited
    ? { text: t.state.waitedWith(word.text), tone: "wait" }
    : word;
}

/** The Pallot marks for a named worker: a working ball while its round is
 * under way, an accent ring with a centre for a report not yet seen, the
 * muted ball while it waits for the main agent; the wait ring as always. */
function HelperMark({ item }: { item: SpinoffItem }) {
  const r = item.run.resident;
  return (
    <WorkerMark
      kind={
        item.run.state === "unknown" || !r
          ? "unknown"
          : r.round_state === "working"
            ? "working"
            : r.round_state === "refused"
              ? "refused"
              : item.unseen
                ? "reported"
                : "waiting_parent"
      }
      waited={item.waited}
    />
  );
}

function HelperMarks({ items }: { items: SpinoffItem[] }) {
  return (
    <span className="ah-bg-marks" aria-hidden="true">
      {items.slice(0, MAX_MARKS).map((i) => (
        <HelperMark item={i} key={i.run.run_id} />
      ))}
      {items.length > MAX_MARKS ? (
        <span className="ah-bg-more">+{items.length - MAX_MARKS}</span>
      ) : null}
    </span>
  );
}

```
