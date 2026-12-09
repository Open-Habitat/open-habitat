// The mail model shared by every direction: one state, the person's acts, the
// agent's scripted pass over the night's mail, and the panel's two views (the
// adaptive list and the draft view for one message). Directions differ only in
// how the agent's live work is presented (`Dir`): Suora applies each act as it
// happens, Kohdistus shows the act on its row first with Peru, Kooste applies
// the pass at once as a summary that can be opened and undone per group.
import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {ACCOUNTS, ASK_NIGHT, ASK_SEARCH, MESSAGES, type Msg, NIGHT, NOT_KNOWN, type Plan, rewrite, SEARCH} from './text';

export type Dir = 0 | 1 | 2;
export type ListSet = 'night' | 'search';
export type View = {k: 'list'} | {k: 'draft'; id: string};
export type Place = 'inbox' | 'archived' | 'sent';
export type Item = {id: string; k: 'me' | 'agent' | 'seen'; text: string};
/** prev: the text before the agent's latest change, for the marks; note: what the agent said about it. */
export type Draft = {text: string; edited: boolean; prev?: string; note?: string};
export type Mark = {k: 'draft' | 'yours'; why?: string};
export type Batch = {archived: string[]; drafted: string[]; left: string[]; sent: string[]; restored?: number};
export type S = {
  dir: Dir;
  open: boolean;
  view: View;
  set: ListSet;
  place: Record<string, Place>;
  marks: Record<string, Mark>;
  drafts: Record<string, Draft>;
  /** Rows on their way out, kept for one short exit so the act is seen. */
  leaving: Record<string, true>;
  /** The row the agent is on (Kohdistus); pending: the act waits for Peru. */
  focus?: {id: string; act: Plan; pending?: boolean};
  run?: {done: number; total: number; on?: string};
  batch?: Batch;
  /** Kohdistus: the agent wanted to switch the view while the person was elsewhere. */
  offer?: {id: string; text: string};
  /** The person has moved the panel themselves since the agent last did. */
  userAway: boolean;
  expanded?: string;
  writing?: string;
  confirm?: string;
  phase: 'idle' | 'running' | 'done';
  items: Item[];
  seq: number;
  toast?: {text: string; n: number; undo?: Pick<S, 'place' | 'leaving'>};
};

export const byId = Object.fromEntries(MESSAGES.map((m) => [m.id, m])) as Record<string, Msg>;
const label = (m: Msg) => `${m.from}: ”${m.subject}”`;
const names = (ids: string[]) => ids.map((id) => byId[id].from.split(' ')[0]).join(', ');

export const SETS: Record<ListSet, {title: string; by: string; short: string}> = {
  night: {title: 'Käsittelemättä · viimeiset 12 h', short: 'Käsittelemättä 12 h', by: 'Agentti rajasi pyynnöstäsi: saapuneet ti klo 19.40 jälkeen, molemmat tilit, vain käsittelemättömät.'},
  search: {title: 'Haku: Liisa Esimerkki, syksy 2026', short: 'Haku: Liisa Esimerkki', by: 'Agentti haki pyynnöstäsi: lähettäjä liisa.esimerkki@tyo.example.com, 1.9.–9.12.2026, kaikki kansiot.'},
};

export function fresh(dir: Dir): S {
  const place: Record<string, Place> = {};
  for (const m of MESSAGES) place[m.id] = m.was ?? 'inbox';
  return {
    dir, open: false, view: {k: 'list'}, set: 'night', place, marks: {}, drafts: {}, leaving: {},
    userAway: false, phase: 'idle', seq: 1,
    items: [{id: 'i0', k: 'agent', text: 'Hyvää huomenta. Molemmille tileille on tullut yön aikana 11 käsittelemätöntä viestiä.'}],
  };
}

