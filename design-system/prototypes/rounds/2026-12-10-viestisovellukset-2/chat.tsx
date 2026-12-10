// The chat model shared by every direction, on the email workflow's frame: one
// state, the person's acts, the agent's scripted pass over the morning's
// unread chats (Kohdistus presentation with Kooste's result groups, the email
// round's recommended answer), and the panel's two views: the adaptive list
// (a row is a chat, not a message) and the draft view for one chat.
// Directions differ only in what "handled" means in the app (`Dir`):
//   0 Luettu     viewing in Habitat marks the chat read (receipt goes);
//                the agent's noise act marks read.
//   1 Vastattu   viewing is silent; a chat is handled when answered or
//                when you press Ei vastausta (then the receipt goes); the
//                agent's noise act moves chats to Tiedoksi in the panel only.
//   2 Arkistoitu viewing is silent; handled = archived in the app, as email;
//                the agent's noise act archives (no receipt).
import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {APP, type AppId, ASK_GROUP, ASK_PASS, byId, type Chat, CHATS, GROUP_SUMMARY, type Line, NOT_KNOWN, PHONE_REPLY, type Plan, rewrite} from './text';

export type Dir = 0 | 1 | 2;
export type View = {k: 'list'} | {k: 'draft'; id: string};
/** Where a chat is: still to handle, or how it left the list. fyi: Vastattu's panel-only Tiedoksi. */
export type Place = 'open' | 'read' | 'answered' | 'archived' | 'fyi';
export type Item = {id: string; k: 'me' | 'agent' | 'seen' | 'phone'; text: string};
export type Draft = {text: string; edited: boolean; prev?: string; note?: string};
export type Mark = {k: 'draft' | 'yours'; why?: string};
export type Batch = {noise: string[]; drafted: string[]; left: string[]; sent: string[]; restored?: number};
type Act = Plan | 'transcribe' | 'describe';
export type S = {
  dir: Dir;
  open: boolean;
  view: View;
  place: Record<string, Place>;
  /** When the owner's read receipt went to the sender, if it did. */
  receipt: Record<string, string>;
  marks: Record<string, Mark>;
  drafts: Record<string, Draft>;
  leaving: Record<string, true>;
  focus?: {id: string; act: Act; pending?: boolean};
  run?: {done: number; total: number};
  batch?: Batch;
  offer?: {id: string; text: string};
  userAway: boolean;
  expanded?: string;
  writing?: string;
  confirm?: string;
  phoneReplied?: boolean;
  phase: 'idle' | 'running' | 'done';
  items: Item[];
  seq: number;
  toast?: {text: string; n: number; undo?: Pick<S, 'place' | 'leaving'>};
};

export {byId};
const firstName = (c: Chat) => c.name.split(' ')[0];
const label = (c: Chat) => `${c.name} (${APP[c.app].name})`;
const CLOCK = ['8.06', '8.07', '8.08', '8.10', '8.11', '8.12', '8.13'];

/** Per direction: the list's name, the noise act, and the act that ends a chat without a reply. */
export const D = [
  {
    title: 'Lukematta · WhatsApp ja Signal', short: 'Lukematta',
    by: 'Puhelimen lukematta-tila. Chat poistuu, kun se luetaan täällä tai puhelimessa; avaaminen täällä lähettää lukukuittauksen.',
    noise: 'Merkitään luetuksi', noiseDone: 'merkitsi luetuksi', noiseGroup: 'Merkitty luetuksi', done: 'Merkitse luetuksi',
  },
  {
    title: 'Vastaamatta · WhatsApp ja Signal', short: 'Vastaamatta',
    by: 'Chatit, joissa on vastaamaton uusi viesti. Lukeminen täällä ei lähetä lukukuittausta; se lähtee, kun vastaat tai painat Ei vastausta.',
    noise: 'Siirretään tiedoksi', noiseDone: 'siirsi tiedoksi', noiseGroup: 'Tiedoksi', done: 'Ei vastausta',
  },
  {
    title: 'Saapuneet · WhatsApp ja Signal', short: 'Saapuneet',
    by: 'Arkistoimattomat chatit, joissa on uusia viestejä. Käsitelty chat arkistoidaan sovelluksessa kuten posti; uusi viesti tuo sen takaisin.',
    noise: 'Arkistoidaan', noiseDone: 'arkistoi', noiseGroup: 'Arkistoitu', done: 'Arkistoi vastaamatta',
  },
] as const;

const ASKED: Record<string, string> = {
  koivukuja: 'Tuon avaimen torstaina hallituksen kokoukseen.',
  noora: 'Ole hyvä, kiva kun tykkäsit!',
  talkkari: '',
  kuoro: '18.4. käy minullekin.',
};

