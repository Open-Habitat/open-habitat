import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter, useLocation, useNavigate} from 'react-router';
import {Dialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import {initialTheme} from '../../lib/view-theme.js';
import '../../lib/picker.css';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/ScheduledWake.css';
import '../../../../web/src/app/WorkspacePage.css';
import {PLACE_ICONS} from '../../../../web/src/components/AdaptiveRail';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Menu} from '../../../../web/src/components/Overlays';
import {QuietSection} from '../../../../web/src/components/QuietSection';
import {Badge} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {WarningBanner} from '../../../../web/src/components/WarningBanner';
import {PiModelsProvider} from '../../../../web/src/app/PiModels';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import './round.css';

// scheduled-agent-runs, round 2 (Jari 29.11.2026: direction A, an
// Ajastukset place in the rail; agents make schedules, not people; each run
// is a new conversation that may refer to earlier runs). The concept is
// issues/scheduled-agent-runs/design.md. There is no create form: an agent
// made every schedule here with `open-habitat agent schedule create`, and
// the conversation that made it shows Habitat's line with Keskeytä and
// Poista. A schedule an agent made is Uusi until the person opens it.
// The picker's axis is how the Ajastukset page shows schedules and runs:
//   A · Lista ja ajot  list of schedules beside one schedule's page with
//                      its runs as a table (round 1's layout).
//   B · Ajonauhat      one column of schedule cards, each with its latest
//                      runs as a strip of conversation chips; a card opens
//                      in place to the full page.
//   C · Aikajana       the runs first: coming runs and done runs of every
//                      schedule on one timeline; a schedule chip narrows
//                      it and shows that schedule's head.
// Everything else is the same in all three: the data, the place and its
// count, the creation line, the run line with its previous-run link, pause,
// run now, delete and Muuta keskustelussa.
// Production, unchanged: AppShell, WorkspaceRail (adaptive places),
// NowSections, QuietSection, WorkspaceNavRow, AgentHeader,
// ConversationFrame, ConversationTimeline, UserMessage, AssistantMessage,
// Composer, WarningBanner, Badge, Menu, ControlButton, Icon, the wake line's
// CSS. Round's own: the place's id and icon (PLACE_ICONS gets `schedules`
// here only), the page in three layouts, the schedule's head, Habitat's
// creation and run lines. No network, no navigation outside the page.

setPersonalLanguage('fi');
(PLACE_ICONS as Record<string, string>).schedules = 'clock';
const noop = () => {};
const NAMES = ['A · Lista ja ajot', 'B · Ajonauhat', 'C · Aikajana'];
const LINES = [
  'A · Lista ja ajot: ajastukset listana vasemmalla, valitun ajastuksen tiedot ja sen ajot taulukkona oikealla.',
  'B · Ajonauhat: jokainen ajastus on kortti, jossa näkyvät sen viimeisimmät ajot nauhana; kortti avautuu paikallaan koko tiedoiksi.',
  'C · Aikajana: ensin ajot, tulevat ja tehdyt, kaikista ajastuksista yhdellä aikajanalla; ajastuksen valinta rajaa janan ja näyttää sen tiedot.',
];
const RECOMMEND = 'Suositus: B. Kortti näyttää yhdellä silmäyksellä, mitä kukin ajastus on tehnyt ja mitä se tekee seuraavaksi, ja agentin luoma uusi ajastus erottuu omana korttinaan. A on tutuin, C paras, kun ajastuksia on paljon.';

// ---------- Time ----------
// The page's "now" is Monday 30.11.2026 at 9.12 in Helsinki (UTC+2).
const at = (s: string) => Date.parse(`2026-${s}+02:00`);
const NOW = at('11-30T09:12:00');
const WD = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'];
const WD_LONG = ['sunnuntai', 'maanantai', 'tiistai', 'keskiviikko', 'torstai', 'perjantai', 'lauantai'];
const local = (ms: number) => new Date(ms + 2 * 3600e3); // read with getUTC*
const hm = (ms: number) => { const d = local(ms); return `${d.getUTCHours()}.${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const dm = (ms: number) => { const d = local(ms); return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`; };
const day = (ms: number) => `${WD[local(ms).getUTCDay()]} ${dm(ms)}`;
const full = (ms: number) => `${day(ms)} klo ${hm(ms)}`;
const ago = (m: number) => Date.now() - m * 60e3;

// ---------- Schedules ----------
type Cadence = 'daily' | 'weekdays' | 'weekly' | 'monthly';
type RunState = 'done' | 'asks' | 'failed' | 'skipped' | 'running';
type Run = {n: number; at: number; state: RunState; started?: number; why?: string; summary?: string};
type Change = {conv: string; title: string; at: number; what: string};
type Schedule = {
  id: string; name: string; ws: string; prompt: string; model: string;
  cadence: Cadence; days: number[]; monthDay: number; time: string; zone: string;
  notify: 'always' | 'attention'; paused?: 'person' | 'failures' | 'agent'; pausedAt?: number;
  made: Change; ask: string; changed?: Change; isNew?: boolean; runs: Run[];
};
const WSS = ['aurinkokello', 'kirjasto-api', 'kotisivu', 'muistiinpanot'];