const say = (s: S, k: Item['k'], text: string): S => ({...s, seq: s.seq + 1, items: [...s.items, {id: `i${s.seq}`, k, text}]});
const toastOf = (s: S, text: string, undo?: Pick<S, 'place' | 'leaving'>): S['toast'] => ({text, n: (s.toast?.n ?? 0) + 1, undo});
const emptyBatch = (): Batch => ({archived: [], drafted: [], left: [], sent: []});
const add = (b: Batch | undefined, key: 'archived' | 'drafted' | 'left' | 'sent', id: string): Batch => {
  const x = b ?? emptyBatch();
  return {...x, [key]: [...x[key].filter((i) => i !== id), id]};
};

/** The agent's ordinary account of the pass, the same text in every direction. */
function summary(b: Batch, offered = false) {
  const lines = [`Kävin läpi ${NIGHT.length} yön viestiä.`, ''];
  if (b.archived.length) lines.push(`- **Arkistoin ${b.archived.length}:** ${b.archived.map((id) => `${byId[id].from} (${byId[id].why})`).join(', ')}.`);
  if (b.drafted.length) lines.push(`- **Luonnostelin ${b.drafted.length}:** vastaukset ${b.drafted.map((id) => byId[id].to).join(' ja ')}.`);
  if (b.left.length) lines.push(`- **Jätin sinulle ${b.left.length}:** ${b.left.map((id) => `${byId[id].from}, ${byId[id].why}`).join('; ')}.`);
  lines.push('', offered ? 'Mitään ei lähtenyt. Tuomaksen luonnos odottaa päivämäärää; tarjosin sen paneelissa, koska olit toisessa näkymässä.' : 'Mitään ei lähtenyt. Avaan Tuomaksen luonnoksen, koska se odottaa päivämäärää.');
  return lines.join('\n');
}

export type Acts = ReturnType<typeof makeActs>;