export function fresh(dir: Dir): S {
  const place: Record<string, Place> = {};
  for (const c of CHATS) place[c.id] = 'open';
  return {
    dir, open: false, view: {k: 'list'}, place, receipt: {}, marks: {}, drafts: {}, leaving: {},
    userAway: false, phase: 'idle', seq: 1,
    items: [{id: 'i0', k: 'agent', text: 'Huomenta. WhatsAppissa ja Signalissa on 7 keskustelua, joissa on lukemattomia viestejä (22 viestiä, yksi ääniviesti ja yksi kuva).'}],
  };
}

const say = (s: S, k: Item['k'], text: string): S => ({...s, seq: s.seq + 1, items: [...s.items, {id: `i${s.seq}`, k, text}]});
const toastOf = (s: S, text: string, undo?: Pick<S, 'place' | 'leaving'>): S['toast'] => ({text, n: (s.toast?.n ?? 0) + 1, undo});
const emptyBatch = (): Batch => ({noise: [], drafted: [], left: [], sent: []});
const add = (b: Batch | undefined, key: 'noise' | 'drafted' | 'left' | 'sent', id: string): Batch => {
  const x = b ?? emptyBatch();
  return {...x, [key]: [...x[key].filter((i) => i !== id), id]};
};
const clock = (s: S) => CLOCK[Math.min(CLOCK.length - 1, Object.keys(s.receipt).length + (s.batch?.sent.length ?? 0))];

function summary(dir: Dir, b: Batch, offered = false) {
  const lines = [`Kävin läpi ${CHATS.length} keskustelua.`, ''];
  if (b.noise.length) lines.push(`- **${D[dir].noiseDone[0].toUpperCase()}${D[dir].noiseDone.slice(1)} ${b.noise.length}:** ${b.noise.map((id) => `${byId[id].name} (${byId[id].why})`).join(', ')}.`);
  if (b.drafted.length) lines.push(`- **Luonnostelin ${b.drafted.length}:** vastaukset ${b.drafted.map((id) => byId[id].to).join(', ')}. Liisan ääniviestin purin tekstiksi ja Samin kuvan kuvasin.`);
  if (b.left.length) lines.push(`- **Jätin sinulle ${b.left.length}:** ${b.left.map((id) => `${byId[id].name}, ${byId[id].why}`).join('; ')}.`);
  const receipts = dir === 0 ? ' Lukukuittauksia lähti vain niille, jotka merkitsin luetuksi.' : ' Lukukuittauksia ei lähtenyt.';
  lines.push('', `Mitään ei lähtenyt.${receipts} ${offered ? 'Mikon luonnos odottaa; tarjosin sen paneelissa, koska olit toisessa näkymässä.' : 'Avaan Mikon luonnoksen, koska urakoitsija odottaa vastausta perjantaina.'}`);
  return lines.join('\n');
}

export type Acts = ReturnType<typeof makeActs>;

