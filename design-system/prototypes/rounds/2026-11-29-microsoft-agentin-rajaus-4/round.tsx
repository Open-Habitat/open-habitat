import React, {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Dialog as AriaDialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Checkbox} from '../../../../web/src/components/Primitives';
import {Menu} from '../../../../web/src/components/Overlays';
import {AccountCard, GrantLimits, ProviderMark, accountLevel, serviceName} from '../../../../web/src/components/Integrations';
import type {Account} from '../../../../web/src/app/integrations';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import {liveText, setPersonalLanguage} from '../../../../web/src/i18n';
import {integrationsText} from '../../../../web/src/text/integrations';
import './round.css';

// A shorter Microsoft account card in Settings › Integrations, round 4.
// Round 3 chose Nipuittain for the restriction window; it stays the window's
// content. What is shortened now is production's AccountCard itself: a header
// with the level and three buttons, five service rows that each repeat
// Toimii + Tarkistettu klo (and three repeat the same skill sentence), the
// summary row Agentin käyttö and the grant list. One axis, how much of the
// card stays on screen while everything works:
//   Tilarivi: production's header kept; one status line for the whole account
//     and one agent line; the service rows behind Palvelut.
//   Merkit: services as one row of chips with their state; a chip opens that
//     service's detail under the row; the agent and the grant are chips too.
//   Otsikkorivi: the whole card is the header row; the state and the agent are
//     buttons in it, the other actions move to a … menu.
// A problem shows per service in every direction (Tila in the bar). Every name,
// address and organisation is synthetic.

setPersonalLanguage('fi');
const txt = liveText(integrationsText);
const params = new URLSearchParams(location.search);
const NAMES = ['Tilarivi', 'Merkit', 'Otsikkorivi'];
const LINES = [
  'Tilarivi: nykyinen otsikko painikkeineen; palvelut yhtenä tilarivinä ja agentin rajaus yhtenä rivinä; palvelurivit vasta Palvelut-linkistä.',
  'Merkit: palvelut yhtenä merkkirivinä, jossa kunkin tila; merkki avaa palvelun tiedot rivin alle; agentti ja oikeudet ovat merkkejä samalla rivillä.',
  'Otsikkorivi: koko kortti on otsikkorivi; tila ja agentin käyttö ovat sen painikkeita, muut toiminnot …-valikossa.',
];

// ---------- Microsoft's grant and the person's restriction (round 3) ----------
type Level = 'full' | 'nosend' | 'drafts' | 'read';
type GroupId = 'mailRead' | 'mailChange' | 'mailSend' | 'calRead' | 'calChange' | 'conRead' | 'conChange'
  | 'filesRead' | 'filesWrite' | 'filesShare' | 'teamsRead' | 'teamsSend';