function makeActs(dir: Dir, set: (f: (s: S) => S) => void, later: (ms: number, f: () => void) => void, clear: () => void) {
  // Suora and Kohdistus remove a row in two beats: the exit is seen, then the row is gone.
  const leave = (s: S, id: string): S => ({...s, leaving: {...s.leaving, [id]: true}, expanded: s.expanded === id ? undefined : s.expanded});
  const finish = (id: string) => later(240, () => set((s) => {
    if (!s.leaving[id]) return s;
    const leaving = {...s.leaving};
    delete leaving[id];
    return {...s, leaving, place: {...s.place, [id]: 'archived'}};
  }));
  const archiveNow = (id: string) => { set((s) => leave(s, id)); finish(id); };
  const draftNow = (s: S, id: string): S => ({...s, drafts: s.drafts[id] ? s.drafts : {...s.drafts, [id]: {text: byId[id].draft!, edited: false}}, marks: {...s.marks, [id]: {k: 'draft'}}, batch: add(s.batch, 'drafted', id)});
  const leaveNow = (s: S, id: string, why?: string): S => ({...s, marks: {...s.marks, [id]: {k: 'yours', why: why ?? byId[id].why}}, batch: add(s.batch, 'left', id)});

  /** The agent shows the draft it wants looked at; Kohdistus does not take the panel from a person who is elsewhere. */
  const elsewhere = (s: S) => s.dir === 1 && s.userAway && !(s.view.k === 'list' && s.set === 'night');
  const agentShows = (id: string) => set((s) => {
    if (elsewhere(s)) return {...s, offer: {id, text: `Agentti haluaa näyttää luonnoksen ${byId[id].to}.`}};
    return {...s, open: true, view: {k: 'draft', id}, userAway: false, offer: undefined};
  });

  let ran = false;
  function night() {
    if (ran) return set((s) => ({...say(say(s, 'me', ASK_NIGHT), 'agent', 'Kävin yön postit jo läpi. Jäljellä ovat listan viestit.'), open: true, set: 'night', view: {k: 'list'}}));
    ran = true;
    set((s) => {
      const next = say(s, 'me', ASK_NIGHT);
      return say({...next, phase: 'running', open: true, view: {k: 'list'}, set: 'night', userAway: false, run: {done: 0, total: NIGHT.length}, batch: emptyBatch()}, 'agent',
        'Avaan yön postit paneeliin ja käyn ne läpi: kohina arkistoon, vastaukset luonnoksiksi, loput sinulle. Näet etenemisen listassa.');
    });
    let t = 700;
    if (dir === 2) {
      // Kooste: the list stays as it was while the agent works; the result lands at once.
      NIGHT.forEach((m, i) => later(t + i * 260, () => set((s) => ({...s, run: {done: i + 1, total: NIGHT.length, on: m.from}}))));
      t += NIGHT.length * 260 + 200;
      later(t, () => set((s) => {
        let x: S = {...s, run: undefined, phase: 'done'};
        const place = {...x.place};
        for (const m of NIGHT) {
          if (m.plan === 'archive') { place[m.id] = 'archived'; x = {...x, batch: add(x.batch, 'archived', m.id)}; }
          else if (m.plan === 'draft') x = draftNow(x, m.id);
          else x = leaveNow(x, m.id);
        }
        x = {...x, place};
        return say(x, 'agent', summary(x.batch!));
      }));
      later(t + 900, () => agentShows('tuomas'));
      return;
    }
    for (const m of NIGHT) {
      const i = NIGHT.indexOf(m);
      if (dir === 0) {
        later(t, () => {
          set((s) => ({...s, run: {done: i + 1, total: NIGHT.length, on: m.from}}));
          if (m.plan === 'archive') { set((s) => ({...s, batch: add(s.batch, 'archived', m.id)})); archiveNow(m.id); }
          else if (m.plan === 'draft') set((s) => draftNow(s, m.id));
          else set((s) => leaveNow(s, m.id));
        });
        t += 520;
      } else {
        // Kohdistus: the row is marked first, an archive waits on the row with Peru.
        later(t, () => set((s) => ({...s, run: {done: i, total: NIGHT.length, on: m.from}, focus: {id: m.id, act: m.plan!, pending: m.plan === 'archive'}})));
        const hold = m.plan === 'archive' ? 1000 : m.plan === 'draft' ? 550 : 350;
        later(t + hold, () => {
          set((s) => {
            if (m.plan === 'archive') {
              const commit = s.focus?.id === m.id && !!s.focus.pending;
              const x = {...s, focus: undefined, run: {done: i + 1, total: NIGHT.length}};
              return commit ? leave({...x, batch: add(s.batch, 'archived', m.id)}, m.id) : x;
            }
            const x = m.plan === 'draft' ? draftNow(s, m.id) : leaveNow(s, m.id);
            return {...x, focus: undefined, run: {done: i + 1, total: NIGHT.length}};
          });
          if (m.plan === 'archive') finish(m.id);
        });
        t += hold + 140;
      }
    }
    later(t + 200, () => set((s) => say({...s, run: undefined, focus: undefined, phase: 'done'}, 'agent', summary(s.batch ?? emptyBatch(), elsewhere(s)))));
    later(t + 900, () => agentShows('tuomas'));
  }

  function search() {
    set((s) => {
      const next = say(s, 'me', ASK_SEARCH);
      return say({...next, open: true, view: {k: 'list'}, set: 'search', userAway: false, offer: undefined, expanded: undefined}, 'agent',
        `Löysin ${SEARCH.length} viestiä Liisa Esimerkiltä syyskuun alusta. Näytän ne paneelissa; eilinen budjettikysymys on yhä vastaamatta, muut on arkistoitu tai niihin on vastattu.`);
    });
  }

  return {
    say: (text: string) => {
      if (/yö|yön|posti.*läpi|läpi.*posti/i.test(text)) return night();
      if (/liisa|esimerk/i.test(text)) return search();
      set((s) => {
        const said = say(s, 'me', text);
        const id = s.view.k === 'draft' ? s.view.id : undefined;
        const d = id ? s.drafts[id] : undefined;
        if (!id || !d) return say(said, 'agent', id ? 'Tähän viestiin ei ole vielä luonnosta. Pyydä luonnos, niin kirjoitan sen.' : NOT_KNOWN);
        const r = rewrite(d.text, text);
        if (!r) return say(said, 'agent', NOT_KNOWN);
        return say({...said, drafts: {...said.drafts, [id]: {text: r.text, edited: d.edited, prev: d.text, note: r.said}}}, 'agent', r.said);
      });
    },
    showPanel: (open: boolean) => set((s) => ({...s, open})),
    expand: (id: string) => set((s) => (s.expanded === id ? {...s, expanded: undefined} : say({...s, expanded: id}, 'seen', `Katsoit viestiä ${label(byId[id])}`))),
    openDraft: (id: string) => set((s) => say({...s, open: true, view: {k: 'draft', id}, userAway: true, offer: s.offer?.id === id ? undefined : s.offer, confirm: undefined}, 'seen', `Avasit luonnosnäkymän: ${label(byId[id])}`)),
    acceptOffer: () => set((s) => (s.offer ? say({...s, view: {k: 'draft', id: s.offer.id}, userAway: false, offer: undefined, confirm: undefined}, 'seen', `Avasit agentin tarjoaman luonnoksen: ${label(byId[s.offer.id])}`) : s)),
    dismissOffer: () => set((s) => ({...s, offer: undefined})),
    back: () => set((s) => say({...s, view: {k: 'list'}, userAway: false, confirm: undefined}, 'seen', `Palasit listaan: ${SETS[s.set].title}`)),
    showSet: (x: ListSet) => set((s) => (s.set === x && s.view.k === 'list' ? s : say({...s, set: x, view: {k: 'list'}, expanded: undefined, userAway: x !== 'night'}, 'seen', `Vaihdoit listan: ${SETS[x].title}`))),
    archive: (id: string) => {
      set((s) => ({...say(s, 'seen', `Arkistoit: ${label(byId[id])}`), toast: toastOf(s, `Arkistoitu: ${byId[id].subject}`, {place: s.place, leaving: {}}), view: s.view.k === 'draft' && s.view.id === id ? {k: 'list'} : s.view}));
      archiveNow(id);
    },
    /** Kohdistus: stop the act the agent is about to take on this row. */
    cancelPending: (id: string) => set((s) => {
      if (!(s.focus?.id === id && s.focus.pending)) return s;
      return leaveNow(say({...s, focus: {...s.focus, pending: false}}, 'seen', `Peruit agentin arkistoinnin: ${label(byId[id])}. Viesti jää listalle.`), id, 'peruit arkistoinnin');
    }),
    /** Kooste: undo a group of the agent's pass. */
    restoreArchived: (ids: string[]) => set((s) => {
      const place = {...s.place};
      for (const id of ids) place[id] = 'inbox';
      const batch = s.batch ? {...s.batch, archived: s.batch.archived.filter((i) => !ids.includes(i)), restored: (s.batch.restored ?? 0) + ids.length} : s.batch;
      return say({...s, place, batch}, 'seen', ids.length === 1 ? `Palautit agentin arkistoiman viestin: ${label(byId[ids[0]])}` : `Palautit agentin arkistoimat ${ids.length} viestiä listalle.`);
    }),
    dropDrafts: (ids: string[]) => set((s) => {
      const drafts = {...s.drafts}; const marks = {...s.marks};
      for (const id of ids) { delete drafts[id]; marks[id] = {k: 'yours', why: 'hylkäsit luonnoksen'}; }
      const batch = s.batch ? {...s.batch, drafted: s.batch.drafted.filter((i) => !ids.includes(i)), left: [...s.batch.left, ...ids]} : s.batch;
      return say({...s, drafts, marks, batch}, 'seen', `Hylkäsit agentin luonnokset: ${names(ids)}.`);
    }),
    ask: (id: string) => {
      set((s) => ({...say(s, 'seen', `Pyysit luonnosta: ${label(byId[id])}`), writing: id}));
      later(800, () => set((s) => say({...s, writing: undefined, drafts: {...s.drafts, [id]: {text: byId[id].draft!, edited: false, note: 'Luonnostelin lyhyen vastauksen viestin kysymyksiin.'}}, marks: {...s.marks, [id]: {k: 'draft'}}}, 'agent', `Luonnostelin vastauksen ${byId[id].to}. Se on paneelissa.`)));
    },
    // A hand edit ends the agent's change marks: they show only its latest change.
    type: (id: string, text: string) => set((s) => ({...s, drafts: {...s.drafts, [id]: {...s.drafts[id], text, edited: true, prev: undefined}}})),
    edited: (id: string) => set((s) => say(s, 'seen', `Muokkasit luonnosta käsin: ${label(byId[id])}. Agentti näkee uuden tekstin.`)),
    askSend: (id: string) => set((s) => ({...s, confirm: id})),
    cancelSend: () => set((s) => ({...s, confirm: undefined})),
    send: (id: string) => set((s) => {
      const m = byId[id];
      const next = say({...s, place: {...s.place, [id]: 'sent'}, view: {k: 'list'}, userAway: false, confirm: undefined, batch: s.batch ? add(s.batch, 'sent', id) : s.batch}, 'seen', `Lähetit vastauksen: ${label(m)}. Viesti arkistoitiin, ja paneeli palasi listaan.`);
      return {...next, toast: toastOf(s, `Lähetetty: ${m.from} (${m.address})`)};
    }),
    undo: () => set((s) => (s.toast?.undo ? {...say({...s, ...s.toast.undo}, 'seen', 'Peruit edellisen siirron.'), toast: undefined} : s)),
    dismiss: () => set((s) => ({...s, toast: undefined})),
    stop: clear,
  };
}