function makeActs(dir: Dir, set: (f: (s: S) => S) => void, later: (ms: number, f: () => void) => void, clear: () => void) {
  const leave = (s: S, id: string): S => ({...s, leaving: {...s.leaving, [id]: true}, expanded: s.expanded === id ? undefined : s.expanded});
  const finish = (id: string, to: Place) => later(240, () => set((s) => {
    if (!s.leaving[id]) return s;
    const leaving = {...s.leaving};
    delete leaving[id];
    return {...s, leaving, place: {...s.place, [id]: to}};
  }));
  /** The app-side effect of the direction's noise act. */
  const noiseTo: Place = dir === 0 ? 'read' : dir === 1 ? 'fyi' : 'archived';
  const doneTo: Place = dir === 2 ? 'archived' : 'read';
  const draftNow = (s: S, id: string): S => ({...s, drafts: s.drafts[id] ? s.drafts : {...s.drafts, [id]: {text: byId[id].draft!, edited: false}}, marks: {...s.marks, [id]: {k: 'draft'}}, batch: add(s.batch, 'drafted', id)});
  const leaveNow = (s: S, id: string, why?: string): S => ({...s, marks: {...s.marks, [id]: {k: 'yours', why: why ?? byId[id].why}}, batch: add(s.batch, 'left', id)});
  /** Luettu: looking at a chat in Habitat is reading it, so the receipt goes. */
  const look = (s: S, id: string): S => (dir === 0 && !s.receipt[id] && s.place[id] === 'open' ? {...s, receipt: {...s.receipt, [id]: clock(s)}} : s);

  const elsewhere = (s: S) => s.userAway && s.view.k !== 'list';
  const agentShows = (id: string) => set((s) => {
    if (elsewhere(s)) return {...s, offer: {id, text: `Agentti haluaa näyttää luonnoksen ${byId[id].to}.`}};
    return {...look(s, id), open: true, view: {k: 'draft', id}, userAway: false, offer: undefined};
  });

  let ran = false;
  function pass() {
    if (ran) return set((s) => ({...say(say(s, 'me', ASK_PASS), 'agent', 'Kävin viestit jo läpi. Jäljellä ovat listan keskustelut.'), open: true, view: {k: 'list'}}));
    ran = true;
    set((s) => say({...say(s, 'me', ASK_PASS), phase: 'running', open: true, view: {k: 'list'}, userAway: false, run: {done: 0, total: CHATS.length}, batch: emptyBatch()}, 'agent',
      `Avaan keskustelut paneeliin ja käyn ne läpi: ${dir === 0 ? 'tiedotteet ja ryhmät, joissa sinulta ei kysytä, merkitsen luetuksi' : dir === 1 ? 'tiedotteet ja ryhmät, joissa sinulta ei kysytä, siirrän tiedoksi' : 'tiedotteet ja ryhmät, joissa sinulta ei kysytä, arkistoin'}, vastaukset luonnostelen, loput jätän sinulle. Mitään ei lähde.`));
    let t = 700;
    CHATS.forEach((c, i) => {
      const extra: Act | undefined = c.unread.some((l) => l.voice) ? 'transcribe' : c.unread.some((l) => l.image) ? 'describe' : undefined;
      if (extra) {
        later(t, () => set((s) => ({...s, run: {done: i, total: CHATS.length}, focus: {id: c.id, act: extra}})));
        t += 650;
      }
      later(t, () => set((s) => ({...s, run: {done: i, total: CHATS.length}, focus: {id: c.id, act: c.plan, pending: c.plan === 'noise'}})));
      const hold = c.plan === 'noise' ? 1000 : c.plan === 'draft' ? 550 : 350;
      later(t + hold, () => {
        set((s) => {
          if (c.plan === 'noise') {
            const commit = s.focus?.id === c.id && !!s.focus.pending;
            const x = {...s, focus: undefined, run: {done: i + 1, total: CHATS.length}};
            if (!commit) return x;
            const receipt = dir === 0 ? {...x.receipt, [c.id]: '8.05'} : x.receipt;
            return leave({...x, receipt, batch: add(s.batch, 'noise', c.id)}, c.id);
          }
          const x = c.plan === 'draft' ? draftNow(s, c.id) : leaveNow(s, c.id);
          return {...x, focus: undefined, run: {done: i + 1, total: CHATS.length}};
        });
        if (c.plan === 'noise') finish(c.id, noiseTo);
      });
      t += hold + 140;
    });
    later(t + 200, () => set((s) => say({...s, run: undefined, focus: undefined, phase: 'done'}, 'agent', summary(dir, s.batch ?? emptyBatch(), elsewhere(s)))));
    later(t + 900, () => agentShows('mikko'));
  }

  return {
    say: (text: string) => {
      if (/läpi/i.test(text)) return pass();
      if (/taloyhti|ryhm/i.test(text)) return set((s) => say(say(s, 'me', text), 'agent', GROUP_SUMMARY));
      set((s) => {
        const said = say(s, 'me', text);
        const id = s.view.k === 'draft' ? s.view.id : undefined;
        const d = id ? s.drafts[id] : undefined;
        if (!id || !d) return say(said, 'agent', id ? 'Tähän keskusteluun ei ole vielä luonnosta. Pyydä luonnos, niin kirjoitan sen.' : NOT_KNOWN);
        const r = rewrite(d.text, text);
        if (!r) return say(said, 'agent', NOT_KNOWN);
        return say({...said, drafts: {...said.drafts, [id]: {text: r.text, edited: d.edited, prev: d.text, note: r.said}}}, 'agent', r.said);
      });
    },
    showPanel: (open: boolean) => set((s) => ({...s, open})),
    expand: (id: string) => set((s) => {
      if (s.expanded === id) return {...s, expanded: undefined};
      const x = look(s, id);
      return say({...x, expanded: id}, 'seen', `Katsoit keskustelua ${label(byId[id])}${x.receipt[id] && !s.receipt[id] ? `. ${firstName(byId[id])} näkee lukukuittauksen.` : ''}`);
    }),
    openDraft: (id: string) => set((s) => {
      const x = look(s, id);
      return say({...x, open: true, view: {k: 'draft', id}, userAway: true, offer: s.offer?.id === id ? undefined : s.offer, confirm: undefined}, 'seen', `Avasit luonnosnäkymän: ${label(byId[id])}`);
    }),
    acceptOffer: () => set((s) => (s.offer ? say({...look(s, s.offer.id), view: {k: 'draft', id: s.offer.id}, userAway: false, offer: undefined, confirm: undefined}, 'seen', `Avasit agentin tarjoaman luonnoksen: ${label(byId[s.offer.id])}`) : s)),
    dismissOffer: () => set((s) => ({...s, offer: undefined})),
    back: () => set((s) => say({...s, view: {k: 'list'}, userAway: false, confirm: undefined}, 'seen', `Palasit listaan: ${D[s.dir].title}`)),
    /** The direction's way to end a chat without replying. */
    done: (id: string) => {
      set((s) => {
        const c = byId[id];
        const receipt = dir === 1 && !s.receipt[id] ? {...s.receipt, [id]: clock(s)} : s.receipt;
        const what = dir === 0 ? `Merkitsit luetuksi: ${label(c)}` : dir === 1 ? `Ei vastausta: ${label(c)}. Chat merkittiin luetuksi, ja ${firstName(c)} näkee lukukuittauksen.` : `Arkistoit vastaamatta: ${label(c)}. Lukukuittausta ei lähtenyt.`;
        const x = say({...s, receipt: dir === 0 && !s.receipt[id] ? {...s.receipt, [id]: clock(s)} : receipt, view: s.view.k === 'draft' && s.view.id === id ? {k: 'list'} : s.view, confirm: undefined}, 'seen', what);
        return leave({...x, toast: toastOf(s, `${D[dir].done}: ${c.name}`, dir === 2 ? {place: s.place, leaving: {}} : undefined)}, id);
      });
      finish(id, doneTo);
    },
    cancelPending: (id: string) => set((s) => {
      if (!(s.focus?.id === id && s.focus.pending)) return s;
      return leaveNow(say({...s, focus: {...s.focus, pending: false}}, 'seen', `Peruit agentin teon (${D[dir].noise.toLowerCase()}): ${label(byId[id])}. Chat jää listalle.`), id, 'peruit agentin teon');
    }),
    restore: (ids: string[]) => set((s) => {
      const place = {...s.place};
      for (const id of ids) place[id] = 'open';
      const batch = s.batch ? {...s.batch, noise: s.batch.noise.filter((i) => !ids.includes(i)), restored: (s.batch.restored ?? 0) + ids.length} : s.batch;
      const note = dir === 0 ? ' Lukukuittaus ehti jo lähteä; sitä ei voi perua, mutta chat on taas lukematon puhelimessa.' : dir === 2 ? ' Chat palautettiin arkistosta.' : '';
      return say({...s, place, batch}, 'seen', `Palautit listalle: ${ids.map((id) => byId[id].name).join(', ')}.${note}`);
    }),
    ask: (id: string) => {
      set((s) => ({...say(s, 'seen', `Pyysit luonnosta: ${label(byId[id])}`), writing: id}));
      later(800, () => set((s) => say({...s, writing: undefined, drafts: {...s.drafts, [id]: {text: ASKED[id] ?? 'Kiitos!', edited: false, note: byId[id].kind === 'ryhmä' ? `Luonnostelin vastauksen ryhmään; se näkyy kaikille ${byId[id].members} jäsenelle.` : 'Luonnostelin lyhyen vastauksen.'}}, marks: {...s.marks, [id]: {k: 'draft'}}}, 'agent', `Luonnostelin vastauksen ${byId[id].to}. Se on paneelissa.`)));
    },
    type: (id: string, text: string) => set((s) => ({...s, drafts: {...s.drafts, [id]: {...s.drafts[id], text, edited: true, prev: undefined}}})),
    edited: (id: string) => set((s) => say(s, 'seen', `Muokkasit luonnosta käsin: ${label(byId[id])}. Agentti näkee uuden tekstin.`)),
    askSend: (id: string) => set((s) => ({...s, confirm: id})),
    cancelSend: () => set((s) => ({...s, confirm: undefined})),
    send: (id: string) => {
      set((s) => {
        const c = byId[id];
        const receipt = s.receipt[id] ? s.receipt : {...s.receipt, [id]: clock(s)};
        const after = dir === 2 ? 'Chat arkistoitiin sovelluksessa' : 'Chat on nyt luettu sovelluksessa';
        const x = say({...s, receipt, view: {k: 'list'}, userAway: false, confirm: undefined, batch: s.batch ? add(s.batch, 'sent', id) : s.batch}, 'seen', `Lähetit vastauksen: ${label(c)}. ${after}, ja paneeli palasi listaan.`);
        return leave({...x, toast: toastOf(s, `Lähetetty: ${c.name} · ${APP[c.app].name} otti viestin vastaan`)}, id);
      });
      finish(id, dir === 2 ? 'archived' : 'answered');
    },
    /** The phone is the primary device: the owner answers there, Habitat follows. */
    phoneReply: () => {
      const id = PHONE_REPLY.id;
      set((s) => {
        if (s.phoneReplied) return s;
        const drafts = {...s.drafts};
        delete drafts[id];
        const marks = {...s.marks};
        if (dir === 2) marks[id] = {k: 'yours', why: `vastasit puhelimella ${PHONE_REPLY.at}; arkistoi, kun olet valmis`};
        else delete marks[id];
        const tail = dir === 2 ? 'Vastaaminen ei arkistoi chattia, joten se jää listalle.' : 'Chat poistui listalta.';
        let x: S = say({...s, phoneReplied: true, drafts, marks, receipt: {...s.receipt, [id]: PHONE_REPLY.at}}, 'phone', `Vastasit puhelimella Liisalle klo ${PHONE_REPLY.at}: ”${PHONE_REPLY.text}”. Agentin luonnos jäi lähettämättä. ${tail}`);
        if (dir !== 2 && s.place[id] === 'open') x = leave(x, id);
        return x;
      });
      if (dir !== 2) finish(id, 'answered');
    },
    undo: () => set((s) => (s.toast?.undo ? {...say({...s, ...s.toast.undo}, 'seen', 'Peruit arkistoinnin; chat palasi Saapuneisiin.'), toast: undefined} : s)),
    dismiss: () => set((s) => ({...s, toast: undefined})),
    stop: clear,
  };
}

