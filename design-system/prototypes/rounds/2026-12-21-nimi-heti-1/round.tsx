import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, Popover } from "react-aria-components";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { conversationNameKey } from "../../../../web/src/app/hostOverlay";
import { MutationLayer, useMutationLayer } from "../../../../web/src/app/mutations";
import { NameNotSaved, nameRefusal, namingReason } from "../../../../web/src/app/namingRefusal";
import { AccountShelf } from "../../../../web/src/components/Account";
import { ArchiveNotice } from "../../../../web/src/components/ArchiveNotice";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon } from "../../../../web/src/components/Icon";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { NoticeSlot, returnFocusToWork } from "../../../../web/src/components/NoticeArea";
import { PendingNote } from "../../../../web/src/components/PendingNote";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { NEW_NAME, OTHER_NAME, ROWS, type Row, SECOND_NAME, T, U, WS } from "./text";
import "./round.css";

export const title = "Keskustelun nimi heti · kierros 1";
export const check = {
  ready: '[data-testid="im-stage"][data-ready="2"], [data-testid="im-stage"][data-narrow][data-ready="1"]',
  clicks: [
    ['[data-testid="scn-success"]', '[data-testid="scn-refuse"]', '[data-testid="scn-undo"]', '[data-testid="place-rail"]', '[data-testid="st-refused"]'],
    ['[data-testid="scn-success"]', '[data-testid="scn-refuse"]', '[data-testid="scn-second"]', '[data-testid="place-rail"]', '[data-testid="st-refused"]'],
    ['[data-testid="scn-success"]', '[data-testid="scn-refuse"]', '[data-testid="scn-elsewhere"]', '[data-testid="place-rail"]', '[data-testid="st-refused"]'],
  ],
};

// snappy-actions-research, rename round 1. Enter closes the name field at
// once in every direction and the production MutationLayer carries the write.
// The picker's axis is where an unconfirmed or refused name is shown:
//   1 Ilmoitus     the shared notice row (ArchiveNotice); the name is unmarked.
//   2 Nimen alla   under the name itself, in the rail row and the header.
//   3 Nimessä      the attempted name stays as the name, with a mark.
// Both frames are this same page in an iframe, so the production shell's own
// media queries decide the phone layout. Only the host's reply is simulated.

setPersonalLanguage("fi");
if (!crypto.randomUUID) Object.assign(crypto, { randomUUID: () => `c-${Math.random().toString(36).slice(2)}` });
const params = new URLSearchParams(location.search);
const noop = () => {};
const SELF_HTML = document.documentElement.outerHTML;
const EMBED = window.name.startsWith("im:");

type Place = "header" | "rail";
type Outcome = keyof typeof T.outcomes;
type Scene = keyof typeof T.scenes;
type State = keyof typeof T.states;
type Lab = { delay: number; outcome: Outcome; locked: boolean; place: Place };
type Cmd = { n: number; show: { state: State } | { scene: Scene } | null };
const DELAYS = [0, 400, 1500, 5000];
const ms = (n: number) => (n < 1000 ? `${n} ms` : `${String(Math.round(n / 100) / 10).replace(".", ",")} s`);
/** What each scene asks of the host. */
const SCENES: Record<Scene, { delay: number; outcome: Outcome }> = {
  success: { delay: 400, outcome: "ok" },
  refuse: { delay: 400, outcome: "refuse" },
  slow: { delay: 5000, outcome: "ok" },
  undo: { delay: 1500, outcome: "ok" },
  second: { delay: 1500, outcome: "ok" },
  away: { delay: 1500, outcome: "refuse" },
  lost: { delay: 1500, outcome: "lost" },
  elsewhere: { delay: 1500, outcome: "elsewhere" },
};

// ---------- One frame's conversations and simulated host ----------

type Refused = { id: string; name: string; reason: string; short: string; origin: Place; n: number };
type Last = { id: string; name: string; prev: string; origin: Place; n: number };
type St = { host: Record<string, string>; refused: Record<string, Refused>; last: Last | null };