const Ctx = createContext<{s: S; act: Acts} | null>(null);
export const useMail = () => useContext(Ctx)!;

export function MailProvider({dir, children}: {dir: Dir; children: ReactNode}) {
  const [s, setS] = useState<S>(() => fresh(dir));
  const timers = useRef<number[]>([]);
  const acts = useRef<Acts>(null);
  if (!acts.current) {
    acts.current = makeActs(dir, (f) => setS(f), (ms, f) => { timers.current.push(window.setTimeout(f, ms)); }, () => { timers.current.forEach(clearTimeout); timers.current = []; });
  }
  useEffect(() => () => acts.current!.stop(), []);
  return <Ctx.Provider value={{s, act: acts.current}}>{children}</Ctx.Provider>;
}

/** The messages of the list's current set, rows on their way out included. */
export function listOf(s: S): Msg[] {
  if (s.set === 'search') return SEARCH;
  return NIGHT.filter((m) => s.place[m.id] === 'inbox' || s.leaving[m.id]);
}
export const nightLeft = (s: S) => NIGHT.filter((m) => s.place[m.id] === 'inbox').length;

// ---------- The honest line ----------

/** What the agent receives from the panel, in words. */
export function Sees() {
  const {s} = useMail();
  let where: ReactNode;
  if (!s.open) where = 'paneeli kiinni';
  else if (s.view.k === 'draft') {
    const m = byId[s.view.id];
    const d = s.drafts[m.id];
    where = <>luonnosnäkymä › <q>{m.subject}</q> ({m.from}){d ? <> · luonnos{d.edited ? ', muokattu käsin' : ''}</> : ', ei luonnosta'}</>;
  } else {
    const n = listOf(s).filter((m) => !s.leaving[m.id]).length;
    where = <>lista › {SETS[s.set].title} ({n}){s.expanded ? <> · katsot: <q>{byId[s.expanded].subject}</q></> : null}</>;
  }
  return <p className="ml-sees" data-testid="agent-sees"><Icon name="eye" /><span><b>Agentti näkee:</b> {where}</span></p>;
}

