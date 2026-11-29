import React, {type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton, IconButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {TextArea, TextField} from '../../../../web/src/components/Primitives';
import {Disclosure} from '../../../../web/src/components/Overlays';
import {AssistantMessage, ToolRow, UserMessage} from '../../../../web/src/components/Conversation';
import {Markdown} from '../../../../web/src/components/Markdown';
import {OnboardingFrame, OnboardingRoute} from '../../../../web/src/components/OnboardingFrame';
import {OnboardingSettings, type OnboardingStep, type ProviderAvailability} from '../../../../web/src/components/OnboardingSettings';
import type {OnboardingDocument} from '../../../../web/src/app/onboardingConfig';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/AgentNoteStep.css';
import './round.css';

// The site's onboarding questions as instructions to the agent, round 2.
// Decided after round 1: the administrator adds the site's own questions and
// can hide Habitat's; one language; no notice to people who already joined;
// and no question form for the person: the questions are instructions, the
// agent asks them in an ordinary conversation in its own words and writes the
// note file when the person accepts it. One axis: how structured the
// administrator's instructions are. 1 Kysymyslista: the site's questions as a
// list plus an optional free guidance field. 2 Aiheet: each item says what to
// find out, why, and what goes on the note. 3 Vapaa ohje: one free text, as
// if briefing a colleague. Habitat's questions, the frame Habitat always
// adds, the compiled instruction and the person's conversation are the same
// in all three. Production components are used unchanged; the round adds its
// route row and panel to production's Käyttöönotto through portals. Finnish
// only, every name and organisation synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const NAMES = ['1 Kysymyslista', '2 Aiheet', '3 Vapaa ohje'];
const PERSON = 'Aino Laine';
const MAX_ITEMS = 5;
const NOTE_PATH = '~/.pi/agent/AGENTS.md';

const T = {
  title: 'Muistilapun kysymykset agentin ohjeena · kierros 2',
  views: {admin: 'Ylläpitäjä', person: 'Henkilö'},
  view: 'Näkymä',
  show: 'Tilanne',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  playAll: 'Näytä loppuun',
  scenarios: {
    oletus: 'Sivuston ohje kirjoitettu',
    tyhja: 'Ei sivuston ohjetta',
    piilotettu: 'Habitatin kysymys piilotettu',
    alku: 'Keskustelun alku',
    kesken: 'Keskustelu kesken',
    valmis: 'Lappu tallennettu',
  } as Record<string, string>,
  lines: [
    'Sivuston kysymykset listana, yksi kysymys riville, ja valinnainen vapaa ohje siitä, miten agentti käyttää vastauksia.',
    'Sivuston aiheet kortteina: mitä agentti selvittää, miksi ja mitä lappuun kirjataan. Agentti muotoilee kysymyksen itse.',
    'Sivuston ohje yhtenä vapaana tekstinä, kuin perehdyttäisi kollegaa. Ei rakennetta.',
  ],
  adminKicker: 'Asetukset › Palvelin',
  adminTitle: 'Käyttöönotto',
  step: 'Ohjeet agentille',
  yourSettings: 'Sinun asetuksesi',
  panelLead:
    'Viimeisessä vaiheessa henkilön agentti keskustelee hänen kanssaan ja kirjoittaa hänelle muistilapun, jonka se lukee aina ensin. Tässä kerrot agentille, mitä sen pitää kysyä. Agentti kysyy omin sanoin, yksi asia kerrallaan, ja jättää pois sen, minkä henkilö jo kertoi.',
  habitatHead: 'Habitatin kysymykset',
  habitatLead: 'Habitat kysyy nämä oletuksena. Piilotettua agentti ei kysy.',
  hide: 'Piilota',
  showQ: 'Näytä',
  hiddenTag: 'Piilotettu',
  lastTag: 'Aina viimeisenä',
  listHead: 'Sivuston kysymykset',
  listLead: 'Kirjoita kysymys niin kuin kysyisit itse. Agentti sovittaa sanat keskusteluun.',
  questionLabel: (n: number) => `Kysymys ${n}`,
  guidanceLabel: 'Miten agentti käyttää vastauksia (valinnainen)',
  guidanceHint: 'Esimerkiksi talon säännöt, jotka agentti kertoo kysymättä, tai miten vastaus muuttaa sen tapaa auttaa.',
  addQuestion: 'Lisää kysymys',
  topicsHead: 'Sivuston aiheet',
  topicsLead: 'Kerro jokaisesta aiheesta, mitä agentin pitää saada selville ja mitä lappuun kirjataan. Agentti muotoilee kysymyksen itse; säännön se kertoo kysymättä.',
  topicLabel: 'Mitä agentti selvittää',
  whyLabel: 'Miksi, ja miten agentti käyttää vastausta',
  noteLabel: 'Mitä lappuun kirjataan',
  addTopic: 'Lisää aihe',
  freeHead: 'Sivuston ohje agentille',
  freeLead: 'Kirjoita kuin perehdyttäisit uutta kollegaa: mitä agentin pitää saada selville, miksi, ja mitä sen pitää kertoa kysymättä. Agentti muotoilee kysymykset itse.',
  freeLabel: 'Ohje',
  freePlaceholder: 'Esimerkiksi: Kysy, missä tiimissä henkilö on. Talon sääntö on…',
  max: `Enintään ${MAX_ITEMS}.`,
  up: 'Siirrä ylemmäs',
  down: 'Siirrä alemmas',
  remove: 'Poista',
  frameHead: 'Habitat lisää aina',
  compiled: 'Agentin saama ohje',
  compiledSummary: 'koko teksti, jonka agentti saa keskustelun alussa',
  after: 'Muutos koskee keskusteluja, jotka alkavat tästä eteenpäin. Jo liittyneiden lappuihin ei kosketa eikä heille ilmoiteta.',
  tryAs: 'Kokeile henkilönä',
  hintNone: 'Vain Habitatin kysymykset',
  hintList: (n: number) => `${n} ${n === 1 ? 'oma kysymys' : 'omaa kysymystä'}`,
  hintTopics: (n: number) => `${n} ${n === 1 ? 'aihe' : 'aihetta'}`,
  hintFree: 'Oma ohje',
  hintHidden: (n: number) => ` · ${n} piilotettu`,
  personEyebrow: 'Viimeinen vaihe',
  personTitle: 'Muistilappu agentille',
  personLead: 'Agentti ei muista aiempia keskusteluja. Se kysyy sinulta muutaman asian ja kirjoittaa muistilapun, jonka se lukee aina ensin. Voit vastata omin sanoin tai ohittaa minkä tahansa.',
  personSees: 'Mitä agentti on ohjeistettu kysymään',
  personSeesSummary: 'Habitatin ja ylläpitäjän ohje',
  thread: 'Keskustelu muistilapusta',
  composerLabel: 'Viesti agentille',
  send: 'Lähetä',
  later: 'Tee myöhemmin',
  finish: 'Siirry Habitatiin',
  toolName: 'write',
  toolDone: 'Kirjoitettu',
  saved: 'Prototyyppi: tästä siirryttäisiin Habitatin etusivulle. Keskustelu jää henkilön keskusteluihin.',
  laterToast: 'Prototyyppi: mitään ei kirjoitettu.',
  notInRound: 'Ei tällä kierroksella.',
};

// ---------- What the administrator writes ----------
type HabitatId = 'lang' | 'style' | 'ask' | 'own';
const HABITAT: {id: HabitatId; text: string; agent: string}[] = [
  {id: 'lang', text: 'Millä kielellä agentti vastaa', agent: 'Millä kielellä vastaat hänelle. Ehdota hänen käyttöliittymänsä kieltä (suomi).'},
  {id: 'style', text: 'Millaisia vastauksia henkilö haluaa', agent: 'Millaisia vastauksia hän haluaa: lyhyitä ja suoria vai selityksiä siitä, mitä teet.'},
  {id: 'ask', text: 'Mitä agentti ei saa tehdä kysymättä', agent: 'Mitä et saa tehdä kysymättä, esimerkiksi julkaista tai poistaa.'},
  {id: 'own', text: 'Mitä agentin pitäisi tietää henkilöstä, hänen omin sanoin', agent: 'Viimeisenä: mitä sinun pitäisi tietää hänestä. Kirjaa se hänen sanoillaan.'},
];
const FRAME = `Teet uudelle käyttäjälle muistilapun, jonka luet aina ennen kuin vastaat. Kysy alla olevat asiat keskustellen, yksi kerrallaan ja omin sanoin. Älä kysy sitä, minkä hän jo kertoi. Hän saa ohittaa minkä tahansa kysymyksen. Lopuksi näytä lappu kokonaan ja kirjoita se tiedostoon ${NOTE_PATH} vasta, kun hän hyväksyy sen.`;

type ListQ = {id: string; text: string};
type Topic = {id: string; topic: string; why: string; note: string};
type Site = {on: Record<HabitatId, boolean>; list: ListQ[]; guidance: string; topics: Topic[]; free: string};

const SAMPLE_LIST: ListQ[] = [
  {id: 'team', text: 'Missä tiimissä työskentelet?'},
  {id: 'projects', text: 'Mitä projekteja teet juuri nyt?'},
];
const SAMPLE_GUIDANCE =
  'Asiakastuessa olevalle kirjoita vastaukset niin, että hän voi välittää ne asiakkaalle. Hallinnossa olevalle selitä tekniset asiat arkikielellä.\n\nTalon sääntö on, että muutokset kulkevat aina katselmoinnin kautta. Älä kysy tätä, vaan kerro se ja kirjaa lappuun.';
const SAMPLE_TOPICS: Topic[] = [
  {id: 'team', topic: 'Missä tiimissä henkilö työskentelee', why: 'Asiakastuen vastaukset menevät usein asiakkaalle; hallinnossa ei ohjelmoida.', note: 'Tiimi, ja asiakastuessa: kirjoita vastaukset niin, että ne voi välittää asiakkaalle.'},
  {id: 'publish', topic: 'Muutokset päähaaraan', why: 'Talon sääntö: aina katselmoinnin kautta. Kerro sääntö, älä kysy.', note: 'Älä vie muutoksia suoraan päähaaraan. Tee oma haara ja avaa pull request.'},
  {id: 'projects', topic: 'Mitä projekteja henkilö tekee juuri nyt', why: 'Agentti osaa silloin etsiä oikeasta paikasta.', note: 'Omana otsikkonaan henkilön sanoin.'},
];
const SAMPLE_FREE =
  'Täällä on kolme tiimiä: tuotekehitys, asiakastuki ja hallinto. Kysy, missä tiimissä henkilö on. Asiakastuessa olevalle kirjoita vastaukset niin, että hän voi välittää ne asiakkaalle; hallinnossa olevalle selitä tekniset asiat arkikielellä.\n\nKysy, mitä projekteja hän tekee juuri nyt, niin osaat etsiä oikeasta paikasta.\n\nTalon sääntö on, että muutokset kulkevat aina katselmoinnin kautta. Älä kysy tätä, vaan kerro se ja kirjaa lappuun: ei suoria muutoksia päähaaraan, aina oma haara ja pull request.';

const allOn = (): Record<HabitatId, boolean> => ({lang: true, style: true, ask: true, own: true});
const sample = (): Site => ({on: allOn(), list: SAMPLE_LIST.map((q) => ({...q})), guidance: SAMPLE_GUIDANCE, topics: SAMPLE_TOPICS.map((t) => ({...t})), free: SAMPLE_FREE});
const empty = (): Site => ({on: allOn(), list: [], guidance: '', topics: [], free: ''});
const forScenario = (s: string): Site => {
  if (s === 'tyhja') return empty();
  const x = sample();
  if (s === 'piilotettu') x.on.style = false;
  return x;
};
// One store per direction, so the person's conversation follows the administrator's edits.
const store: Site[] = [sample(), sample(), sample()];

/** The text the agent receives at the start of the conversation. */
function compiled(d: number, s: Site): string {
  const habitat = HABITAT.filter((h) => s.on[h.id]);
  const parts = [FRAME];
  if (habitat.length) parts.push(`## Habitatin kysymykset\n\n${habitat.map((h) => `- ${h.agent}`).join('\n')}`);
  if (d === 0) {
    const qs = s.list.filter((q) => q.text.trim());
    if (qs.length) parts.push(`## Ylläpitäjän kysymykset\n\n${qs.map((q) => `- ${q.text.trim()}`).join('\n')}`);
    if (s.guidance.trim()) parts.push(`## Ylläpitäjän ohje\n\n${s.guidance.trim()}`);
  } else if (d === 1) {
    const ts = s.topics.filter((t) => t.topic.trim());
    if (ts.length)
      parts.push(`## Ylläpitäjän aiheet\n\n${ts.map((t) => [`- ${t.topic.trim()}`, t.why.trim() ? `  Miksi: ${t.why.trim()}` : '', t.note.trim() ? `  Lappuun: ${t.note.trim()}` : ''].filter(Boolean).join('\n')).join('\n')}`);
  } else if (s.free.trim()) parts.push(`## Ylläpitäjän ohje\n\n${s.free.trim()}`);
  return parts.join('\n\n');
}

/** Which of the scripted site topics the administrator's text covers, and the new items the script does not know. */
function siteTopics(d: number, s: Site): {known: Set<string>; extra: string[]} {
  const known = new Set<string>();
  const extra: string[] = [];
  if (d === 0) {
    for (const q of s.list) if (q.text.trim()) (['team', 'projects'].includes(q.id) ? known.add(q.id) : extra.push(q.text.trim()));
    if (s.guidance.trim()) known.add('publish');
  } else if (d === 1) {
    for (const t of s.topics) if (t.topic.trim()) (['team', 'projects', 'publish'].includes(t.id) ? known.add(t.id) : extra.push(t.topic.trim()));
  } else if (s.free.trim()) ['team', 'projects', 'publish'].forEach((k) => known.add(k));
  return {known, extra};
}

// ---------- The person's conversation ----------
// Scripted, but adapting: the agent states the house rule instead of asking
// it, words the style question after hearing the team, and leaves out what
// the administrator hid or removed.
type Step = {id: string; say: string; reply: string; ack: string};
const STEPS: Record<string, Omit<Step, 'id'>> = {
  lang: {say: 'Ensin: vastaanko sinulle suomeksi?', reply: 'Suomeksi käy. Koodi ja commit-viestit kuitenkin englanniksi.', ack: 'Selvä: puhutaan suomea, ja kirjoitan koodin ja commit-viestit englanniksi.'},
  team: {say: 'Missä tiimissä työskentelet täällä?', reply: 'Asiakastuessa. Teen välillä pieniä korjauksia tukisivuille.', ack: 'Kiitos. Koska vastauksiani voi päätyä asiakkaille, kirjoitan ne niin, että voit välittää ne sellaisenaan.'},
  style: {say: 'Millaisia vastauksia itse haluat: lyhyitä vai selityksiä siitä, mitä teen?', reply: 'Lyhyitä, mutta kerro, jos teet jotain isompaa.', ack: 'Pidän vastaukset lyhyinä ja kerron, kun teen jotain isompaa.'},
  ask: {say: 'Onko jotain, mitä en saa tehdä kysymättä?', reply: 'Älä poista mitään kysymättä.', ack: 'Kysyn aina ennen kuin poistan mitään.'},
  projects: {say: 'Mitä projekteja teet juuri nyt? Osaan silloin etsiä oikeasta paikasta.', reply: 'Tukisivujen hinnastoa ja käsikirjan ohjeita.', ack: 'Hyvä, katson niitä ensin.'},
  own: {say: 'Viimeiseksi: onko jotain muuta, mitä minun pitäisi tietää sinusta? Kirjaan sen sinun sanoillasi.', reply: 'Opettelen vielä gitiä, joten kerro, mitä komennot tekevät.', ack: ''},
};
const PUBLISH_RULE = 'Täällä muutokset kulkevat aina katselmoinnin kautta, joten teen omat haarat ja pull requestit enkä vie mitään suoraan päähaaraan.';
const HELLO = 'Hei Aino! Teen sinulle muistilapun, jonka luen aina ennen kuin vastaan. Kysyn muutaman asian; minkä tahansa voi ohittaa.';

function noteText(active: Set<string>): string {
  const team = active.has('team');
  const bullets = [
    active.has('lang') ? 'Vastaa minulle suomeksi. Kirjoita koodi ja commit-viestit englanniksi.' : '',
    team ? 'Kirjoita vastaukset niin, että voin välittää ne asiakkaalle.' : '',
    active.has('style') ? 'Vastaa lyhyesti, mutta kerro, jos teet jotain isompaa.' : '',
    active.has('publish') ? 'Älä vie muutoksia suoraan päähaaraan. Tee oma haara ja avaa pull request katselmoitavaksi.' : '',
    active.has('ask') ? 'Kysy ennen kuin poistat mitään.' : '',
  ].filter(Boolean);
  return [
    '# Muistilappu agentille',
    `Olen ${PERSON}.${team ? ' Työskentelen asiakastuessa ja teen välillä pieniä korjauksia tukisivuille.' : ''}`,
    bullets.map((b) => `- ${b}`).join('\n'),
    active.has('projects') ? '## Mitä teen nyt\n\nTukisivujen hinnasto ja käsikirjan ohjeet.' : '',
    active.has('own') ? '## Omin sanoin\n\nOpettelen vielä gitiä, joten kerro, mitä komennot tekevät.' : '',
  ].filter(Boolean).join('\n\n') + '\n';
}

type Script = {agent: string[]; replies: string[]; note: string};
/** The agent's messages: each acknowledges the previous answer, states a rule when one applies, and asks the next thing. */
function scriptFor(d: number, s: Site): Script {
  const {known, extra} = siteTopics(d, s);
  const active = new Set<string>([...HABITAT.filter((h) => s.on[h.id]).map((h) => h.id), ...known]);
  const order = ['lang', 'team', 'style', 'publish', 'ask', 'projects'];
  const steps: (Step | {id: 'publish'})[] = order.filter((k) => active.has(k)).map((k) => (k === 'publish' ? {id: 'publish' as const} : {id: k, ...STEPS[k]}));
  extra.forEach((text, i) => steps.push({id: `extra-${i}`, say: text, reply: 'En osaa vielä sanoa, ohitetaan.', ack: 'Selvä, ohitetaan se.'}));
  if (active.has('own')) steps.push({id: 'own', ...STEPS.own});
  const note = noteText(active);
  const agent: string[] = [];
  const replies: string[] = [];
  let pending = [HELLO];
  for (const st of steps) {
    if (!('say' in st)) { pending.push(PUBLISH_RULE); continue; }
    agent.push([...pending, st.say].join(' '));
    replies.push(st.reply);
    pending = st.ack ? [st.ack] : [];
  }
  agent.push([...pending, 'Tässä muistilappusi. Tallennanko sen? Voit myös pyytää muutoksia.'].join(' ') + `\n\n\`\`\`markdown\n${note}\`\`\``);
  replies.push('Tallenna.');
  return {agent, replies, note};
}
const FINAL = 'Tallensin lapun. Luen sen joka kerta ennen kuin vastaan. Voit muokata sitä milloin tahansa kohdassa Asetukset › Tili › Ohjeet agentille.';

// ---------- Shared pieces ----------
let toastSink: (m: string) => void = () => {};
let viewSink: (v: View) => void = () => {};

function Bubble({who, text}: {who: 'agent' | 'me'; text: string}) {
  return who === 'agent' ? (
    <div data-testid="agent-reply">
      <AssistantMessage streamState="complete" sourceText={text} onCopy={() => {}}>
        <Markdown text={text} />
      </AssistantMessage>
    </div>
  ) : (
    <div data-testid="person-message">
      <UserMessage sourceText={text} onCopy={() => {}}>
        <Markdown text={text} breaks />
      </UserMessage>
    </div>
  );
}

function useSlot(host: RefObject<HTMLElement | null>, selector: string, tag: string, className: string, dep: unknown) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const target = host.current?.querySelector(selector);
    if (!target) return;
    const e = document.createElement(tag);
    e.className = className;
    target.append(e);
    setEl(e);
    return () => { e.remove(); setEl(null); };
  }, [dep]);
  return el;
}

