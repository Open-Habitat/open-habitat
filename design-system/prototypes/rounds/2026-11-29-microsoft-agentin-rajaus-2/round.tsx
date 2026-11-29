import React, {type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Dialog as AriaDialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Checkbox} from '../../../../web/src/components/Primitives';
import {AccountCard, GrantLimits, ProviderMark} from '../../../../web/src/components/Integrations';
import {PermissionLine} from '../../../../web/src/components/PermissionQuestion';
import type {Account} from '../../../../web/src/app/integrations';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import './round.css';

// A person restricts their own agent per Microsoft connection, round 2 (the
// first prototype round of this issue; round 1 was the research). One axis:
// where the person's choice lives relative to production's Microsoft card.
//   Kortissa: a section inside the card, Microsoft's grant beside the
//     agent's allowed use, group by group.
//   Ikkunassa: the card keeps one summary line and a button; the same table
//     opens in production's modal.
//   Palveluriveillä: each of the card's existing service rows carries its own
//     operations as checkboxes; what Microsoft does not grant is disabled there.
// The honest note and the conversation example are the same in all three,
// placed where the choice is. Production's AccountCard, GrantLimits,
// PermissionLine, Checkbox and modal are used unchanged. Every name, address
// and organisation is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const NAMES = ['Kortissa', 'Ikkunassa', 'Palveluriveillä'];
const LINES = [
  'Kortissa: valinnat ovat Microsoft-kortin sisällä taulukkona, Microsoftin myöntämä vieressä.',
  'Ikkunassa: kortissa on yksi yhteenvetorivi ja painike; sama taulukko avautuu ikkunaan.',
  'Palveluriveillä: jokaisella kortin palvelurivillä on omat toimintonsa valintoina; myöntämätön on harmaana.',
];

// ---------- Groups and Microsoft's grant ----------
type Level = 'full' | 'nosend' | 'drafts' | 'read';
type GroupId = 'mailRead' | 'mailChange' | 'mailSend' | 'calRead' | 'calChange' | 'conRead' | 'conChange'
  | 'filesRead' | 'filesWrite' | 'filesShare' | 'teamsRead' | 'teamsSend';
type Svc = 'mail' | 'calendar' | 'contacts' | 'files' | 'teams';
type Group = {id: GroupId; svc: Svc; op: string; detail: string; granted: Level[]; asks?: boolean};
const ALL: Level[] = ['full', 'nosend', 'drafts', 'read'];
const GROUPS: Group[] = [
  {id: 'mailRead', svc: 'mail', op: 'Lukeminen ja haku', detail: 'Viestit, kansiot ja liitteet', granted: ALL},
  {id: 'mailChange', svc: 'mail', op: 'Muutokset ja luonnokset', detail: 'Luonnokset, siirrot, liput, poistot', granted: ['full', 'nosend', 'drafts']},
  {id: 'mailSend', svc: 'mail', op: 'Lähettäminen', detail: 'Lähetys, vastaus, välitys', granted: ['full'], asks: true},
  {id: 'calRead', svc: 'calendar', op: 'Lukeminen', detail: 'Tapahtumat ja vapaat ajat', granted: ALL},
  {id: 'calChange', svc: 'calendar', op: 'Muutokset', detail: 'Osallistujien tapahtuma lähettää kutsut', granted: ['full', 'nosend']},
  {id: 'conRead', svc: 'contacts', op: 'Lukeminen', detail: 'Yhteystiedot', granted: ALL},
  {id: 'conChange', svc: 'contacts', op: 'Muutokset', detail: 'Lisäys, muokkaus, poisto', granted: ['full', 'nosend']},
  {id: 'filesRead', svc: 'files', op: 'Lukeminen ja haku', detail: 'OneDrive ja SharePoint', granted: ALL},
  {id: 'filesWrite', svc: 'files', op: 'Tallentaminen', detail: 'Tallennus, kansiot, siirto, poisto', granted: ['full', 'nosend']},
  {id: 'filesShare', svc: 'files', op: 'Jakaminen', detail: 'Jakolinkit ja käyttöoikeudet', granted: ['full', 'nosend'], asks: true},
  {id: 'teamsRead', svc: 'teams', op: 'Lukeminen ja haku', detail: 'Keskustelut ja kanavat', granted: ALL},
  {id: 'teamsSend', svc: 'teams', op: 'Lähettäminen', detail: 'Viestit keskusteluihin ja kanaville', granted: ['full'], asks: true},
];
const SVC: Record<Svc, {name: string; icon: IconName}> = {
  mail: {name: 'Sähköposti', icon: 'mail'}, calendar: {name: 'Kalenteri', icon: 'calendar'}, contacts: {name: 'Yhteystiedot', icon: 'contacts'},
  files: {name: 'Tiedostot', icon: 'folder'}, teams: {name: 'Teams', icon: 'message'},
};
const SVCS: Svc[] = ['mail', 'calendar', 'contacts', 'files', 'teams'];
const LEVEL_NAME: Record<Level, string> = {full: 'Täysi', nosend: 'Kaikki paitsi viestien lähetys', drafts: 'Luonnokset, muu vain luku', read: 'Vain luku'};
// The person's starting choice: calendar and contact changes and file sharing
// turned off; sending is not granted at the default level anyway.
const OFF0: GroupId[] = ['calChange', 'conChange', 'filesShare'];
const granted = (g: Group, l: Level) => g.granted.includes(l);

