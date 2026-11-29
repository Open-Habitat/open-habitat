import React, {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Badge, StatusMark} from '../../../../web/src/components/Status';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {Checkbox} from '../../../../web/src/components/Primitives';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import './round.css';

// Multiplayer conversations, round 2 of 5: configuration only (Jari
// 29.11.2026: round 1 showed all five areas at once and was confusing).
// One axis: how much of multiplayer is set up in advance in Settings.
// 1 Avaimissa: nothing of its own; the API-key rows say which key a
// multiplayer conversation can use and the model is chosen when starting.
// 2 Malli: one row, the multiplayer model, under the default model.
// 3 Oma osio: a Moninpeli section with the model, who may invite you and what
// the agent does with a participant's request that needs tools.
// The administrator's side is the same in all three: the site AI key gets one
// checkbox, whether people may use it for multiplayer. Starting a
// conversation and the conversation itself are later rounds. Production's
// settings classes and controls (s-page rows and cards, LetterMark, Badge,
// StatusMark, Segmented, Checkbox, ControlButton) are used unchanged; the
// round composes them, because the production sections read live data.
// Every person, key suffix and date is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const NAMES = ['1 Avaimissa', '2 Malli', '3 Oma osio'];
type View = 'person' | 'admin';
type Keys = 'own' | 'site' | 'none';
const KEYS: Keys[] = ['own', 'site', 'none'];
const noop = () => {};