export function SeenLine({text}: {text: string}) {
  return <p className="ml-seen" data-testid="seen-line"><Icon name="eye" /><span><span className="ml-seen-tag">Näkymästä agentille</span> {text}</span></p>;
}

// ---------- The list view ----------

function StateTag({m}: {m: Msg}) {
  const {s} = useMail();
  const p = s.place[m.id];
  if (s.set !== 'search') return null;
  return <span className={`ml-state ml-state-${p}`}>{p === 'inbox' ? 'Saapuneet' : p === 'sent' ? 'Vastattu' : 'Arkistoitu'}</span>;
}

/** live: how this direction marks the agent's act on the row (Kohdistus). */
export function Row({m, live}: {m: Msg; live?: (m: Msg) => ReactNode}) {
  const {s, act} = useMail();
  const mark = s.marks[m.id];
  const open = s.expanded === m.id;
  const leaving = !!s.leaving[m.id];
  const focus = s.focus?.id === m.id;
  return (
    <li className={`ml-row${open ? ' expanded' : ''}${leaving ? ' leaving' : ''}${focus ? ' focus' : ''}`} data-testid={`row-${m.id}`} aria-busy={focus || undefined}>
      <button type="button" className="ml-row-open" data-testid={`open-${m.id}`} onClick={() => act.expand(m.id)} aria-expanded={open}>
        <span className="ml-row-top"><b>{m.from}</b><span className="ml-acct">{ACCOUNTS[m.account].name}</span><time>{m.at}</time></span>
        <span className="ml-row-subject">{m.subject}</span>
        <span className="ml-row-core">{m.core}</span>
        <span className="ml-row-marks">
          <StateTag m={m} />
          {mark?.k === 'draft' && s.place[m.id] === 'inbox' ? <span className="ml-badge" data-mark="draft" data-testid={`mark-${m.id}`}><Icon name="pencil" />Luonnos valmis</span> : null}
          {mark?.k === 'yours' && s.place[m.id] === 'inbox' ? <span className="ml-badge ml-badge-yours" data-mark="yours" data-testid={`mark-${m.id}`}><Icon name="user" />Sinulle: {mark.why}</span> : null}
        </span>
      </button>
      {live ? live(m) : null}
      {open ? (
        <div className="ml-row-read" data-testid="row-read">
          <p className="ml-msg-from"><span className="ml-addr">{m.address}</span> → {ACCOUNTS[m.account].address}</p>
          <div className="ml-body">{m.body}</div>
          {s.place[m.id] === 'inbox' ? (
            <span className="ml-msg-acts" role="group" aria-label="Viestin toiminnot">
              <ControlButton size="row" variant={s.drafts[m.id] ? 'primary' : undefined} data-testid={`reply-${m.id}`} onPress={() => act.openDraft(m.id)}>
                <Icon name="reply" />{s.drafts[m.id] ? 'Avaa luonnos' : 'Vastaa'}
              </ControlButton>
              <ControlButton size="row" data-testid={`archive-${m.id}`} onPress={() => act.archive(m.id)}><Icon name="archive" />Arkistoi</ControlButton>
            </span>
          ) : <p className="ml-meta">Viesti on {s.place[m.id] === 'sent' ? 'jo vastattu ja arkistoitu' : 'arkistossa'}. Agentti voi avata ketjun, jos haluat jatkaa sitä.</p>}
        </div>
      ) : null}
    </li>
  );
}

