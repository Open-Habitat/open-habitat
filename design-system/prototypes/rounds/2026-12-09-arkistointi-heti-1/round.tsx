import React, { type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { helpersArchiveDetail } from "../../../../web/src/app/helpersArchive";
import type { Spinoff } from "../../../../web/src/app/spinoffs";
import { wakesArchiveDetail } from "../../../../web/src/app/wakesArchive";
import { AccountShelf } from "../../../../web/src/components/Account";
import { ArchiveNotice } from "../../../../web/src/components/ArchiveNotice";
import { HelperArchiveConfirm, HelperBranchDialog } from "../../../../web/src/components/HelperArchive";
import { type AgentNavModel, NowSections, type RailArchive, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import type { PendingWakeModel } from "../../../../web/src/components/ScheduledWake";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { helperArchiveText } from "../../../../web/src/text/helperArchive";
import { statusText } from "../../../../web/src/text/status";
import { L, ROWS, type RowFact, T } from "./text";
import "./round.css";

export const title = "Arkistointi ja Kumoa heti · kierros 1";
export const check = {
  ready: '[data-testid="arc-frame"]',
  clicks: [
    ['[data-testid="scn-slow"]', '[data-testid="scn-helpers"]', '[data-testid="helper-archive-accept"]', '[data-testid="scn-rapid"]', '[data-testid="scn-refuse"]'],
    ['[data-testid="scn-helpers"]', '[data-testid="scn-wake"]', '[data-testid="scn-undo"]', '[data-testid="scn-rapid"]', '[data-testid="scn-lost"]'],
    ['[data-testid="scn-slow"]', '[data-testid="scn-wake"]', '[data-testid="helper-archive-cancel"]', '[data-testid="scn-rapid"]', '[data-testid="scn-undo"]'],
    ['[data-testid="scn-slow"]', '[data-testid="scn-wake"]', '[data-testid="helper-archive-accept"]', '[data-testid="scn-rapid"]', '[data-testid="scn-elsewhere"]'],
  ],
};

// proto-archive-immediate, round 1. Today a rail archive waits for the
// helper read (GET …/spinoffs) before anything on the row changes; the
// picker's axis is what the row does between the click and that answer:
//   0 Nyt                   production as traced in App.performArchive and
//                           useHelperArchiveConfirmation.
//   1 Heti                  always provisional removal; helpers and wakes are
//                           told afterwards in a notice that then stays.
//   2 Kuittaa               immediate row-local acknowledgment (production's
//                           pending-item dim plus a word); leaves on the answer.
//   3 Todistettu            provisional removal only when the snapshot carries
//                           a fresh "no helpers" observation, otherwise 2.
// The host is simulated on the page's own clock (Sim below); nothing is
// fetched. Rows, notice and question are production components
// (AgentNavItem through NowSections/QuietSection, ArchiveNotice,
// HelperArchiveConfirm). Every name is invented (text.ts).

setPersonalLanguage("fi");
const params = new URLSearchParams(location.search);
const noop = () => {};
const SELF_HTML = document.documentElement.outerHTML;
const EMBED = window.name.startsWith("arc-phone:");
const theme = initialTheme(["light", "dark"]) as "light" | "dark";

// ---------- Synthetic host facts ----------

const RUNS: Spinoff[] = [
  { run_id: "r-ahti", title: "Kuvien pienennys", state: "working", preserved: true, branch: "helper/ahti", worktree: "../kotisivu-ahti", source_branch: "main", created_at: "2026-12-08T09:00:00Z", summary: "", resident: { name: "Ahti", round_state: "working", rounds: 1 } },
  { run_id: "r-saara", title: "Alt-tekstit kuviin", state: "idle", preserved: true, branch: "helper/saara", worktree: "../kotisivu-saara", source_branch: "main", created_at: "2026-12-08T09:20:00Z", summary: "", resident: { name: "Saara", round_state: "waiting", rounds: 1, unlanded: true } },
];
const tomorrowNine = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
};
const WAKES = (): PendingWakeModel[] => [{ id: "w-1", at: tomorrowNine(), note: "Lähetä joulukuun uutiskirje jäsenille." }];
const helpersWent = (runs: Spinoff[]) =>
  runs.length ? [`mukana avustajat ${runs.map((r) => r.resident?.name).join(" ja ")}`, helpersArchiveDetail(runs)].filter(Boolean).join(" · ") : undefined;

// ---------- The page's own clock ----------

const clock = {
  speed: Number(params.get("speed") ?? 1) === 4 ? 0.25 : 1,
  base: 0,
  perf: performance.now(),
  now() {
    return this.base + (performance.now() - this.perf) * this.speed;
  },
  set(speed: number) {
    this.base = this.now();
    this.perf = performance.now();
    this.speed = speed;
  },
};

type Scn = keyof typeof T.scenarios;
type Cfg = { readMs: number; postMs: number; outcome: "ok" | "refuse" | "lost" | "elsewhere"; play: { delay: number; click: string }[] };
const arch = (id: string) => `[data-testid="agent-item-${id}"] [data-testid="rail-archive-conversation"]`;
const CFG: Record<Scn, Cfg> = {
  slow: { readMs: 1500, postMs: 400, outcome: "ok", play: [{ delay: 0, click: arch("hinnasto") }] },
  helpers: { readMs: 600, postMs: 400, outcome: "ok", play: [{ delay: 0, click: arch("galleria") }] },
  wake: { readMs: 600, postMs: 400, outcome: "ok", play: [{ delay: 0, click: arch("uutiskirje") }] },
  refuse: { readMs: 300, postMs: 600, outcome: "refuse", play: [{ delay: 0, click: arch("favicon") }] },
  lost: { readMs: 300, postMs: 3000, outcome: "lost", play: [{ delay: 0, click: arch("favicon") }] },
  undo: { readMs: 300, postMs: 2500, outcome: "ok", play: [{ delay: 0, click: arch("juliste") }, { delay: 300, click: '[data-testid="restore-notice"]:not([disabled])' }] },
  rapid: { readMs: 1500, postMs: 400, outcome: "ok", play: [{ delay: 0, click: arch("favicon") }, { delay: 250, click: arch("juliste") }, { delay: 250, click: arch("reitti") }] },
  elsewhere: { readMs: 300, postMs: 400, outcome: "elsewhere", play: [{ delay: 0, click: arch("hinnasto") }] },
};
const secs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${String(ms / 1000).replace(".", ",")} s`);

// ---------- Simulation: one per frame ----------

type Dir = 0 | 1 | 2 | 3;
type Question = { id: string; title: string; runs: Spinoff[]; wakes: PendingWakeModel[]; resolve: (yes: boolean) => void };
type Notice = { key: number; id: string; title: string; detail?: string; problem?: string; held?: boolean; restoring?: boolean; gone?: boolean };
type LogLine = { t: number; text: string; tone?: "ok" | "warn" | "bad" | "time" };
type St = {
  host: Record<string, boolean>;
  overlay: Record<string, "archived" | "active">;
  checking: Record<string, true>;
  reading: boolean;
  questions: Question[];
  notice: Notice | null;
  log: LogLine[];
};
const row = (id: string) => ROWS.find((r) => r.id === id) as RowFact;

class Sim {
  st: St = { host: {}, overlay: {}, checking: {}, reading: false, questions: [], notice: null, log: [] };
  subs = new Set<() => void>();
  timers = new Set<number>();
  dead = false;
  t0: number | null = null;
  chain: Record<string, Promise<unknown>> = {};
  pending: Record<string, number> = {};
  inflight = new Set<string>();
  activeConfirm = false;
  leaves: Record<string, (() => void) | undefined> = {};
  noticeKey = 0;
  constructor(
    public dir: Dir,
    public cfg: Cfg,
  ) {}
  get = () => this.st;
  sub = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  set(p: Partial<St> | ((s: St) => Partial<St>)) {
    if (this.dead) return;
    this.st = { ...this.st, ...(typeof p === "function" ? p(this.st) : p) };
    for (const f of this.subs) f();
  }
  rel() {
    if (this.t0 === null) this.t0 = clock.now();
    return Math.round(clock.now() - this.t0);
  }
  log(text: string, tone?: LogLine["tone"]) {
    const t = this.rel();
    this.set((s) => ({ log: [...s.log, { t, text, tone }] }));
  }
  sleep(ms: number) {
    return new Promise<void>((resolve) => {
      const h = window.setTimeout(() => {
        this.timers.delete(h);
        if (!this.dead) resolve();
      }, ms / clock.speed);
      this.timers.add(h);
    });
  }
  kill() {
    this.dead = true;
    for (const h of this.timers) clearTimeout(h);
  }
  shown(id: string) {
    return (this.st.overlay[id] ?? (this.st.host[id] ? "archived" : "active")) !== "archived";
  }
  patchNotice(id: string, p: Partial<Notice>) {
    this.set((s) => (s.notice?.id === id ? { notice: { ...s.notice, ...p } } : {}));
  }

  // --- the host ---
  async read(id: string) {
    this.log(L.readStart);
    await this.sleep(this.cfg.readMs);
    const runs = row(id).helpers ? RUNS : [];
    this.log(runs.length ? L.readRuns : L.readEmpty);
    return runs;
  }
  /** MutationLayer's shape: the overlay shows the intent at once, one write
   * per conversation in flight, the next one queued behind it. */
  mutate(id: string, archived: boolean): Promise<"ok" | "refused" | "lost"> {
    const title = row(id).title;
    this.pending[id] = (this.pending[id] ?? 0) + 1;
    this.set((s) => ({ overlay: { ...s.overlay, [id]: archived ? "archived" : "active" } }));
    if (this.pending[id] > 1) this.log(L.queued(title));
    const run = async () => {
      this.log(L.postStart(title, archived));
      let result: "ok" | "refused" | "lost" = "ok";
      await this.sleep(this.cfg.postMs);
      if (archived && this.cfg.outcome === "refuse") {
        result = "refused";
        this.log(L.refused(title), "bad");
      } else if (archived && this.cfg.outcome === "lost") {
        result = "lost";
        this.log(L.lost, "warn");
        this.patchNotice(id, { detail: T.checkingNote });
        await this.sleep(700);
        this.set((s) => ({ host: { ...s.host, [id]: true } }));
        this.log(L.reread(title), "ok");
        this.patchNotice(id, { detail: undefined });
      } else {
        this.set((s) => ({ host: { ...s.host, [id]: archived } }));
        this.log(L.confirmed(title, archived), "ok");
      }
      this.pending[id]--;
      if (!this.pending[id])
        this.set((s) => {
          const overlay = { ...s.overlay };
          delete overlay[id];
          return { overlay };
        });
      return result;
    };
    const p = (this.chain[id] ?? Promise.resolve()).then(run);
    this.chain[id] = p.catch(noop);
    return p;
  }

  // --- the person ---
  ask(id: string, runs: Spinoff[], wakes: PendingWakeModel[]) {
    const title = row(id).title;
    this.log(L.question(title), "warn");
    return new Promise<boolean>((resolve) => {
      this.set((s) => ({ questions: [...s.questions, { id, title, runs, wakes, resolve }] }));
    });
  }
  answer(yes: boolean) {
    const q = this.st.questions[0];
    if (!q) return;
    this.log(yes ? L.answerYes : L.answerNo);
    this.set((s) => ({ questions: s.questions.slice(1) }));
    q.resolve(yes);
  }
  /** The row leaves, the notice appears and the write starts. */
  async start(id: string, from: number, detail: string | undefined, afterYes: boolean, extra: Partial<St> = {}) {
    const title = row(id).title;
    const write = this.mutate(id, true);
    if (Object.keys(extra).length) this.set(extra);
    this.leaves[id]?.();
    this.log(afterYes ? L.leaveAfterYes(title, this.rel() - from) : L.leave(title, this.rel() - from), "time");
    this.set({ notice: { key: ++this.noticeKey, id, title, detail, held: this.dir === 1 && !!detail } });
    const result = await write;
    if (result === "refused") this.set({ notice: { key: ++this.noticeKey, id, title, problem: `Arkistointia ei tehty: ${T.refusal} Keskustelu palautettiin listaan.` } });
    if (result === "ok" && this.cfg.outcome === "elsewhere") {
      await this.sleep(1500);
      this.set((s) => ({ host: { ...s.host, [id]: false } }));
      this.log(L.elsewhere(title), "warn");
      // Production keeps its notice (now busy: the snapshot says active).
      if (this.dir !== 0) this.patchNotice(id, { detail: T.elsewhereNote, held: false, gone: true });
    }
  }
  uncheck(id: string): Partial<St> {
    const checking = { ...this.st.checking };
    delete checking[id];
    return { checking };
  }
  async archive(id: string, leave?: () => void) {
    if (this.inflight.has(id)) return;
    const r = row(id);
    this.leaves[id] = leave;
    const t = this.rel();
    this.log(L.click(r.title));
    const wakes = r.wake ? WAKES() : [];
    if (this.dir === 0) {
      // useHelperArchiveConfirmation: only one read or question at a time.
      if (this.activeConfirm) return this.log(L.ignored(r.title), "warn");
      this.inflight.add(id);
      this.activeConfirm = true;
      this.set({ reading: true });
      this.log(L.reading);
      this.log(L.feedback(this.rel() - t), "time");
      const runs = await this.read(id);
      this.set({ reading: false });
      let from = t;
      let yes = false;
      if (runs.length || wakes.length) {
        yes = await this.ask(id, runs, wakes);
        this.activeConfirm = false;
        if (!yes) return this.inflight.delete(id);
        from = this.rel();
      }
      this.activeConfirm = false;
      const detail = [helpersArchiveDetail(runs), wakesArchiveDetail(wakes)].filter(Boolean).join(" · ") || undefined;
      await this.start(id, from, detail, yes);
      this.inflight.delete(id);
      return;
    }
    this.inflight.add(id);
    if (this.dir === 1) {
      const wakeD = wakesArchiveDetail(wakes);
      const done = this.start(id, t, [wakeD, T.readingDetail].filter(Boolean).join(" · "), false);
      this.patchNotice(id, { held: !!wakeD });
      const runs = await this.read(id);
      const detail = [wakeD, helpersWent(runs)].filter(Boolean).join(" · ") || undefined;
      this.patchNotice(id, { detail, held: !!detail });
      if (detail) this.log(L.noticeDetail(detail));
      await done;
      this.inflight.delete(id);
      return;
    }
    if (this.dir === 3 && r.proof === "fresh") {
      this.log(L.skipRead(r.title));
      if (!wakes.length) {
        await this.start(id, t, undefined, false);
      } else if (await this.ask(id, [], wakes)) {
        await this.start(id, this.rel(), wakesArchiveDetail(wakes), true);
      }
      this.inflight.delete(id);
      return;
    }
    // 2, and 3 without a fresh proof: the row acknowledges where it is.
    this.set((s) => ({ checking: { ...s.checking, [id]: true } }));
    this.log(L.dim(r.title));
    this.log(L.feedback(this.rel() - t), "time");
    const runs = await this.read(id);
    if (runs.length || wakes.length) {
      const yes = await this.ask(id, runs, wakes);
      if (!yes) this.set(this.uncheck(id));
      else await this.start(id, this.rel(), [helpersArchiveDetail(runs), wakesArchiveDetail(wakes)].filter(Boolean).join(" · ") || undefined, true, this.uncheck(id));
    } else await this.start(id, t, undefined, false, this.uncheck(id));
    this.inflight.delete(id);
  }
  async undo() {
    const n = this.st.notice;
    if (!n || n.problem || n.restoring) return;
    this.patchNotice(n.id, { restoring: true });
    const write = this.mutate(n.id, false);
    this.log(L.undo(n.title), "time");
    await write;
    this.set((s) => (s.notice?.key === n.key ? { notice: null } : {}));
  }
  async play() {
    for (const step of this.cfg.play) {
      await this.sleep(step.delay);
      let el: HTMLElement | null = null;
      for (let i = 0; i < 300 && !this.dead; i++) {
        el = document.querySelector<HTMLElement>(step.click);
        if (el && !el.matches(":disabled")) break;
        el = null;
        await new Promise((r) => setTimeout(r, 50));
      }
      if (this.dead || !el) return;
      el.click();
    }
  }
}

// ---------- The frame: production rail, notice and question ----------

function model(r: RowFact, st: St): AgentNavModel {
  const working = r.section === "running";
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: r.ws,
    changedAt: Date.now() - r.ago * 60_000,
    activity: working ? "working" : "waiting",
    attentionLabel: r.section === "yours" ? "Uusi vastaus" : undefined,
    activityLabel: working ? "Työskentelee" : "Odottaa",
    controlLabel: "",
    detail: `${r.ws} · ${working ? "Työskentelee" : r.section === "yours" ? "Uusi vastaus" : "Odottaa"}`,
    pendingLabel: st.checking[r.id] ? T.checkingLabel : undefined,
    wakeAt: r.wake ? tomorrowNine() : undefined,
    spinoffWorking: !!r.helpers,
  };
}

function Frame({ sim, phone }: { sim: Sim; phone: boolean }) {
  const st = useSyncExternalStore(sim.sub, sim.get);
  const status = useText(statusText);
  const ht = useText(helperArchiveText);
  const root = useRef<HTMLDivElement>(null);
  const dismissing = useRef(false);
  const rows = ROWS.filter((r) => sim.shown(r.id));
  const by = (sec: RowFact["section"]) => rows.filter((r) => r.section === sec).map((r) => model(r, st));
  const archive: RailArchive = {
    reason: (id) => (row(id).section === "running" ? "Odota, että vuoro päättyy." : st.checking[id] ? T.checkingLabel : ""),
    run: (id, leave) => void sim.archive(id, leave),
  };
  // The row says "tarkistetaan…" in its time's place (round-own mark; a
  // production row would take it as a prop).
  useLayoutEffect(() => {
    for (const li of root.current?.querySelectorAll<HTMLElement>("li.ah-agent-item") ?? []) {
      const id = li.dataset.testid?.replace("agent-item-", "") ?? "";
      li.toggleAttribute("data-arc-checking", !!st.checking[id]);
    }
  });
  const n = st.notice;
  const busy = !!n && !n.problem && (sim.dir === 0 ? sim.shown(n.id) : !!n.restoring);
  const notice = n ? (
    // biome-ignore lint/a11y/noStaticElementInteractions: tells the round whether × was pressed.
    <div
      className="arc-notice"
      onClickCapture={(e) => {
        dismissing.current = !!(e.target as HTMLElement).closest('[data-testid="notice-close"]');
      }}
      onKeyDownCapture={(e) => {
        dismissing.current = e.key === "Escape" || !!(e.target as HTMLElement).closest('[data-testid="notice-close"]');
      }}
    >
      <ArchiveNotice
        key={n.key}
        inline
        title={n.title}
        message={n.problem ? "Arkiston muutosta ei tehty" : undefined}
        detail={n.problem ? undefined : n.detail}
        problem={n.problem}
        busy={busy}
        onRestore={n.problem || n.gone ? undefined : () => void sim.undo()}
        onClose={() => {
          // 1 Heti: a notice that tells what went with the
          // conversation waits for × instead of its 8 s clock.
          if (n.held && !dismissing.current) return;
          dismissing.current = false;
          sim.set((s) => (s.notice?.key === n.key ? { notice: null } : {}));
        }}
      />
    </div>
  ) : null;
  const q = st.questions[0];
  const rail = (
    <WorkspaceRail
      collapsed={false}
      phoneLayout={phone}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="2"
      listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Ville Virta", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <NowSections
          yours={by("yours")}
          running={by("running")}
          archive={archive}
          quiet={<QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} archive={archive} />}
          workspaces={[T.ws.kotisivu, T.ws.pyora].map((w) => ({ id: w, name: w }))}
        />
      }
    >
      {[T.ws.kotisivu, T.ws.pyora].map((w) => (
        <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />
      ))}
    </WorkspaceRail>
  );
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div
          className="arc-frame"
          data-testid="arc-frame"
          data-phone={phone || undefined}
          ref={root}
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a[href]")) e.preventDefault();
          }}
        >
          {/* Production renders this line before the app shell, unstyled. */}
          {st.reading ? (
            <p role="status" data-testid="helper-archive-reading">
              {ht.loading}
            </p>
          ) : null}
          <div className="arc-body">
            {phone ? <div className="arc-phone-top">{notice}</div> : null}
            <div className="arc-rail">{rail}</div>
            {phone ? null : (
              <main className="arc-main">
                <header className="arc-top">
                  <strong>{T.mainHead}</strong>
                  {notice}
                </header>
                <p className="arc-empty">{T.main}</p>
              </main>
            )}
          </div>
          {q ? (
            <HelperArchiveConfirm
              title={q.title}
              runs={q.runs}
              incomplete={false}
              wakes={q.wakes}
              onAnswer={(yes) => sim.answer(yes)}
              branchView={(run, close) => <HelperBranchDialog branch={run} loading={false} onClose={close} />}
            />
          ) : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

function Log({ sim }: { sim: Sim }) {
  const st = useSyncExternalStore(sim.sub, sim.get);
  return (
    <section className="arc-log" data-testid="arc-log">
      <h3>{T.log}</h3>
      {st.log.length ? (
        <ol>
          {st.log.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: an append-only log.
            <li key={i} data-tone={l.tone}>
              <span className="arc-t">{l.t} ms</span> {l.text}
            </li>
          ))}
        </ol>
      ) : (
        <p className="arc-log-empty">{T.logEmpty}</p>
      )}
    </section>
  );
}

function useNarrow(query: string) {
  const [m, setM] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const q = window.matchMedia(query);
    const on = () => setM(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, [query]);
  return m;
}

// ---------- The review page ----------

const kept: { scn: Scn; speed: number; phone: boolean } = { scn: "slow", speed: clock.speed === 1 ? 1 : 4, phone: true };

function PhoneFrame({ dir, cmd }: { dir: Dir; cmd: { n: number; scn: Scn; play: boolean } }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const send = () => ref.current?.contentWindow?.postMessage({ type: "arc-cmd", ...cmd, speed: clock.speed, theme }, "*");
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new command is the trigger.
  useEffect(() => {
    if (ready.current) send();
  }, [cmd.n]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.data?.type !== "arc-ready") return;
      ready.current = true;
      send();
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });
  return (
    <figure className="arc-phone">
      <figcaption>{T.phoneHead}</figcaption>
      <iframe ref={ref} name={`arc-phone:${dir}`} title={T.phoneHead} srcDoc={SELF_HTML} />
    </figure>
  );
}

function App({ dir }: { dir: Dir }) {
  const [scn, setScn] = useState<Scn>(kept.scn);
  const [speed, setSpeed] = useState(kept.speed);
  const [phoneOn, setPhoneOn] = useState(kept.phone);
  const [cmd, setCmd] = useState({ n: 0, scn, play: false });
  const [sim, setSim] = useState(() => new Sim(dir, CFG[scn]));
  const narrow = useNarrow("(max-width: 800px)");
  const wide = useNarrow("(min-width: 1180px)");
  Object.assign(kept, { scn, speed, phone: phoneOn });
  useEffect(() => () => sim.kill(), [sim]);
  const run = (next: Scn, play: boolean) => {
    sim.kill();
    const fresh = new Sim(dir, CFG[next]);
    setScn(next);
    setSim(fresh);
    setCmd((c) => ({ n: c.n + 1, scn: next, play }));
    if (play) setTimeout(() => void fresh.play(), 0);
  };
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(dir + 1));
    location.search = p.toString();
  };
  const cfg = CFG[scn];
  return (
    <div className="arc-review">
      <header className="arc-bar">
        <strong className="arc-title">{T.title}</strong>
        <p className="arc-intro">{T.intro}</p>
        <ol className="arc-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === dir || undefined}>
              <strong>{T.names[i]}</strong> {l}
            </li>
          ))}
        </ol>
        <div className="arc-controls">
          <span className="arc-scns">
            <span>{T.scenarioHead}</span>
            {(Object.keys(T.scenarios) as Scn[]).map((k) => (
              <button key={k} type="button" className="arc-chip" data-testid={`scn-${k}`} aria-pressed={k === scn} onClick={() => run(k, true)}>
                {T.scenarios[k]}
              </button>
            ))}
          </span>
          <label>
            {T.speed}{" "}
            <select
              data-testid="arc-speed"
              value={speed}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSpeed(v);
                clock.set(v === 4 ? 0.25 : 1);
                run(scn, false);
              }}
            >
              <option value={1}>{T.speeds[1]}</option>
              <option value={4}>{T.speeds[4]}</option>
            </select>
          </label>
          {wide ? (
            <label>
              <input type="checkbox" checked={phoneOn} onChange={(e) => setPhoneOn(e.target.checked)} /> {T.phone}
            </label>
          ) : null}
          <label>
            {T.theme}{" "}
            <select data-testid="arc-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
          <button type="button" className="arc-chip" data-testid="arc-reset" onClick={() => run(scn, false)}>
            {T.reset}
          </button>
        </div>
        <p className="arc-host">{T.hostNow(secs(cfg.readMs), secs(cfg.postMs), T.outcomes[cfg.outcome])}</p>
      </header>
      <div className="arc-stage">
        <figure className="arc-desk">
          {narrow ? null : <figcaption>{T.desktop}</figcaption>}
          <Frame sim={sim} phone={narrow} />
        </figure>
        {wide && phoneOn ? <PhoneFrame dir={dir} cmd={cmd} /> : null}
        <Log sim={sim} />
      </div>
    </div>
  );
}

/** A phone frame's page: the same direction at 390 px, playing the same
 * scenario on its own clock. */
function Embedded({ dir }: { dir: Dir }) {
  const [sim, setSim] = useState<Sim | null>(null);
  useEffect(() => {
    let current: Sim | null = null;
    const on = (e: MessageEvent) => {
      if (e.data?.type !== "arc-cmd") return;
      document.documentElement.dataset.theme = e.data.theme;
      clock.set(e.data.speed);
      current?.kill();
      current = new Sim(dir, CFG[e.data.scn as Scn]);
      setSim(current);
      const s = current;
      if (e.data.play) setTimeout(() => void s.play(), 0);
    };
    window.addEventListener("message", on);
    window.parent.postMessage({ type: "arc-ready" }, "*");
    return () => window.removeEventListener("message", on);
  }, [dir]);
  return sim ? <Frame sim={sim} phone /> : null;
}

// ---------- Mount ----------

document.documentElement.dataset.theme = theme;
document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root") as HTMLElement);
if (EMBED) {
  document.documentElement.dataset.embedded = "";
  root.render(<Embedded dir={Number(window.name.split(":")[1]) as Dir} />);
} else {
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  const variants = T.names.map((_, dir) => () => <App key={dir} dir={dir as Dir} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(T.names.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
  T.names.forEach((name, i) => {
    const button = document.createElement("button");
    button.className = "proto-picker-item";
    button.textContent = name;
    if (i === startAt) {
      button.setAttribute("data-active", "");
      button.setAttribute("aria-current", "true");
    }
    picker.append(button);
  });
  document.body.append(picker);
  new Function("stage", "variants", pickerSource)(stageSink, variants);
}