const FIELD = '[data-testid="conversation-name-field"]';
class Sim {
  layer = new MutationLayer();
  st: St = { host: Object.fromEntries(ROWS.map((r) => [r.id, r.title])), refused: {}, last: null };
  subs = new Set<() => void>();
  dead = false;
  playing = false;
  frozen = false;
  n = 0;
  lastTimer = 0;
  constructor(
    public dir: number,
    public lab: Lab,
    public report: (m: { closed?: number; settled?: string; consumed?: boolean }) => void,
  ) {}
  get = () => this.st;
  sub = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  set(p: Partial<St>) {
    if (this.dead) return;
    this.st = { ...this.st, ...p };
    for (const f of this.subs) f();
  }
  kill() {
    this.dead = true;
    clearTimeout(this.lastTimer);
    this.layer.dispose();
  }
  /** The name everyone else has, or will have once the write lands. */
  base(id: string) {
    return this.layer.get<string>(conversationNameKey(id))?.value ?? this.st.host[id];
  }
  shown(id: string) {
    const refused = this.st.refused[id];
    return this.dir === 2 && refused && !this.lab.locked ? refused.name : this.base(id);
  }
  clearLast(n: number) {
    if (this.st.last?.n === n) this.set({ last: null });
  }
  drop(id: string) {
    const refused = { ...this.st.refused };
    delete refused[id];
    this.set({ refused });
  }
  rename(id: string, name: string, origin: Place, undo = false): Promise<void> {
    const { locked } = this.lab;
    const prev = this.base(id);
    const n = ++this.n;
    const from = performance.now();
    const refuse = (reason: string, short: string) => {
      const last = this.st.last?.id === id ? null : this.st.last;
      this.set({ last, refused: { ...this.st.refused, [id]: { id, name, reason, short, origin, n } } });
    };
    this.drop(id);
    clearTimeout(this.lastTimer);
    this.set({ last: locked || undo ? null : { id, name, prev, origin, n } });
    // Directions 2 and 3 keep the undo as long as the notice keeps its own.
    if (this.dir !== 0 && !this.frozen) this.lastTimer = window.setTimeout(() => this.clearLast(n), 8000);
    let reply: Outcome = "ok";
    const write = this.layer.run<string, null>({
      command: "conversation.name",
      key: conversationNameKey(id),
      value: name,
      send: async () => {
        if (this.frozen && this.lab.outcome === "ok" && this.lab.delay > 2000) await new Promise(noop);
        await new Promise((r) => setTimeout(r, this.lab.delay));
        reply = this.lab.outcome;
        if (reply !== "ok" && reply !== "always") {
          this.lab = { ...this.lab, outcome: "ok" };
          this.report({ consumed: true });
        }
        if (reply === "lost" || reply === "elsewhere") throw new Error("reply lost");
        if (reply === "refuse" || reply === "always")
          return new Response(JSON.stringify({ error: { code: "writer_conflict" } }), { status: 409, headers: { "Content-Type": "application/json" } });
        return new Response("{}", { status: 200 });
      },
      read: async () => null,
      confirmed: () => this.set({ host: { ...this.st.host, [id]: name } }),
      refused: (_reason, code) => nameRefusal(code),
      receipt: async () => {
        await new Promise((r) => setTimeout(r, 1500));
        const other = reply === "elsewhere";
        // The layer drops the entry after this returns; show the result then.
        setTimeout(() => {
          if (this.st.refused[id] || this.base(id) === undefined) return;
          this.set({ host: { ...this.st.host, [id]: other ? OTHER_NAME : name } });
          if (other && !locked) refuse(U.otherTab(OTHER_NAME), U.otherTab(OTHER_NAME));
        });
        return other ? "reverted" : "confirmed";
      },
    });
    const settled = write.then((r) => {
      if (this.dead) return r;
      this.report({ settled: `${T.settled[r.outcome] ?? r.outcome} ${ms(Math.round(performance.now() - from))}` });
      if (r.outcome === "refused" && !locked) refuse(namingReason(r.code), U.short);
      return r;
    });
    if (!locked) return Promise.resolve();
    // Production today: the field waits for the reply and keeps a refusal.
    return settled.then((r) => {
      if (r.outcome === "refused") throw new NameNotSaved(r.text);
      if (r.outcome !== "confirmed") throw new Error("rename_unconfirmed");
    });
  }
  undo() {
    const { last } = this.st;
    if (last) void this.rename(last.id, last.prev, last.origin, true);
  }
  retry(id: string) {
    const r = this.st.refused[id];
    if (r) void this.rename(id, r.name, r.origin);
  }
}

// ---------- The name's own pieces, per direction ----------