/** The list's heading says which set it is and who narrowed it. */
export function ListHead({extra}: {extra?: ReactNode}) {
  const {s, act} = useMail();
  const n = listOf(s).filter((m) => !s.leaving[m.id]).length;
  return (
    <header className="ml-list-head" data-testid="list-head">
      <div className="ml-list-title">
        <h2>{SETS[s.set].title}</h2>
        <span className="ml-count" data-testid="list-count">{n} {s.set === 'night' ? `/ ${NIGHT.length}` : 'viestiä'}</span>
      </div>
      <p className="ml-meta"><Icon name="agent" /> {SETS[s.set].by}</p>
      {s.set === 'search' ? (
        <ControlButton size="inline" presentation="pill" data-testid="back-night" onPress={() => act.showSet('night')}><Icon name="back" />{SETS.night.short} ({nightLeft(s)})</ControlButton>
      ) : null}
      {extra}
    </header>
  );
}

export function RowList({ids, live}: {ids?: Msg[]; live?: (m: Msg) => ReactNode}) {
  const {s} = useMail();
  const list = ids ?? listOf(s);
  if (!list.length) return <p className="ml-empty" data-testid="list-empty">Ei käsittelemättömiä viestejä tässä joukossa.</p>;
  return <ul className="ml-list">{list.map((m) => <Row key={m.id} m={m} live={live} />)}</ul>;
}