const Ctx = createContext<{s: S; act: Acts} | null>(null);
export const useChat = () => useContext(Ctx)!;

export function ChatProvider({dir, children}: {dir: Dir; children: ReactNode}) {
  const [s, setS] = useState<S>(() => fresh(dir));
  const timers = useRef<number[]>([]);
  const acts = useRef<Acts>(null);
  if (!acts.current) {
    acts.current = makeActs(dir, (f) => setS(f), (ms, f) => { timers.current.push(window.setTimeout(f, ms)); }, () => { timers.current.forEach(clearTimeout); timers.current = []; });
  }
  useEffect(() => () => acts.current!.stop(), []);
  return <Ctx.Provider value={{s, act: acts.current}}>{children}</Ctx.Provider>;
}

export const listOf = (s: S): Chat[] => CHATS.filter((c) => s.place[c.id] === 'open' || s.leaving[c.id]);
export const leftCount = (s: S) => CHATS.filter((c) => s.place[c.id] === 'open' && !s.leaving[c.id]).length;

// ---------- Small pieces ----------

export const AppMark = ({app}: {app: AppId}) => <LetterMark mark={APP[app].mark} tone={APP[app].tone} small />;
export const AppChip = ({app}: {app: AppId}) => <span className={`mr-app mr-app-${app}`}>{APP[app].name}</span>;