const pressable = (id: string) => ({ "data-im-for": id });

/** 2 · Nimen alla: the note or the kept attempt under the name. */
function UnderName({ sim, id, place, edit }: { sim: Sim; id: string; place: Place; edit: (id: string, place: Place) => void }) {
  const refused = sim.st.refused[id];
  const phase = sim.layer.get(conversationNameKey(id))?.phase;
  if (!refused) return <PendingNote phase={phase} className="ah-pending-note im-note" />;
  return (
    <div className="im-under" role="status" data-testid="im-under" data-place={place}>
      <p className="im-attempt" title={refused.reason}>
        <Icon name="warning" aria-hidden="true" />
        <span>
          {U.attempt} <b>{refused.name}</b>
        </span>
      </p>
      <p className="im-reason">{place === "rail" ? refused.short : refused.reason}</p>
      <span className="im-acts">
        <ControlButton size="inline" variant="secondary" data-testid="im-retry" onPress={() => sim.retry(id)}>
          {U.retry}
        </ControlButton>
        <ControlButton size="inline" variant="quiet" data-testid="im-edit" onPress={() => edit(id, place)}>
          {U.edit}
        </ControlButton>
        <ControlButton size="inline" variant="quiet" data-testid="im-drop" aria-label={U.drop} onPress={() => sim.drop(id)}>
          <Icon name="cross" />
        </ControlButton>
      </span>
    </div>
  );
}

/** 2: a word where the row's time is. 3: a mark there, also for a refusal. */
function BesideName({ sim, id, place, edit }: { sim: Sim; id: string; place: Place; edit: (id: string, place: Place) => void }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { refused: all, last, host } = sim.st;
  const refused = all[id];
  const phase = sim.layer.get(conversationNameKey(id))?.phase;
  const act = (run: () => void) => () => {
    setOpen(false);
    run();
  };
  if (sim.dir === 2 && refused)
    return (
      <span className="im-beside" {...pressable(id)}>
        <ControlButton ref={trigger} size="inline" variant="quiet" className="im-mark" data-testid="im-mark" aria-label={U.mark(refused.name)} aria-expanded={open} onPress={() => setOpen(!open)}>
          <Icon name="warning" />
        </ControlButton>
        <Popover triggerRef={trigger} isOpen={open} onOpenChange={setOpen} placement="bottom end" className="im-pop">
          <Dialog aria-label={U.popTitle} className="im-pop-body">
            <strong>{U.popTitle}</strong>
            <p>{refused.reason}</p>
            {refused.reason === refused.short ? null : <p>{U.elsewhereNow(host[id])}</p>}
            <div className="im-pop-acts">
              <ControlButton size="row" variant="primary" data-testid="im-retry" onPress={act(() => sim.retry(id))}>
                {U.retry}
              </ControlButton>
              <ControlButton size="row" variant="secondary" data-testid="im-edit" onPress={act(() => edit(id, place))}>
                {U.edit}
              </ControlButton>
              <ControlButton size="row" variant="quiet" data-testid="im-drop" onPress={act(() => sim.drop(id))}>
                {U.keepOld}
              </ControlButton>
            </div>
          </Dialog>
        </Popover>
      </span>
    );
  const slow = sim.dir === 2 && (phase === "slow" || phase === "uncertain");
  if (last?.id !== id && !slow) return null;
  return (
    <span className="im-beside">
      {slow ? (
        <span className="im-slow" role="img" aria-label={U.slowMark} title={U.slowMark}>
          <Icon name="clock" />
        </span>
      ) : null}
      {last?.id === id ? (
        <ControlButton size="inline" variant="quiet" data-testid="im-undo" aria-label={U.undoTo(last.prev)} tooltip={U.undoTo(last.prev)} onPress={() => sim.undo()}>
          {sim.dir === 2 ? <Icon name="restore" /> : U.undo}
        </ControlButton>
      ) : null}
    </span>
  );
}