type Svc = 'mail' | 'calendar' | 'contacts' | 'files' | 'teams';
type BundleId = 'read' | 'change' | 'send';
type Group = {id: GroupId; svc: Svc; bundle: BundleId; gen: string; detail: string; granted: Level[]; guarded?: boolean; isNew?: boolean};
const ALL: Level[] = ['full', 'nosend', 'drafts', 'read'];
const GROUPS: Group[] = [
  {id: 'mailRead', svc: 'mail', bundle: 'read', gen: 'postin luku', detail: 'Viestit, kansiot ja liitteet', granted: ALL},
  {id: 'mailChange', svc: 'mail', bundle: 'change', gen: 'postin luonnokset', detail: 'Luonnokset, siirrot, liput; poisto kysyy luvan', granted: ['full', 'nosend', 'drafts']},
  {id: 'mailSend', svc: 'mail', bundle: 'send', gen: 'postin lähetys', detail: 'Lähetys, vastaus, välitys', granted: ['full'], guarded: true},
  {id: 'calRead', svc: 'calendar', bundle: 'read', gen: 'kalenterin luku', detail: 'Tapahtumat ja vapaat ajat', granted: ALL},
  {id: 'calChange', svc: 'calendar', bundle: 'change', gen: 'kalenterin muutokset', detail: 'Osallistujien tapahtuma lähettää kutsut', granted: ['full', 'nosend']},
  {id: 'conRead', svc: 'contacts', bundle: 'read', gen: 'yhteystietojen luku', detail: 'Yhteystiedot', granted: ALL},
  {id: 'conChange', svc: 'contacts', bundle: 'change', gen: 'yhteystietojen muutokset', detail: 'Lisäys ja muokkaus; poisto kysyy luvan', granted: ['full', 'nosend'], isNew: true},
  {id: 'filesRead', svc: 'files', bundle: 'read', gen: 'tiedostojen luku', detail: 'OneDrive ja SharePoint', granted: ALL},
  {id: 'filesWrite', svc: 'files', bundle: 'change', gen: 'tiedostojen tallennus', detail: 'Tallennus, kansiot, siirto; poisto kysyy luvan', granted: ['full', 'nosend']},
  {id: 'filesShare', svc: 'files', bundle: 'send', gen: 'tiedostojen jakaminen', detail: 'Jakolinkit ja käyttöoikeudet', granted: ['full', 'nosend'], guarded: true},
  {id: 'teamsRead', svc: 'teams', bundle: 'read', gen: 'Teamsin luku', detail: 'Keskustelut ja kanavat', granted: ALL},
  {id: 'teamsSend', svc: 'teams', bundle: 'send', gen: 'Teams-viestien lähetys', detail: 'Viestit keskusteluihin ja kanaville', granted: ['full'], guarded: true},
];
const SVC: Record<Svc, {name: string; icon: IconName}> = {
  mail: {name: 'Sähköposti', icon: 'mail'}, calendar: {name: 'Kalenteri', icon: 'calendar'}, contacts: {name: 'Yhteystiedot', icon: 'contacts'},
  files: {name: 'Tiedostot', icon: 'folder'}, teams: {name: 'Teams', icon: 'message'},
};
const BUNDLES: {id: BundleId; name: string; detail: string; icon: IconName}[] = [
  {id: 'read', name: 'Lukeminen ja haku', detail: 'Viestit, tapahtumat, yhteystiedot, tiedostot ja keskustelut', icon: 'eye'},
  {id: 'change', name: 'Muutokset', detail: 'Luonnokset, tapahtumat, yhteystiedot ja tallennus; poisto kysyy luvan', icon: 'pencil'},
  {id: 'send', name: 'Lähettäminen ja jakaminen', detail: 'Sähköpostit, Teams-viestit ja jakolinkit', icon: 'reply'},
];
const LEVEL_NAME: Record<Level, string> = {full: 'Täysi', nosend: 'Kaikki paitsi viestien lähetys', drafts: 'Luonnokset, muu vain luku', read: 'Vain luku'};
const OFF0: GroupId[] = ['calChange', 'conChange', 'filesShare'];
const granted = (g: Group, l: Level) => g.granted.includes(l);
type Policy = Set<GroupId>;
const allowed = (g: Group, l: Level, off: Policy) => granted(g, l) && !off.has(g.id);
const joinFi = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ja ${xs[xs.length - 1]}`);
const counts = (l: Level, off: Policy) => {
  const g = GROUPS.filter((x) => granted(x, l));
  return {on: g.filter((x) => !off.has(x.id)).length, all: g.length, offNames: g.filter((x) => off.has(x.id)).map((x) => x.gen)};
};

// ---------- The account as production's API gives it ----------
type ServiceId = 'onedrive' | 'mail' | 'calendar' | 'contacts' | 'teams';
const SERVICES: ServiceId[] = ['onedrive', 'mail', 'calendar', 'contacts', 'teams'];
const SHORT: Record<ServiceId, string> = {onedrive: 'Tiedostot', mail: 'Posti', calendar: 'Kalenteri', contacts: 'Yhteystiedot', teams: 'Teams'};
const ICON: Record<ServiceId, IconName> = {onedrive: 'folder', mail: 'mail', calendar: 'calendar', contacts: 'contacts', teams: 'message'};
const SCOPES: Record<Level, string[]> = {
  full: ['Mail.ReadWrite', 'Mail.Send', 'Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Chat.ReadWrite', 'ChannelMessage.Send', 'User.Read', 'offline_access'],
  nosend: ['Mail.ReadWrite', 'Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Chat.Read', 'ChannelMessage.Read.All', 'User.Read', 'offline_access'],
  drafts: ['Mail.ReadWrite', 'Calendars.Read', 'Contacts.Read', 'Files.Read.All', 'Sites.Read.All', 'Chat.Read', 'ChannelMessage.Read.All', 'User.Read', 'offline_access'],
  read: ['Mail.Read', 'Calendars.Read', 'Contacts.Read', 'Files.Read.All', 'Sites.Read.All', 'Chat.Read', 'ChannelMessage.Read.All', 'User.Read', 'offline_access'],
};
const ADDRESS = 'henna.virta@konsultit.example';
const ORG = 'Esimerkki Konsultit Oy';
const CHECKED = '2026-11-29T08:10:00Z';
type Problem = 'none' | 'calendar';
const stateOf = (id: ServiceId, p: Problem) => (p === 'calendar' && id === 'calendar' ? 'login_expired' : 'ok');
function account(l: Level, p: Problem): Account {
  const rw = l === 'full' || l === 'nosend';
  return {provider: 'microsoft', address: ADDRESS, checked_at: CHECKED, level: l,
    grant: {granted: SCOPES[l], not_granted: []},
    services: SERVICES.map((id) => ({id, state: stateOf(id, p),
      access: id === 'mail' ? (l === 'read' ? 'read' : l === 'drafts' ? 'drafts' : 'full') : id === 'teams' ? (l === 'full' ? 'full' : 'read') : rw ? 'full' : 'read'}))} as unknown as Account;
}
// What the agent gets, shortened from production's paragraphs: the guarded
// operations and the skill are said once instead of per row.
function gets(id: ServiceId, l: Level): string {
  const rw = l === 'full' || l === 'nosend';
  switch (id) {
    case 'onedrive': return rw ? 'Hakee, noutaa ja tallentaa tiedostoja. Poisto ja jako kysyvät luvan.' : 'Hakee ja noutaa tiedostoja. Vain luku.';
    case 'mail': return l === 'full' ? 'Lukee, järjestelee ja lähettää; lähetys kysyy luvan.' : l === 'read' ? 'Vain luku.' : 'Lukee, järjestelee ja kirjoittaa luonnoksia. Ei lähetä.';
    case 'calendar': return rw ? 'Lukee ja muuttaa tapahtumia.' : 'Vain luku.';
    case 'contacts': return rw ? 'Lukee ja muuttaa yhteystietoja.' : 'Vain luku.';
    case 'teams': return l === 'full' ? 'Lukee ja lähettää; lähetys kysyy luvan.' : 'Vain luku. Ei lähetä viestejä.';
  }
}
const clock = (iso: string) => new Date(iso).toLocaleTimeString('fi-FI', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Helsinki'});
const checkedAt = () => txt.checkedAt(clock(CHECKED));

// ---------- Texts ----------
const TX = {
  allOk: (n: number) => `Kaikki ${n} palvelua toimivat`,
  restOk: (n: number) => `Muut ${n} toimivat`,
  services: 'Palvelut',
  hideServices: 'Piilota palvelut',
  skillNote: 'Posti, kalenteri ja yhteystiedot taidon personal-data kautta; tiedostot Microsoftin haulla. Jos ylläpitäjä lisäsi oikeuksia, kirjaudu uudelleen.',
  agent: 'Agentin käyttö',
  agentShort: 'Agentti',
  agentLine: (on: number, all: number) => `${on}/${all} sallittu`,
  blocked: (names: string[]) => (names.length ? `estetty ${joinFi(names)}` : 'kaikki myönnetty sallittu'),
  change: 'Muuta…',
  grants: 'Oikeudet',
  menu: 'Tilin toiminnot',
  details: 'Palvelut ja oikeudet',
  hideDetails: 'Piilota palvelut ja oikeudet',
  works: 'Toimii',
  // The window (round 3, Nipuittain)
  lead: 'Valitse, mitä agenttisi saa tehdä tällä yhteydellä. Valinta voi vain kaventaa Microsoftin myöntämää.',
  notGranted: 'Microsoft ei myönnä',
  notGrantedReason: (l: Level) => `Microsoft ei myönnä tasolla ${LEVEL_NAME[l]}.`,
  allowedWord: 'Sallittu', blockedWord: 'Estetty', newBadge: 'Uusi',
  newHint: 'Uusi toiminto: estetty, kunnes sallit sen.',
  guardHint: 'Kysyy luvan keskustelussa; taustatyössä estetty.',
  rules: ['Lähettäminen, poistaminen ja jakaminen kysyvät aina luvan keskustelussa. Taustatyössä, jossa kukaan ei ole vastaamassa, ne estetään.', 'Uudet toiminnot tulevat estettyinä; sallit ne itse.'],
  partial: (on: number, all: number) => `Osittain: ${on}/${all} palvelua`,
  chipsHint: 'Napauta palvelua, niin rajaat vain sen.',
  honestLead: 'Rajaus koskee agentin Microsoft-työkaluja, ei kaikkea.',
  honestMore: 'Mitä rajaus ei estä',
  honest: [
    'Kirjautumistiedot ovat kotihakemistossasi, ja agentti ajaa sinun käyttäjänäsi. Agentti, joka lukee ne komentotulkilla, voi kutsua Microsoftia suoraan rajauksen ohi.',
    'Jo noudetut tiedostot ja keskusteluihin tulleet tiedot jäävät, vaikka estät palvelun.',
    'Microsoftin myöntämä on ainoa raja, jota Microsoft itse valvoo. Vaihda tasoa, jos tarvitset sen.',
  ],
  close: 'Sulje', done: 'Valmis',
  // Chrome
  title: 'Microsoft-tilin kortti tiiviiksi · kierros 4',
  level: 'Taso', state: 'Tila', theme: 'Teema', reset: 'Alkuun', compare: 'Nykyinen kortti alle',
  stateOk: 'Kaikki toimii', stateBad: 'Kalenterin kirjautuminen vanhentunut',
  kicker: 'Asetukset › Integraatiot', pageTitle: 'Integraatiot',
  current: 'Nykyinen kortti vertailuksi',
  notInRound: 'Ei tällä kierroksella',
};

let toastSink: (m: string) => void = () => {};
type CardProps = {l: Level; problem: Problem; off: Policy; openAgent: () => void};

// ---------- Pieces shared by the three cards ----------
function LevelPill({l}: {l: Level}) {
  const level = accountLevel(account(l, 'none'))!;
  return (
    <span className={`ig-lv ${level.full ? 'full' : 'narrow'}`} data-testid="integration-account-level" data-level={l}>
      <Icon className="ig-lv-icon" name={level.full ? 'key' : 'lock'} />{level.text}
    </span>
  );
}
function Who({inline}: {inline?: boolean}) {
  return (
    <div>
      <span className="ig-rn">Microsoft 365</span>
      {inline ? <span className="ig-meta r4-who">{ADDRESS} · {ORG}</span> : <><span className="ig-meta">{ADDRESS}</span><span className="ig-meta ig-cardorg">{ORG}</span></>}
    </div>
  );
}
const Reauth = ({problem}: {problem: Problem}) => (problem === 'none' ? null : (
  <Button data-testid="integration-reauth" size="row" variant="primary" onPress={() => toastSink('Avaa tuotannon kirjautumisen uudelleen.')}>{txt.signInAgain}</Button>
));
const ChangeLevel = () => <Button data-testid="integration-change-level" size="row" variant="secondary" onPress={() => toastSink('Tason vaihto avaa tuotannon tasoikkunan; vaihda tasoa tällä kierroksella yläpalkista.')}>{txt.changeLevel}</Button>;
const Recheck = ({icon}: {icon?: boolean}) => (
  <Button data-testid="integration-recheck" size="row" variant="quiet" presentation={icon ? 'icon' : undefined} aria-label={icon ? txt.check : undefined} onPress={() => toastSink(TX.notInRound)}>
    <Icon name="refresh" />{icon ? null : txt.check}
  </Button>
);
const Remove = () => <Button data-testid="integration-remove-open" size="row" variant="quiet" onPress={() => toastSink(TX.notInRound)}>{txt.remove}</Button>;

function StateMark({id, problem}: {id: ServiceId; problem: Problem}) {
  const s = stateOf(id, problem);
  return s === 'ok'
    ? <span className="ig-st ok" data-testid="integration-service-state" data-state="ok"><Icon name="check" />{txt.state.ok}</span>
    : <span className="ig-st bad" data-testid="integration-service-state" data-state={s}><Icon name="warning" />{txt.state[s]}</span>;
}

/** The grant list as production's GrantList renders it. */
function Grants({l, open}: {l: Level; open?: boolean}) {
  return (
    <details className="ig-grant" data-testid="integration-grant" open={open}>
      <summary>{txt.granted(SCOPES[l].length)}</summary>
      <ul>{SCOPES[l].map((s) => <li key={s}><Icon name="check" /><code title={s}>{s}</code></li>)}</ul>
    </details>
  );
}

/** The service rows on demand: one short line each, the state only where it is not ok. */
function ServiceRows({l, problem}: {l: Level; problem: Problem}) {
  return (
    <div className="r4-rows" data-testid="r4-rows">
      {SERVICES.map((id) => (
        <div className="r4-row" key={id} data-testid={`integration-service-${id}`}>
          <Icon name={ICON[id]} className="r4-ric" />
          <span className="r4-rname">{serviceName('microsoft', id as never)}</span>
          <span className="ig-meta r4-rgets">{gets(id, l)}</span>
          {stateOf(id, problem) !== 'ok' ? <StateMark id={id} problem={problem} /> : null}
        </div>
      ))}
      <p className="ig-meta r4-skill">{TX.skillNote}</p>
      <Grants l={l} />
    </div>
  );
}

function agentSummary(l: Level, off: Policy) {
  const c = counts(l, off);
  return {c, text: `${TX.agentLine(c.on, c.all)} · ${TX.blocked(c.offNames)}`};
}

// ---------- Direction 1: Tilarivi ----------
function StatusLineCard({l, problem, off, openAgent}: CardProps) {
  const [open, setOpen] = useState(false);
  const bad = SERVICES.filter((id) => stateOf(id, problem) !== 'ok');
  const a = agentSummary(l, off);
  return (
    <article className="ig-card r4-card" data-testid="r4-card" data-direction="status">
      <div className="ig-acc">
        <ProviderMark provider="microsoft" />
        <Who />
        <LevelPill l={l} />
        <Reauth problem={problem} />
        <ChangeLevel /><Recheck /><Remove />
      </div>
      {bad.map((id) => (
        <div className="r4-line bad" key={id} data-testid={`r4-problem-${id}`}>
          <Icon name="warning" className="r4-lic" />
          <span className="r4-ltext"><strong>{serviceName('microsoft', id as never)}:</strong> {txt.state[stateOf(id, problem)]}</span>
        </div>
      ))}
      <div className="r4-line" data-testid="r4-status" data-state={bad.length ? 'problem' : 'ok'}>
        <Icon name="check" className="r4-lic ok" />
        <span className="r4-ltext">
          <strong>{bad.length ? TX.restOk(SERVICES.length - bad.length) : TX.allOk(SERVICES.length)}</strong>
          <span className="ig-meta r4-sub">{SERVICES.filter((id) => !bad.includes(id)).map((id) => SHORT[id]).join(', ')} · {checkedAt()}</span>
        </span>
        <button type="button" className="rq-link r4-more" aria-expanded={open} data-testid="r4-more" onClick={() => setOpen(!open)}>
          {open ? TX.hideServices : TX.services}<Icon name={open ? 'up' : 'down'} />
        </button>
      </div>
      <div className="r4-line" data-testid="r4-agentline">
        <Icon name="agent" className="r4-lic" />
        <span className="r4-ltext"><strong>{TX.agent}</strong><span className="ig-meta r4-sub" data-testid="r4-agent-summary">{a.text}</span></span>
        <Button data-testid="r4-agent" size="row" variant="secondary" onPress={openAgent}>{TX.change}</Button>
      </div>
      {open ? <ServiceRows l={l} problem={problem} /> : null}
    </article>
  );
}

// ---------- Direction 2: Merkit ----------
type ChipSel = ServiceId | 'grants' | null;
function ChipsCard({l, problem, off, openAgent}: CardProps) {
  const firstBad = SERVICES.find((id) => stateOf(id, problem) !== 'ok') ?? null;
  const [sel, setSel] = useState<ChipSel>(firstBad);
  useEffect(() => setSel(firstBad), [problem]);
  const a = agentSummary(l, off);
  return (
    <article className="ig-card r4-card" data-testid="r4-card" data-direction="chips">
      <div className="ig-acc">
        <ProviderMark provider="microsoft" />
        <Who />
        <LevelPill l={l} />
        <Reauth problem={problem} />
        <ChangeLevel /><Recheck icon /><Remove />
      </div>
      <div className="r4-chiprow" data-testid="r4-status" data-state={firstBad ? 'problem' : 'ok'}>
        <div className="r4-chips" role="group" aria-label={TX.services}>
          {SERVICES.map((id) => {
            const ok = stateOf(id, problem) === 'ok';
            return (
              <button key={id} type="button" className={`r4-chip${ok ? '' : ' bad'}`} aria-pressed={sel === id} data-testid={`r4-chip-${id}`}
                title={ok ? `${serviceName('microsoft', id as never)}: ${txt.state.ok}` : undefined} onClick={() => setSel(sel === id ? null : id)}>
                <Icon name={ICON[id]} />{SHORT[id]}
                <Icon name={ok ? 'check' : 'warning'} className="r4-chipst" aria-label={ok ? txt.state.ok : txt.state[stateOf(id, problem)]} />
              </button>
            );
          })}
          <span className="r4-chipsep" aria-hidden="true" />
          <button type="button" className="r4-chip agent" data-testid="r4-agent" onClick={openAgent} title={a.text}>
            <Icon name="agent" />{TX.agentShort}<span className="r4-count" data-testid="r4-agent-summary" data-summary={a.text}>{a.c.on}/{a.c.all}</span>
          </button>
          <button type="button" className="r4-chip quiet" aria-pressed={sel === 'grants'} data-testid="r4-chip-grants" onClick={() => setSel(sel === 'grants' ? null : 'grants')}>
            <Icon name="key" />{TX.grants}<span className="r4-count">{SCOPES[l].length}</span>
          </button>
          <span className="ig-meta r4-checked">{checkedAt()}</span>
        </div>
      </div>
      {sel ? (
        <div className="r4-panel" data-testid="r4-panel" data-sel={sel}>
          {sel === 'grants' ? <Grants l={l} open /> : (
            <>
              <div className="r4-phead">
                <span className="ig-ic sm"><Icon name={ICON[sel]} /></span>
                <span className="ig-rn">{serviceName('microsoft', sel as never)}</span>
                <StateMark id={sel} problem={problem} />
              </div>
              <p className="ig-meta">{gets(sel, l)} {['mail', 'calendar', 'contacts'].includes(sel) ? 'Agentit käyttävät tätä taidon personal-data kautta.' : null}</p>
              {stateOf(sel, problem) !== 'ok' ? <p className="ig-meta">Kirjaudu uudelleen, niin agentti pääsee taas kalenteriin. Muut palvelut toimivat.</p> : null}
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}

// ---------- Direction 3: Otsikkorivi ----------
function OneRowCard({l, problem, off, openAgent}: CardProps) {
  const [open, setOpen] = useState(false);
  const bad = SERVICES.filter((id) => stateOf(id, problem) !== 'ok');
  const a = agentSummary(l, off);
  return (
    <article className="ig-card r4-card" data-testid="r4-card" data-direction="one">
      <div className="ig-acc r4-one">
        <ProviderMark provider="microsoft" />
        <Who inline />
        <LevelPill l={l} />
        <button type="button" className={`r4-state${bad.length ? ' bad' : ''}`} data-testid="r4-status" data-state={bad.length ? 'problem' : 'ok'}
          aria-expanded={open} onClick={() => setOpen(!open)}
          title={bad.length ? undefined : `${TX.allOk(SERVICES.length)} · ${checkedAt()}`}>
          {bad.length ? (
            <><Icon name="warning" /><span>{SHORT[bad[0]]}: {txt.state[stateOf(bad[0], problem)].toLowerCase()}</span></>
          ) : (
            <><Icon name="check" className="ok" /><span>{TX.works}</span>
              <span className="r4-minis" aria-hidden="true">{SERVICES.map((id) => <Icon key={id} name={ICON[id]} />)}</span></>
          )}
        </button>
        <Reauth problem={problem} />
        <Button data-testid="r4-agent" size="row" variant="secondary" onPress={openAgent} aria-label={`${TX.agent}: ${a.text}`}>
          <Icon name="agent" />{TX.agentShort}<span className="r4-count" data-testid="r4-agent-summary" data-summary={a.text}>{a.c.on}/{a.c.all}</span>
        </Button>
        <Menu label={TX.menu} trigger={<Icon name="more" />} triggerPresentation="icon" triggerTestId="r4-menu" triggerClassName="r4-menu" placement="bottom end"
          items={[
            {id: 'details', label: open ? TX.hideDetails : TX.details},
            {id: 'level', label: txt.changeLevel},
            {id: 'check', label: txt.check},
            {id: 'remove', label: txt.remove, danger: true},
          ]}
          onAction={(id) => {
            if (id === 'details') setOpen((o) => !o);
            else if (id === 'level') toastSink('Tason vaihto avaa tuotannon tasoikkunan; vaihda tasoa tällä kierroksella yläpalkista.');
            else toastSink(TX.notInRound);
          }} />
      </div>
      {open ? (
        <div className="r4-onebody">
          <p className="ig-meta r4-onemeta" data-testid="r4-agent-text">{TX.agent}: {a.text} · {checkedAt()}</p>
          <ServiceRows l={l} problem={problem} />
        </div>
      ) : null}
    </article>
  );
}

// ---------- The window: round 3's Nipuittain, unchanged ----------
function Bundles({l, off, setAllowed}: {l: Level; off: Policy; setAllowed: (ids: GroupId[], on: boolean) => void}) {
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
                <span className="rq-ng"><Icon name="lock" />{TX.notGranted}</span>
              ) : (
                <span className="rq-bcheck">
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
                    aria-pressed={a} disabled={!yes} title={!yes ? TX.notGrantedReason(l) : g.isNew && !a ? TX.newHint : g.detail}
                    onClick={() => setAllowed([g.id], !a)}>
                    <Icon name={!yes ? 'lock' : a ? 'check' : 'slash'} />{SVC[g.svc].name}
                    {g.isNew ? <span className="rq-new">{TX.newBadge}</span> : null}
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
function Honest() {
  const [open, setOpen] = useState(false);
  return (
    <div className="ig-warn rq-honest" role="note" data-testid="rq-honest">
      <Icon name="shield" />
      <div>
        <strong>{TX.honestLead}</strong>{' '}
        <button type="button" className="rq-link" aria-expanded={open} onClick={() => setOpen(!open)}>{TX.honestMore}</button>
        {open ? <ul>{TX.honest.map((t) => <li key={t}>{t}</li>)}</ul> : null}
      </div>
    </div>
  );
}
function AgentWindow({l, off, setAllowed, onClose}: {l: Level; off: Policy; setAllowed: (ids: GroupId[], on: boolean) => void; onClose: () => void}) {
  return (
    <ModalOverlay className="ah-overlay rq-overlay" isOpen isDismissable onOpenChange={(o) => !o && onClose()}>
      <Modal className="ah-modal ig-dlg rq-modal">
        <AriaDialog data-testid="rq-dialog" className="ah-dialog rq-dialog" aria-label={TX.agent}>
          <div className="ig-dh">
            <ProviderMark provider="microsoft" small />
            <Heading slot="title">{TX.agent}</Heading>
            <Button size="row" variant="quiet" presentation="icon" aria-label={TX.close} onPress={onClose}><Icon name="cross" /></Button>
          </div>
          <div className="ig-flow">
            <p className="ig-meta rq-dlead"><span className="rq-acct">{ADDRESS} · {LEVEL_NAME[l]}</span> {TX.lead}</p>
            <Bundles l={l} off={off} setAllowed={setAllowed} />
            <ul className="rq-rules" data-testid="rq-rules">
              <li><Icon name="lock" />{TX.rules[0]}</li>
              <li><span className="rq-new">{TX.newBadge}</span>{TX.rules[1]}</li>
            </ul>
            <Honest />
            <div className="ig-row rq-dfoot"><Button data-testid="rq-done" size="page" variant="primary" onPress={onClose}>{TX.done}</Button></div>
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

// ---------- Page and chrome ----------
const CARDS = [StatusLineCard, ChipsCard, OneRowCard];
const current = {
  level: (ALL.includes(params.get('level') as Level) ? params.get('level') : 'nosend') as Level,
  problem: (params.get('problem') === 'calendar' ? 'calendar' : 'none') as Problem,
  off: new Set<GroupId>(OFF0),
  compare: params.get('compare') === '1',
};

function App({direction}: {direction: number}) {
  const [l, setL] = useState<Level>(current.level);
  const [problem, setProblem] = useState<Problem>(current.problem);
  const [off, setOff] = useState<Policy>(new Set(current.off));
  const [compare, setCompare] = useState(current.compare);
  const [dialog, setDialog] = useState(params.get('open') === '1');
  const [gen, setGen] = useState(0);
  const [message, setMessage] = useState('');
  const [theme, setTheme] = useState(initialTheme(['light', 'dark']));
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useEffect(() => { current.level = l; current.problem = problem; current.off = off; current.compare = compare; }, [l, problem, off, compare]);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = 'fi'; }, [theme]);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(id); }, [message]);
  const setAllowed = (ids: GroupId[], on: boolean) => setOff((o) => { const n = new Set(o); for (const id of ids) { if (on) n.delete(id); else n.add(id); } return n; });
  const Card = CARDS[direction];
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{TX.title}</strong>
        <label>{TX.state} <select data-testid="r4-problem" value={problem} onChange={(e) => setProblem(e.target.value as Problem)}>
          <option value="none">{TX.stateOk}</option><option value="calendar">{TX.stateBad}</option></select></label>
        <label>{TX.level} <select data-testid="rq-level" value={l} onChange={(e) => setL(e.target.value as Level)}>
          {ALL.map((x) => <option key={x} value={x}>{LEVEL_NAME[x]}</option>)}</select></label>
        <label>{TX.theme} <select data-testid="rq-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <label className="r4-cmp"><input type="checkbox" data-testid="r4-compare" checked={compare} onChange={(e) => setCompare(e.target.checked)} />{TX.compare}</label>
        <button type="button" data-testid="rq-reset" onClick={() => { setL('nosend'); setProblem('none'); setOff(new Set(OFF0)); setCompare(false); setGen((g) => g + 1); }}>{TX.reset}</button>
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
            <Card l={l} problem={problem} off={off} openAgent={() => setDialog(true)} />
          </section>
          {compare ? (
            <section className="ig-provider r4-compare" aria-label={TX.current} data-testid="r4-current">
              <h2 className="rq-h2">{TX.current}</h2>
              <AccountCard account={account(l, problem)} organisation={ORG} checking={false} onCheck={() => toastSink(TX.notInRound)}
                onSignInAgain={() => toastSink(TX.notInRound)} onChangeLevel={() => toastSink(TX.notInRound)} onRemove={() => toastSink(TX.notInRound)} />
            </section>
          ) : null}
        </div>
      </div>
      {dialog ? <AgentWindow l={l} off={off} setAllowed={setAllowed} onClose={() => setDialog(false)} /> : null}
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
