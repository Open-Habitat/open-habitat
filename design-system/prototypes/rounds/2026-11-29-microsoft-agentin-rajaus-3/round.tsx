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

// A person restricts their own agent per Microsoft connection, round 3.
// Round 2 chose Ikkunassa: the card keeps one summary row and the choice opens
// in production's modal. Round 3 keeps that and varies one axis, how the
// dialog lays out the twelve operation groups so the view stops being a heavy
// table:
//   Palveluittain: five collapsed service rows, each with a one-line summary;
//     a row opens to its own groups.
//   Lyhyesti: what the agent may do as a few sentences, what the person has
//     blocked with a quick Salli, Microsoft's refusals apart; the full
//     checklist only on demand.
//   Nipuittain: three bundles (read, change, send and share), each one
//     choice with its services as chips; a chip narrows a single service.
// The same accepted policy shows in all three: per connection, Microsoft's
// grant apart from the person's choice, a new group arrives blocked (opt-in),
// guarded operations ask in a conversation and are blocked in background work.
// Token isolation is not shown: it is a future, unplanned capability. The
// dialog is open on the default view so each direction's difference is
// visible without a click. Every name, address and organisation is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const NAMES = ['Palveluittain', 'Lyhyesti', 'Nipuittain'];
const LINES = [
  'Palveluittain: viisi suljettua palveluriviä, kullakin yhden rivin yhteenveto; rivi avautuu omiin valintoihinsa.',
  'Lyhyesti: muutama lause siitä, mitä agentti saa; estetyt omana listanaan Salli-painikkein; kaikki valinnat vain pyydettäessä.',
  'Nipuittain: kolme nippua (luku, muutokset, lähetys ja jako), kukin yksi valinta; palvelut nippujen sisällä merkkeinä.',
];

// ---------- Groups, bundles and Microsoft's grant ----------
type Level = 'full' | 'nosend' | 'drafts' | 'read';
type GroupId = 'mailRead' | 'mailChange' | 'mailSend' | 'calRead' | 'calChange' | 'conRead' | 'conChange'
  | 'filesRead' | 'filesWrite' | 'filesShare' | 'teamsRead' | 'teamsSend';