function Compiled({text, label, summary, testid, open = false}: {text: string; label: string; summary: string; testid: string; open?: boolean}) {
  const [expanded, setExpanded] = useState(open);
  return (
    <div className="rq-compiled" data-testid={testid}>
      <Disclosure label={label} summary={summary} expanded={expanded} onToggle={() => setExpanded((x) => !x)}>
        <pre data-testid={`${testid}-text`}>{text}</pre>
      </Disclosure>
    </div>
  );
}

// ---------- Administrator ----------
const DOC: OnboardingDocument = {
  repositories: {mode: 'preselected', defaults: ['example-org/product', 'example-org/handbook']},
  integrations: [{provider: 'google', required: false}],
  ai_account: {offer: 'chatgpt'},
};
const AVAILABILITY: ProviderAvailability = {google: true, microsoft: true, imap: true, caldav: true, carddav: true, dropbox: false};
// A step id no row carries: production then marks no row current while the round's row is selected.
const NO_STEP: OnboardingStep = 'integration:imap';

type EditProps = {site: Site; set: (s: Site) => void};

function HabitatRows({site, set}: EditProps) {
  return (
    <section className="rq-sec" data-testid="rq-habitat">
      <h4 className="rq-h4">{T.habitatHead}</h4>
      <p className="ob-muted">{T.habitatLead}</p>
      <ul className="rq-qlist">
        {HABITAT.map((h) => {
          const on = site.on[h.id];
          return (
            <li key={h.id} className="rq-q" data-testid={`rq-h-${h.id}`} data-off={!on || undefined}>
              <span className="rq-qtext"><strong>{h.text}</strong>{!on ? <small>{T.hiddenTag}</small> : h.id === 'own' ? <small>{T.lastTag}</small> : null}</span>
              <ControlButton data-testid="rq-toggle" size="row" variant="quiet" aria-label={`${on ? T.hide : T.showQ}: ${h.text}`}
                onPress={() => set({...site, on: {...site.on, [h.id]: !on}})}>
                <Icon name={on ? 'eyeOff' : 'eye'} aria-hidden="true" />{on ? T.hide : T.showQ}
              </ControlButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function moveIn<X>(xs: X[], i: number, to: number): X[] { const x = [...xs]; const [it] = x.splice(i, 1); x.splice(to, 0, it); return x; }
function Movers({n, i, name, onMove, onRemove}: {n: number; i: number; name: string; onMove: (to: number) => void; onRemove: () => void}) {
  return (
    <span className="rq-acts">
      <IconButton data-testid="rq-up" size="row" variant="quiet" aria-label={`${T.up}: ${name}`} isDisabled={i === 0} onPress={() => onMove(i - 1)}><Icon name="arrowUp" aria-hidden="true" /></IconButton>
      <IconButton data-testid="rq-down" size="row" variant="quiet" aria-label={`${T.down}: ${name}`} isDisabled={i === n - 1} onPress={() => onMove(i + 1)}><Icon name="arrowDown" aria-hidden="true" /></IconButton>
      <IconButton data-testid="rq-remove" size="row" variant="quiet" className="rq-destructive" aria-label={`${T.remove}: ${name}`} onPress={onRemove}><Icon name="trash" aria-hidden="true" /></IconButton>
    </span>
  );
}
const newId = () => `n${Math.random().toString(36).slice(2, 7)}`;

/** 1 Kysymyslista: one question per row, then optional free guidance. */
function ListSection({site, set}: EditProps) {
  const {list} = site;
  const setList = (l: ListQ[]) => set({...site, list: l});
  return (
    <section className="rq-sec" data-testid="rq-site" data-kind="list">
      <h4 className="rq-h4">{T.listHead}</h4>
      <p className="ob-muted">{T.listLead}</p>
      {list.length ? (
        <ol className="rq-items">
          {list.map((q, i) => (
            <li key={q.id} className="rq-item rq-item-row" data-testid={`rq-item-${q.id}`}>
              <TextField data-testid="rq-question" label={T.questionLabel(i + 1)} value={q.text} onChange={(text) => setList(list.map((x) => (x.id === q.id ? {...x, text} : x)))} />
              <Movers n={list.length} i={i} name={q.text || T.questionLabel(i + 1)} onMove={(to) => setList(moveIn(list, i, to))} onRemove={() => setList(list.filter((x) => x.id !== q.id))} />
            </li>
          ))}
        </ol>
      ) : null}
      <div className="rq-addrow">
        <ControlButton data-testid="rq-add" size="row" variant="secondary" isDisabled={list.length >= MAX_ITEMS} onPress={() => setList([...list, {id: newId(), text: ''}])}>
          <Icon name="plus" aria-hidden="true" />{T.addQuestion}
        </ControlButton>
        {list.length >= MAX_ITEMS ? <span className="ob-muted">{T.max}</span> : null}
      </div>
      <TextArea data-testid="rq-guidance" label={T.guidanceLabel} hint={T.guidanceHint} rows={5} value={site.guidance} onChange={(guidance) => set({...site, guidance})} />
    </section>
  );
}

/** 2 Aiheet: what to find out, why, and what goes on the note. */
function TopicSection({site, set}: EditProps) {
  const {topics} = site;
  const setTopics = (t: Topic[]) => set({...site, topics: t});
  const patch = (id: string, p: Partial<Topic>) => setTopics(topics.map((t) => (t.id === id ? {...t, ...p} : t)));
  return (
    <section className="rq-sec" data-testid="rq-site" data-kind="topics">
      <h4 className="rq-h4">{T.topicsHead}</h4>
      <p className="ob-muted">{T.topicsLead}</p>
      {topics.length ? (
        <ol className="rq-items">
          {topics.map((t, i) => (
            <li key={t.id} className="rq-item rq-card" data-testid={`rq-item-${t.id}`}>
              <div className="rq-card-head">
                <span className="rq-qnum" aria-hidden="true">{i + 1}</span>
                <Movers n={topics.length} i={i} name={t.topic || `${i + 1}`} onMove={(to) => setTopics(moveIn(topics, i, to))} onRemove={() => setTopics(topics.filter((x) => x.id !== t.id))} />
              </div>
              <TextField data-testid="rq-topic" label={T.topicLabel} value={t.topic} onChange={(topic) => patch(t.id, {topic})} />
              <TextArea data-testid="rq-why" rows={2} label={T.whyLabel} value={t.why} onChange={(why) => patch(t.id, {why})} />
              <TextArea data-testid="rq-note" rows={2} label={T.noteLabel} value={t.note} onChange={(note) => patch(t.id, {note})} />
            </li>
          ))}
        </ol>
      ) : null}
      <div className="rq-addrow">
        <ControlButton data-testid="rq-add" size="row" variant="secondary" isDisabled={topics.length >= MAX_ITEMS} onPress={() => setTopics([...topics, {id: newId(), topic: '', why: '', note: ''}])}>
          <Icon name="plus" aria-hidden="true" />{T.addTopic}
        </ControlButton>
        {topics.length >= MAX_ITEMS ? <span className="ob-muted">{T.max}</span> : null}
      </div>
    </section>
  );
}

/** 3 Vapaa ohje: one free text. */
function FreeSection({site, set}: EditProps) {
  return (
    <section className="rq-sec" data-testid="rq-site" data-kind="free">
      <h4 className="rq-h4">{T.freeHead}</h4>
      <p className="ob-muted">{T.freeLead}</p>
      <TextArea data-testid="rq-free" label={T.freeLabel} placeholder={T.freePlaceholder} rows={11} value={site.free} onChange={(free) => set({...site, free})} />
    </section>
  );
}

function hintFor(d: number, s: Site): string {
  const hidden = HABITAT.filter((h) => !s.on[h.id]).length;
  const own = d === 0 ? s.list.filter((q) => q.text.trim()).length : d === 1 ? s.topics.filter((t) => t.topic.trim()).length : s.free.trim() ? 1 : 0;
  const base = !own && !(d === 0 && s.guidance.trim()) ? T.hintNone : d === 0 ? (own ? T.hintList(own) : T.hintFree) : d === 1 ? T.hintTopics(own) : T.hintFree;
  return base + (hidden ? T.hintHidden(hidden) : '');
}

function NotePanel({d, site, set}: EditProps & {d: number}) {
  return (
    <section className="ob-config rq-cfg" data-step="instructions" data-testid="rq-note-panel" aria-label={`${T.step}: asetukset`}>
      <p className="ob-eyebrow">{T.yourSettings}</p>
      <h3>{T.step}</h3>
      <p className="ob-muted">{T.panelLead}</p>
      <HabitatRows site={site} set={set} />
      {d === 0 ? <ListSection site={site} set={set} /> : d === 1 ? <TopicSection site={site} set={set} /> : <FreeSection site={site} set={set} />}
      <Compiled testid="rq-compiled" label={T.compiled} summary={T.compiledSummary} text={compiled(d, site)} />
      <p className="rq-after" data-testid="rq-after"><Icon name="info" width={14} height={14} aria-hidden="true" /><span>{T.after}</span></p>
      <div>
        <ControlButton data-testid="rq-try" size="row" variant="secondary" onPress={() => viewSink('person')}><Icon name="user" aria-hidden="true" />{T.tryAs}</ControlButton>
      </div>
    </section>
  );
}

function routeNumber(doc: OnboardingDocument) {
  return 1 + (doc.repositories.mode === 'skip' ? 0 : 1) + doc.integrations.filter((i) => AVAILABILITY[i.provider] === true).length + (doc.ai_account.offer === 'site_key' ? 0 : 1) + 1;
}

function AdminPage({d}: {d: number}) {
  const [site, setSiteState] = useState<Site>(store[d]);
  const set = (x: Site) => { store[d] = x; setSiteState(x); };
  const [sel, setSel] = useState(true);
  const [step, setStep] = useState<OnboardingStep>(NO_STEP);
  const [doc, setDoc] = useState(DOC);
  const [preview, setPreview] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const row = useSlot(page, '.ob-steplist', 'li', 'rq-row', 0);
  const card = useSlot(page, '.ob-cfg-card', 'div', 'rq-slot', preview);
  return (
    <div className="rq-page rq-admin" data-testid="rq-page" data-side="admin" data-rq-note={sel || undefined} ref={page}>
      <p className="rq-kicker">{T.adminKicker}</p>
      <h1 className="rq-h">{T.adminTitle}</h1>
      <OnboardingSettings doc={doc} availability={AVAILABILITY} step={step}
        onStep={(x) => { setSel(false); setStep(x); }} onChange={setDoc}
        onAddRepository={() => toastSink(T.notInRound)} save={{kind: 'idle'}} onReload={() => {}}
        preview={preview} onPreview={setPreview} host="habitat.example" />
      {row && createPortal(
        <button type="button" data-testid="onboarding-route-instructions" data-shown="true" aria-current={sel ? 'step' : undefined}
          onClick={() => { setSel(true); setStep(NO_STEP); }}>
          <span className="ob-num" aria-hidden="true">{routeNumber(doc)}</span>
          <span className="ob-txt"><strong>{T.step}</strong><small data-testid="onboarding-route-instructions-hint">{hintFor(d, site)}</small></span>
        </button>, row)}
      {card && sel && !preview && createPortal(<NotePanel d={d} site={site} set={set} />, card)}
    </div>
  );
}

// ---------- Person ----------
function PersonOnboarding({d, start}: {d: number; start: number}) {
  const site = store[d];
  const script = scriptFor(d, site);
  const last = script.replies.length;
  const [sent, setSent] = useState<string[]>(() => script.replies.slice(0, Math.min(start, last)));
  const pos = sent.length;
  const done = pos >= last;
  const [draft, setDraft] = useState(script.replies[pos] ?? '');
  const [toolOpen, setToolOpen] = useState(false);
  playAllSink = () => { setSent(script.replies); setDraft(''); };
  const send = () => {
    const text = draft.trim();
    if (!text || done) return;
    setSent([...sent, text]);
    setDraft(script.replies[pos + 1] ?? '');
  };
  return (
    <div className="rq-person-onb" data-testid="rq-page" data-side="person">
      <OnboardingRoute steps={[{id: 'github', note: 'Kirjautunut'}, {id: 'repositories', note: '2 repoa'}, {id: 'ai', note: 'ChatGPT'}, {id: 'instructions'}]}>
        <OnboardingFrame step="instructions">
          <section className="ah-onboarding-step an-step rq-talk" data-testid="instructions-step" data-done={done} aria-labelledby="rq-step-title">
            <header>
              <p className="ah-eyebrow">{T.personEyebrow}</p>
              <h1 id="rq-step-title" tabIndex={-1}>{T.personTitle}</h1>
              <p>{T.personLead}</p>
            </header>
            <Compiled testid="rq-person-instructions" label={T.personSees} summary={T.personSeesSummary} text={compiled(d, site)} />
            <div className="rq-thread" data-testid="step-thread" role="log" aria-label={T.thread}>
              {script.agent.slice(0, pos + 1).map((a, i) => (
                <React.Fragment key={i}>
                  <Bubble who="agent" text={a} />
                  {i < pos ? <Bubble who="me" text={sent[i]} /> : null}
                </React.Fragment>
              ))}
              {done ? (
                <>
                  <div data-testid="rq-write">
                    <ToolRow name={T.toolName} targetText={NOTE_PATH} statusLabel={T.toolDone} state="succeeded" expanded={toolOpen} onToggle={() => setToolOpen((x) => !x)}>
                      <pre className="rq-written">{script.note}</pre>
                    </ToolRow>
                  </div>
                  <Bubble who="agent" text={FINAL} />
                </>
              ) : null}
            </div>
            {done ? (
              <div className="ah-onboarding-actions"><span /><ControlButton data-testid="rq-finish" size="page" variant="primary" onPress={() => toastSink(T.saved)}>{T.finish}</ControlButton></div>
            ) : (
              <>
                <div className="rq-composer" data-testid="rq-composer">
                  <TextArea data-testid="rq-draft" label={T.composerLabel} rows={2} value={draft} onChange={setDraft} onCommit={send} />
                  <ControlButton data-testid="rq-send" size="row" variant="primary" isDisabled={!draft.trim()} onPress={send}><Icon name="up" aria-hidden="true" />{T.send}</ControlButton>
                </div>
                <div className="ah-onboarding-actions"><ControlButton data-testid="step-later" size="row" variant="quiet" onPress={() => toastSink(T.laterToast)}>{T.later}</ControlButton><span /></div>
              </>
            )}
          </section>
        </OnboardingFrame>
      </OnboardingRoute>
    </div>
  );
}
let playAllSink: () => void = () => {};

// ---------- Review chrome ----------
type View = 'admin' | 'person';
const SCEN: Record<View, string[]> = {admin: ['oletus', 'tyhja', 'piilotettu'], person: ['kesken', 'alku', 'valmis']};
const START: Record<string, number> = {alku: 0, kesken: 3, valmis: 99};
const current = {view: (params.get('view') === 'person' ? 'person' : 'admin') as View, s: params.get('s') ?? ''};
if (current.view === 'admin' && SCEN.admin.includes(current.s)) for (let i = 0; i < 3; i++) store[i] = forScenario(current.s);

function App({direction}: {direction: number}) {
  const [view, setView] = useState<View>(current.view);
  const [s, setS] = useState<string>(SCEN[current.view].includes(current.s) ? current.s : SCEN[current.view][0]);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  const switchView = (v: View) => { setView(v); setS(SCEN[v][0]); setGeneration((g) => g + 1); window.scrollTo(0, 0); };
  viewSink = switchView;
  useEffect(() => { current.view = view; current.s = s; }, [view, s]);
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
  const relaunch = (key: string, value: string) => {
    const p = new URLSearchParams(location.search);
    p.set(key, value); p.set('v', String(direction + 1)); p.set('view', view); p.set('s', s);
    location.search = p.toString();
  };
  const pickScenario = (x: string) => { if (view === 'admin') store[direction] = forScenario(x); setS(x); setGeneration((g) => g + 1); };
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction} data-view={view} data-scenario={s}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{T.title}</strong>
        <div className="rq-views" role="group" aria-label={T.view} data-testid="rq-views">
          {(['admin', 'person'] as View[]).map((v) => (
            <button key={v} type="button" data-testid={`rq-view-${v}`} aria-pressed={view === v} onClick={() => switchView(v)}>
              <Icon name={v === 'admin' ? 'shield' : 'user'} />{T.views[v]}
            </button>
          ))}
        </div>
        <label>{T.show} <select data-testid="rq-scenario" value={s} onChange={(e) => pickScenario(e.target.value)}>
          {SCEN[view].map((id) => <option key={id} value={id}>{T.scenarios[id]}</option>)}
        </select></label>
        <label>{T.theme} <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch('theme', e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" data-testid="rq-reset" onClick={() => pickScenario(s)}>{T.reset}</button>
        {view === 'person' ? <button type="button" data-testid="rq-play-all" onClick={() => playAllSink()}>{T.playAll}</button> : null}
        <ol className="rq-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}</strong> {l}</li>)}
        </ol>
      </header>
      <div className="rq-stage">
        {view === 'admin' ? <AdminPage key={`${generation}-${s}`} d={direction} />
          : <PersonOnboarding key={`${generation}-${s}`} d={direction} start={START[s] ?? 0} />}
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