const SEED: Schedule[] = [
  {
    id: 'links', name: 'Rikkinäiset linkit', ws: 'kotisivu', model: 'oletusmalli', isNew: true,
    prompt: 'Käy sivuston kaikki sivut läpi (`npm run build && npx linkinator dist`). Listaa rikkinäiset linkit sivuittain ja korjaa ilmeiset kirjoitusvirheet omaan haaraansa. Vertaa edelliseen ajoon: kerro, mitkä linkit ovat uusia ja mitkä korjautuivat.',
    cadence: 'monthly', days: [], monthDay: 1, time: '8.00', zone: 'Europe/Helsinki', notify: 'always',
    made: {conv: 'make-links', title: 'Sivuston ylläpito', at: at('11-30T09:03:00'), what: 'loi'},
    ask: 'Tarkistaisitko kerran kuussa, onko sivustolla rikkinäisiä linkkejä? Kerro aina, mikä muuttui edellisestä kerrasta.',
    runs: [],
  },
  {
    id: 'readme', name: 'README-tarkistus', ws: 'kotisivu', model: 'oletusmalli',
    prompt: 'Käy läpi `README.md` ja `docs/kuvat/`. Vertaa niitä sovelluksen nykyiseen käyttöliittymään (`npm run dev`, kuvakaappaukset Playwrightilla). Päivitä vanhentuneet kuvat ja tekstit omaan haaraansa ja kerro, mitä muutit. Älä yhdistä päähaaraan.',
    cadence: 'weekly', days: [1], monthDay: 1, time: '6.00', zone: 'Europe/Helsinki', notify: 'always',
    made: {conv: 'make-readme', title: 'README ja kuvat', at: at('10-29T14:20:00'), what: 'loi'},
    changed: {conv: 'make-readme', title: 'README ja kuvat', at: at('11-09T10:40:00'), what: 'siirsi ajan klo 7.00 → 6.00'},
    ask: 'Voisitko tarkistaa joka maanantaiaamu, vastaavatko README ja kuvakaappaukset sovellusta? Päivitä ne omaan haaraan.',
    runs: [
      {n: 5, at: at('11-30T06:00:00'), state: 'done', summary: 'Kaksi kuvaa päivitetty haaraan readme/30-11'},
      {n: 4, at: at('11-23T06:00:00'), state: 'done', summary: 'Ei muutoksia'},
      {n: 3, at: at('11-16T06:00:00'), state: 'asks', summary: 'Kysyi, kuuluuko vanha asetussivu vielä ohjeeseen'},
      {n: 2, at: at('11-09T06:00:00'), state: 'done', summary: 'Asennusohje päivitetty'},
      {n: 1, at: at('11-02T07:00:00'), state: 'done', summary: 'Ei muutoksia'},
    ],
  },
  {
    id: 'deps', name: 'Riippuvuuksien päivitys', ws: 'kirjasto-api', model: 'gpt-5-mini',
    prompt: 'Aja `npm outdated`. Päivitä patch- ja minor-versiot omaan haaraansa, aja testit ja kerro tulos. Major-versioista vain lista.',
    cadence: 'weekdays', days: [1, 2, 3, 4, 5], monthDay: 1, time: '7.30', zone: 'Europe/Helsinki', notify: 'attention',
    made: {conv: 'make-deps', title: 'Riippuvuudet ajan tasalle', at: at('11-10T10:05:00'), what: 'loi'},
    ask: 'Pidä riippuvuudet ajan tasalla arkiaamuisin, mutta älä häiritse, jos päivitettävää ei ole.',
    runs: [
      {n: 8, at: at('11-30T07:30:00'), state: 'done', summary: 'Ei päivitettävää'},
      {n: 7, at: at('11-27T07:30:00'), state: 'done', summary: '3 päivitystä, testit vihreinä'},
      {n: 6, at: at('11-26T07:30:00'), state: 'done', summary: 'Ei päivitettävää'},
      {n: 5, at: at('11-25T07:30:00'), state: 'asks', summary: 'Kysyi, päivitetäänkö express 5:een'},
      {n: 4, at: at('11-24T07:30:00'), state: 'done', started: at('11-24T08:12:00'), summary: 'Kaksi patch-päivitystä'},
      {n: 0, at: at('11-23T07:30:00'), state: 'skipped', why: 'Palvelin ei ollut käynnissä. Väliin jääneistä ajoista tehtiin vain yksi, ti 24.11. klo 8.12.'},
    ],
  },
  {
    id: 'report', name: 'Viikkokooste', ws: 'muistiinpanot', model: 'claude-sonnet-4-5',
    prompt: 'Kokoa tämän viikon muistiinpanoista (`viikot/`) lyhyt kooste: mitä tehtiin, mikä jäi kesken, mitä ensi viikolla. Lue edellisen viikon kooste ja kerro, mikä siitä jäi yhä kesken. Kirjoita kooste tiedostoon `koosteet/<vuosi>-<viikko>.md`.',
    cadence: 'weekly', days: [5], monthDay: 1, time: '16.00', zone: 'Europe/Helsinki', notify: 'always',
    made: {conv: 'make-report', title: 'Viikkorutiini', at: at('11-06T12:00:00'), what: 'loi'},
    ask: 'Tee minulle perjantaisin viikkokooste muistiinpanoista.',
    runs: [
      {n: 3, at: at('11-27T16:00:00'), state: 'failed', why: 'Mallin käyttökiintiö oli täynnä (claude-sonnet-4-5). Ajoa ei yritetty uudelleen.'},
      {n: 2, at: at('11-20T16:00:00'), state: 'done', summary: 'Kooste kirjoitettu'},
      {n: 1, at: at('11-13T16:00:00'), state: 'done', summary: 'Kooste kirjoitettu'},
    ],
  },
  {
    id: 'backup', name: 'Varmuuskopioiden tarkistus', ws: 'aurinkokello', model: 'oletusmalli',
    prompt: 'Tarkista, että yön varmuuskopio on syntynyt ja palautuu testikantaan. Kerro vain, jos jokin on vialla.',
    cadence: 'daily', days: [0, 1, 2, 3, 4, 5, 6], monthDay: 1, time: '3.00', zone: 'Europe/Helsinki', notify: 'attention',
    paused: 'person', pausedAt: at('11-20T18:40:00'),
    made: {conv: 'make-backup', title: 'Varmuuskopiot', at: at('10-15T09:00:00'), what: 'loi'},
    ask: 'Tarkista joka yö, että varmuuskopio palautuu.',
    runs: [
      {n: 37, at: at('11-20T03:00:00'), state: 'done', summary: 'Varmuuskopio kunnossa'},
      {n: 36, at: at('11-19T03:00:00'), state: 'done', summary: 'Varmuuskopio kunnossa'},
      {n: 35, at: at('11-18T03:00:00'), state: 'done', summary: 'Varmuuskopio kunnossa'},
    ],
  },
];
const clone = (): Schedule[] => JSON.parse(JSON.stringify(SEED));
const convOf = (s: Schedule, r: Run) => `run-${s.id}-${r.n}`;

/** The next run from `from`, in Helsinki time; undefined while paused. */
function nextRun(s: Pick<Schedule, 'cadence' | 'days' | 'monthDay' | 'time' | 'paused'>, from = NOW): number | undefined {
  if (s.paused) return undefined;
  const [h, m] = s.time.split('.').map(Number);
  for (let i = 0; i < 62; i++) {
    const d = local(from + i * 86400e3);
    const cand = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m) - 2 * 3600e3;
    if (cand <= from) continue;
    const wd = d.getUTCDay();
    if (s.cadence === 'daily') return cand;
    if (s.cadence === 'weekdays' && wd >= 1 && wd <= 5) return cand;
    if (s.cadence === 'weekly' && s.days.includes(wd)) return cand;
    if (s.cadence === 'monthly' && d.getUTCDate() === s.monthDay) return cand;
  }
  return undefined;
}
/** Every run due in the next `days` days. */
function coming(s: Schedule, days: number): number[] {
  const out: number[] = [];
  let t = NOW;
  for (;;) { const n = nextRun(s, t); if (!n || n > NOW + days * 86400e3) return out; out.push(n); t = n; }
}
function cadenceText(s: Pick<Schedule, 'cadence' | 'days' | 'monthDay' | 'time'>) {
  if (s.cadence === 'daily') return `Joka päivä klo ${s.time}`;
  if (s.cadence === 'weekdays') return `Arkisin klo ${s.time}`;
  if (s.cadence === 'monthly') return `Kuukauden ${s.monthDay}. päivä klo ${s.time}`;
  const names = [...s.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WD_LONG[d]);
  return names.length === 1 ? `Joka ${names[0]} klo ${s.time}` : `${names.join(', ')} klo ${s.time}`;
}
const NOTIFY = {always: 'Sinun vuorosi aina, kun ajo valmistuu', attention: 'Hiljaiset, paitsi jos agentti kysyy tai ajo epäonnistuu'};
const RUN_LABEL: Record<RunState, string> = {done: 'Valmis', asks: 'Kysyi sinulta', failed: 'Epäonnistui', skipped: 'Ohitettu', running: 'Käynnissä'};
const RUN_TONE = {done: 'success', asks: 'info', failed: 'danger', skipped: 'warning', running: 'info'} as const;
const RUN_ICON: Record<RunState, IconName> = {done: 'check', asks: 'question', failed: 'warning', skipped: 'slash', running: 'run'};