// ---------- The draft view ----------

/** The draft text with the agent's latest change marked behind an always-editable field. */
function MarkedEditor({m}: {m: Msg}) {
  const {act, s} = useMail();
  const d = s.drafts[m.id];
  const start = useRef('');
  const before = d.prev?.split('\n\n') ?? [];
  const paras = d.text.split('\n\n');
  return (
    <div className="ml-editor">
      <div className="ml-editor-back" aria-hidden="true">
        {paras.map((p, i) => <span key={i}>{i ? '\n\n' : ''}{d.prev && !before.includes(p) ? <mark className="ml-mark">{p}</mark> : p}</span>)}
        {'\n '}
      </div>
      <textarea className="ml-editor-text" data-testid="draft-editor" aria-label={`Vastaus ${m.to}`} value={d.text} spellCheck={false}
        onFocus={() => (start.current = d.text)} onBlur={() => { if (d.text !== start.current) act.edited(m.id); }}
        onChange={(e) => act.type(m.id, e.target.value)} />
    </div>
  );
}

export function SendBlock({m}: {m: Msg}) {
  const {s, act} = useMail();
  if (s.confirm !== m.id) {
    return (
      <div className="ml-draft-acts">
        <ControlButton size="row" variant="primary" data-testid="draft-send" onPress={() => act.askSend(m.id)}><Icon name="arrowUp" />Lähetä…</ControlButton>
        <ControlButton size="row" variant="quiet" data-testid="draft-archive" onPress={() => act.archive(m.id)}><Icon name="archive" />Arkistoi vastaamatta</ControlButton>
      </div>
    );
  }
  return (
    <div className="ml-confirm" role="group" aria-label="Vahvista lähetys" data-testid="send-confirm">
      <p>Lähetetäänkö vastaus osoitteeseen <span className="ml-addr">{m.address}</span> tililtä {ACCOUNTS[m.account].name} (<span className="ml-addr">{ACCOUNTS[m.account].address}</span>)? Viesti arkistoidaan, ja paneeli palaa listaan.</p>
      <span className="ml-confirm-acts">
        <ControlButton size="row" variant="quiet" data-testid="send-cancel" onPress={act.cancelSend}>Peru</ControlButton>
        <ControlButton size="row" variant="primary" data-testid="send-confirm-yes" onPress={() => act.send(m.id)}><Icon name="arrowUp" />Lähetä nyt</ControlButton>
      </span>
    </div>
  );
}