const T = {
  title: 'Moninpeli 2: asetukset',
  intro:
    'Moninpeli on oma keskustelulajinsa: useampi ihminen kirjoittaa samaan keskusteluun, ja agentti vastaa jokaiselle aina API-avaimella, ei kenenkään tilauksella. Tämä kierros päättää vain sen, kuinka paljon moninpelistä asetetaan etukäteen Asetuksissa; aloitus ja itse keskustelu ovat seuraavat kierrokset.',
  lines: [
    'API-avainrivit kertovat, käykö avain moninpeleihin, ja malli valitaan vasta aloittaessa. Ei yhtään uutta asetusta.',
    'Tekoäly-osiossa Oletusmallin alla yksi uusi rivi: Moninpelin malli, valittavana vain API-avainten mallit.',
    'Oma Moninpeli-osio: malli, kuka voi kutsua sinut ja mitä agentti tekee osallistujan pyynnölle, joka tarvitsee työkaluja.',
  ],
  view: 'Näkymä',
  views: {person: 'Henkilö', admin: 'Ylläpitäjä'},
  keys: 'Henkilön avaimet',
  keyStates: {own: 'Tilaus ja oma API-avain', site: 'Tilaus ja ylläpitäjän antama avain', none: 'Vain tilaus'},
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  notInRound: 'Ei tällä kierroksella.',
  // Settings frame
  settings: 'Asetukset',
  administration: 'Ylläpito',
  ownSettings: 'Omat asetukset',
  affectsEveryone: 'Habitat · Muutokset koskevat kaikkia palvelimen käyttäjiä.',
  nav: {tili: 'Tili', tekoaly: 'Tekoäly', moninpeli: 'Moninpeli', avaimet: 'Avaimet', tiedot: 'Tiedot agenteille', ulkoasu: 'Ulkoasu', kokeelliset: 'Kokeelliset ominaisuudet'},
  navAdmin: {palvelin: 'Palvelin', kayttajat: 'Käyttäjät', aiavain: 'AI-avain', kayttoonotto: 'Käyttöönotto'},
  // Tekoäly
  aiIntro: 'Mallit, joita agentit käyttävät, ja tilaukset tai avaimet, joilla ne saadaan.',
  defaultModel: 'Oletusmalli',
  defaultModelDesc: 'Uusien keskustelujen malli ja ajattelun taso.',
  defaultModelVal: 'GPT-5.5 Codex · keskitaso',
  change: 'Vaihda…',
  agentWork: 'Agentin työ',
  agentWorkDesc: 'Ajattelu ja työkalut keskustelussa oletuksena.',
  hidden: 'Piilossa',
  visible: 'Näkyvissä',
  subscriptions: 'Tilaukset',
  chatgpt: 'ChatGPT-tilaus',
  chatgptDesc: 'Kirjautunut. GPT-5.5 Codex, GPT-5.5 Codex mini',
  claude: 'Claude-tilaus',
  claudeDesc: 'Kirjaudu Claude-tilauksella, niin sen mallit tulevat mallivalitsimeen.',
  signedIn: 'Kirjautunut',
  signInAgain: 'Kirjaudu uudelleen',
  signInClaude: 'Kirjaudu Claudella',
  apiKeys: 'API-avaimet',
  own: 'Oma',
  fromAdmin: 'Ylläpitäjän antama',
  ownKey: 'Oma avain. OpenAI laskuttaa käytöstä.',
  given: 'Ylläpitäjä antoi avaimen 3.11.2026. Käyttö laskutetaan sivuston tililtä.',
  changeToOwn: 'Vaihda omaan…',
  remove: 'Poista',
  opens: 'Avaa:',
  missing: (n: string) => `Ei avainta: ${n}.`,
  none: 'Ei API-avaimia. Avaimella voi käyttää palveluntarjoajan malleja ilman tilausta; palveluntarjoaja laskuttaa käytöstä.',
  addKey: 'Lisää API-avain',
  keyAdded: 'Prototyyppi: oma OpenAI-avain lisätty.',
  // Direction 1: the marks on the credential rows
  mpYes: 'Käy moninpeleihin',
  mpNoSub: 'Ei moninpeleihin: muiden viestit eivät saa kuluttaa tilaustasi.',
  mpNoSite: 'Ylläpitäjä ei salli tätä avainta moninpeleissä.',
  mpKeysLead: 'Moninpelin agentti käyttää aina jotakin näistä avaimista. Malli valitaan, kun moninpeli aloitetaan.',
  mpKeysNone: 'Moninpeli tarvitsee API-avaimen. Ilman sitä Moninpeli-painike kertoo syyn ja tuo tänne.',
  // Directions 2 and 3: the model row
  mpModel: 'Moninpelin malli',
  mpModelDesc: 'Agentti vastaa moninpelissä kaikille tällä mallilla. Vain API-avainten mallit: tilaus ei käy, koska muiden viestit eivät saa kuluttaa sitä.',
  mpUnavailable: 'Ei käytettävissä',
  mpUnavailableNone: 'Moninpeli tarvitsee API-avaimen. Tilauksesi ei käy, koska muiden viestit eivät saa kuluttaa sitä.',
  mpUnavailableSite: 'Ylläpitäjä ei salli antamaansa avainta moninpeleissä. Moninpeli tarvitsee oman API-avaimen.',
  models: {own: [['gpt-5.5', 'GPT-5.5 · oma OpenAI-avain'], ['gpt-5.5-mini', 'GPT-5.5 mini · oma OpenAI-avain']], site: [['sonnet', 'Claude Sonnet 5.5 · ylläpitäjän antama avain'], ['haiku', 'Claude Haiku 5.5 · ylläpitäjän antama avain']]} as Record<'own' | 'site', [string, string][]>,
  // Direction 3: the section
  mpIntro: 'Keskustelu, johon kutsut muita tämän palvelimen käyttäjiä. Agentti, työtila ja yhteydet ovat sinun; agentti vastaa kaikille API-avaimella.',
  people: 'Osallistujat',
  whoInvites: 'Kuka voi kutsua sinut',
  whoInvitesDesc: 'Kutsu näkyy kohdassa Jaettu kanssasi, ja liityt vasta, kun hyväksyt sen.',
  everyone: 'Kaikki palvelimella',
  nobody: 'Ei kukaan',
  tools: 'Pyyntö, joka tarvitsee työkaluja',
  toolsDesc: 'Agentti vastaa osallistujalle aina tekstillä. Kun hänen pyyntönsä tarvitsisi tiedostojasi, komentoja tai yhteyksiäsi:',
  toolsAsk: 'Kysy minulta',
  toolsNever: 'Älä koskaan salli',
  fullRightsNote: 'Täydet oikeudet annetaan keskustelussa henkilö kerrallaan, ei täältä.',
  // Administrator
  siteKey: 'Sivuston AI-avain',
  siteKeyDesc: 'Uusi henkilö saa avaimesta kopion omiin tunnuksiinsa, jos hänellä ei ole omaa. Käyttö laskutetaan avaimen tililtä.',
  replace: 'Vaihda avain…',
  removeKey: 'Poista avain…',
  allowMp: 'Myös moninpeleihin',
  allowMpHint: 'Henkilö, jolla on sivuston avain, voi käyttää sitä moninpelin agenttiin. Osallistujien viestit laskutetaan silloin sivuston tililtä.',
  allowMpOff: 'Moninpelit, jotka käyttävät sivuston avainta, odottavat, kunnes omistaja vaihtaa omaan avaimeen. Tavallisiin keskusteluihin tämä ei vaikuta.',
  joined: 'Jo liittyneet',
  joinedDesc: 'Sivusto on antanut avaimen 4 henkilölle.',
  showJoined: 'Näytä',
};