/** 1 · Ilmoitus: everything about a name in the shared notice row. */
function NameNotice({ sim, edit }: { sim: Sim; edit: (id: string, place: Place) => void }) {
  const { refused, last } = sim.st;
  const latest = Object.values(refused).sort((a, b) => b.n - a.n)[0];
  const slowId = ROWS.map((r) => r.id).find((id) => ["slow", "uncertain"].includes(sim.layer.get(conversationNameKey(id))?.phase ?? ""));
  const close = useMemo(
    () => () => {
      if (latest) sim.drop(latest.id);
      else if (last) sim.clearLast(last.n);
    },
    [latest, last, sim],
  );
  if (latest)
    return (
      <ArchiveNotice key={`r${latest.n}`} kind="editor-save" busy={false} message={U.notChanged} title={latest.name} problem={latest.reason} restoreLabel={U.retry} onRestore={() => sim.retry(latest.id)} link={{ label: U.edit, onPress: () => edit(latest.id, latest.origin) }} onClose={close} />
    );
  const phase = last ? sim.layer.get(conversationNameKey(last.id))?.phase : undefined;
  const note = phase === "slow" ? U.slowMark.toLowerCase() : phase === "uncertain" ? "vastaus katosi, tarkistetaan" : undefined;
  if (last)
    return (
      <ArchiveNotice key={`l${last.n}`} kind="editor-save" busy={false} hold={sim.frozen || !!note} message={note ? U.saving : U.changed} title={last.name} detail={note} restoreLabel={U.undo} onRestore={() => sim.undo()} onClose={close} />
    );
  // An undo that is slow has no notice of its own to carry the news.
  if (slowId) return <ArchiveNotice key="slow" kind="editor-save" busy message={U.saving} title={sim.base(slowId)} onClose={noop} />;
  return null;
}

// ---------- The app in one frame ----------

const model = (r: Row, sim: Sim, open: string): AgentNavModel => {
  const working = r.section === "running";
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: sim.shown(r.id),
    workspaceId: r.ws,
    workspaceName: r.ws,
    changedAt: Date.now() - r.ago * 60_000,
    activity: working ? "working" : "waiting",
    attentionLabel: r.section === "yours" ? "Uusi vastaus" : undefined,
    activityLabel: working ? "Työskentelee" : "Odottaa",
    controlLabel: "",
    detail: `${r.ws} · ${working ? "Työskentelee" : r.section === "yours" ? "Uusi vastaus" : "Odottaa"}`,
    selected: r.id === open,
  };
};

const q = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s);
const rowOf = (id: string) => `[data-testid="agent-item-${id}"]`;
const drawerOpen = () => !!q(".ah-mobile-open");
const isPhone = () => window.matchMedia("(max-width: 800px)").matches;
const setField = (value: string) => {
  const field = q<HTMLInputElement>(FIELD);
  if (!field) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
};
const pause = (t: number) => new Promise((r) => setTimeout(r, t));