/** What the agent receives from the panel, in words. */
export function Sees() {
  const {s} = useChat();
  let where: ReactNode;
  if (!s.open) where = 'paneeli kiinni';
  else if (s.view.k === 'draft') {
    const c = byId[s.view.id];
    const d = s.drafts[c.id];
    where = <>luonnosnäkymä › {c.name} ({APP[c.app].name}){d ? <> · luonnos{d.edited ? ', muokattu käsin' : ''}</> : ', ei luonnosta'}</>;
  } else {
    where = <>lista › {D[s.dir].title} ({leftCount(s)}){s.expanded ? <> · katsot: {byId[s.expanded].name}</> : null}</>;
  }
  return <p className="ml-sees" data-testid="agent-sees"><Icon name="eye" /><span><b>Agentti näkee:</b> {where}</span></p>;
}

export function SeenLine({text, phone}: {text: string; phone?: boolean}) {
  return <p className="ml-seen" data-testid={phone ? 'phone-line' : 'seen-line'}><Icon name={phone ? 'phone' : 'eye'} /><span><span className="ml-seen-tag">{phone ? 'Puhelimesta agentille' : 'Näkymästä agentille'}</span> {text}</span></p>;
}

/** What the sender sees and what the phone shows, in this direction, right now. */
export function ReceiptLine({c}: {c: Chat}) {
  const {s} = useChat();
  const r = s.receipt[c.id];
  const who = c.kind === 'ryhmä' ? 'Ryhmä' : c.kind === 'yritys' ? c.name : firstName(c);
  const sees = r ? <><b className="mr-ticks read" aria-hidden="true">✓✓</b> {who} näkee: luettu {r}</> : <><b className="mr-ticks" aria-hidden="true">✓✓</b> {who} näkee: toimitettu, ei luettu</>;
  const phone = s.place[c.id] === 'archived' ? 'arkistossa' : r ? 'luettu' : 'lukematta';
  const why = s.dir === 0 ? (r ? 'Avasit chatin täällä, joten se luettiin.' : '') : s.dir === 1 ? 'Kuittaus lähtee, kun vastaat tai painat Ei vastausta.' : 'Lukeminen täällä on hiljaista; vastaus arkistoi chatin.';
  return <p className="mr-receipt" data-testid="receipt-line">{sees} · puhelimessa {phone}{why ? <span className="mr-receipt-why"> · {why}</span> : null}</p>;
}

/** A synthetic photo stand-in: lines on a card, obviously not a real image. */
const Thumb = ({alt}: {alt: string}) => (
  <svg className="mr-thumb" viewBox="0 0 120 80" role="img" aria-label={`${alt} (simuloitu)`}>
    <rect width="120" height="80" rx="6" className="mr-thumb-bg" />
    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <rect key={i} x="14" y={8 + i * 7.4} width={50 + ((i * 29) % 40)} height="3" rx="1.5" className={i === 2 ? 'mr-thumb-x' : 'mr-thumb-l'} />)}
  </svg>
);