type Svc = 'mail' | 'calendar' | 'contacts' | 'files' | 'teams';
type BundleId = 'read' | 'change' | 'send';
type Group = {id: GroupId; svc: Svc; bundle: BundleId; op: string; short: string; detail: string; granted: Level[]; guarded?: boolean; isNew?: boolean};
const ALL: Level[] = ['full', 'nosend', 'drafts', 'read'];
// guarded: the group's main operation is send, delete or share. It asks in a
// browser conversation and fails closed in background work.
const GROUPS: Group[] = [
  {id: 'mailRead', svc: 'mail', bundle: 'read', op: 'Lukeminen ja haku', short: 'lukea', detail: 'Viestit, kansiot ja liitteet', granted: ALL},
  {id: 'mailChange', svc: 'mail', bundle: 'change', op: 'Luonnokset ja muutokset', short: 'tehdä luonnoksia', detail: 'Luonnokset, siirrot, liput; poisto kysyy luvan', granted: ['full', 'nosend', 'drafts']},
  {id: 'mailSend', svc: 'mail', bundle: 'send', op: 'Lähettäminen', short: 'lähettää', detail: 'Lähetys, vastaus, välitys', granted: ['full'], guarded: true},
  {id: 'calRead', svc: 'calendar', bundle: 'read', op: 'Lukeminen', short: 'lukea', detail: 'Tapahtumat ja vapaat ajat', granted: ALL},
  {id: 'calChange', svc: 'calendar', bundle: 'change', op: 'Muutokset', short: 'muuttaa', detail: 'Osallistujien tapahtuma lähettää kutsut', granted: ['full', 'nosend']},
  {id: 'conRead', svc: 'contacts', bundle: 'read', op: 'Lukeminen', short: 'lukea', detail: 'Yhteystiedot', granted: ALL},
  {id: 'conChange', svc: 'contacts', bundle: 'change', op: 'Muutokset', short: 'muuttaa', detail: 'Lisäys ja muokkaus; poisto kysyy luvan', granted: ['full', 'nosend'], isNew: true},
  {id: 'filesRead', svc: 'files', bundle: 'read', op: 'Lukeminen ja haku', short: 'lukea', detail: 'OneDrive ja SharePoint', granted: ALL},
  {id: 'filesWrite', svc: 'files', bundle: 'change', op: 'Tallentaminen', short: 'tallentaa', detail: 'Tallennus, kansiot, siirto; poisto kysyy luvan', granted: ['full', 'nosend']},
  {id: 'filesShare', svc: 'files', bundle: 'send', op: 'Jakaminen', short: 'jakaa', detail: 'Jakolinkit ja käyttöoikeudet', granted: ['full', 'nosend'], guarded: true},
  {id: 'teamsRead', svc: 'teams', bundle: 'read', op: 'Lukeminen ja haku', short: 'lukea', detail: 'Keskustelut ja kanavat', granted: ALL},
  {id: 'teamsSend', svc: 'teams', bundle: 'send', op: 'Lähettäminen', short: 'lähettää', detail: 'Viestit keskusteluihin ja kanaville', granted: ['full'], guarded: true},
];
const SVC: Record<Svc, {name: string; icon: IconName}> = {
  mail: {name: 'Sähköposti', icon: 'mail'}, calendar: {name: 'Kalenteri', icon: 'calendar'}, contacts: {name: 'Yhteystiedot', icon: 'contacts'},
  files: {name: 'Tiedostot', icon: 'folder'}, teams: {name: 'Teams', icon: 'message'},
};
const SVCS: Svc[] = ['mail', 'calendar', 'contacts', 'files', 'teams'];
const BUNDLES: {id: BundleId; name: string; verb: string; detail: string; icon: IconName}[] = [
  {id: 'read', name: 'Lukeminen ja haku', verb: 'Lukea ja hakea', detail: 'Viestit, tapahtumat, yhteystiedot, tiedostot ja keskustelut', icon: 'eye'},
  {id: 'change', name: 'Muutokset', verb: 'Muuttaa', detail: 'Luonnokset, tapahtumat, yhteystiedot ja tallennus; poisto kysyy luvan', icon: 'pencil'},
  {id: 'send', name: 'Lähettäminen ja jakaminen', verb: 'Lähettää ja jakaa', detail: 'Sähköpostit, Teams-viestit ja jakolinkit', icon: 'reply'},
];
const LEVEL_NAME: Record<Level, string> = {full: 'Täysi', nosend: 'Kaikki paitsi viestien lähetys', drafts: 'Luonnokset, muu vain luku', read: 'Vain luku'};
// The person's starting choice: calendar changes and file sharing turned off,
// contact changes off because the group is new (opt-in); sending is not
// granted at the default level anyway.
const OFF0: GroupId[] = ['calChange', 'conChange', 'filesShare'];
const granted = (g: Group, l: Level) => g.granted.includes(l);
const G = (id: GroupId) => GROUPS.find((g) => g.id === id)!;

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
  lead: 'Valitse, mitä agenttisi saa tehdä tällä yhteydellä. Valinta voi vain kaventaa Microsoftin myöntämää.',
  notGranted: 'Microsoft ei myönnä',
  notGrantedReason: (l: Level) => `Microsoft ei myönnä tasolla ${LEVEL_NAME[l]}.`,
  allowedWord: 'Sallittu',
  blockedWord: 'Estetty',
  newBadge: 'Uusi',
  newHint: 'Uusi toiminto: estetty, kunnes sallit sen.',
  guardHint: 'Kysyy luvan keskustelussa; taustatyössä estetty.',
  rules: [
    'Lähettäminen, poistaminen ja jakaminen kysyvät aina luvan keskustelussa. Taustatyössä, jossa kukaan ei ole vastaamassa, ne estetään.',
    'Uudet toiminnot tulevat estettyinä; sallit ne itse.',
  ],
  summary: (on: number, all: number) => `Agentti saa ${on}/${all} Microsoftin myöntämästä.`,
  offList: (names: string[]) => (names.length ? `Estetty: ${names.join(', ')}.` : 'Kaikki myönnetty on sallittu.'),
  open: 'Agentin käyttö',
  close: 'Sulje',
  done: 'Valmis',
  honestLead: 'Rajaus koskee agentin Microsoft-työkaluja, ei kaikkea.',
  honestMore: 'Mitä rajaus ei estä',
  honest: [
    'Kirjautumistiedot ovat kotihakemistossasi, ja agentti ajaa sinun käyttäjänäsi. Agentti, joka lukee ne komentotulkilla, voi kutsua Microsoftia suoraan rajauksen ohi.',
    'Jo noudetut tiedostot ja keskusteluihin tulleet tiedot jäävät, vaikka estät palvelun.',
    'Microsoftin myöntämä on ainoa raja, jota Microsoft itse valvoo. Vaihda tasoa, jos tarvitset sen.',
  ],
  // Lyhyesti
  mayHead: 'Agentti saa',
  offHead: 'Olet estänyt',
  noHead: 'Microsoft ei myönnä tällä tasolla',
  allow: 'Salli',
  nothing: 'Ei mitään.',
  editAll: 'Kaikki valinnat',
  hideAll: 'Piilota valinnat',
  // Nipuittain
  partial: (on: number, all: number) => `Osittain: ${on}/${all} palvelua`,
  bundleNone: 'Microsoft ei myönnä mitään tästä nipusta tällä tasolla.',
  chipsHint: 'Napauta palvelua, niin rajaat vain sen.',
  // Example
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
  policyHint: 'Sulje ikkuna ja muuta valintoja, niin esimerkki seuraa.',
  level: 'Microsoftin taso',
  theme: 'Teema',
  reset: 'Alkuun',
  title: 'Agentin Microsoft-käytön rajaus · kierros 3',
  kicker: 'Asetukset › Integraatiot',
  pageTitle: 'Integraatiot',
  notInRound: 'Ei tällä kierroksella',
};