function Frame({ sim, cmd }: { sim: Sim; cmd: Cmd }) {
  const st = useSyncExternalStore(sim.sub, sim.get);
  useMutationLayer(sim.layer);
  const navigate = useNavigate();
  const open = useLocation().pathname.replace("/c/", "");
  const row = ROWS.find((r) => r.id === open) ?? ROWS[0];
  const [draft, setDraft] = useState("");
  const [els, setEls] = useState<Record<string, HTMLElement>>({});
  const [drawer, setDrawer] = useState(false);
  const marks = !sim.lab.locked && sim.dir !== 0;

  // Where the production row and header have no place for the round's own
  // pieces, those are put in with portals; find the current elements.
  const under = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const find = () => {
      const next: Record<string, HTMLElement> = {};
      for (const r of ROWS) {
        const li = q(rowOf(r.id));
        const line = li?.querySelector<HTMLElement>(".ah-now-row");
        if (li) next[`li:${r.id}`] = li;
        if (line) next[`row:${r.id}`] = line;
      }
      const top = q(".ah-agent-topline");
      const titleRow = q(".ah-agent-topline .ah-title-row");
      if (titleRow) next.title = titleRow;
      if (top) {
        if (!under.current) {
          under.current = document.createElement("div");
          under.current.className = "im-header-under";
        }
        if (under.current.parentElement !== top) top.append(under.current);
        next.under = under.current;
      }
      setEls((old) => (Object.keys(next).length === Object.keys(old).length && Object.entries(next).every(([k, v]) => old[k] === v) ? old : next));
      setDrawer(drawerOpen());
    };
    find();
    const seen = new MutationObserver(find);
    seen.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    return () => seen.disconnect();
  }, []);
  useLayoutEffect(() => {
    for (const r of ROWS) {
      const li = els[`li:${r.id}`];
      const phase = sim.layer.get(conversationNameKey(r.id))?.phase;
      const state = !marks ? "" : st.refused[r.id] ? "refused" : phase ? "pending" : "";
      const beside = marks && (st.last?.id === r.id || (sim.dir === 2 && (!!st.refused[r.id] || phase === "slow" || phase === "uncertain")));
      if (li) {
        li.dataset.imState = state;
        li.toggleAttribute("data-im-beside", beside);
      }
      if (r.id === open && els.title) els.title.dataset.imState = state;
    }
  });

  // The name field: measured from Enter, opened with a kept attempt, and
  // handing the keyboard on when Enter closes it.
  useEffect(() => {
    let there: { id: string; place: Place } | null = null;
    let entered: { at: number; same: boolean } | null = null;
    const look = () => {
      const field = q<HTMLInputElement>(FIELD);
      if (field && !there) {
        const li = field.closest<HTMLElement>("li.ah-agent-item");
        const id = li?.dataset.testid?.replace("agent-item-", "") ?? currentOpen.current;
        there = { id, place: li ? "rail" : "header" };
        entered = null;
        const kept = sim.st.refused[id];
        if (kept) {
          setField(kept.name);
          field.select();
        }
      } else if (!field && there) {
        const { id, place } = there;
        there = null;
        if (!entered) return;
        sim.report({ closed: Math.max(1, Math.round(performance.now() - entered.at)) });
        if (entered.same) sim.retry(id);
        if (sim.lab.locked) return;
        if (place === "rail") q(`${rowOf(id)} .ah-nav-link`)?.focus({ preventScroll: true });
        else if (isPhone()) q('[data-testid="conversation-rename"]')?.focus({ preventScroll: true });
        else returnFocusToWork();
      }
    };
    const seen = new MutationObserver(look);
    seen.observe(document.body, { childList: true, subtree: true });
    const key = (e: KeyboardEvent) => {
      const field = e.target as HTMLInputElement;
      if (e.key !== "Enter" || !field.matches?.(FIELD) || !there) return;
      const kept = sim.st.refused[there.id];
      // In direction 3 the attempt is the shown name, so the unchanged field
      // would close without saving; Enter means try it again.
      entered = { at: performance.now(), same: sim.dir === 2 && kept?.name === field.value };
    };
    // Two frames play at once and take the focus from each other; that is
    // not the person leaving the field.
    const leave = (e: FocusEvent) => {
      if (sim.playing && (e.target as HTMLElement).matches?.(FIELD)) e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("focusout", leave, true);
    return () => {
      seen.disconnect();
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("focusout", leave, true);
    };
  }, [sim]);
  const currentOpen = useRef(open);
  currentOpen.current = open;

  const openField = (id: string, place: Place) => {
    const button = q(place === "rail" ? `${rowOf(id)} [data-testid="rail-rename-conversation"]` : '[data-testid="conversation-rename"]');
    flushSync(() => button?.click());
  };
  const edit = (id: string, place: Place) => {
    const rail = !isPhone() || drawerOpen();
    if (place === "rail" && rail) return openField(id, "rail");
    if (id !== currentOpen.current) {
      if (rail) return openField(id, "rail");
      navigate(`/c/${id}`);
      setTimeout(() => openField(id, "header"), 60);
      return;
    }
    openField(id, "header");
  };

  // Lab: a state at rest, or a scene typed through the real field.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new command is the trigger.
  useEffect(() => {
    const { show } = cmd;
    if (!show) return;
    const { place } = sim.lab;
    const id = "hinnasto";
    const stop = () => sim.dead;
    const reach = async () => {
      if (isPhone() && place === "rail" && !drawerOpen()) {
        q('[data-testid="navigation-open"]')?.click();
        await pause(120);
      }
    };
    const type = async (name: string) => {
      openField(id, place);
      for (let i = 0; i < 20 && !q(FIELD); i++) await pause(20);
      await pause(250);
      for (let i = 3; i < name.length + 3; i += 3) {
        if (stop()) return;
        setField(name.slice(0, i));
        await pause(25);
      }
      await pause(200);
      q(FIELD)?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    };
    void (async () => {
      await reach();
      if (stop()) return;
      if ("state" in show) {
        sim.frozen = true;
        void sim.rename(id, NEW_NAME, place);
        return;
      }
      sim.playing = true;
      const { scene } = show;
      await pause(200);
      await type(NEW_NAME);
      if (scene === "undo") {
        await pause(700);
        if (!stop()) q('[data-testid="restore-notice"], [data-testid="im-undo"]')?.click();
      }
      if (scene === "second") {
        await pause(300);
        if (!stop()) await type(SECOND_NAME);
      }
      if (scene === "away") {
        await pause(500);
        if (!stop()) navigate("/c/galleria");
      }
      await pause(100);
      sim.playing = false;
    })();
  }, [cmd.n]);

  const by = (s: Row["section"]) => ROWS.filter((r) => r.section === s).map((r) => model(r, sim, open));
  const rename = { reason: () => "", save: (id: string, name: string) => sim.rename(id, name, "rail") };
  const archive = { reason: () => "", run: noop };
  const rail = (
    <div className="im-rail">
      {/* The phone's drawer covers the page's notice row, so a rename made in
          it needs the notice there (direction 1's cost). */}
      {drawer && sim.dir === 0 ? <NoticeSlot priority={2} className="im-drawer-notice" /> : null}
      <WorkspaceRail
        collapsed={false}
        phoneLayout={isPhone()}
        serverLabel="Habitat"
        connectionLabel="Yhdistetty"
        connectionTone="success"
        filterValue=""
        resultSummary="2"
        listState="ready"
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
        onToggle={noop}
        onFilter={noop}
        onRefresh={noop}
        sessionActions={<AccountShelf profile={{ name: "Aino Virtanen", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
        now={
          <NowSections
            yours={by("yours")}
            running={by("running")}
            archive={archive}
            rename={rename}
            quiet={<QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} archive={archive} rename={rename} />}
            workspaces={Object.values(WS).map((w) => ({ id: w, name: w }))}
          />
        }
      >
        {Object.values(WS).map((w) => (
          <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />
        ))}
      </WorkspaceRail>
    </div>
  );
  const items = [
    { id: `${row.id}-u`, kind: "user", content: <UserMessage sourceText={row.ask} time="11.52" onCopy={noop} /> },
    {
      id: `${row.id}-a`,
      kind: "assistant",
      content: (
        <AssistantMessage time="11.55" streamState="complete" onCopy={noop}>
          <p>{row.answer}</p>
        </AssistantMessage>
      ),
    },
  ];
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: keeps links inside the frame's own router.
    <div
      className={`im-app im-d${sim.dir + 1}`}
      data-testid="im-app"
      onClickCapture={(e) => {
        const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!link) return;
        e.preventDefault();
        e.stopPropagation();
        const to = link.getAttribute("href") ?? "";
        if (to.startsWith("/c/")) navigate(to);
      }}
    >
      <AppShell
        mobileTitle={sim.shown(row.id)}
        rail={rail}
        main={
          <ConversationFrame>
            <AgentHeader
              key={row.id}
              title={sim.shown(row.id)}
              activityLabel=""
              controlLabel=""
              workspaceLabel={row.ws}
              workspaceHref={`/workspaces/${row.ws}`}
              detailsExpanded={false}
              onToggleDetails={noop}
              rename={{ onSave: (name) => sim.rename(row.id, name, "header") }}
            />
            <ConversationStream label={row.title}>
              <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
            </ConversationStream>
            <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={noop} onSteer={noop} onFollowUp={noop} />
          </ConversationFrame>
        }
        overlays={!sim.lab.locked && sim.dir === 0 ? <NameNotice sim={sim} edit={edit} /> : null}
      />
      {marks
        ? ROWS.map((r) => {
            const line = els[`row:${r.id}`];
            const li = els[`li:${r.id}`];
            return (
              <span key={r.id}>
                {line ? createPortal(<BesideName sim={sim} id={r.id} place="rail" edit={edit} />, line) : null}
                {li && sim.dir === 1 ? createPortal(<UnderName sim={sim} id={r.id} place="rail" edit={edit} />, li) : null}
              </span>
            );
          })
        : null}
      {marks && els.title ? createPortal(<BesideName key={row.id} sim={sim} id={row.id} place="header" edit={edit} />, els.title) : null}
      {marks && sim.dir === 1 && els.under ? createPortal(<UnderName sim={sim} id={row.id} place="header" edit={edit} />, els.under) : null}
    </div>
  );
}