function Bubble({l, app}: {l: Line; app: AppId}) {
  const [played, setPlayed] = useState(false);
  return (
    <div className={`mr-bubble${l.mine ? ' mine' : ''}`}>
      {!l.mine ? <span className="mr-who">{l.who}</span> : null}
      {l.text ? <span>{l.text}</span> : null}
      {l.voice ? (
        <span className="mr-voice">
          <button type="button" className="mr-play" aria-label={`Toista ääniviesti ${l.voice.len} (simuloitu)`} onClick={() => setPlayed(!played)}><Icon name={played ? 'stop' : 'run'} /></button>
          <span className="mr-wave" aria-hidden="true" /><span className="mr-len">{l.voice.len}</span>
          <span className="mr-transcript"><b>Purettu tekstiksi:</b> {l.voice.transcript} <span className="mr-fine">Agentin purku; tarkista kuuntelemalla.</span></span>
        </span>
      ) : null}
      {l.image ? (
        <span className="mr-image"><Thumb alt={l.image.alt} /><span className="mr-transcript"><b>Agentin kuvaus:</b> {l.image.described}</span></span>
      ) : null}
      <time>{l.at}{l.mine ? ` · ${APP[app].name}` : ''}</time>
    </div>
  );
}

/** The newest lines of a chat: a burst of short messages reads as one exchange. */
export function Tail({c, limit}: {c: Chat; limit?: number}) {
  const {s} = useChat();
  const lines = limit ? c.unread.slice(-limit) : c.unread;
  return (
    <div className="mr-tail" data-testid="chat-tail">
      {!limit && c.before?.length ? <div className="mr-before">{c.before.map((l, i) => <Bubble key={i} l={l} app={c.app} />)}</div> : null}
      {limit && c.unread.length > limit ? <p className="mr-more">{c.kind === 'ryhmä' ? `${c.core.split(':')[0]}, näytetään viimeiset ${limit}` : `${c.unread.length - limit} aiempaa`}</p> : null}
      {lines.map((l, i) => <Bubble key={i} l={l} app={c.app} />)}
      {s.phoneReplied && c.id === PHONE_REPLY.id ? <Bubble l={{who: 'Aino', at: `${PHONE_REPLY.at} puhelimella`, text: PHONE_REPLY.text, mine: true}} app={c.app} /> : null}
    </div>
  );
}

// ---------- The list view ----------

function rowLine(c: Chat) {
  const n = c.kind === 'ryhmä' ? Number(c.core.split(' ')[0]) || c.unread.length : c.unread.length;
  const last = c.unread[c.unread.length - 1];
  const glimpse = last.voice ? <><Icon name="mic" /> Ääniviesti {last.voice.len} · purettu</> : last.image ? <><Icon name="image" /> Kuva · {c.unread.length > 1 ? c.unread[c.unread.length - 2].text : ''}</> : <>{c.kind === 'ryhmä' ? `${last.who}: ` : ''}{last.text}</>;
  return {n, glimpse};
}

export function Row({c, live}: {c: Chat; live?: (c: Chat) => ReactNode}) {
  const {s, act} = useChat();
  const mark = s.marks[c.id];
  const open = s.expanded === c.id;
  const leaving = !!s.leaving[c.id];
  const focus = s.focus?.id === c.id;
  const {n, glimpse} = rowLine(c);
  const read = s.receipt[c.id];
  return (
    <li className={`ml-row${open ? ' expanded' : ''}${leaving ? ' leaving' : ''}${focus ? ' focus' : ''}`} data-testid={`row-${c.id}`} aria-busy={focus || undefined}>
      <button type="button" className="ml-row-open" data-testid={`open-${c.id}`} onClick={() => act.expand(c.id)} aria-expanded={open}>
        <span className="ml-row-top"><AppMark app={c.app} /><b>{c.name}</b>{c.kind !== 'yksityinen' ? <span className="ml-acct">{c.kind === 'ryhmä' ? `ryhmä · ${c.members}` : 'yritys'}</span> : null}<time>{c.at}</time></span>
        <span className="mr-row-glimpse"><span className="mr-unread" aria-label={`${n} uutta`}>{n}</span><span className="mr-glimpse">{glimpse}</span></span>
        <span className="ml-row-core">{c.core}</span>
        <span className="ml-row-marks">
          {read && s.dir === 0 ? <span className="ml-state" data-testid={`read-${c.id}`}>Luettu {read} · kuittaus lähti</span> : null}
          {mark?.k === 'draft' && s.drafts[c.id] ? <span className="ml-badge" data-testid={`mark-${c.id}`}><Icon name="pencil" />Luonnos valmis</span> : null}
          {mark?.k === 'yours' ? <span className="ml-badge ml-badge-yours" data-testid={`mark-${c.id}`}><Icon name="user" />Sinulle: {mark.why}</span> : null}
        </span>
      </button>
      {live ? live(c) : null}
      {open ? (
        <div className="ml-row-read" data-testid="row-read">
          <Tail c={c} limit={3} />
          <span className="ml-msg-acts" role="group" aria-label="Keskustelun toiminnot">
            <ControlButton size="row" variant={s.drafts[c.id] ? 'primary' : undefined} data-testid={`reply-${c.id}`} onPress={() => act.openDraft(c.id)}>
              <Icon name="reply" />{s.drafts[c.id] ? 'Avaa luonnos' : 'Vastaa'}
            </ControlButton>
            <ControlButton size="row" data-testid={`done-${c.id}`} onPress={() => act.done(c.id)}><Icon name={s.dir === 2 ? 'archive' : 'check'} />{D[s.dir].done}</ControlButton>
          </span>
        </div>
      ) : null}
    </li>
  );
}