type Health = 'ok' | 'paused' | 'failed';
function health(s: Schedule): Health {
  if (s.paused) return 'paused';
  return s.runs[0]?.state === 'failed' ? 'failed' : 'ok';
}
const HEALTH: Record<Health, {label: string; tone: 'neutral' | 'success' | 'danger'}> = {
  ok: {label: 'Käytössä', tone: 'success'}, paused: {label: 'Keskeytetty', tone: 'neutral'}, failed: {label: 'Viimeisin ajo epäonnistui', tone: 'danger'},
};
const needsYou = (s: Schedule) => s.isNew || health(s) === 'failed' || s.paused === 'failures';
const nextText = (s: Schedule) => { const n = nextRun(s); return n ? `Seuraava ${full(n)}` : s.paused === 'failures' ? 'Keskeytyi epäonnistumisiin' : 'Keskeytetty'; };

// ---------- Scenarios ----------
type SId = 'sivu' | 'ajastus' | 'uusi' | 'luonti' | 'ajo' | 'virhe' | 'tauko' | 'ohitettu';
type Scenario = {label: string; path: string; select?: string; mutate?: (l: Schedule[]) => void};
const SCENARIOS: Record<SId, Scenario> = {
  sivu: {label: 'Ajastukset-sivu', path: '/schedules'},
  ajastus: {label: 'Yksi ajastus ja sen ajot', path: '/schedules/readme', select: 'readme'},
  uusi: {label: 'Agentin juuri luoma ajastus', path: '/schedules/links', select: 'links'},
  luonti: {label: 'Keskustelu, jossa agentti loi ajastuksen', path: '/agents/make-links'},
  ajo: {label: 'Ajo keskusteluna (viittaa edelliseen)', path: '/agents/run-readme-5'},
  virhe: {label: 'Viimeisin ajo epäonnistui', path: '/schedules/report', select: 'report'},
  tauko: {label: 'Keskeytetty ajastus', path: '/schedules/backup', select: 'backup'},
  ohitettu: {label: 'Väliin jäänyt ja myöhässä tehty ajo', path: '/schedules/deps', select: 'deps'},
};
const SIDS = Object.keys(SCENARIOS) as SId[];
const param = new URLSearchParams(location.search);
let initialScenario: SId = (param.get('s') as SId) in SCENARIOS ? param.get('s') as SId : 'sivu';
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
let toast: (s: string) => void = () => {};

// ---------- Shared state and actions ----------
type Store = {
  list: Schedule[];
  set: (fn: (l: Schedule[]) => Schedule[]) => void;
  d: number;
  phone: boolean;
  draft: string;
  setDraft: (s: string) => void;
};
function useActions(store: Store, s: Schedule) {
  const navigate = useNavigate();
  const update = (fn: (x: Schedule) => Schedule) => store.set((l) => l.map((x) => x.id === s.id ? fn(x) : x));
  return {
    seen: () => { if (s.isNew) update((x) => ({...x, isNew: false})); },
    pause: () => { update((x) => ({...x, paused: 'person', pausedAt: NOW})); toast(`${s.name} keskeytetty. Ajoja ei tehdä ennen kuin jatkat.`); },
    resume: () => { update((x) => ({...x, paused: undefined, pausedAt: undefined})); const n = nextRun({...s, paused: undefined}); toast(`${s.name} jatkuu. Seuraava ajo ${n ? full(n) : '–'}.`); },
    runNow: () => {
      const n = (s.runs[0]?.n ?? 0) + 1;
      update((x) => ({...x, isNew: false, runs: [{n, at: NOW, state: 'running'}, ...x.runs]}));
      toast('Ajo aloitettu uutena keskusteluna. Se näkyy Käynnissä-osiossa.');
    },
    remove: () => { store.set((l) => l.filter((x) => x.id !== s.id)); toast(`${s.name} poistettu. Sen ajot jäävät keskusteluiksi.`); navigate('/schedules'); },
    change: () => {
      store.setDraft(`Muutetaan ajastusta ${s.name} (sch_${s.id}): `);
      navigate(`/agents/${s.made.conv}`);
    },
    openRun: (r: Run) => navigate(`/agents/${convOf(s, r)}`),
    openMade: () => navigate(`/agents/${s.made.conv}`),
  };
}

function StateBadge({s}: {s: Schedule}) {
  const h = HEALTH[health(s)];
  return <span className="aa-badges" data-testid="schedule-state" data-state={health(s)}>
    {s.isNew ? <span data-testid="schedule-new-badge"><Badge label="Uusi" tone="info" /></span> : null}
    <Badge label={h.label} tone={h.tone} />
  </span>;
}
function RunBadge({r}: {r: Run}) {
  const late = r.started && r.state !== 'skipped';
  return <span className="aa-badges"><Badge label={RUN_LABEL[r.state]} tone={RUN_TONE[r.state]} />{late ? <Badge label="Myöhässä" tone="warning" /> : null}</span>;
}
const runText = (r: Run) => r.state === 'running' ? 'Agentti työskentelee.' : r.started ? `${r.summary}. Aloitettiin vasta ${full(r.started)}.` : r.summary ?? r.why;

