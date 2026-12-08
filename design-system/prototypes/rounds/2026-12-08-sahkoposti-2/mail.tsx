// The mail model and the pieces every direction shares: one state, one set of
// acts, the list, the message, the draft, and the honest "what the agent
// sees" line. Directions differ only in how the panel arranges them; the
// agent is always steered from the one conversation.
import {createContext, type ReactNode, useContext, useRef, useState} from 'react';
import {ControlButton, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {ACCOUNTS, type AccountId, type Kind, KINDS, MESSAGES, type Msg, NOT_KNOWN, rewrite} from './text';

export type Place = 'inbox' | 'later' | 'kept' | 'archived' | 'sent';
export type Box = 'inbox' | 'later' | 'kept';
export type Item = {id: string; k: 'me' | 'agent' | 'seen'; text: string; msg?: string; intro?: boolean};
/** prev: the text before the agent's latest rewrite, for the change marks; note: what the agent said about it. */
export type Draft = {text: string; edited: boolean; prev?: string; note?: string};
export type S = {
  account: AccountId;
  box: Box;
  selected?: string;
  place: Record<string, Place>;
  drafts: Record<string, Draft>;
  confirm?: string;
  items: Item[];
  seq: number;
  toast?: {text: string; n: number; undo?: Pick<S, 'place' | 'selected'>};
};

export const byId = Object.fromEntries(MESSAGES.map((m) => [m.id, m])) as Record<string, Msg>;
const first = (m: Msg) => m.from.split(' ')[0];

export function fresh(): S {
  const drafts: Record<string, Draft> = {};
  for (const m of MESSAGES) if (m.draft) drafts[m.id] = {text: m.draft, edited: false};
  return {
    account: 'tyo',
    box: 'inbox',
    place: Object.fromEntries(MESSAGES.map((m) => [m.id, 'inbox' as Place])),
    drafts,
    items: [
      {id: 'i0', k: 'me', text: 'Käy posti läpi ja luonnostele vastaukset ihmisille.'},
      {id: 'i1', k: 'agent', text: 'Kävin läpi molemmat tilit.\n\n- **Työ:** Tuomas Rinne pyytää tapaamista ja Leena Aho kysyy Q4-luvuista. Luonnostelin vastaukset kummallekin.\n- **Oma:** 3B:n retkipäivä pyytää vastausta perjantaihin mennessä, ja kuoron Marjut kysyy torstain harjoituksesta.\n\nUutiskirjeet ja kuitit lajittelin erikseen. Mitään ei lähde ennen kuin hyväksyt.'},
      {id: 'i2', k: 'agent', msg: 'tuomas', intro: true, text: 'Ehdotin tiistaita 15.12. klo 10–11 ja esityslistaksi kevään aikataulua.'},
      {id: 'i3', k: 'agent', msg: 'leena', intro: true, text: 'Vastasin jaetun kansion tiedoston Q4-luvut.xlsx perusteella; lokakuun luku on siellä korjattu.'},
    ],
    seq: 4,
  };
}

const say = (s: S, k: Item['k'], text: string, msg?: string): S => ({...s, seq: s.seq + 1, items: [...s.items, {id: `i${s.seq}`, k, text, msg}]});
const toastOf = (s: S, text: string, undo?: Pick<S, 'place' | 'selected'>): S['toast'] => ({text, n: (s.toast?.n ?? 0) + 1, undo});
const label = (m: Msg) => `${m.from}: ${m.subject}`;

export type Acts = ReturnType<typeof makeActs>;

function makeActs(set: (f: (s: S) => S) => void) {
  const move = (id: string, place: Place, line: string, toast: string) => set((s) => {
    const m = byId[id];
    const next = say({...s, place: {...s.place, [id]: place}, selected: s.selected === id ? undefined : s.selected, confirm: undefined}, 'seen', `${line}: ${label(m)}`, id);
    return {...next, toast: toastOf(s, toast, {place: s.place, selected: s.selected})};
  });
  return {
    account: (a: AccountId) => set((s) => (s.account === a ? s : say({...s, account: a, selected: undefined, confirm: undefined}, 'seen', `Vaihdoit tilin: ${ACCOUNTS[a].name} (${ACCOUNTS[a].address})`))),
    box: (b: Box) => set((s) => ({...s, box: b, selected: undefined, confirm: undefined})),
    select: (id: string) => set((s) => {
      if (s.selected === id) return s;
      const m = byId[id];
      const d = s.drafts[id];
      return say({...s, selected: id, account: m.account, confirm: undefined}, 'seen', `Avasit viestin ${label(m)}${d ? ' · luonnos auki' : ''}`, id);
    }),
    close: () => set((s) => ({...s, selected: undefined, confirm: undefined})),
    archive: (id: string) => move(id, 'archived', 'Arkistoit', `Arkistoitu: ${byId[id].subject}`),
    later: (id: string) => move(id, 'later', 'Siirsit Vastaa myöhemmin -pinoon', `Vastaa myöhemmin: ${byId[id].subject}`),
    keep: (id: string) => move(id, 'kept', 'Siirsit Tallessa-pinoon', `Tallessa: ${byId[id].subject}`),
    restore: (id: string) => move(id, 'inbox', 'Palautit saapuneisiin', `Palautettu saapuneisiin: ${byId[id].subject}`),
    archiveKind: (a: AccountId, k: Kind) => set((s) => {
      const ids = MESSAGES.filter((m) => m.account === a && m.kind === k && s.place[m.id] === 'inbox').map((m) => m.id);
      if (!ids.length) return s;
      const place = {...s.place};
      for (const id of ids) place[id] = 'archived';
      const next = say({...s, place}, 'seen', `Arkistoit kaikki osiosta ${KINDS[k]} (${ACCOUNTS[a].name}): ${ids.length} viestiä`);
      return {...next, toast: toastOf(s, `Arkistoitu ${ids.length} viestiä`, {place: s.place, selected: s.selected})};
    }),
    ask: (id: string) => set((s) => {
      const m = byId[id];
      if (!m.onAsk || s.drafts[id]) return s;
      return say({...s, drafts: {...s.drafts, [id]: {text: m.onAsk, edited: false}}}, 'agent', `Luonnostelin vastauksen: ${first(m)} saa lyhyen vastauksen viestin kysymyksiin.`, id);
    }),
    instruct: (id: string | undefined, text: string) => set((s) => {
      const said = say(s, 'me', text, id);
      if (/arkistoi.*uutiskir/i.test(text)) {
        const ids = MESSAGES.filter((m) => m.account === s.account && m.kind === 'uutiskirjeet' && s.place[m.id] === 'inbox').map((m) => m.id);
        const place = {...s.place};
        for (const x of ids) place[x] = 'archived';
        return {...say({...said, place}, 'agent', ids.length ? `Arkistoin ${ids.length} uutiskirjettä tililtä ${ACCOUNTS[s.account].name}.` : 'Uutiskirjeitä ei ole arkistoitavana.'), toast: toastOf(s, `Arkistoitu ${ids.length} uutiskirjettä`, {place: s.place, selected: s.selected})};
      }
      const d = id ? s.drafts[id] : undefined;
      if (!id || !d) return say(said, 'agent', id ? 'Tähän viestiin ei ole vielä luonnosta. Pyydä luonnos, niin kirjoitan sen.' : 'Avaa viesti, jonka luonnosta haluat muuttaa, niin teen muutoksen siihen.', id);
      const r = rewrite(d.text, text);
      if (!r) return say(said, 'agent', NOT_KNOWN, id);
      return say({...said, drafts: {...said.drafts, [id]: {text: r.text, edited: d.edited, prev: d.text, note: r.said}}}, 'agent', r.said, id);
    }),
    // A hand edit ends the agent's change marks: they show only its latest rewrite.
    type: (id: string, text: string) => set((s) => ({...s, drafts: {...s.drafts, [id]: {...s.drafts[id], text, edited: true, prev: undefined}}})),
    edited: (id: string) => set((s) => say(s, 'seen', `Muokkasit luonnosta käsin: ${label(byId[id])}. Agentti näkee uuden tekstin.`, id)),
    askSend: (id: string) => set((s) => ({...s, confirm: id})),
    cancelSend: () => set((s) => ({...s, confirm: undefined})),
    send: (id: string) => set((s) => {
      const m = byId[id];
      const next = say({...s, place: {...s.place, [id]: 'sent'}, selected: s.selected === id ? undefined : s.selected, confirm: undefined}, 'seen', `Lähetit vastauksen: ${label(m)}. Viesti arkistoitiin.`, id);
      return {...next, toast: toastOf(s, `Lähetetty: ${m.from} (${m.address})`)};
    }),
    undo: () => set((s) => (s.toast?.undo ? {...say({...s, ...s.toast.undo}, 'seen', 'Peruit edellisen siirron.'), toast: undefined} : s)),
    dismiss: () => set((s) => ({...s, toast: undefined})),
  };
}

const Ctx = createContext<{s: S; act: Acts} | null>(null);
export const useMail = () => useContext(Ctx)!;

export function MailProvider({children}: {children: ReactNode}) {
  const [s, setS] = useState<S>(fresh);
  const acts = useRef<Acts>(null);
  if (!acts.current) acts.current = makeActs((f) => setS(f));
  return <Ctx.Provider value={{s, act: acts.current}}>{children}</Ctx.Provider>;
}

export const inBox = (s: S, a: AccountId, box: Box) => MESSAGES.filter((m) => m.account === a && s.place[m.id] === box);
export const peopleCount = (s: S, a: AccountId) => inBox(s, a, 'inbox').filter((m) => m.kind === 'ihmiset').length;

// ---------- The honest line ----------

/** What the agent receives from the mail view, in words. */
export function Sees({compact}: {compact?: boolean}) {
  const {s} = useMail();
  const m = s.selected ? byId[s.selected] : undefined;
  const d = m ? s.drafts[m.id] : undefined;
  const where = `${ACCOUNTS[s.account].name} › ${BOXES[s.box]}`;
  return (
    <p className={`ml-sees${compact ? ' compact' : ''}`} data-testid="agent-sees">
      <Icon name="eye" />
      <span>
        <b>Agentti näkee:</b> {m ? <>{ACCOUNTS[m.account].name} › <q>{m.subject}</q> ({m.from}){d ? <> · luonnos{d.edited ? ', muokattu käsin' : ''}</> : null}</> : <>{where}, ei valittua viestiä</>}
        {compact ? null : <span className="ml-sees-note"> Teot näkyvät agentille riveinä keskustelussa ja tulevat sen tietoon seuraavan viestisi mukana.</span>}
      </span>
    </p>
  );
}

export const BOXES: Record<Box, string> = {inbox: 'Saapuneet', later: 'Vastaa myöhemmin', kept: 'Tallessa'};

export function SeenLine({text}: {text: string}) {
  return <p className="ml-seen" data-testid="seen-line"><Icon name="eye" /><span><span className="ml-seen-tag">Näkymästä agentille</span> {text}</span></p>;
}

// ---------- Switchers ----------

export function AccountSwitch() {
  const {s, act} = useMail();
  return (
    <Segmented className="ml-accounts" data-testid="account-switch" label="Tili" value={s.account} onChange={act.account} size="inline"
      options={(Object.keys(ACCOUNTS) as AccountId[]).map((a) => ({id: a, label: `${ACCOUNTS[a].name} ${peopleCount(s, a) || ''}`.trim(), title: ACCOUNTS[a].address}))} />
  );
}

export function BoxTabs() {
  const {s, act} = useMail();
  return (
    <Segmented className="ml-boxes" data-testid="box-tabs" label="Laatikko" value={s.box} onChange={act.box} size="inline"
      options={(Object.keys(BOXES) as Box[]).map((b) => {
        const n = inBox(s, s.account, b).length;
        return {id: b, label: b === 'inbox' ? BOXES[b] : `${BOXES[b]}${n ? ` ${n}` : ''}`};
      })} />
  );
}

// ---------- The list ----------

/** expand: the list's own reading pane, opened under the chosen row (direction 1). */
function Row({m, expand}: {m: Msg; expand?: (m: Msg) => ReactNode}) {
  const {s, act} = useMail();
  const place = s.place[m.id];
  const hasDraft = !!s.drafts[m.id];
  const open = s.selected === m.id;
  return (
    <li className={`ml-row${open ? ' selected' : ''}${open && expand ? ' expanded' : ''}`} data-testid={`row-${m.id}`}>
      <button type="button" className="ml-row-open" data-testid={`open-${m.id}`} onClick={() => (open && expand ? act.close() : act.select(m.id))}
        aria-current={open ? 'true' : undefined} aria-expanded={expand ? open : undefined}>
        <span className="ml-row-top"><b>{m.from}</b><time>{m.at}</time></span>
        <span className="ml-row-subject">{m.subject}</span>
        {m.kind === 'ihmiset' ? <span className="ml-row-core">{m.core}</span> : null}
        {hasDraft && place !== 'sent' ? <span className="ml-badge"><Icon name="pencil" />Luonnos valmis</span> : null}
      </button>
      <span className="ml-row-acts" role="group" aria-label={`Toiminnot: ${m.subject}`}>
        {place === 'inbox' && m.kind === 'ihmiset' ? (
          <ControlButton size="row" variant="quiet" data-testid={`later-${m.id}`} aria-label="Vastaa myöhemmin" title="Siirrä Vastaa myöhemmin -pinoon" onPress={() => act.later(m.id)}><Icon name="clock" /></ControlButton>
        ) : null}
        {place !== 'inbox' ? (
          <ControlButton size="row" variant="quiet" data-testid={`restore-${m.id}`} aria-label="Palauta saapuneisiin" title="Palauta saapuneisiin" onPress={() => act.restore(m.id)}><Icon name="restore" /></ControlButton>
        ) : null}
        <ControlButton size="row" variant="quiet" data-testid={`archive-${m.id}`} aria-label="Arkistoi" title="Arkistoi: viesti siirtyy tilin arkistoon" onPress={() => act.archive(m.id)}><Icon name="archive" /></ControlButton>
      </span>
      {open && expand ? <div className="ml-row-expand" data-testid="row-expand">{expand(m)}</div> : null}
    </li>
  );
}

export function MailList({expand}: {expand?: (m: Msg) => ReactNode} = {}) {
  const {s, act} = useMail();
  const all = inBox(s, s.account, s.box);
  if (s.box !== 'inbox') {
    return all.length ? <ul className="ml-list" data-testid="mail-list">{all.map((m) => <Row key={m.id} m={m} expand={expand} />)}</ul> : (
      <p className="ml-empty" data-testid="mail-list">{s.box === 'later' ? 'Vastaa myöhemmin -pino on tyhjä.' : 'Tallessa ei ole viestejä.'}</p>
    );
  }
  const people = all.filter((m) => m.kind === 'ihmiset');
  return (
    <div className="ml-lists" data-testid="mail-list">
      <h3 className="ml-group-h">{KINDS.ihmiset}</h3>
      {people.length ? <ul className="ml-list">{people.map((m) => <Row key={m.id} m={m} expand={expand} />)}</ul> : <p className="ml-empty">Ihmisiltä ei ole käsittelemättömiä viestejä.</p>}
      {(['uutiskirjeet', 'kuitit'] as Kind[]).map((k) => {
        const list = all.filter((m) => m.kind === k);
        return (
          <details key={k} className="ml-group" data-testid={`group-${k}`}>
            <summary>
              
              <span>{KINDS[k]}</span><span className="ml-count">{list.length}</span>
              <span className="ml-sorted">agentin lajittelema</span>
            </summary>
            {list.length ? (
              <>
                <ul className="ml-list">{list.map((m) => <Row key={m.id} m={m} expand={expand} />)}</ul>
                <div className="ml-group-acts"><ControlButton size="row" data-testid={`archive-all-${k}`} onPress={() => act.archiveKind(s.account, k)}><Icon name="archive" />Arkistoi kaikki</ControlButton></div>
              </>
            ) : <p className="ml-empty">Tyhjä.</p>}
          </details>
        );
      })}
    </div>
  );
}

// ---------- The message ----------

export function MessageActions({m}: {m: Msg}) {
  const {s, act} = useMail();
  const place = s.place[m.id];
  return (
    <span className="ml-msg-acts" role="group" aria-label="Viestin toiminnot">
      <ControlButton size="row" data-testid="msg-archive" onPress={() => act.archive(m.id)}><Icon name="archive" />Arkistoi</ControlButton>
      {place === 'inbox' ? <ControlButton size="row" data-testid="msg-later" onPress={() => act.later(m.id)}><Icon name="clock" />Vastaa myöhemmin</ControlButton> : null}
      {place === 'inbox' ? <ControlButton size="row" variant="quiet" data-testid="msg-keep" aria-label="Pidä tallessa" title="Pidä tallessa: siirrä Tallessa-pinoon" onPress={() => act.keep(m.id)}><Icon name="save" /></ControlButton> : null}
      {place !== 'inbox' ? <ControlButton size="row" variant="quiet" data-testid="msg-restore" aria-label="Palauta saapuneisiin" title="Palauta saapuneisiin" onPress={() => act.restore(m.id)}><Icon name="restore" /></ControlButton> : null}
    </span>
  );
}

export function MessageView({m, collapsed, actions = true}: {m: Msg; collapsed?: boolean; actions?: boolean}) {
  return (
    <article className="ml-msg" data-testid="message">
      <header className="ml-msg-head">
        <h2 className="ml-msg-subject">{m.subject}</h2>
        <p className="ml-msg-from"><b>{m.from}</b> <span className="ml-addr">{m.address}</span> · {m.at} · {ACCOUNTS[m.account].name}</p>
      </header>
      {collapsed ? (
        <details className="ml-orig"><summary>Alkuperäinen viesti</summary><div className="ml-body">{m.body}</div></details>
      ) : <div className="ml-body">{m.body}</div>}
      {actions ? <MessageActions m={m} /> : null}
    </article>
  );
}

// ---------- The draft ----------

/** Preview + hand edit + send behind a confirmation. */
export function DraftCard({m, chips, onInstruct}: {m: Msg; chips?: boolean; onInstruct?: (t: string) => void}) {
  const {s, act} = useMail();
  const d = s.drafts[m.id];
  const [editing, setEditing] = useState(false);
  const before = useRef('');
  if (!d) {
    return m.onAsk ? (
      <section className="ml-draft ml-draft-none" data-testid="draft">
        <p>Tähän viestiin ei ole vielä luonnosta.</p>
        <ControlButton size="row" variant="primary" data-testid="ask-draft" onPress={() => act.ask(m.id)}><Icon name="spark" />Pyydä luonnos</ControlButton>
      </section>
    ) : null;
  }
  const finish = () => { setEditing(false); if (d.text !== before.current) act.edited(m.id); };
  return (
    <section className="ml-draft" data-testid="draft" aria-label={`Vastausluonnos: ${m.subject}`}>
      <header className="ml-draft-head">
        <h3><Icon name="reply" />Vastaus {m.to}</h3>
        <span className="ml-draft-state">{d.edited ? 'Muokattu käsin' : 'Agentin luonnos'}</span>
      </header>
      <p className="ml-draft-to">Vastaanottaja <span className="ml-addr">{m.address}</span> · lähettäjä <span className="ml-addr">{ACCOUNTS[m.account].address}</span></p>
      {editing ? (
        <textarea className="ml-draft-text" data-testid="draft-editor" aria-label="Luonnoksen teksti" value={d.text} rows={Math.min(14, d.text.split('\n').length + 1)}
          onChange={(e) => act.type(m.id, e.target.value)} />
      ) : <div className="ml-draft-text ml-draft-preview" data-testid="draft-preview">{d.text}</div>}
      {chips && onInstruct ? <Chips m={m} onInstruct={onInstruct} /> : null}
      {s.confirm === m.id ? (
        <div className="ml-confirm" role="group" aria-label="Vahvista lähetys" data-testid="send-confirm">
          <p>Lähetetäänkö vastaus osoitteeseen <span className="ml-addr">{m.address}</span> tililtä {ACCOUNTS[m.account].name}? Viesti arkistoidaan lähetyksen jälkeen.</p>
          <span className="ml-confirm-acts">
            <ControlButton size="row" variant="quiet" data-testid="send-cancel" onPress={act.cancelSend}>Peru</ControlButton>
            <ControlButton size="row" variant="primary" data-testid="send-confirm-yes" onPress={() => act.send(m.id)}><Icon name="arrowUp" />Lähetä nyt</ControlButton>
          </span>
        </div>
      ) : (
        <div className="ml-draft-acts" role="group" aria-label="Luonnoksen toiminnot">
          <ControlButton size="row" data-testid="draft-edit" aria-pressed={undefined} onPress={() => (editing ? finish() : (before.current = d.text, setEditing(true)))}>
            <Icon name={editing ? 'check' : 'pencil'} />{editing ? 'Valmis' : 'Muokkaa'}
          </ControlButton>
          <ControlButton size="row" variant="primary" data-testid="draft-send" isDisabled={editing} onPress={() => act.askSend(m.id)}><Icon name="arrowUp" />Lähetä…</ControlButton>
        </div>
      )}
    </section>
  );
}

export function Chips({m, onInstruct}: {m: Msg; onInstruct: (t: string) => void}) {
  if (!m.chips?.length) return null;
  return (
    <span className="ml-chips" role="group" aria-label="Pyydä agenttia kirjoittamaan uudelleen">
      {m.chips.map((c) => (
        <ControlButton key={c} size="inline" presentation="pill" data-testid={`chip-${c.split(' ').pop()!.toLowerCase()}`} onPress={() => onInstruct(c.toLowerCase())}>{c}</ControlButton>
      ))}
    </span>
  );
}

export function Toast() {
  const {s, act} = useMail();
  if (!s.toast) return null;
  return (
    <p className="ml-toast" role="status" data-testid="toast" key={s.toast.n}>
      <span>{s.toast.text}</span>
      {s.toast.undo ? <ControlButton size="inline" variant="quiet" data-testid="toast-undo" onPress={act.undo}>Peru</ControlButton> : null}
      <ControlButton size="inline" variant="quiet" aria-label="Sulje ilmoitus" onPress={act.dismiss}><Icon name="cross" /></ControlButton>
    </p>
  );
}