// ---------- Shared state and pieces ----------
type Policy = Set<GroupId>;
const allowed = (g: Group, l: Level, off: Policy) => granted(g, l) && !off.has(g.id);
type DirProps = {l: Level; off: Policy; setAllowed: (ids: GroupId[], on: boolean) => void};
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const groupName = (g: Group) => `${SVC[g.svc].name}: ${lower(g.op)}`;
const joinFi = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ja ${xs[xs.length - 1]}`);

function useSlot(host: RefObject<HTMLElement | null>, selector: string, dep: unknown = 0) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    let node: HTMLElement | null = null, tries = 0, timer = 0;
    const place = () => {
      const t = host.current?.querySelector(selector) as HTMLElement | null;
      if (!t) { if (tries++ < 30) timer = window.setTimeout(place, 16); return; }
      node = document.createElement('div');
      node.className = 'rq-slot';
      t.before(node);
      setEl(node);
    };
    place();
    return () => { clearTimeout(timer); node?.remove(); setEl(null); };
  }, [selector, dep]);
  return el;
}

/** The honest note: its lead always visible, the three limits on demand. */
function Honest() {
  const [open, setOpen] = useState(false);
  return (
    <div className="ig-warn rq-honest" role="note" data-testid="rq-honest">
      <Icon name="shield" />
      <div>
        <strong>{TX.honestLead}</strong>{' '}
        <button type="button" className="rq-link" aria-expanded={open} data-testid="rq-honest-more" onClick={() => setOpen(!open)}>{TX.honestMore}</button>
        {open ? <ul>{TX.honest.map((t) => <li key={t}>{t}</li>)}</ul> : null}
      </div>
    </div>
  );
}

/** Rules every direction shows once at the foot of the dialog. */
function Rules() {
  return (
    <ul className="rq-rules" data-testid="rq-rules">
      <li><Icon name="lock" />{TX.rules[0]}</li>
      <li><span className="rq-new">{TX.newBadge}</span>{TX.rules[1]}</li>
    </ul>
  );
}

const NotGranted = ({g, l}: {g: Group; l: Level}) => (
  <span className="rq-ng" data-testid={`rq-grant-${g.id}`} data-granted={granted(g, l)} title={TX.notGrantedReason(l)}>
    <Icon name="lock" />{TX.notGranted}
  </span>
);

/** One group as production's Checkbox, or Microsoft's refusal in its place. */
function GroupCheck({g, l, off, setAllowed, label}: DirProps & {g: Group; label?: string}) {
  const yes = granted(g, l);
  const hint = !yes ? undefined : g.isNew && off.has(g.id) ? TX.newHint : g.guarded && !off.has(g.id) ? TX.guardHint : g.detail;
  return (
    <div className="rq-gc" data-testid={`rq-allow-${g.id}`} data-allowed={allowed(g, l, off)} data-granted={yes}>
      <Checkbox label={label ?? g.op} checked={allowed(g, l, off)} onChange={(on) => setAllowed([g.id], on)} hint={hint}
        availability={yes ? {state: 'enabled'} : {state: 'disabled', reason: TX.notGrantedReason(l)}} />
      {g.isNew ? <span className="rq-new">{TX.newBadge}</span> : null}
      {yes ? <span hidden data-testid={`rq-grant-${g.id}`} data-granted="true" /> : <NotGranted g={g} l={l} />}
    </div>
  );
}

const counts = (l: Level, off: Policy) => {
  const g = GROUPS.filter((x) => granted(x, l));
  return {on: g.filter((x) => !off.has(x.id)).length, all: g.length,
    offNames: g.filter((x) => off.has(x.id)).map((x) => lower(groupName(x)))};
};

// ---------- Direction 1: Palveluittain ----------
function svcSummary(s: Svc, l: Level, off: Policy) {
  const gs = GROUPS.filter((g) => g.svc === s);
  const may = gs.filter((g) => allowed(g, l, off)).map((g) => g.short);
  const blocked = gs.filter((g) => granted(g, l) && off.has(g.id)).map((g) => g.short);
  const no = gs.filter((g) => !granted(g, l)).map((g) => g.short);
  return {may, blocked, no};
}
function ByService(p: DirProps) {
  const [open, setOpen] = useState<Svc | null>(params.get('svc') as Svc | null);
  return (
    <div className="rq-svclist" data-testid="rq-layout" data-layout="services">
      {SVCS.map((s) => {
        const sm = svcSummary(s, p.l, p.off);
        const isOpen = open === s;
        const hasNew = GROUPS.some((g) => g.svc === s && g.isNew && granted(g, p.l) && p.off.has(g.id));
        return (
          <div className="rq-svc" key={s} data-testid={`rq-svc-${s}`} data-open={isOpen || undefined}>
            <button type="button" className="rq-svchead" aria-expanded={isOpen} data-testid={`rq-svc-toggle-${s}`} onClick={() => setOpen(isOpen ? null : s)}>
              <span className="ig-ic sm"><Icon name={SVC[s].icon} /></span>
              <span className="rq-svcname">{SVC[s].name}{hasNew ? <span className="rq-new">{TX.newBadge}</span> : null}</span>
              <span className="rq-svcsum" data-testid={`rq-svcsum-${s}`}>
                {sm.may.length ? <span className="rq-may">Saa {joinFi(sm.may)}</span> : <span className="rq-may none">Ei mitään</span>}
                {sm.blocked.length ? <span className="rq-off"> · estetty: {joinFi(sm.blocked)}</span> : null}
                {sm.no.length ? <span className="rq-nosum"> · <Icon name="lock" />{joinFi(sm.no)}</span> : null}
              </span>
              <Icon name={isOpen ? 'up' : 'down'} className="rq-chev" />
            </button>
            {isOpen ? (
              <div className="rq-svcbody">
                {GROUPS.filter((g) => g.svc === s).map((g) => <GroupCheck key={g.id} g={g} {...p} />)}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Direction 2: Lyhyesti ----------
function Brief(p: DirProps) {
  const [all, setAll] = useState(params.get('all') === '1');
  const {l, off} = p;
  const sentences = BUNDLES.map((b) => ({b, svcs: GROUPS.filter((g) => g.bundle === b.id && allowed(g, l, off)).map((g) => SVC[g.svc].name)}))
    .filter((x) => x.svcs.length);
  const blocked = GROUPS.filter((g) => granted(g, l) && off.has(g.id));
  const refused = GROUPS.filter((g) => !granted(g, l));
  return (
    <div className="rq-brief" data-testid="rq-layout" data-layout="brief">
      <section className="rq-bsec" data-testid="rq-may">
        <h3 className="rq-bh"><Icon name="check" className="ok" />{TX.mayHead}</h3>
        {sentences.length ? (
          <ul className="rq-blist">{sentences.map(({b, svcs}) => (
            <li key={b.id}><strong>{b.verb}:</strong> {joinFi(svcs.map((n) => (n === 'Teams' ? n : n.toLowerCase())))}{b.id !== 'read' ? <span className="ig-meta"> · kysyy luvan ennen lähetystä, poistoa ja jakoa</span> : null}</li>
          ))}</ul>
        ) : <p className="ig-meta">{TX.nothing}</p>}
      </section>
      <section className="rq-bsec" data-testid="rq-blocked-list">
        <h3 className="rq-bh"><Icon name="slash" className="off" />{TX.offHead}</h3>
        {blocked.length ? (
          <ul className="rq-blist rq-btoggle">{blocked.map((g) => (
            <li key={g.id} data-testid={`rq-off-${g.id}`}>
              <span>{groupName(g)}{g.isNew ? <span className="rq-new">{TX.newBadge}</span> : null}</span>
              <Button data-testid={`rq-unblock-${g.id}`} size="row" variant="secondary" onPress={() => p.setAllowed([g.id], true)}>{TX.allow}</Button>
            </li>
          ))}</ul>
        ) : <p className="ig-meta">{TX.nothing}</p>}
      </section>
      {refused.length ? (
        <section className="rq-bsec rq-refused" data-testid="rq-refused">
          <h3 className="rq-bh"><Icon name="lock" />{TX.noHead}</h3>
          <p className="ig-meta">{refused.map((g) => <span key={g.id} className="rq-refitem" data-testid={`rq-grant-${g.id}`} data-granted="false">{groupName(g)}</span>)}</p>
        </section>
      ) : null}
      <button type="button" className="rq-link rq-alltoggle" aria-expanded={all} data-testid="rq-all" onClick={() => setAll(!all)}>
        <Icon name={all ? 'up' : 'down'} />{all ? TX.hideAll : TX.editAll}
      </button>
      {all ? (
        <div className="rq-allgrid" data-testid="rq-all-list">
          {SVCS.map((s) => (
            <div key={s} className="rq-allsvc">
              <span className="rq-allname"><Icon name={SVC[s].icon} />{SVC[s].name}</span>
              {GROUPS.filter((g) => g.svc === s).map((g) => <GroupCheck key={g.id} g={g} {...p} />)}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ---------- Direction 3: Nipuittain ----------
function Bundles(p: DirProps) {
  const {l, off, setAllowed} = p;
  return (
    <div className="rq-bundles" data-testid="rq-layout" data-layout="bundles">
      {BUNDLES.map((b) => {
        const gs = GROUPS.filter((g) => g.bundle === b.id);
        const grantedGs = gs.filter((g) => granted(g, l));
        const on = grantedGs.filter((g) => !off.has(g.id));
        const state = !grantedGs.length ? 'none' : on.length === grantedGs.length ? 'all' : on.length ? 'some' : 'off';
        return (
          <div className="rq-bundle" key={b.id} data-testid={`rq-bundle-${b.id}`} data-state={state}>
            <div className="rq-bhead">
              <span className="ig-ic sm"><Icon name={b.icon} /></span>
              <div className="rq-btext">
                <span className="rq-bname">{b.name}</span>
                <span className="ig-meta">{b.detail}{b.id === 'send' ? ` · ${TX.guardHint}` : ''}</span>
              </div>
              {state === 'none' ? (
                <span className="rq-ng" data-testid={`rq-bundle-ng-${b.id}`}><Icon name="lock" />{TX.notGranted}</span>
              ) : (
                <span className="rq-bcheck" data-testid={`rq-bundle-check-${b.id}`}>
                  <Checkbox label={state === 'all' ? TX.allowedWord : state === 'off' ? TX.blockedWord : TX.partial(on.length, grantedGs.length)}
                    checked={state === 'all'} onChange={() => setAllowed(grantedGs.map((g) => g.id), state !== 'all')} />
                </span>
              )}
            </div>
            <div className="rq-chips" role="group" aria-label={`${b.name}: palvelut`}>
              {gs.map((g) => {
                const yes = granted(g, l), a = allowed(g, l, off);
                return (
                  <button key={g.id} type="button" className="rq-chip" data-testid={`rq-allow-${g.id}`} data-allowed={a} data-granted={yes}
                    aria-pressed={a} disabled={!yes} aria-disabled={!yes || undefined}
                    title={!yes ? TX.notGrantedReason(l) : g.isNew && !a ? TX.newHint : g.detail}
                    onClick={() => setAllowed([g.id], !a)}>
                    <Icon name={!yes ? 'lock' : a ? 'check' : 'slash'} />
                    {SVC[g.svc].name}
                    {g.isNew ? <span className="rq-new">{TX.newBadge}</span> : null}
                    <span hidden data-testid={`rq-grant-${g.id}`} data-granted={yes} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="ig-meta rq-chipshint"><span className="rq-legend"><Icon name="check" />sallittu</span><span className="rq-legend"><Icon name="slash" />estetty</span><span className="rq-legend"><Icon name="lock" />Microsoft ei myönnä</span> {TX.chipsHint}</p>
    </div>
  );
}

// ---------- The card and the dialog (Ikkunassa, the same in every direction) ----------
const LAYOUTS = [ByService, Brief, Bundles];
function CardAndDialog({direction, ...p}: DirProps & {direction: number}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(params.get('open') !== '0');
  const slot = useSlot(wrap, 'article > .ig-grant', p.l);
  const c = counts(p.l, p.off);
  const Layout = LAYOUTS[direction];
  return (
    <div ref={wrap} className="rq-cardwrap" data-testid="rq-card">
      <AccountCard account={account(p.l)} organisation="Esimerkki Konsultit Oy" checking={false} onCheck={() => toastSink(TX.notInRound)}
        onChangeLevel={() => toastSink('Tason vaihto avaa tuotannon tasoikkunan; vaihda tasoa tällä kierroksella yläpalkista.')} onRemove={() => toastSink(TX.notInRound)} />
      {slot && createPortal(
        <div className="rq-sumrow" data-testid="rq-policy" id="rq-policy">
          <span className="ig-ic sm"><Icon name="agent" /></span>
          <div>
            <span className="ig-rn">{TX.section}</span>
            <span className="ig-meta" data-testid="rq-summary">{TX.summary(c.on, c.all)} {TX.offList(c.offNames)}</span>
            <span className="ig-meta rq-sumnote">Rajaus ei estä agenttia, joka lukee kirjautumistiedot kotihakemistostasi.</span>
          </div>
          <Button data-testid="rq-open" size="row" variant="secondary" onPress={() => setOpen(true)}>
            {TX.open}{' '}<span className="rq-count">{c.on}/{c.all}</span>
          </Button>
        </div>, slot)}
      {open && (
        <ModalOverlay className="ah-overlay rq-overlay" isOpen isDismissable onOpenChange={(o) => !o && setOpen(false)}>
          <Modal className="ah-modal ig-dlg rq-modal">
            <AriaDialog data-testid="rq-dialog" className="ah-dialog rq-dialog" aria-label={TX.section}>
              <div className="ig-dh">
                <ProviderMark provider="microsoft" small />
                <Heading slot="title">{TX.section}</Heading>
                <Button size="row" variant="quiet" presentation="icon" aria-label={TX.close} onPress={() => setOpen(false)}><Icon name="cross" /></Button>
              </div>
              <div className="ig-flow">
                <p className="ig-meta rq-dlead"><span className="rq-acct">{ADDRESS} · {LEVEL_NAME[p.l]}</span> {TX.lead}</p>
                <Layout {...p} />
                <Rules />
                <Honest />
                <div className="ig-row rq-dfoot"><Button data-testid="rq-done" size="page" variant="primary" onPress={() => setOpen(false)}>{TX.done}</Button></div>
              </div>
            </AriaDialog>
          </Modal>
        </ModalOverlay>
      )}
    </div>
  );
}

// ---------- The conversation example ----------
function Conversation({l, off}: {l: Level; off: Policy}) {
  const share = G('filesShare');
  const state = !granted(share, l) ? 'notgranted' : off.has('filesShare') ? 'blocked' : 'asks';
  const go = () => document.querySelector<HTMLElement>('[data-testid=rq-open]')?.click();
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
let toastSink: (m: string) => void = () => {};
const current = {level: (ALL.includes(params.get('level') as Level) ? params.get('level') : 'nosend') as Level, off: new Set<GroupId>(OFF0)};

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
  const setAllowed = (ids: GroupId[], on: boolean) => setOff((o) => { const n = new Set(o); for (const id of ids) { if (on) n.delete(id); else n.add(id); } return n; });
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{TX.title}</strong>
        <label>{TX.level} <select data-testid="rq-level" value={l} onChange={(e) => setL(e.target.value as Level)}>
          {ALL.map((x) => <option key={x} value={x}>{LEVEL_NAME[x]}</option>)}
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
            <CardAndDialog direction={direction} l={l} off={off} setAllowed={setAllowed} />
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