const SCOPES: Record<Level, string[]> = {
  full: ['Mail.ReadWrite', 'Mail.Send', 'Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Chat.ReadWrite', 'ChannelMessage.Send', 'User.Read', 'offline_access'],
  nosend: ['Mail.ReadWrite', 'Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Chat.Read', 'ChannelMessage.Read.All', 'User.Read', 'offline_access'],
  drafts: ['Mail.ReadWrite', 'Calendars.Read', 'Contacts.Read', 'Files.Read.All', 'Sites.Read.All', 'Chat.Read', 'ChannelMessage.Read.All', 'User.Read', 'offline_access'],
  read: ['Mail.Read', 'Calendars.Read', 'Contacts.Read', 'Files.Read.All', 'Sites.Read.All', 'Chat.Read', 'ChannelMessage.Read.All', 'User.Read', 'offline_access'],
};
const ADDRESS = 'henna.virta@konsultit.example';
const checked = '2026-11-29T08:10:00Z';
function account(l: Level): Account {
  const rw = l === 'full' || l === 'nosend';
  const acc = l === 'read' ? 'read' : l === 'drafts' ? 'drafts' : 'full';
  return {provider: 'microsoft', address: ADDRESS, checked_at: checked, level: l,
    grant: {granted: SCOPES[l], not_granted: []},
    services: [
      {id: 'onedrive', state: 'ok', access: rw ? 'full' : 'read'},
      {id: 'mail', state: 'ok', access: acc},
      {id: 'calendar', state: 'ok', access: rw ? 'full' : 'read'},
      {id: 'contacts', state: 'ok', access: rw ? 'full' : 'read'},
      {id: 'teams', state: 'ok', access: l === 'full' ? 'full' : 'read'},
    ]} as unknown as Account;
}