export function ListHead({extra}: {extra?: ReactNode}) {
  const {s} = useChat();
  return (
    <header className="ml-list-head" data-testid="list-head">
      <div className="ml-list-title">
        <h2>{D[s.dir].title}</h2>
        <span className="ml-count" data-testid="list-count">{leftCount(s)} / {CHATS.length}</span>
      </div>
      <p className="ml-meta"><Icon name="agent" /> {D[s.dir].by}</p>
      {extra}
    </header>
  );
}

export function RowList({ids, live}: {ids?: Chat[]; live?: (c: Chat) => ReactNode}) {
  const {s} = useChat();
  const list = ids ?? listOf(s);
  if (!list.length) return <p className="ml-empty" data-testid="list-empty">Ei käsiteltäviä keskusteluja.</p>;
  return <ul className="ml-list">{list.map((c) => <Row key={c.id} c={c} live={live} />)}</ul>;
}

/** Kooste's result groups at the top of the list, the email round's recommendation. */
export function BatchSum() {
  const {s, act} = useChat();
  const b = s.batch;
  if (!b || s.run) return null;
  const noise = b.noise.filter((id) => s.place[id] !== 'open');
  return (
    <div className="ml-batch" data-testid="batch">
      <p className="ml-batch-sum" data-testid="batch-sum">
        <Icon name="agent" />
        <span>Agentti {D[s.dir].noiseDone} {noise.length} · luonnosteli {b.drafted.length} · jätti {b.left.length} sinulle{b.sent.length ? <> · lähetit {b.sent.length}</> : null}</span>
      </p>
      {noise.length ? (
        <details className="ml-group" data-testid="batch-noise" open={s.dir === 1 || undefined}>
          <summary><Icon name={s.dir === 2 ? 'archive' : s.dir === 1 ? 'info' : 'check'} /><span>{D[s.dir].noiseGroup}</span><span className="ml-count">{noise.length}</span><span className="ml-sorted">{s.dir === 1 ? 'vain tässä paneelissa; puhelimessa yhä lukematta' : s.dir === 0 ? 'lukukuittaus lähti' : 'arkistossa puhelimessakin'}</span></summary>
          <ul className="ml-mini">
            {noise.map((id) => (
              <li key={id}>
                <span><AppMark app={byId[id].app} /> <b>{byId[id].name}</b> · {byId[id].core}</span>
                <ControlButton size="inline" variant="quiet" data-testid={`restore-${id}`} onPress={() => act.restore([id])}><Icon name="restore" />Palauta</ControlButton>
              </li>
            ))}
          </ul>
          {s.dir === 1 ? <div className="ml-group-acts"><ControlButton size="row" data-testid="fyi-read" onPress={() => noise.forEach((id) => act.done(id))}><Icon name="check" />Merkitse luetuksi ({noise.length})</ControlButton></div> : null}
        </details>
      ) : null}
    </div>
  );
}

// ---------- The draft view ----------

const sentences = (t: string) => t.match(/[^.!?]+[.!?]*\s*/g) ?? [t];

/** The draft with the agent's latest change marked (per sentence) behind an always-editable field. */
function MarkedEditor({c}: {c: Chat}) {
  const {act, s} = useChat();
  const d = s.drafts[c.id];
  const start = useRef('');
  const before = d.prev ? sentences(d.prev).map((x) => x.trim()) : [];
  return (
    <div className="ml-editor mr-editor">
      <div className="ml-editor-back" aria-hidden="true">
        {sentences(d.text).map((p, i) => <span key={i}>{d.prev && !before.includes(p.trim()) ? <mark className="ml-mark">{p}</mark> : p}</span>)}
        {'\n '}
      </div>
      <textarea className="ml-editor-text" data-testid="draft-editor" aria-label={`Vastaus ${c.to}`} value={d.text} spellCheck={false}
        onFocus={() => (start.current = d.text)} onBlur={() => { if (d.text !== start.current) act.edited(c.id); }}
        onChange={(e) => act.type(c.id, e.target.value)} />
    </div>
  );
}