function Embedded({ dir }: { dir: number }) {
  const [run, setRun] = useState<{ sim: Sim; cmd: Cmd } | null>(null);
  useEffect(() => {
    let sim: Sim | null = null;
    const report = (m: object) => window.parent.postMessage({ type: "im-report", ...m }, "*");
    const on = (e: MessageEvent) => {
      if (e.source !== window.parent) return;
      if (e.data?.type === "im-theme") document.documentElement.dataset.theme = e.data.theme;
      if (e.data?.type === "im-lab" && sim) {
        sim.lab = e.data.lab;
        sim.set({});
      }
      if (e.data?.type === "im-cmd") {
        sim?.kill();
        document.documentElement.dataset.theme = e.data.theme;
        sim = new Sim(dir, e.data.lab, report);
        setRun({ sim, cmd: e.data.cmd });
        setTimeout(() => window.parent.postMessage({ type: "im-shown" }, "*"), 250);
      }
    };
    window.addEventListener("message", on);
    window.parent.postMessage({ type: "im-ready" }, "*");
    return () => window.removeEventListener("message", on);
  }, [dir]);
  return run ? (
    <MemoryRouter key={run.cmd.n} initialEntries={["/c/hinnasto"]}>
      <StatusBellProvider items={[]}>
        <Frame sim={run.sim} cmd={run.cmd} />
      </StatusBellProvider>
    </MemoryRouter>
  ) : null;
}