// ---------- Texts ----------
const TX = {
  section: 'Agentin käyttö',
  sectionLead: 'Valitse, mitä agenttisi saa tehdä tällä yhteydellä. Valinta voi vain kaventaa Microsoftin myöntämää.',
  colGrant: 'Microsoft myöntää',
  colAgent: 'Agentti saa',
  yes: 'Myönnetty',
  no: 'Ei myönnetty',
  notGrantedReason: (l: Level) => `Microsoft ei myönnä tasolla ${LEVEL_NAME[l]}.`,
  asks: 'Kysyy luvan joka kerta',
  summary: (on: number, all: number) => `Agentti saa ${on}/${all} Microsoftin myöntämästä.`,
  offList: (names: string[]) => (names.length ? `Estetty: ${names.join(', ')}.` : 'Kaikki myönnetty on sallittu.'),
  open: 'Agentin käyttö',
  close: 'Sulje',
  done: 'Valmis',
  honestLead: 'Rajaus koskee agentin Microsoft-työkaluja, ei kaikkea.',
  honest: [
    'Kirjautumistiedot ovat kotihakemistossasi, ja agentti ajaa sinun käyttäjänäsi. Agentti, joka lukee ne komentotulkilla, voi kutsua Microsoftia suoraan rajauksen ohi.',
    'Jo noudetut tiedostot ja keskusteluihin tulleet tiedot jäävät, vaikka estät palvelun.',
    'Microsoftin myöntämä on ainoa raja, jota Microsoft itse valvoo. Vaihda tasoa, jos tarvitset sen.',
  ],
  convo: 'Näin estetty kutsu näkyy keskustelussa',
  user: 'Jaa Budjetti 2027.xlsx Annalle, niin hän voi kommentoida.',
  blockedTitle: 'Estetty asetuksistasi',
  blockedAction: 'Tiedoston jakaminen · Budjetti 2027.xlsx',
  blockedWhy: 'Agentin käyttö ei salli jakamista yhteydellä henna.virta@konsultit.example. Lupakysymyksellä tätä ei voi ohittaa.',
  agentBlocked: 'En voi jakaa tiedostoa: olet estänyt agentilta jakamisen tällä Microsoft-yhteydellä. Voit jakaa sen itse OneDrivessa tai sallia jakamisen asetuksista. Lähetänkö sillä välin Annalle sähköpostiluonnoksen, jossa on linkki kansioon?',
  notGrantedTitle: 'Microsoft ei myönnä',
  notGrantedWhy: 'Yhteyden taso ei sisällä jakamista. Agentti ei voi jakaa ennen kuin taso vaihdetaan.',
  agentNotGranted: 'En voi jakaa tiedostoa: tämän Microsoft-yhteyden taso ei salli jakamista. Voit jakaa sen itse OneDrivessa.',
  allowedNote: 'Jakaminen on nyt sallittu, joten agentti kysyy luvan ennen jakoa:',
  askAction: 'Jaa Budjetti 2027.xlsx: anna.lahti@konsultit.example voi muokata',
  toSettings: 'Agentin käyttö',
  policyHint: 'Muuta valintoja yllä, niin esimerkki seuraa.',
  serviceOff: 'Agentilta estetty',
  level: 'Microsoftin taso',
  theme: 'Teema',
  reset: 'Alkuun',
  title: 'Agentin Microsoft-käytön rajaus · kierros 2',
  kicker: 'Asetukset › Integraatiot',
  pageTitle: 'Integraatiot',
  notInRound: 'Ei tällä kierroksella',
};

// ---------- Shared state ----------
type Policy = Set<GroupId>;
const allowed = (g: Group, l: Level, off: Policy) => granted(g, l) && !off.has(g.id);

function useSlot(host: RefObject<HTMLElement | null>, selector: string, where: 'append' | 'prepend' | 'after' | 'before', dep: unknown = 0, all = false) {
  const [els, setEls] = useState<HTMLElement[]>([]);
  useLayoutEffect(() => {
    const nodes: HTMLElement[] = [];
    let tries = 0, timer = 0;
    const place = () => {
      const targets = [...(host.current?.querySelectorAll(selector) ?? [])] as HTMLElement[];
      if (!targets.length) { if (tries++ < 30) timer = window.setTimeout(place, 16); return; }
      for (const t of all ? targets : targets.slice(0, 1)) {
        const n = document.createElement('div');
        n.className = 'rq-slot';
        if (where === 'append') t.append(n); else if (where === 'prepend') t.prepend(n); else if (where === 'after') t.after(n); else t.before(n);
        nodes.push(n);
      }
      setEls(nodes);
    };
    place();
    return () => { clearTimeout(timer); nodes.forEach((n) => n.remove()); setEls([]); };
  }, [selector, where, dep]);
  return els;
}