/** One message's reply and nothing else: no browsing of other messages here. top: the direction's strip. */
export function DraftView({id, top}: {id: string; top?: ReactNode}) {
  const {s, act} = useMail();
  const m = byId[id];
  const d = s.drafts[id];
  const note = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (d?.prev) note.current?.scrollIntoView({block: 'nearest'}); }, [d?.prev]);
  const removed = d?.prev ? d.prev.split('\n\n').filter((p) => !d.text.split('\n\n').includes(p)).length - d.text.split('\n\n').filter((p) => !d.prev!.split('\n\n').includes(p)).length : 0;
  return (
    <div className="ml-dv" data-testid="draft-view">
      <div className="ml-dv-bar">
        <ControlButton size="row" variant="quiet" data-testid="draft-back" onPress={act.back}><Icon name="back" />{SETS[s.set].short}</ControlButton>
        {top}
      </div>
      <header className="ml-dv-head">
        <span className="ml-acct">{ACCOUNTS[m.account].name}</span>
        <h2>{m.subject}</h2>
        <p className="ml-msg-from"><b>{m.from}</b> <span className="ml-addr">{m.address}</span> · {m.at}</p>
      </header>
      <p className="ml-core"><Icon name="spark" /><span><b>Ydin:</b> {m.core}</span></p>
      <details className="ml-orig"><summary>Alkuperäinen viesti</summary><div className="ml-body">{m.body}</div></details>
      {!d ? (
        <section className="ml-draft-none" data-testid="draft-none">
          {s.writing === id ? <p><Icon name="pencil" /> Agentti kirjoittaa luonnosta…</p> : <p>Tähän viestiin ei ole luonnosta. Kirjoita itse tai pyydä agenttia.</p>}
          {s.writing === id ? null : <ControlButton size="row" variant="primary" data-testid="ask-draft" onPress={() => act.ask(id)}><Icon name="spark" />Pyydä luonnos</ControlButton>}
        </section>
      ) : (
        <section className="ml-draft" aria-label={`Vastausluonnos: ${m.subject}`}>
          {d.note && !d.edited ? (
            <p className="ml-note" data-testid="agent-note" ref={note} key={d.note}>
              <Icon name="agent" />
              <span><b>Agentin viimeisin muutos:</b> {d.note}{d.prev ? <> Muuttunut kohta on <mark className="ml-mark">korostettu</mark> tekstissä{removed > 0 ? `; ${removed} kappale poistui` : ''}.</> : null}</span>
            </p>
          ) : null}
          <div className="ml-draft-head">
            <h3><Icon name="reply" />Vastaus {m.to}</h3>
            <span className="ml-draft-state">{d.edited ? 'Muokattu käsin' : 'Agentin luonnos'}</span>
          </div>
          <p className="ml-draft-to">Vastaanottaja <span className="ml-addr">{m.address}</span> · lähettäjä <span className="ml-addr">{ACCOUNTS[m.account].address}</span></p>
          <MarkedEditor m={m} />
          <p className="ml-meta">Kirjoita suoraan tekstiin tai pyydä muutosta keskustelussa. Agentti muokkaa tätä tekstiä, joten omat muutoksesi säilyvät.</p>
          <SendBlock m={m} />
        </section>
      )}
    </div>
  );
}

export function Toast() {
  const {s, act} = useMail();
  useEffect(() => { if (!s.toast) return; const t = setTimeout(act.dismiss, 6000); return () => clearTimeout(t); }, [s.toast, act]);
  if (!s.toast) return null;
  return (
    <p className="ml-toast" role="status" data-testid="toast" key={s.toast.n}>
      <span>{s.toast.text}</span>
      {s.toast.undo ? <ControlButton size="inline" variant="quiet" data-testid="toast-undo" onPress={act.undo}>Peru</ControlButton> : null}
      <ControlButton size="inline" variant="quiet" aria-label="Sulje ilmoitus" onPress={act.dismiss}><Icon name="cross" /></ControlButton>
    </p>
  );
}

/** Scrolls an element to the bottom whenever dep changes. */
export function useFollow(dep: unknown) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; }, [dep]);
  return ref;
}