// ---------- The review page ----------

type Measure = { closed?: number; settled?: string };
function Device({ dir, cmd, lab, theme, phone, onShown, onConsumed }: { dir: number; cmd: Cmd; lab: Lab; theme: string; phone: boolean; onShown: () => void; onConsumed: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const [measure, setMeasure] = useState<Measure>({});
  const post = (m: object) => ref.current?.contentWindow?.postMessage(m, "*");
  const start = () => {
    setMeasure({});
    post({ type: "im-cmd", cmd, lab, theme });
  };
  const latest = useRef({ start, onShown, onConsumed });
  latest.current = { start, onShown, onConsumed };
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      if (e.data?.type === "im-ready") {
        ready.current = true;
        latest.current.start();
      }
      if (e.data?.type === "im-shown") latest.current.onShown();
      if (e.data?.type === "im-report") {
        if (e.data.consumed) latest.current.onConsumed();
        else setMeasure((m) => (e.data.closed !== undefined ? { ...(m.closed === undefined ? m : {}), closed: e.data.closed } : { ...m, settled: e.data.settled }));
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new command is the trigger.
  useEffect(() => {
    if (ready.current) latest.current.start();
  }, [cmd.n]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of the lab's values.
  useEffect(() => {
    if (ready.current) post({ type: "im-lab", lab });
  }, [lab]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of theme.
  useEffect(() => {
    if (ready.current) post({ type: "im-theme", theme });
  }, [theme]);
  const label = phone ? T.phone : T.desktop;
  return (
    <figure className={phone ? "im-phone" : "im-desk"}>
      <figcaption>
        <b>{label}</b> <span data-testid={`measure-${phone ? "phone" : "desk"}`}>{measure.closed === undefined ? (lab.locked && measure.settled ? T.stuck(measure.settled) : T.idle) : T.measured(measure.closed, measure.settled)}</span>
      </figcaption>
      <iframe ref={ref} name={`im:${dir}`} title={label} srcDoc={SELF_HTML} />
    </figure>
  );
}

const kept: { lab: Lab; show: Cmd["show"]; theme: string } = {
  lab: { delay: 400, outcome: "refuse", locked: false, place: params.get("place") === "rail" ? "rail" : "header" },
  show: { state: "refused" },
  theme: initialTheme(["light", "dark"]),
};
/** A resting state answers at once; "Viipyy" never answers. */
const STATES: Record<State, { delay: number; outcome: Outcome }> = {
  refused: { delay: 0, outcome: "refuse" },
  done: { delay: 0, outcome: "ok" },
  pending: { delay: 5000, outcome: "ok" },
};

function Chips<K extends string>({ head, options, value, prefix, onPick }: { head: string; options: Record<K, string>; value?: string; prefix: string; onPick: (k: K) => void }) {
  return (
    <span className="im-group" role="group" aria-label={head}>
      <span className="im-head">{head}</span>
      {(Object.keys(options) as K[]).map((k) => (
        <button key={k} type="button" data-testid={`${prefix}-${k}`} aria-pressed={k === value} onClick={() => onPick(k)}>
          {options[k]}
        </button>
      ))}
    </span>
  );
}

function App({ dir }: { dir: number }) {
  const [lab, setLab] = useState<Lab>(kept.lab);
  const [theme, setTheme] = useState(kept.theme);
  const [cmd, setCmd] = useState<Cmd>({ n: 0, show: kept.show });
  // The host's one refusal is used up in a frame; the lab says so without
  // taking it from the other frame.
  const [used, setUsed] = useState(false);
  const [ready, setReady] = useState(0);
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 900px)").matches);
  Object.assign(kept, { lab, show: cmd.show, theme });
  document.documentElement.dataset.theme = theme;
  useEffect(() => {
    const m = window.matchMedia("(max-width: 900px)");
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const go = (show: Cmd["show"], change: Partial<Lab> = {}) => {
    const wants = !show ? {} : "state" in show ? STATES[show.state] : SCENES[show.scene];
    setLab({ ...lab, ...wants, ...change });
    setUsed(false);
    setCmd({ n: cmd.n + 1, show });
  };
  const set = (change: Partial<Lab>) => {
    setLab({ ...lab, ...(used ? { outcome: "ok" as const } : {}), ...change });
    setUsed(false);
  };
  const show = cmd.show;
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the opening state once.
  useLayoutEffect(() => {
    if (first.current && kept.show && "state" in kept.show) setLab((l) => ({ ...l, ...STATES[(kept.show as { state: State }).state] }));
    first.current = false;
  }, []);
  const outcome = used ? "ok" : lab.outcome;
  const device = { dir, cmd, lab, theme, onShown: () => setReady((n) => n + 1), onConsumed: () => setUsed(true) };
  return (
    <div className="im-review">
      <header className="im-bar">
        <p className="im-title">
          <strong>{T.title}</strong> <span>{T.axis}</span>
        </p>
        <ol className="im-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === dir || undefined}>
              <strong>{T.names[i]}</strong> {l}
            </li>
          ))}
        </ol>
        {lab.locked ? <p className="im-now">{T.now}</p> : null}
        <div className="im-controls">
          <Chips<State> head={T.stateHead} options={T.states} prefix="st" value={show && "state" in show ? show.state : undefined} onPick={(state) => go({ state }, { locked: false })} />
          <Chips<Scene> head={T.sceneHead} options={T.scenes} prefix="scn" value={show && "scene" in show ? show.scene : undefined} onPick={(scene) => go({ scene })} />
          <Chips<Place> head={T.placeHead} options={T.places} prefix="place" value={lab.place} onPick={(place) => go(show, { place })} />
          <Chips
            head={T.fieldHead}
            options={T.fields}
            prefix="field"
            value={lab.locked ? "locked" : "free"}
            onPick={(k) => go(show && "scene" in show ? show : { scene: "success" }, { locked: k === "locked" })}
          />
          <Chips<string> head={T.delayHead} options={Object.fromEntries(DELAYS.map((d) => [`d${d}`, ms(d)]))} prefix="delay" value={`d${lab.delay}`} onPick={(k) => set({ delay: Number(k.slice(1)) })} />
          <label>
            <span className="im-head">{T.outcomeHead}</span>{" "}
            <select data-testid="im-outcome" value={outcome} onChange={(e) => set({ outcome: e.target.value as Outcome })}>
              {(Object.keys(T.outcomes) as Outcome[]).map((k) => (
                <option key={k} value={k}>
                  {T.outcomes[k]}
                </option>
              ))}
            </select>
          </label>
          <Chips head={T.theme} options={T.themes} prefix="theme" value={theme} onPick={(t) => setTheme(t)} />
        </div>
        <p className="im-try">{T.tryIt}</p>
      </header>
      <div className="im-stage" data-testid="im-stage" data-ready={Math.min(ready, 2)} data-narrow={narrow || undefined}>
        {narrow ? null : <Device key="desk" {...device} phone={false} />}
        <Device key="phone" {...device} phone />
      </div>
    </div>
  );
}

// ---------- Mount ----------

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root") as HTMLElement);
if (EMBED) {
  document.documentElement.dataset.embedded = "";
  root.render(<Embedded dir={Number(window.name.slice(3))} />);
} else {
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  const variants = T.names.map((_, dir) => () => <App key={dir} dir={dir} />);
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