// ---------- Shared state across directions and views ----------
const pick = <V extends string>(v: string | null, all: readonly V[], d: V) => ((all as readonly string[]).includes(v ?? '') ? (v as V) : d);
const current = {
  view: pick(params.get('view'), ['person', 'admin'] as const, 'person') as View,
  keys: pick(params.get('keys'), KEYS, 'own'),
  allow: params.get('allow') !== '0',
};
let toastSink: (m: string) => void = noop;

/** Which API-key models a multiplayer conversation may use, given the keys and the administrator's choice. */
const mpModels = (keys: Keys, allow: boolean) => (keys === 'own' ? T.models.own : keys === 'site' && allow ? T.models.site : []);

// ---------- Settings frame ----------
function Shell({admin, section, onSection, children, d}: {admin: boolean; section: string; onSection: (s: string) => void; children: ReactNode; d: number}) {
  const own = (Object.entries(T.nav) as [string, string][]).filter(([id]) => id !== 'moninpeli' || d === 2);
  const icons: Record<string, IconName> = {tili: 'user', tekoaly: 'agent', moninpeli: 'users', avaimet: 'key', tiedot: 'disk', ulkoasu: 'eye', kokeelliset: 'flask', palvelin: 'server', kayttajat: 'users', aiavain: 'key', kayttoonotto: 'access'};
  const item = ([id, label]: [string, string], icon: IconName = icons[id]) => (
    <button key={id} type="button" className="s-nav-i" data-testid={`rq-nav-${id}`} aria-current={id === section ? 'page' : undefined} onClick={() => onSection(id)}>
      <Icon name={icon} />{label}
    </button>
  );
  return (
    <div className={`rq-shell s-page detail${admin ? ' s-server-area' : ''}`} data-testid="rq-page">
      <nav className="s-nav rq-nav" aria-label={admin ? T.administration : T.settings}>
        {admin ? (
          <Button className="s-own-back" variant="quiet" size="row" presentation="back" data-testid="rq-own-back" onPress={() => onSection('tekoaly')}>
            <Icon name="back" />{T.ownSettings}
          </Button>
        ) : null}
        <h1>{admin ? T.administration : T.settings}</h1>
        {admin ? (
          <>
            <p className="s-desc">{T.affectsEveryone}</p>
            {(Object.entries(T.navAdmin) as [string, string][]).map((e) => item(e))}
          </>
        ) : (
          <>
            {own.map((e) => item(e))}
            <span className="s-nav-h">{T.administration}</span>
            {item(['aiavain', T.administration], 'server')}
          </>
        )}
      </nav>
      <main className="s-main rq-main">{children}</main>
    </div>
  );
}