function SendBlock({c}: {c: Chat}) {
  const {s, act} = useChat();
  if (s.confirm !== c.id) {
    return (
      <div className="ml-draft-acts">
        <ControlButton size="row" variant="primary" data-testid="draft-send" onPress={() => act.askSend(c.id)}><Icon name="arrowUp" />Lähetä…</ControlButton>
        <ControlButton size="row" variant="quiet" data-testid="draft-done" onPress={() => act.done(c.id)}><Icon name={s.dir === 2 ? 'archive' : 'check'} />{D[s.dir].done}</ControlButton>
      </div>
    );
  }
  const after = s.dir === 2 ? 'Chat arkistoidaan sovelluksessa, ja paneeli palaa listaan.' : 'Chat merkitään luetuksi, ja paneeli palaa listaan.';
  return (
    <div className="ml-confirm" role="group" aria-label="Vahvista lähetys" data-testid="send-confirm">
      <p>Lähetetäänkö viesti {c.kind === 'ryhmä' ? <>ryhmään <b>{c.name}</b> ({c.members} jäsentä näkee sen)</> : <><b>{c.name}</b>lle</>} {APP[c.app].name}issa nimelläsi numerosta <span className="ml-addr">{APP[c.app].phone}</span>? {after}</p>
      <span className="ml-confirm-acts">
        <ControlButton size="row" variant="quiet" data-testid="send-cancel" onPress={act.cancelSend}>Peru</ControlButton>
        <ControlButton size="row" variant="primary" data-testid="send-confirm-yes" onPress={() => act.send(c.id)}><Icon name="arrowUp" />Lähetä nyt</ControlButton>
      </span>
    </div>
  );
}

export function DraftView({id, top}: {id: string; top?: ReactNode}) {
  const {s, act} = useChat();
  const c = byId[id];
  const d = s.drafts[id];
  const replied = s.phoneReplied && id === PHONE_REPLY.id;
  return (
    <div className="ml-dv" data-testid="draft-view">
      <div className="ml-dv-bar">
        <ControlButton size="row" variant="quiet" data-testid="draft-back" onPress={act.back}><Icon name="back" />{D[s.dir].short}</ControlButton>
        {top}
      </div>
      <header className="ml-dv-head">
        <span className="mr-dv-app"><AppMark app={c.app} /><AppChip app={c.app} />{c.kind === 'ryhmä' ? <span className="ml-acct">ryhmä · {c.members} jäsentä</span> : null}</span>
        <h2>{c.name}</h2>
        <ReceiptLine c={c} />
      </header>
      {c.kind === 'ryhmä' ? <p className="ml-core"><Icon name="spark" /><span><b>Tiivistelmä:</b> {c.core}</span></p> : null}
      <Tail c={c} limit={c.kind === 'ryhmä' ? 3 : undefined} />
      {replied ? (
        <p className="ml-note" data-testid="phone-replied"><Icon name="phone" /><span><b>Vastasit puhelimella klo {PHONE_REPLY.at}.</b> Agentin luonnos poistettiin, jotta samaa asiaa ei lähetetä kahdesti.{s.dir === 2 ? ' Chat on yhä arkistoimatta.' : ''}</span></p>
      ) : !d ? (
        <section className="ml-draft-none" data-testid="draft-none">
          {s.writing === id ? <p><Icon name="pencil" /> Agentti kirjoittaa luonnosta…</p> : <p>{c.kind === 'ryhmä' ? 'Ryhmään agentti ei luonnostele itse. Kirjoita puhelimella tai pyydä luonnos.' : 'Tähän keskusteluun ei ole luonnosta.'}</p>}
          {s.writing === id ? null : <ControlButton size="row" variant="primary" data-testid="ask-draft" onPress={() => act.ask(id)}><Icon name="spark" />Pyydä luonnos</ControlButton>}
        </section>
      ) : (
        <section className="ml-draft mr-draft" aria-label={`Vastausluonnos: ${c.name}`}>
          {d.note && !d.edited ? (
            <p className="ml-note" data-testid="agent-note" key={d.note}>
              <Icon name="agent" />
              <span><b>Agentin viimeisin muutos:</b> {d.note}{d.prev ? <> Muuttunut kohta on <mark className="ml-mark">korostettu</mark>.</> : null}</span>
            </p>
          ) : null}
          <div className="ml-draft-head">
            <h3><Icon name="reply" />Vastaus {c.to}</h3>
            <span className="ml-draft-state">{d.edited ? 'Muokattu käsin' : 'Agentin luonnos'} · {d.text.length} merkkiä</span>
          </div>
          <MarkedEditor c={c} />
          <p className="ml-meta">Yksi viesti. Kirjoita suoraan tekstiin tai pyydä muutosta keskustelussa; omat muutoksesi säilyvät.</p>
          <SendBlock c={c} />
        </section>
      )}
      {replied && s.dir === 2 ? <div className="ml-draft-acts"><ControlButton size="row" data-testid="draft-done" onPress={() => act.done(id)}><Icon name="archive" />Arkistoi</ControlButton></div> : null}
    </div>
  );
}

export function Toast() {
  const {s, act} = useChat();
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

export function useFollow(dep: unknown) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; }, [dep]);
  return ref;
}

export {ASK_GROUP, ASK_PASS};