function Honest({compact = false}: {compact?: boolean}) {
  return (
    <div className={`ig-warn rq-honest${compact ? ' rq-compact' : ''}`} role="note" data-testid="rq-honest">
      <Icon name="shield" />
      <div>
        <strong>{TX.honestLead}</strong>
        <ul>{TX.honest.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
    </div>
  );
}

function GrantCell({g, l}: {g: Group; l: Level}) {
  const yes = granted(g, l);
  return (
    <span className={`rq-grant${yes ? ' yes' : ' no'}`} data-testid={`rq-grant-${g.id}`} data-granted={yes}>
      <Icon name={yes ? 'check' : 'cross'} />{yes ? TX.yes : TX.no}
    </span>
  );
}

function AgentCheck({g, l, off, onToggle, label}: {g: Group; l: Level; off: Policy; onToggle: (id: GroupId, on: boolean) => void; label?: string}) {
  const yes = granted(g, l);
  return (
    <span className="rq-check" data-testid={`rq-allow-${g.id}`} data-allowed={allowed(g, l, off)}>
      <Checkbox label={label ?? (yes ? (off.has(g.id) ? 'Estetty' : 'Sallittu') : 'Ei käytössä')}
        checked={allowed(g, l, off)} onChange={(on) => onToggle(g.id, on)}
        hint={yes && g.asks && !off.has(g.id) ? TX.asks : undefined}
        availability={yes ? {state: 'enabled'} : {state: 'disabled', reason: TX.notGrantedReason(l)}} />
    </span>
  );
}

/** The table shared by Kortissa and Ikkunassa: one row per group, under its service. */
function PolicyTable({l, off, onToggle}: {l: Level; off: Policy; onToggle: (id: GroupId, on: boolean) => void}) {
  return (
    <div className="rq-table" role="table" aria-label={TX.section} data-testid="rq-table">
      <div className="rq-thead" role="row">
        <span role="columnheader">Toiminto</span>
        <span role="columnheader">{TX.colGrant}</span>
        <span role="columnheader">{TX.colAgent}</span>
      </div>
      {SVCS.map((s) => (
        <div className="rq-tgroup" role="rowgroup" key={s} data-testid={`rq-svc-${s}`}>
          <div className="rq-tsvc" role="row"><span role="rowheader"><Icon name={SVC[s].icon} />{SVC[s].name}</span></div>
          {GROUPS.filter((g) => g.svc === s).map((g) => (
            <div className="rq-trow" role="row" key={g.id} data-off={!allowed(g, l, off) || undefined}>
              <span role="cell" className="rq-op"><span className="rq-opname">{g.op}</span><span className="ig-meta">{g.detail}</span></span>
              <span role="cell"><GrantCell g={g} l={l} /></span>
              <span role="cell"><AgentCheck g={g} l={l} off={off} onToggle={onToggle} /></span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const counts = (l: Level, off: Policy) => {
  const g = GROUPS.filter((x) => granted(x, l));
  return {on: g.filter((x) => !off.has(x.id)).length, all: g.length,
    offNames: g.filter((x) => off.has(x.id)).map((x) => `${SVC[x.svc].name.toLowerCase()}: ${x.op.toLowerCase()}`)};
};

// ---------- Directions ----------
function CardHost({l, children}: {l: Level; children: (wrap: RefObject<HTMLDivElement | null>) => ReactNode}) {
  const wrap = useRef<HTMLDivElement>(null);
  return (
    <div ref={wrap} className="rq-cardwrap" data-testid="rq-card">
      <AccountCard account={account(l)} organisation="Esimerkki Konsultit Oy" checking={false} onCheck={() => toastSink(TX.notInRound)}
        onChangeLevel={() => toastSink('Tason vaihto avaa tuotannon tasoikkunan; vaihda tasoa tällä kierroksella yläpalkista.')} onRemove={() => toastSink(TX.notInRound)} />
      {children(wrap)}
    </div>
  );
}

function InCard({l, off, onToggle}: DirProps) {
  return (
    <CardHost l={l}>{(wrap) => <InCardSlot wrap={wrap} l={l} off={off} onToggle={onToggle} />}</CardHost>
  );
}
function InCardSlot({wrap, l, off, onToggle}: DirProps & {wrap: RefObject<HTMLDivElement | null>}) {
  // Before production's grant list: the person's choice reads next to what the services say.
  const [slot] = useSlot(wrap, 'article > .ig-grant', 'before', l);
  if (!slot) return null;
  return createPortal(
    <section className="rq-policy" id="rq-policy" data-testid="rq-policy" aria-labelledby="rq-policy-h">
      <h3 id="rq-policy-h" className="rq-h3"><Icon name="agent" />{TX.section}</h3>
      <p className="ig-meta">{TX.sectionLead}</p>
      <PolicyTable l={l} off={off} onToggle={onToggle} />
      <Honest compact />
    </section>, slot);
}

function InDialog({l, off, onToggle}: DirProps) {
  const [open, setOpen] = useState(params.get('open') === '1');
  return (
    <CardHost l={l}>{(wrap) => <InDialogSlot wrap={wrap} l={l} off={off} onToggle={onToggle} open={open} setOpen={setOpen} />}</CardHost>
  );
}
function InDialogSlot({wrap, l, off, onToggle, open, setOpen}: DirProps & {wrap: RefObject<HTMLDivElement | null>; open: boolean; setOpen: (o: boolean) => void}) {
  const [slot] = useSlot(wrap, 'article > .ig-grant', 'before', l);
  const c = counts(l, off);
  return (
    <>
      {slot && createPortal(
        <div className="rq-sumrow" data-testid="rq-policy" id="rq-policy">
          <span className="ig-ic sm"><Icon name="agent" /></span>
          <div>
            <span className="ig-rn">{TX.section}</span>
            <span className="ig-meta" data-testid="rq-summary">{TX.summary(c.on, c.all)} {TX.offList(c.offNames)}</span>
            <span className="ig-meta rq-sumnote">Rajaus ei estä agenttia, joka lukee kirjautumistiedot kotihakemistostasi.</span>
          </div>
          <Button data-testid="rq-open" size="row" variant="secondary" onPress={() => setOpen(true)}>
            {TX.open}<span className="rq-count">{c.on}/{c.all}</span>
          </Button>
        </div>, slot)}
      {open && (
        <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => !o && setOpen(false)}>
          <Modal className="ah-modal ig-dlg rq-modal">
            <AriaDialog data-testid="rq-dialog" className="ah-dialog rq-dialog" aria-label={TX.section}>
              <div className="ig-dh">
                <ProviderMark provider="microsoft" small />
                <Heading slot="title">{TX.section}</Heading>
                <Button size="row" variant="quiet" presentation="icon" aria-label={TX.close} onPress={() => setOpen(false)}><Icon name="cross" /></Button>
              </div>
              <div className="ig-flow">
                <p className="ig-meta">{ADDRESS} · {LEVEL_NAME[l]}. {TX.sectionLead}</p>
                <PolicyTable l={l} off={off} onToggle={onToggle} />
                <Honest compact />
                <div className="ig-row"><Button data-testid="rq-done" size="page" variant="primary" onPress={() => setOpen(false)}>{TX.done}</Button></div>
              </div>
            </AriaDialog>
          </Modal>
        </ModalOverlay>
      )}
    </>
  );
}

// Production's service rows; its file row covers OneDrive and SharePoint.
const ROW_SVC: Record<string, Svc> = {onedrive: 'files', mail: 'mail', calendar: 'calendar', contacts: 'contacts', teams: 'teams'};
function InRows({l, off, onToggle}: DirProps) {
  return (
    <CardHost l={l}>{(wrap) => <InRowsSlots wrap={wrap} l={l} off={off} onToggle={onToggle} />}</CardHost>
  );
}
function InRowsSlots({wrap, l, off, onToggle}: DirProps & {wrap: RefObject<HTMLDivElement | null>}) {
  const rows = useSlot(wrap, 'article > .ig-svc > div:nth-child(2)', 'append', l, true);
  const [tail] = useSlot(wrap, 'article > .ig-grant', 'before', l);
  return (
    <>
      {rows.map((n) => {
        const id = (n.closest('.ig-svc') as HTMLElement | null)?.dataset.testid?.replace('integration-service-', '') ?? '';
        const s = ROW_SVC[id];
        if (!s) return null;
        const groups = GROUPS.filter((g) => g.svc === s);
        const anyOn = groups.some((g) => allowed(g, l, off));
        return createPortal(
          <div className="rq-rowpolicy" data-testid={`rq-row-${id}`} data-svc={s} role="group" aria-label={`${TX.colAgent}: ${SVC[s].name}`}>
            <span className="rq-rowlabel">{TX.colAgent}{!anyOn ? ` · ${TX.serviceOff}` : ''}</span>
            {groups.map((g) => <AgentCheck key={g.id} g={g} l={l} off={off} onToggle={onToggle} label={g.op} />)}
          </div>, n);
      })}
      {tail && createPortal(<div className="rq-rowsnote" id="rq-policy" data-testid="rq-policy"><Honest compact /></div>, tail)}
    </>
  );
}

// ---------- The conversation example ----------
function Conversation({l, off}: {l: Level; off: Policy}) {
  const share = GROUPS.find((g) => g.id === 'filesShare')!;
  const state = !granted(share, l) ? 'notgranted' : off.has('filesShare') ? 'blocked' : 'asks';
  const go = () => document.getElementById('rq-policy')?.scrollIntoView({block: 'center'});
  return (
    <section className="rq-convo" data-testid="rq-convo" data-state={state} aria-labelledby="rq-convo-h">
      <h2 id="rq-convo-h" className="rq-h2">{TX.convo}</h2>
      <p className="ig-meta">{TX.policyHint}</p>
      <div className="rq-thread">
        <p className="rq-user">{TX.user}</p>
        {state === 'asks' ? (
          <>
            <p className="ig-meta">{TX.allowedNote}</p>
            <PermissionLine action={TX.askAction} />
          </>
        ) : (
          <>
            <div className="rq-blocked" data-testid="rq-blocked" role="status">
              <Icon name="slash" className="rq-blocked-icon" />
              <div>
                <strong>{state === 'blocked' ? TX.blockedTitle : TX.notGrantedTitle}</strong>
                <span> · {TX.blockedAction}</span>
                <span className="ig-meta rq-blocked-why">{state === 'blocked' ? TX.blockedWhy : TX.notGrantedWhy}</span>
                <code className="rq-blocked-call">ms-files · create-sharing-link</code>
              </div>
              {state === 'blocked' ? <Button data-testid="rq-to-settings" size="row" variant="quiet" onPress={go}>{TX.toSettings}</Button> : null}
            </div>
            <p className="rq-agent">{state === 'blocked' ? TX.agentBlocked : TX.agentNotGranted}</p>
          </>
        )}
      </div>
    </section>
  );
}

// ---------- Page and chrome ----------
type DirProps = {l: Level; off: Policy; onToggle: (id: GroupId, on: boolean) => void};
const DIRS = [InCard, InDialog, InRows];
let toastSink: (m: string) => void = () => {};
const current = {level: (['full', 'nosend', 'drafts', 'read'].includes(params.get('level') ?? '') ? params.get('level') : 'nosend') as Level, off: new Set<GroupId>(OFF0)};

function App({direction}: {direction: number}) {
  const [l, setL] = useState<Level>(current.level);
  const [off, setOff] = useState<Policy>(new Set(current.off));
  const [gen, setGen] = useState(0);
  const [message, setMessage] = useState('');
  const [theme, setTheme] = useState(initialTheme(['light', 'dark']));
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useEffect(() => { current.level = l; current.off = off; }, [l, off]);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = 'fi'; }, [theme]);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(id); }, [message]);
  const onToggle = (id: GroupId, on: boolean) => setOff((o) => { const n = new Set(o); if (on) n.delete(id); else n.add(id); return n; });
  const Dir = DIRS[direction];
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{TX.title}</strong>
        <label>{TX.level} <select data-testid="rq-level" value={l} onChange={(e) => setL(e.target.value as Level)}>
          {(['full', 'nosend', 'drafts', 'read'] as Level[]).map((x) => <option key={x} value={x}>{LEVEL_NAME[x]}</option>)}
        </select></label>
        <label>{TX.theme} <select data-testid="rq-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <button type="button" data-testid="rq-reset" onClick={() => { setL('nosend'); setOff(new Set(OFF0)); setGen((g) => g + 1); }}>{TX.reset}</button>
        <ol className="rq-lines" data-testid="direction-lines">
          {LINES.map((t, i) => <li key={t} data-current={i === direction || undefined} data-testid={i === direction ? 'direction-line' : undefined}>{t}</li>)}
        </ol>
      </header>
      <div className="rq-stage">
        <div className="rq-page" data-testid="rq-page" key={gen}>
          <p className="rq-kicker">{TX.kicker}</p>
          <h1 className="rq-h">{TX.pageTitle}</h1>
          <GrantLimits />
          <section className="ig-provider" aria-label="Microsoft 365">
            <Dir l={l} off={off} onToggle={onToggle} />
          </section>
          <Conversation l={l} off={off} />
        </div>
      </div>
      {message ? <p className="rq-toast" role="status" data-testid="rq-toast">{message}</p> : null}
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => root.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === 0) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