// ---------- Person's rows ----------
function ModelSelect({keys, allow, model, setModel}: {keys: Keys; allow: boolean; model: string; setModel: (m: string) => void}) {
  const models = mpModels(keys, allow);
  const value = models.some(([id]) => id === model) ? model : models[0]?.[0];
  return (
    <select className="ah-native-select" aria-label={T.mpModel} data-testid="rq-mp-model" value={value} onChange={(e) => setModel(e.target.value)}>
      {models.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  );
}

function MpModelRow({keys, allow, model, setModel, addKey}: {keys: Keys; allow: boolean; model: string; setModel: (m: string) => void; addKey: () => void}) {
  const available = mpModels(keys, allow).length > 0;
  return (
    <div className="s-row" data-testid="rq-mp-model-row" data-available={available || undefined}>
      <div className="s-lbl">
        <strong>{T.mpModel}</strong>
        <span className={`s-desc${available ? '' : ' s-bad'}`} data-testid="rq-mp-model-desc">
          {available ? T.mpModelDesc : keys === 'site' ? T.mpUnavailableSite : T.mpUnavailableNone}
        </span>
      </div>
      <div className="s-val">
        {available ? <ModelSelect keys={keys} allow={allow} model={model} setModel={setModel} /> : (
          <>
            <StatusMark kind="pill" tone="warning" label={T.mpUnavailable} data-testid="rq-mp-unavailable" />
            <Button size="row" variant="primary" data-testid="rq-mp-add-key" onPress={addKey}><Icon name="plus" />{T.addKey}</Button>
          </>
        )}
      </div>
    </div>
  );
}

function KeyRow({kind, allow, mark}: {kind: 'own' | 'site'; allow: boolean; mark: boolean}) {
  const site = kind === 'site';
  const usable = !site || allow;
  return (
    <div className="s-row s-marked" data-testid={`rq-key-${kind}`}>
      <LetterMark mark={site ? 'An' : 'OA'} tone={site ? 2 : 1} />
      <div className="s-lbl">
        <strong className="s-key-name">
          {site ? 'Anthropic' : 'OpenAI'} <code>{site ? 'sk-ant-…91c0' : 'sk-…4f2a'}</code>{' '}
          {site ? <StatusMark kind="pill" tone="info" label={T.fromAdmin} /> : <Badge label={T.own} />}
          {mark && usable ? <>{' '}<StatusMark kind="pill" tone="success" label={T.mpYes} data-testid="rq-mp-yes" /></> : null}
        </strong>
        <span className="s-desc">
          {site ? T.given : T.ownKey}
          {mark && !usable ? <span className="rq-mp-no" data-testid="rq-mp-no"> {T.mpNoSite}</span> : null}
        </span>
      </div>
      <div className="s-val">
        <Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{site ? T.changeToOwn : T.change}</Button>
        <Button size="row" variant="quiet" onPress={() => toastSink(T.notInRound)}>{T.remove}</Button>
      </div>
      <div className="s-key-models">
        <span className="s-desc">{T.opens}</span>
        <span className="rq-chips">{(site ? ['Claude Sonnet 5.5', 'Claude Haiku 5.5'] : ['GPT-5.5', 'GPT-5.5 mini']).map((m) => <Badge key={m} label={m} />)}</span>
      </div>
    </div>
  );
}

function AiSection({d, keys, allow, model, setModel, addKey}: {d: number; keys: Keys; allow: boolean; model: string; setModel: (m: string) => void; addKey: () => void}) {
  const [work, setWork] = useState<'hidden' | 'visible'>('hidden');
  const mark = d === 0;
  return (
    <div className="s-stack" data-testid="rq-ai">
      <p className="s-intro">{T.aiIntro}</p>
      <div className="s-card">
        <div className="s-row">
          <div className="s-lbl"><strong>{T.defaultModel}</strong><span className="s-desc">{T.defaultModelDesc}</span></div>
          <div className="s-val"><span>{T.defaultModelVal}</span><Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{T.change}</Button></div>
        </div>
        {d === 1 ? <MpModelRow keys={keys} allow={allow} model={model} setModel={setModel} addKey={addKey} /> : null}
        <div className="s-row">
          <div className="s-lbl"><strong>{T.agentWork}</strong><span className="s-desc">{T.agentWorkDesc}</span></div>
          <div className="s-val"><Segmented size="row" label={T.agentWork} options={[{id: 'hidden', label: T.hidden}, {id: 'visible', label: T.visible}]} value={work} onChange={setWork} /></div>
        </div>
      </div>
      <h3 className="s-h3">{T.subscriptions}</h3>
      <div className="s-card">
        <div className="s-row s-marked" data-testid="rq-sub-chatgpt">
          <LetterMark mark="Ch" tone={1} />
          <div className="s-lbl">
            <strong>{T.chatgpt}</strong>
            <span className="s-desc">{T.chatgptDesc}{mark ? <span className="rq-mp-no" data-testid="rq-mp-no-sub"> {T.mpNoSub}</span> : null}</span>
          </div>
          <div className="s-val">
            <StatusMark kind="success" tone="success" label={T.signedIn} />
            <Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{T.signInAgain}</Button>
          </div>
        </div>
        <div className="s-row s-marked">
          <LetterMark mark="Cl" tone={2} />
          <div className="s-lbl"><strong>{T.claude}</strong><span className="s-desc">{T.claudeDesc}</span></div>
          <div className="s-val"><Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{T.signInClaude}</Button></div>
        </div>
      </div>
      <div className="s-keys">
        <h3 className="s-h3">{T.apiKeys}{keys !== 'none' ? <span className="s-count">1</span> : null}</h3>
        {mark ? <p className={`s-desc rq-keys-lead${keys === 'none' ? ' s-bad' : ''}`} data-testid="rq-mp-keys-lead">{keys === 'none' ? T.mpKeysNone : T.mpKeysLead}</p> : null}
        <div className="s-card">
          {keys !== 'none' ? <KeyRow kind={keys} allow={allow} mark={mark} /> : null}
          <div className="s-row s-key-add">
            <p className="s-desc">{keys === 'none' ? T.none : T.missing(keys === 'own' ? 'Anthropic, DeepSeek, OpenRouter' : 'OpenAI, DeepSeek, OpenRouter')}</p>
            <div className="s-val"><Button size="row" data-testid="rq-add-key" onPress={addKey}><Icon name="plus" />{T.addKey}</Button></div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MpSection({keys, allow, model, setModel, addKey}: {keys: Keys; allow: boolean; model: string; setModel: (m: string) => void; addKey: () => void}) {
  const [who, setWho] = useState<'everyone' | 'nobody'>('everyone');
  const [tools, setTools] = useState<'ask' | 'never'>('ask');
  return (
    <div className="s-stack" data-testid="rq-mp-section">
      <p className="s-intro">{T.mpIntro}</p>
      <div className="s-card"><MpModelRow keys={keys} allow={allow} model={model} setModel={setModel} addKey={addKey} /></div>
      <h3 className="s-h3">{T.people}</h3>
      <div className="s-card">
        <div className="s-row" data-testid="rq-mp-who">
          <div className="s-lbl"><strong>{T.whoInvites}</strong><span className="s-desc">{T.whoInvitesDesc}</span></div>
          <div className="s-val"><Segmented data-testid="rq-mp-who-choice" size="row" label={T.whoInvites} options={[{id: 'everyone', label: T.everyone}, {id: 'nobody', label: T.nobody}]} value={who} onChange={setWho} /></div>
        </div>
        <div className="s-row" data-testid="rq-mp-tools">
          <div className="s-lbl"><strong>{T.tools}</strong><span className="s-desc">{T.toolsDesc}</span></div>
          <div className="s-val">
            <select className="ah-native-select" aria-label={T.tools} data-testid="rq-mp-tools-choice" value={tools} onChange={(e) => setTools(e.target.value as 'ask' | 'never')}>
              <option value="ask">{T.toolsAsk}</option>
              <option value="never">{T.toolsNever}</option>
            </select>
          </div>
        </div>
      </div>
      <p className="s-desc" data-testid="rq-full-rights">{T.fullRightsNote}</p>
    </div>
  );
}

// ---------- Administrator ----------
function AdminSection({allow, setAllow}: {allow: boolean; setAllow: (on: boolean) => void}) {
  return (
    <div className="s-stack" data-testid="rq-admin">
      <div className="s-card">
        <div className="s-row s-marked" data-testid="rq-site-key">
          <LetterMark mark="An" tone={2} />
          <div className="s-lbl">
            <strong className="s-key-name">{T.siteKey} <code>sk-ant-…91c0</code></strong>
            <span className="s-desc">{T.siteKeyDesc}</span>
          </div>
          <div className="s-val">
            <Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{T.replace}</Button>
            <Button size="row" variant="quiet" onPress={() => toastSink(T.notInRound)}>{T.removeKey}</Button>
          </div>
        </div>
        <div className="s-row" data-testid="rq-allow-mp">
          <div className="s-lbl">
            <Checkbox label={T.allowMp} checked={allow} onChange={setAllow} />
            <span className="s-desc">{T.allowMpHint}</span>
            {!allow ? <span className="s-desc s-bad" data-testid="rq-allow-off">{T.allowMpOff}</span> : null}
          </div>
        </div>
      </div>
      <h3 className="s-h3">{T.joined}</h3>
      <div className="s-card">
        <div className="s-row">
          <div className="s-lbl"><span className="s-desc">{T.joinedDesc}</span></div>
          <div className="s-val"><Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{T.showJoined}</Button></div>
        </div>
      </div>
    </div>
  );
}

// ---------- The page ----------
function Stage({d, view, setView, keys, setKeys, allow, setAllow}: {d: number; view: View; setView: (v: View) => void; keys: Keys; setKeys: (k: Keys) => void; allow: boolean; setAllow: (on: boolean) => void}) {
  const home = d === 2 ? 'moninpeli' : 'tekoaly';
  const [section, setSection] = useState(view === 'admin' ? 'aiavain' : home);
  const [model, setModel] = useState('');
  useEffect(() => { setSection(view === 'admin' ? 'aiavain' : home); }, [view, home]);
  const addKey = () => { setKeys('own'); toastSink(T.keyAdded); };
  const onSection = (s: string) => {
    if (view === 'person' && s === 'aiavain') return setView('admin');
    if (view === 'admin' && s === 'tekoaly') return setView('person');
    if (view === 'person' && (s === 'tekoaly' || (s === 'moninpeli' && d === 2))) return setSection(s);
    toastSink(T.notInRound);
  };
  const title = view === 'admin' ? T.navAdmin.aiavain : section === 'moninpeli' ? T.nav.moninpeli : T.nav.tekoaly;
  return (
    <Shell admin={view === 'admin'} section={section} onSection={onSection} d={d}>
      <h2 data-testid={`rq-section-${section}`}>{title}</h2>
      {view === 'admin' ? <AdminSection allow={allow} setAllow={setAllow} />
        : section === 'moninpeli' ? <MpSection keys={keys} allow={allow} model={model} setModel={setModel} addKey={addKey} />
          : <AiSection d={d} keys={keys} allow={allow} model={model} setModel={setModel} addKey={addKey} />}
    </Shell>
  );
}

function App({direction}: {direction: number}) {
  const [view, setViewState] = useState<View>(current.view);
  const [keys, setKeysState] = useState<Keys>(current.keys);
  const [allow, setAllowState] = useState(current.allow);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  const setView = (v: View) => { current.view = v; setViewState(v); window.scrollTo(0, 0); };
  const setKeys = (k: Keys) => { current.keys = k; setKeysState(k); };
  const setAllow = (on: boolean) => { current.allow = on; setAllowState(on); };
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = 'fi'; }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(id); }, [message]);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set('theme', value); p.set('v', String(direction + 1)); p.set('view', view); p.set('keys', keys); p.set('allow', allow ? '1' : '0');
    location.search = p.toString();
  };
  const reset = () => { setView('person'); setKeys('own'); setAllow(true); setGeneration((g) => g + 1); };
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction} data-view={view} data-keys={keys}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{T.title}</strong>
        <p className="rq-intro" data-testid="rq-intro">{T.intro}</p>
        <div className="rq-views" role="group" aria-label={T.view} data-testid="rq-views">
          {(['person', 'admin'] as View[]).map((v) => (
            <button key={v} type="button" data-testid={`rq-view-${v}`} aria-pressed={view === v} onClick={() => setView(v)}>
              <Icon name={v === 'admin' ? 'shield' : 'user'} />{T.views[v]}
            </button>
          ))}
        </div>
        {view === 'person' ? (
          <label>{T.keys} <select data-testid="rq-keys" value={keys} onChange={(e) => setKeys(e.target.value as Keys)}>
            {KEYS.map((k) => <option key={k} value={k}>{T.keyStates[k]}</option>)}
          </select></label>
        ) : null}
        <label>{T.theme} <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" data-testid="rq-reset" onClick={reset}>{T.reset}</button>
        <ol className="rq-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}</strong> {l}</li>)}
        </ol>
      </header>
      <div className="rq-stage">
        <Stage key={generation} d={direction} view={view} setView={setView} keys={keys} setKeys={setKeys} allow={allow} setAllow={setAllow} />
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
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