/** "Agentti loi … keskustelussa X": who made it and who last changed it. */
function MadeBy({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  return (
    <p className="aa-made" data-testid="schedule-made">
      <Icon name="agent" aria-hidden="true" />
      <span>Agentti loi tämän {full(s.made.at)} keskustelussa{' '}
        <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="schedule-made-link" onPress={a.openMade}>{s.made.title}</ControlButton>
        {s.changed ? <>. Viimeksi muutettu {day(s.changed.at)}: agentti {s.changed.what}.</> : '.'}
      </span>
    </p>
  );
}

function Actions({store, s, compact}: {store: Store; s: Schedule; compact?: boolean}) {
  const a = useActions(store, s);
  const [deleting, setDeleting] = useState(false);
  const running = s.runs[0]?.state === 'running';
  return (
    <div className="aa-actions" data-testid="schedule-actions">
      {compact ? null : <ControlButton data-testid="schedule-run-now" size="row" variant="secondary" isDisabled={running} onPress={a.runNow}><Icon name="run" />Aja nyt</ControlButton>}
      {s.paused
        ? <ControlButton data-testid="schedule-resume" size="row" variant="secondary" onPress={a.resume}><Icon name="restore" />Jatka</ControlButton>
        : <ControlButton data-testid="schedule-pause" size="row" variant="secondary" onPress={a.pause}><Icon name="stop" />Keskeytä</ControlButton>}
      <Menu label={`Ajastuksen ${s.name} toiminnot`} trigger={<Icon name="more" />} triggerPresentation="icon" triggerTestId="schedule-more" placement="bottom end"
        items={[
          ...(compact ? [{id: 'run', label: 'Aja nyt', icon: <Icon name="run" />}] : []),
          {id: 'change', label: 'Muuta keskustelussa', icon: <Icon name="message" />},
          {id: 'delete', label: 'Poista…', icon: <Icon name="trash" />},
        ]}
        onAction={(k) => { setTimeout(() => k === 'run' ? a.runNow() : k === 'change' ? a.change() : setDeleting(true)); }} />
      {deleting ? <DeleteDialog s={s} onCancel={() => setDeleting(false)} onConfirm={() => { setDeleting(false); a.remove(); }} /> : null}
    </div>
  );
}

function DeleteDialog({s, onCancel, onConfirm}: {s: Schedule; onCancel: () => void; onConfirm: () => void}) {
  const runs = s.runs.filter((r) => r.state !== 'skipped').length;
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) onCancel(); }}>
      <Modal className="ah-modal">
        <Dialog className="ah-dialog" role="alertdialog" data-testid="delete-dialog" aria-label={`Poista ${s.name}`}>
          <Heading slot="title">Poistetaanko {s.name}?</Heading>
          <p>Ajastus poistuu, eikä uusia ajoja tehdä. {runs ? <>Aiemmat {runs} ajoa jäävät tavallisiksi keskusteluiksi työtilaan <code>{s.ws}</code>.</> : 'Sillä ei ole vielä ajoja.'} Agentti voi luoda sen uudelleen, jos pyydät.</p>
          <div className="ah-dialog-actions">
            <ControlButton data-testid="delete-cancel" size="page" variant="secondary" autoFocus onPress={onCancel}>Peruuta</ControlButton>
            <ControlButton data-testid="delete-confirm" size="page" variant="danger" onPress={onConfirm}>Poista ajastus</ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function Banner({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  const skipped = s.runs.find((r) => r.state === 'skipped' && r.at > NOW - 8 * 86400e3);
  if (s.paused === 'failures') return null;
  if (health(s) === 'failed') return (
    <WarningBanner data-testid="banner-failed" tone="danger" title={`Ajo ${full(s.runs[0].at)} epäonnistui`}
      actions={<ControlButton size="row" variant="secondary" onPress={() => a.openRun(s.runs[0])}>Avaa ajo</ControlButton>}>
      {s.runs[0].why} Ajastus jatkuu: {nextText(s).toLowerCase()}. Kolmannen peräkkäisen epäonnistumisen jälkeen se keskeytyy itse.
    </WarningBanner>
  );
  if (skipped) return <WarningBanner data-testid="banner-missed" tone="neutral" title={`Ajo ${full(skipped.at)} jäi väliin`}>{skipped.why}</WarningBanner>;
  return null;
}

function Facts({s}: {s: Schedule}) {
  const next = nextRun(s);
  const facts: [string, ReactNode][] = [
    ['Työtila', <code key="w">~/src/{s.ws}</code>],
    ['Malli', <code key="m">{s.model}</code>],
    ['Toistuu', `${cadenceText(s)} (Helsinki)`],
    ['Seuraava ajo', next ? full(next) : `Ei ajoja: keskeytit ${s.pausedAt ? day(s.pausedAt) : ''}`],
    ['Kun ajo valmistuu', NOTIFY[s.notify]],
    ['Tunniste', <code key="i">sch_{s.id}</code>],
  ];
  return <dl className="aa-facts" data-testid="schedule-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

function Prompt({s}: {s: Schedule}) {
  return (
    <section className="aa-prompt" aria-label="Ohje">
      <h3>Ohje jokaisen ajon alkuun</h3>
      <blockquote data-testid="schedule-prompt"><Markdown text={s.prompt} /></blockquote>
    </section>
  );
}

function RunTable({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  return (
    <section className="aa-runs" aria-label="Ajot">
      <h3>Ajot</h3>
      <p className="aa-note">Jokainen ajo on oma keskustelunsa. Ajastuksen poistaminen ei poista niitä.</p>
      {s.runs.length ? (
        <ol className="aa-run-list" data-testid="run-list">
          {s.runs.map((r) => (
            <li key={`${r.n}-${r.at}`} className="aa-run" data-state={r.state}>
              <span className="aa-run-when">{full(r.at)}</span>
              <RunBadge r={r} />
              <span className="aa-run-text">{runText(r)}</span>
              {r.state !== 'skipped' ? (
                <ControlButton className="aa-run-open" size="inline" variant="quiet" data-testid={`run-open-${s.id}-${r.n}`} onPress={() => a.openRun(r)}>Avaa keskustelu</ControlButton>
              ) : <span className="aa-run-open aa-note">Ei keskustelua</span>}
            </li>
          ))}
        </ol>
      ) : <p className="aa-empty-runs" data-testid="run-list">Ei vielä ajoja. Ensimmäinen ajo {full(nextRun(s) ?? NOW)}.</p>}
    </section>
  );
}

/** The run strip of direction B: one chip per run, each a conversation. */
function RunStrip({store, s, max}: {store: Store; s: Schedule; max: number}) {
  const a = useActions(store, s);
  const runs = s.runs.slice(0, max);
  const next = nextRun(s);
  return (
    <ol className="aa-strip" data-testid="run-strip" aria-label={`${s.name}: viimeisimmät ajot`}>
      {next ? <li className="aa-chip aa-chip-next"><span className="aa-chip-when">{day(next)}</span><span className="aa-chip-state"><Icon name="clock" aria-hidden="true" />Seuraava</span></li> : null}
      {runs.map((r) => {
        const body = <><span className="aa-chip-when">{day(r.at)}</span><span className="aa-chip-state"><Icon name={RUN_ICON[r.state]} aria-hidden="true" />{RUN_LABEL[r.state]}</span></>;
        return (
          <li key={`${r.n}-${r.at}`}>
            {r.state === 'skipped'
              ? <span className="aa-chip" data-state={r.state} title={r.why}>{body}</span>
              : <button type="button" className="aa-chip" data-state={r.state} data-testid={`run-open-${s.id}-${r.n}`} aria-label={`${day(r.at)}: ${RUN_LABEL[r.state]}, avaa keskustelu`} onClick={() => a.openRun(r)}>{body}</button>}
          </li>
        );
      })}
      {!runs.length ? <li className="aa-note aa-strip-empty">Ei vielä ajoja.</li> : null}
    </ol>
  );
}

// ---------- A · Lista ja ajot ----------
function ListRow({store, s, current, onOpen}: {store: Store; s: Schedule; current: boolean; onOpen: () => void}) {
  const last = s.runs[0];
  return (
    <li>
      <button type="button" className="aa-row" data-testid={`schedule-open-${s.id}`} data-state={health(s)} data-new={s.isNew ? '' : undefined} aria-current={current ? 'true' : undefined} onClick={onOpen}>
        <span className="aa-row-name">{s.name}</span>
        <span className="aa-row-state"><StateBadge s={s} /></span>
        <span className="aa-row-meta"><Icon name="folder" /><code>{s.ws}</code><span aria-hidden="true">·</span><span>{cadenceText(s)}</span></span>
        <span className="aa-row-meta">
          {nextText(s)}
          {last ? <><span aria-hidden="true">·</span>Edellinen {day(last.at)} {RUN_LABEL[last.state].toLowerCase()}</> : <><span aria-hidden="true">·</span>Agentti loi {day(s.made.at)}</>}
        </span>
      </button>
    </li>
  );
}

function Detail({store, s, onBack}: {store: Store; s: Schedule; onBack?: () => void}) {
  return (
    <article className="aa-detail" data-testid="schedule-detail" data-schedule={s.id} aria-labelledby={`aa-t-${s.id}`}>
      {onBack ? <ControlButton className="aa-back" variant="quiet" size="row" presentation="back" data-testid="schedule-back" onPress={onBack}>Ajastukset</ControlButton> : null}
      <header className="aa-detail-head">
        <div className="aa-detail-title"><h2 id={`aa-t-${s.id}`} tabIndex={-1}>{s.name}</h2><StateBadge s={s} /></div>
        <Actions store={store} s={s} />
      </header>
      <MadeBy store={store} s={s} />
      <Banner store={store} s={s} />
      <Facts s={s} />
      <Prompt s={s} />
      <RunTable store={store} s={s} />
    </article>
  );
}

function PageHead({store}: {store: Store}) {
  const attention = store.list.filter(needsYou).length;
  return (
    <header className="aa-page-head">
      <h1 tabIndex={-1} data-testid="schedules-title">Ajastukset</h1>
      <p className="aa-note">Työ, jonka agentit tekevät puolestasi toistuvasti. {store.list.filter((s) => !s.paused).length} käytössä{attention ? `, ${attention} vaatii huomiota` : ''}. Uuden ajastuksen saat pyytämällä agenttia missä tahansa keskustelussa.</p>
    </header>
  );
}

function PageA({store, id}: {store: Store; id?: string}) {
  const navigate = useNavigate();
  const sel = store.list.find((s) => s.id === id) ?? (store.phone ? undefined : store.list.find((s) => s.id === 'readme') ?? store.list[0]);
  const open = (s: Schedule) => { if (s.isNew) store.set((l) => l.map((x) => x.id === s.id ? {...x, isNew: false} : x)); navigate(`/schedules/${s.id}`); };
  const showList = !store.phone || !id;
  return (
    <section className="aa-page aa-page-a" data-testid="schedules-page">
      {showList ? (
        <div className="aa-page-list">
          <PageHead store={store} />
          <ul className="aa-list" data-testid="schedule-list">
            {store.list.map((s) => <ListRow key={s.id} store={store} s={s} current={sel?.id === s.id} onOpen={() => open(s)} />)}
          </ul>
        </div>
      ) : null}
      {sel && (!store.phone || id) ? (
        <div className="aa-page-detail"><Detail store={store} s={sel} onBack={store.phone ? () => navigate('/schedules') : undefined} /></div>
      ) : null}
    </section>
  );
}

// ---------- B · Ajonauhat ----------
function Card({store, s, open, onToggle}: {store: Store; s: Schedule; open: boolean; onToggle: () => void}) {
  return (
    <article className="aa-card" data-testid="schedule-detail" data-schedule={s.id} data-open={open ? '' : undefined} data-new={s.isNew ? '' : undefined} data-state={health(s)} aria-labelledby={`aa-t-${s.id}`}>
      <header className="aa-card-head">
        <div className="aa-detail-title">
          <h2 id={`aa-t-${s.id}`}>
            <button type="button" className="aa-card-toggle" data-testid={`schedule-open-${s.id}`} aria-expanded={open} onClick={onToggle}>
              <Icon name={open ? 'down' : 'forward'} aria-hidden="true" />{s.name}
            </button>
          </h2>
          <StateBadge s={s} />
        </div>
        <Actions store={store} s={s} compact={!open} />
      </header>
      <p className="aa-row-meta aa-card-meta"><Icon name="folder" /><code>{s.ws}</code><span aria-hidden="true">·</span>{cadenceText(s)}<span aria-hidden="true">·</span>{nextText(s)}</p>
      {s.isNew && !open ? <MadeBy store={store} s={s} /> : null}
      {open ? (
        <div className="aa-card-body">
          <MadeBy store={store} s={s} />
          <Banner store={store} s={s} />
          <Facts s={s} />
          <Prompt s={s} />
          <RunTable store={store} s={s} />
        </div>
      ) : <RunStrip store={store} s={s} max={store.phone ? 3 : 6} />}
    </article>
  );
}

function PageB({store, id}: {store: Store; id?: string}) {
  const navigate = useNavigate();
  const toggle = (s: Schedule) => {
    if (s.isNew) store.set((l) => l.map((x) => x.id === s.id ? {...x, isNew: false} : x));
    navigate(id === s.id ? '/schedules' : `/schedules/${s.id}`);
  };
  return (
    <section className="aa-page aa-page-b" data-testid="schedules-page">
      <PageHead store={store} />
      <div className="aa-cards" data-testid="schedule-list">
        {store.list.map((s) => <Card key={s.id} store={store} s={s} open={id === s.id} onToggle={() => toggle(s)} />)}
      </div>
    </section>
  );
}

// ---------- C · Aikajana ----------
type Item = {s: Schedule; at: number; r?: Run};
function PageC({store, id}: {store: Store; id?: string}) {
  const navigate = useNavigate();
  const sel = store.list.find((s) => s.id === id);
  const shown = sel ? [sel] : store.list;
  const upcoming: Item[] = shown.flatMap((s) => coming(s, sel ? 35 : 7).map((t) => ({s, at: t}))).sort((a, b) => a.at - b.at).slice(0, sel ? 6 : 10);
  const done: Item[] = shown.flatMap((s) => s.runs.map((r) => ({s, at: r.at, r}))).filter((x) => sel || x.at > NOW - 8 * 86400e3).sort((a, b) => b.at - a.at);
  const pick = (s?: Schedule) => {
    if (s?.isNew) store.set((l) => l.map((x) => x.id === s.id ? {...x, isNew: false} : x));
    navigate(s && s.id !== id ? `/schedules/${s.id}` : '/schedules');
  };
  return (
    <section className="aa-page aa-page-c" data-testid="schedules-page">
      <PageHead store={store} />
      <div className="aa-chips" role="group" aria-label="Rajaa ajastukseen" data-testid="schedule-list">
        <button type="button" className="aa-filter" aria-pressed={!sel} data-testid="schedule-all" onClick={() => pick()}>Kaikki</button>
        {store.list.map((s) => (
          <button key={s.id} type="button" className="aa-filter" aria-pressed={sel?.id === s.id} data-testid={`schedule-open-${s.id}`} data-state={health(s)} onClick={() => pick(s)}>
            {s.name}{s.isNew ? <span className="aa-filter-mark">Uusi</span> : health(s) === 'paused' ? <span className="aa-filter-mark aa-filter-quiet">Keskeytetty</span> : health(s) === 'failed' ? <span className="aa-filter-mark aa-filter-bad">Epäonnistui</span> : null}
          </button>
        ))}
      </div>
      {sel ? (
        <article className="aa-detail aa-c-head" data-testid="schedule-detail" data-schedule={sel.id} aria-labelledby={`aa-t-${sel.id}`}>
          <header className="aa-detail-head">
            <div className="aa-detail-title"><h2 id={`aa-t-${sel.id}`} tabIndex={-1}>{sel.name}</h2><StateBadge s={sel} /></div>
            <Actions store={store} s={sel} />
          </header>
          <MadeBy store={store} s={sel} />
          <Banner store={store} s={sel} />
          <Facts s={sel} />
          <details className="aa-c-prompt"><summary>Ohje jokaisen ajon alkuun</summary><blockquote data-testid="schedule-prompt"><Markdown text={sel.prompt} /></blockquote></details>
        </article>
      ) : (
        store.list.filter((s) => s.isNew).map((s) => (
          <aside key={s.id} className="aa-c-new" data-testid={`new-note-${s.id}`}>
            <MadeBy store={store} s={s} />
            <ControlButton size="row" variant="secondary" onPress={() => pick(s)}>Avaa ajastus</ControlButton>
          </aside>
        ))
      )}
      <section className="aa-tl" aria-label="Tulossa">
        <h3>Tulossa</h3>
        {upcoming.length ? <ol className="aa-tl-list" data-testid="timeline-coming">{upcoming.map((x) => <TimelineRow key={`${x.s.id}-${x.at}`} store={store} x={x} named={!sel} />)}</ol>
          : <p className="aa-note">Ei tulevia ajoja{sel?.paused ? ': ajastus on keskeytetty' : ''}.</p>}
      </section>
      <section className="aa-tl" aria-label="Tehdyt">
        <h3>Tehdyt</h3>
        {done.length ? <ol className="aa-tl-list" data-testid="run-list">{done.map((x) => <TimelineRow key={`${x.s.id}-${x.at}`} store={store} x={x} named={!sel} />)}</ol>
          : <p className="aa-note" data-testid="run-list">Ei vielä ajoja.</p>}
      </section>
    </section>
  );
}

function TimelineRow({store, x, named}: {store: Store; x: Item; named: boolean}) {
  const a = useActions(store, x.s);
  const r = x.r;
  return (
    <li className="aa-tl-row" data-state={r?.state ?? 'coming'}>
      <span className="aa-tl-when">{full(x.at)}</span>
      <span className="aa-tl-what">
        {named ? <strong>{x.s.name}</strong> : null}
        {r ? <RunBadge r={r} /> : <Badge label={x.s.made.at > NOW - 86400e3 && !x.s.runs.length ? 'Ensimmäinen ajo' : 'Ajastettu'} tone="neutral" />}
        <span className="aa-run-text">{r ? runText(r) : <><code>{x.s.ws}</code></>}</span>
      </span>
      {r && r.state !== 'skipped'
        ? <ControlButton className="aa-run-open" size="inline" variant="quiet" data-testid={`run-open-${x.s.id}-${r.n}`} onPress={() => a.openRun(r)}>Avaa keskustelu</ControlButton>
        : <span className="aa-run-open" />}
    </li>
  );
}

// ---------- Conversations ----------
const MODEL = (m: string) => <ControlButton size="inline" variant="quiet" className="aa-model" onPress={() => toast('Mallin valinta ei ole tässä vedoksessa.')}>{m}</ControlButton>;

/** Habitat's line under the reply that made a schedule. */
function MadeLine({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const next = nextRun(s);
  return (
    <aside className="ah-wake-line aa-run-line aa-made-line" role="note" data-testid="made-line" data-state={s.paused ? 'paused' : 'ok'}>
      <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
      <span className="ah-wake-line-who">Open Habitat</span>{' '}
      <span>
        Agentti loi ajastuksen <strong>{s.name}</strong>: {cadenceText(s).toLowerCase()} työtilassa <code>{s.ws}</code>.{' '}
        {next ? <>Ensimmäinen ajo {full(next)}.</> : <>Ajastus on keskeytetty.</>}
        <span className="aa-line-actions" data-testid="made-actions">
          <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="made-open" onPress={() => { a.seen(); navigate(`/schedules/${s.id}`); }}>Avaa ajastus</ControlButton>
          {s.paused
            ? <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="made-resume" onPress={a.resume}>Jatka</ControlButton>
            : <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="made-pause" onPress={a.pause}>Keskeytä</ControlButton>}
          <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="made-delete" onPress={() => setDeleting(true)}>Poista…</ControlButton>
        </span>
      </span>
      {deleting ? <DeleteDialog s={s} onCancel={() => setDeleting(false)} onConfirm={() => { setDeleting(false); store.set((l) => l.filter((x) => x.id !== s.id)); toast(`${s.name} poistettu.`); }} /> : null}
    </aside>
  );
}

function MadeConversation({store, conv}: {store: Store; conv: string}) {
  const s = store.list.find((x) => x.made.conv === conv);
  const title = s?.made.title ?? SEED.find((x) => x.made.conv === conv)?.made.title ?? 'Keskustelu';
  const ws = s?.ws ?? SEED.find((x) => x.made.conv === conv)?.ws ?? 'kotisivu';
  const seed = SEED.find((x) => x.made.conv === conv)!;
  const t = seed.made.at;
  const reply = `Loin ajastuksen **${seed.name}** (\`sch_${seed.id}\`). Se aloittaa ${cadenceText(seed).toLowerCase()} uuden keskustelun työtilaan \`${seed.ws}\` ja antaa sille ohjeen:\n\n> ${seed.prompt}\n\nJokainen ajo näkee edellisen ajon keskustelun, joten voin verrata tuloksia kerrasta toiseen. Voit keskeyttää tai poistaa ajastuksen alta tai Ajastukset-sivulta, ja muutokset onnistuvat pyytämällä minua.`;
  const items = [
    {id: 'u', content: <UserMessage sourceText={seed.ask} time={hm(t - 60e3)} onCopy={noop}><Markdown text={seed.ask} /></UserMessage>},
    {id: 'a', content: <AssistantMessage time={hm(t)} streamState="complete" onCopy={noop}><Markdown text={reply} /></AssistantMessage>},
    {id: 'line', content: s ? <MadeLine store={store} s={s} /> : (
      <aside className="ah-wake-line aa-run-line" role="note" data-testid="made-line" data-state="deleted">
        <Icon name="clock" className="ah-wake-icon" aria-hidden="true" /><span className="ah-wake-line-who">Open Habitat</span>{' '}
        <span>Ajastus <strong>{seed.name}</strong> on poistettu. Sen ajot ovat tavallisina keskusteluina.</span>
      </aside>
    )},
  ];
  return (
    <div className="aa-frame" data-testid="made-conversation">
      <ConversationFrame>
        <AgentHeader title={title} workspaceLabel={ws} workspaceHref={`/workspaces/ws_${ws}`} activityLabel="Valmis" activityKind="success"
          controlLabel="" detailsExpanded={false} onToggleDetails={noop} detailsFacts={[{label: 'Työtila', value: `~/src/${ws}`}]} />
        <ConversationStream><ConversationTimeline state="ready" items={items} onJumpToLatest={noop} /></ConversationStream>
        <Composer value={store.draft} onChange={store.setDraft} activity="idle" selectedWorkingMode="follow_up" onModeChange={noop}
          onSendNow={() => { store.setDraft(''); toast('Agentti muuttaisi ajastusta ja kertoisi, mitä muutti.'); }} onSteer={noop} onFollowUp={noop} onInterrupt={noop} csrf="prototype" modelPicker={MODEL(seed.model)} />
      </ConversationFrame>
    </div>
  );
}

const REPLY: Record<string, string> = {
  'run-readme-5': 'Kävin läpi README:n ja `docs/kuvat/`-hakemiston ja vertasin niitä sovellukseen. Luin myös edellisen ajon (ma 23.11.): silloin muutoksia ei tarvittu.\n\n- **Päivitetty:** `docs/kuvat/etusivu.avif` ja `docs/kuvat/asetukset.avif` (uusi sivupalkki ja Tuotokset-paikka, jotka tulivat 23.11. jälkeen).\n- **Teksti:** asennusohjeen Node-versio 20 → 22.\n- Muutokset ovat haarassa `readme/30-11`. En yhdistänyt sitä päähaaraan.',
  'run-report-3': 'Mallin käyttökiintiö on täynnä (claude-sonnet-4-5). Pyyntöä ei käsitelty.',
};

function RunConversation({store, conv}: {store: Store; conv: string}) {
  const navigate = useNavigate();
  const [field, setField] = useState('');
  const m = /^run-(.+)-(\d+)$/.exec(conv);
  const s = store.list.find((x) => x.id === m?.[1]) ?? SEED.find((x) => x.id === m?.[1]);
  const r = s?.runs.find((x) => String(x.n) === m?.[2]);
  if (!s || !r) return <p className="aa-empty">Keskustelua ei löydy.</p>;
  const live = store.list.some((x) => x.id === s.id);
  const prev = s.runs.find((x) => x.n < r.n && x.state !== 'skipped');
  const working = r.state === 'running';
  const failed = r.state === 'failed';
  const time = hm(r.started ?? r.at);
  const reply = REPLY[conv] ?? (failed ? r.why : `${r.summary}.`) ?? '';
  const items = [
    {id: 'line', content: (
      <aside className="ah-wake-line aa-run-line" role="note" data-testid="run-line" data-late={r.started ? '' : undefined}>
        <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
        <span className="ah-wake-line-who">Open Habitat</span>{' '}
        <span>
          aloitti ajastetun ajon <strong>{s.name}</strong> ({r.n}. ajo) {r.started ? <>vasta {full(r.started)}, vaikka se oli ajastettu {full(r.at)}: palvelin ei ollut käynnissä.</> : <>{full(r.at)}.</>}{' '}
          {prev ? <>Edellinen ajo:{' '}
            <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="run-line-prev" onPress={() => navigate(`/agents/${convOf(s, prev)}`)}>{day(prev.at)}, {RUN_LABEL[prev.state].toLowerCase()}</ControlButton>.</> : <>Tämä on ensimmäinen ajo.</>}{' '}
          {live ? <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="run-line-schedule" onPress={() => navigate(`/schedules/${s.id}`)}>Avaa ajastus</ControlButton> : <>Ajastus on poistettu.</>}
        </span>
      </aside>
    )},
    {id: 'prompt', content: <UserMessage sourceText={s.prompt} time={time} onCopy={noop}><Markdown text={s.prompt} /></UserMessage>},
    ...(working ? [] : [{id: 'reply', content: (
      <AssistantMessage time={failed ? time : hm((r.started ?? r.at) + 11 * 60e3)} streamState={failed ? 'failed' : 'complete'} onCopy={noop}><Markdown text={reply} /></AssistantMessage>
    )}]),
  ];
  return (
    <div className="aa-frame" data-testid="run-conversation" data-run={r.state} data-conv={conv}>
      <ConversationFrame>
        <AgentHeader title={`${s.name} · ${day(r.at)}`} workspaceLabel={s.ws} workspaceHref={`/workspaces/ws_${s.ws}`}
          activityLabel={working ? 'Työskentelee' : failed ? 'Epäonnistui' : 'Valmis'} activityKind={working ? 'working' : failed ? 'error' : 'success'} activityAnimated={working}
          controlLabel="" detailsExpanded={false} onToggleDetails={noop}
          detailsFacts={[{label: 'Työtila', value: `~/src/${s.ws}`}, {label: 'Ajastus', value: `${s.name} (sch_${s.id})`}]} />
        <ConversationStream>
          <ConversationTimeline state="ready" items={items} latestWorking={working} latestDuration={working ? '1 min' : undefined} onJumpToLatest={noop} />
        </ConversationStream>
        <Composer value={field} onChange={setField} activity={working ? 'working' : 'idle'} selectedWorkingMode="follow_up" onModeChange={noop}
          onSendNow={() => setField('')} onSteer={noop} onFollowUp={noop} onInterrupt={noop} csrf="prototype" modelPicker={MODEL(s.model)} />
      </ConversationFrame>
    </div>
  );
}

// ---------- Rail ----------
function Rail({store, path}: {store: Store; path: string}) {
  const navigate = useNavigate();
  const find = (id: string) => store.list.find((s) => s.id === id) ?? SEED.find((s) => s.id === id)!;
  const readme = find('readme'), report = find('report'), deps = find('deps'), links = find('links');
  const base = {controlLabel: '', activity: 'idle'};
  const conv = (id: string) => `/agents/${id}`;
  const runRow = (s: Schedule, r: Run, extra: object) => ({
    ...base, agentId: convOf(s, r), href: conv(convOf(s, r)), title: `${s.name} · ${day(r.at)}`,
    workspaceId: `ws_${s.ws}`, workspaceName: s.ws, selected: path === conv(convOf(s, r)), ...extra,
  });
  const running = store.list.flatMap((s) => s.runs[0]?.state === 'running' ? [runRow(s, s.runs[0], {activity: 'working', activityLabel: 'Työskentelee', detail: `${s.ws} · Ajastettu ajo · Työskentelee`})] : []);
  const yours = [
    {...base, agentId: links.made.conv, href: conv(links.made.conv), title: links.made.title, activityLabel: 'Uusi vastaus', attentionLabel: 'Uusi', workspaceId: 'ws_kotisivu', workspaceName: 'kotisivu', detail: 'kotisivu · Loi ajastuksen', selected: path === conv(links.made.conv), changedAt: ago(9)},
    runRow(readme, readme.runs.find((r) => r.n === 5)!, {activityLabel: 'Uusi vastaus', attentionLabel: 'Uusi', detail: `${readme.ws} · Ajastettu ajo · Uusi vastaus`, changedAt: ago(192)}),
    runRow(report, report.runs[0], {activityLabel: 'Epäonnistui', failed: true, detail: `${report.ws} · Ajastettu ajo epäonnistui`, changedAt: ago(3 * 1440)}),
  ];
  running.push({...base, agentId: 'pi:w', href: conv('w'), title: 'Laskutusnäkymän taulukko', activity: 'working', activityLabel: 'Työskentelee', workspaceId: 'ws_aurinkokello', workspaceName: 'aurinkokello', detail: 'aurinkokello · Työskentelee'} as never);
  const quiet = [
    runRow(deps, deps.runs[0], {activity: 'closed', activityLabel: 'Valmis', detail: `${deps.ws} · Ajastettu ajo · Valmis`, changedAt: ago(100)}),
    runRow(readme, readme.runs.find((r) => r.n === 4)!, {activity: 'closed', activityLabel: 'Valmis', detail: `${readme.ws} · Ajastettu ajo · Valmis`, changedAt: ago(7 * 1440)}),
    {...base, agentId: 'pi:q', href: conv('q'), title: 'Muistiinpanojen haku', activity: 'closed', activityLabel: 'Valmis', workspaceId: 'ws_muistiinpanot', workspaceName: 'muistiinpanot', changedAt: ago(2 * 1440)},
  ];
  const attention = store.list.filter(needsYou).length;
  const go = (href: string) => navigate(href);
  // biome-ignore lint/suspicious/noExplicitAny: the round's own place id; its icon is patched above.
  const places: any[] = [
    {id: 'shares', testId: 'rail-shares', label: 'Tuotokset', href: '/shares', onNavigate: () => toast('Tuotokset ei ole tässä vedoksessa.'), current: false},
    {id: 'schedules', testId: 'rail-schedules', label: 'Ajastukset', href: '/schedules', onNavigate: go, current: path.startsWith('/schedules'), count: attention ? String(attention) : undefined, said: attention ? `Ajastukset, ${attention} vaatii huomiota` : undefined},
  ];
  const workspaces = WSS.map((w) => ({id: `ws_${w}`, name: w}));
  const phoneRow = store.phone ? (
    <div className="ah-rail-home-row">
      <button type="button" className="ah-rail-home aa-phone-place" data-testid="rail-schedules" aria-current={path.startsWith('/schedules') ? 'page' : undefined} onClick={() => go('/schedules')}>
        <Icon name="clock" /><span className="ah-rail-home-label">Ajastukset</span>
        {attention ? <span className="ah-rail-place-count">{attention}</span> : null}
      </button>
    </div>
  ) : undefined;
  return (
    <WorkspaceRail adaptive={{places, search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}} phoneLayout={store.phone}
      collapsed={false} serverLabel="habitat.example" connectionLabel="Yhteydessä" connectionTone="success" filterValue="" resultSummary="4 työtilaa" listState="ready"
      pages={phoneRow} onToggle={noop} onFilter={noop} onRefresh={noop}
      now={
        // biome-ignore lint/suspicious/noExplicitAny: synthetic rows.
        <NowSections workspaces={workspaces} yours={yours as any} running={running as any}
          quiet={<QuietSection choice={{sort: 'newest', workspace: null}} workspaces={workspaces} rows={quiet as any} />} />
      }>
      {WSS.map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/ws_${w}`} selected={path.startsWith(`/workspaces/ws_${w}`)} />)}
    </WorkspaceRail>
  );
}

// ---------- The page ----------
function Page({store}: {store: Store}) {
  const {pathname} = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  let main: ReactNode;
  let title = 'Ajastukset';
  if (parts[0] === 'schedules') {
    const P = [PageA, PageB, PageC][store.d];
    main = <P store={store} id={parts[1]} />;
  } else if (parts[0] === 'agents' && parts[1]?.startsWith('make-')) { title = 'Keskustelu'; main = <MadeConversation store={store} conv={parts[1]} />; }
  else if (parts[0] === 'agents' && parts[1]?.startsWith('run-')) { title = 'Ajastettu ajo'; main = <RunConversation key={parts[1]} store={store} conv={parts[1]} />; }
  else main = <p className="aa-empty">Tämä näkymä ei ole vedoksessa. Avaa Ajastukset sivupalkista tai ajastettu ajo Sinun vuorosi -osiosta.</p>;
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle={title} rail={<Rail store={store} path={pathname} />} main={main} />
    </StatusBellProvider>
  );
}

// ---------- Review chrome ----------
const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/pi/models') return json({schema_version: 1, catalog_status: 'native_cached', models: []});
  return new Response('', {status: 404});
};

const phoneQuery = () => matchMedia('(max-width: 800px)').matches;

function App({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [sid, setSid] = useState<SId>(initialScenario);
  const fresh = (id: SId) => { const l = clone(); SCENARIOS[id].mutate?.(l); const sel = SCENARIOS[id].select; return sel ? l.map((s) => s.id === sel ? {...s, isNew: false} : s) : l; };
  const [list, setList] = useState<Schedule[]>(() => fresh(initialScenario));
  const [gen, setGen] = useState(0);
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [phone, setPhone] = useState(phoneQuery());
  const bar = useRef<HTMLElement>(null);
  toast = setNote;
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { const m = matchMedia('(max-width: 800px)'); const f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 3600); return () => clearTimeout(id); }, [note]);
  const choose = (next: SId) => {
    initialScenario = next; setSid(next); setList(fresh(next)); setNote(''); setDraft(''); setGen((g) => g + 1);
    const url = new URL(location.href); url.searchParams.set('s', next); history.replaceState(null, '', url);
  };
  const store: Store = {list, d: direction, phone, draft, setDraft, set: (fn) => setList((l) => fn(l))};
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction} data-scenario={sid}>
      <header className="rq-bar" ref={bar}>
        <strong>Ajastetut ajot 2</strong>
        <label>Tilanne <select id="scenario" value={sid} onChange={(e) => choose(e.target.value as SId)}>
          {SIDS.map((id) => <option key={id} value={id}>{SCENARIOS[id].label}</option>)}</select></label>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="rq-state">Nyt: ma 30.11.2026 klo 9.12</span>
        <ol className="rq-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
      </header>
      <div className="rq-stage">
        <PiModelsProvider key={`${gen}-${sid}`} enabled={false}>
          <MemoryRouter key={`${gen}-${sid}`} initialEntries={[SCENARIOS[sid].path]}>
            <Page store={store} />
          </MemoryRouter>
        </PiModelsProvider>
      </div>
      {note ? <p className="rq-toast" role="status" data-testid="rq-toast">{note}</p> : null}
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// Keep the shared reference wiring intact: its stage writes become React commits.
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
