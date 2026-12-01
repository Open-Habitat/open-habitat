import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter, useLocation, useNavigate} from 'react-router';
import {Dialog, Heading, Modal, ModalOverlay, Popover} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import {initialTheme} from '../../lib/view-theme.js';
import '../../lib/picker.css';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Rewind.css';
import '../../../../web/src/components/ScheduledWake.css';
import '../../../../web/src/app/WorkspacePage.css';
import {PLACE_ICONS} from '../../../../web/src/components/AdaptiveRail';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Disclosure, Menu, Tabs} from '../../../../web/src/components/Overlays';
import {QuietSection} from '../../../../web/src/components/QuietSection';
import {Badge} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {PiModelsProvider} from '../../../../web/src/app/PiModels';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import './round.css';

// scheduled-agent-runs, round 4 (Jari 29.11.2026 on round 3: all three
// directions are weak. The schedule's record must centre on the prompt,
// what the agent is told to do, and on when it runs; everything else is
// looked at on demand or shown compactly. The top-right button must be the
// product's standard one). Round 2's A layout stays: schedules on the left,
// the selected schedule on the right. Every direction draws the same hero:
// the cadence in large type with the next run, and the prompt in full.
// The picker's one axis is how the secondary details (runs, who made it
// and last change, model, notify, limits, id) are reached:
//   1 · Kuvakkeet     a row of quiet icon buttons under the prompt, each
//                     with a tooltip that already says the fact; pressing
//                     opens a popover with the whole detail.
//   2 · Avattavat     a compact line of the essentials, then three closed
//                     production Disclosures (Ajot, Alkuperä, Asetukset)
//                     whose summaries say the gist.
//   3 · Sivupaneeli   one Tiedot button in the header opens a side sheet
//                     (a bottom sheet on a phone) with production Tabs:
//                     Ajot and Tiedot. The page itself is only the hero.
// The header's ⋯ is production's icon Menu exactly as the conversation
// header and the message menu use it: Menu with triggerPresentation="icon",
// an Icon "more" trigger and a trigger class that hides the generic menu
// chevron (here `ah-rewind-more`, the global one of those classes), with
// text-only items like the conversation menu. Round 3 passed no such class,
// so the chevron drew an odd corner beside the dots, and its item icons
// stacked above their labels.
// Production, unchanged: AppShell, WorkspaceRail, NowSections,
// QuietSection, WorkspaceNavRow, AgentHeader, ConversationFrame,
// ConversationTimeline, UserMessage, AssistantMessage, Composer, Badge,
// Menu, Disclosure, Tabs, ControlButton (with its tooltip), Icon, the wake
// line's CSS. No network, no navigation outside the page.

setPersonalLanguage('fi');
(PLACE_ICONS as Record<string, string>).schedules = 'clock';
const noop = () => {};
const NAMES = ['1 · Kuvakkeet', '2 · Avattavat', '3 · Sivupaneeli'];
const LINES = [
  '1 · Kuvakkeet: ohjeen alla on rivi hiljaisia kuvakkeita (ajot, kuka loi, muutos, malli, ilmoitus, rajat). Vihje kertoo asian jo osoittaessa, ja painallus avaa sen kokonaan.',
  '2 · Avattavat: ohjeen alla on yksi tiivis rivi ja kolme suljettua osiota (Ajot, Alkuperä, Asetukset), joiden yhteenveto kertoo pääasian.',
  '3 · Sivupaneeli: sivulla on vain aika ja ohje. Otsikon Tiedot-painike avaa sivupaneelin (puhelimessa alapaneelin), jossa ovat välilehdet Ajot ja Tiedot.',
];
const RECOMMEND = 'Suositus: 2. Ohje ja aika ovat sivun ainoa iso asia, mutta ajojen tila näkyy yhteenvedosta avaamatta mitään, ja sama toimii puhelimessa ilman vihjeitä. 1 on tiivein, mutta kuvakkeiden merkitys pitää oppia. 3 pitää sivun puhtaimpana, mutta ajot ovat aina yhden painalluksen päässä.';
// ---------- Time ----------
// The page's "now" is Monday 30.11.2026 at 7.36 in Helsinki (UTC+2); the
// dependency run that started at 7.30 is still going.
const at = (s: string) => Date.parse(`2026-${s}+02:00`);
const NOW = at('11-30T07:36:00');
const LOADED = Date.now();
const WD = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'];
const WD_LONG = ['sunnuntai', 'maanantai', 'tiistai', 'keskiviikko', 'torstai', 'perjantai', 'lauantai'];
const local = (ms: number) => new Date(ms + 2 * 3600e3); // read with getUTC*
const hm = (ms: number) => { const d = local(ms); return `${d.getUTCHours()}.${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const dm = (ms: number) => { const d = local(ms); return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`; };
const day = (ms: number) => `${WD[local(ms).getUTCDay()]} ${dm(ms)}`;
const full = (ms: number) => `${day(ms)} klo ${hm(ms)}`;
const ago = (m: number) => Date.now() - m * 60e3;
const mins = (ms: number) => Math.max(0, Math.round(ms / 60e3));
const minText = (m: number) => m < 1 ? 'alle minuutin' : `${m} min`;

// ---------- Schedules ----------
type Cadence = 'daily' | 'weekdays' | 'weekly' | 'monthly';
type RunState = 'done' | 'asks' | 'failed' | 'skipped' | 'running';
// A run as `agent schedule-run list` would give it, plus what the run's own
// conversation already holds natively: its title and recap (`title`, `did`),
// its last reply (`reply`), Pi's error (`error`) and the current step.
type Run = {
  key: string; n?: number; at: number; state: RunState; started?: number; ended?: number;
  why?: string; title?: string; did?: string[]; reply?: string; error?: string; step?: string;
  question?: string; catchUp?: string;
};
type Change = {conv: string; title: string; at: number; what: string};
type Schedule = {
  id: string; name: string; ws: string; prompt: string; model: string;
  cadence: Cadence; days: number[]; monthDay: number; time: string; zone: string;
  notify: 'always' | 'attention'; paused?: 'person' | 'failures' | 'agent'; pausedAt?: number;
  made: Change; ask: string; changed?: Change; isNew?: boolean; runs: Run[];
};
const WSS = ['aurinkokello', 'kirjasto-api', 'kotisivu', 'muistiinpanot'];
const done = (key: number, start: string, end: string, title: string, did: string[], reply: string): Run =>
  ({key: String(key), n: key, at: at(start), started: at(start), ended: at(end), state: 'done', title, did, reply});

const SEED: Schedule[] = [
  {
    id: 'deps', name: 'Riippuvuuksien päivitys', ws: 'kirjasto-api', model: 'gpt-5-mini',
    prompt: 'Aja `npm outdated`. Päivitä patch- ja minor-versiot omaan haaraansa, aja testit ja kerro tulos. Major-versioista vain lista. Vertaa edelliseen ajoon.',
    cadence: 'weekdays', days: [1, 2, 3, 4, 5], monthDay: 1, time: '7.30', zone: 'Europe/Helsinki', notify: 'attention',
    made: {conv: 'make-deps', title: 'Riippuvuudet ajan tasalle', at: at('11-10T10:05:00'), what: 'loi'},
    ask: 'Pidä riippuvuudet ajan tasalla arkiaamuisin, mutta älä häiritse, jos päivitettävää ei ole.',
    runs: [
      {key: '9', n: 9, at: at('11-30T07:30:00'), started: at('11-30T07:30:00'), state: 'running', step: 'Ajaa testejä: `npm test` (138/214)',
        title: 'Päivittää kahta pakettia', did: ['Löysi 2 minor-päivitystä: `pino` 9.5 → 9.6 ja `zod` 3.24 → 3.25', 'Teki haaran `deps/30-11`']},
      done(8, '11-27T07:30:00', '11-27T07:44:00', '3 päivitystä, testit vihreinä',
        ['Päivitti `express-rate-limit` 7.4 → 7.5, `pino` 9.4 → 9.5 ja `zod` 3.23 → 3.24', 'Testit vihreinä (214/214)', 'Haara `deps/27-11`, ei yhdistetty päähaaraan', 'Major-päivitys odottaa yhä: `express` 5'],
        'Päivitin kolme pakettia, ja testit menivät läpi.\n\n- `express-rate-limit` 7.4 → 7.5, `pino` 9.4 → 9.5, `zod` 3.23 → 3.24\n- Testit: 214/214 vihreinä\n- Muutokset ovat haarassa `deps/27-11`. En yhdistänyt sitä päähaaraan.\n\nEdellinen onnistunut ajo (ke 25.11.) kysyi `express` 5:stä; kysymys on yhä auki, joten jätin sen ennalleen.'),
      {key: '7', n: 7, at: at('11-26T07:30:00'), started: at('11-26T07:30:00'), ended: at('11-26T07:30:20'), state: 'failed',
        why: 'Mallin käyttökiintiö oli täynnä (gpt-5-mini). Ajoa ei yritetty uudelleen.',
        error: '429 usage limit reached for gpt-5-mini. Try again after 12:00.', title: 'Ei valmistunut'},
      {key: '6', n: 6, at: at('11-25T07:30:00'), started: at('11-25T07:30:00'), ended: at('11-25T07:39:00'), state: 'asks',
        title: 'Kysyi, päivitetäänkö express 5:een', question: 'Päivitetäänkö `express` 4.21 → 5.1? Se on major-versio, ja kaksi reittiä pitää kirjoittaa uudelleen.',
        did: ['Löysi yhden major-päivityksen: `express` 4.21 → 5.1', 'Muita päivityksiä ei ollut', 'Ei muuttanut mitään'],
        reply: 'Päivitettävää oli vain yksi major-versio, joten en muuttanut mitään.\n\n`express` 4.21 → 5.1 vaatisi kahden reitin uudelleenkirjoituksen (`routes/search.js`, `routes/admin.js`).\n\n**Päivitetäänkö `express` 5:een?** Jos vastaat kyllä, teen sen omaan haaraansa seuraavassa ajossa.'},
      {...done(5, '11-24T08:12:00', '11-24T08:24:00', 'Kaksi patch-päivitystä',
        ['Päivitti `pino` 9.4.0 → 9.4.1 ja `undici` 6.21.0 → 6.21.1', 'Testit vihreinä (214/214)', 'Haara `deps/24-11`'],
        'Tein kaksi patch-päivitystä, ja testit menivät läpi.\n\n- `pino` 9.4.0 → 9.4.1, `undici` 6.21.0 → 6.21.1\n- Haara `deps/24-11`\n\nAjo alkoi myöhässä, joten tarkistin myös eilisen väliin jääneen ajon osuuden: muuta päivitettävää ei ollut.'), at: at('11-24T07:30:00')},
      {key: 'ohitettu-23-11', at: at('11-23T07:30:00'), state: 'skipped', why: 'Palvelin ei ollut käynnissä.', catchUp: '5', title: 'Jäi väliin'},
      done(4, '11-20T07:30:00', '11-20T07:33:00', 'Ei päivitettävää', ['`npm outdated` ei löytänyt päivityksiä', 'Ei muuttanut mitään'],
        'Päivitettävää ei ollut. `npm outdated` ei löytänyt yhtään uudempaa versiota.'),
    ],
  },
  {
    id: 'links', name: 'Rikkinäiset linkit', ws: 'kotisivu', model: 'oletusmalli', isNew: true,
    prompt: 'Käy sivuston kaikki sivut läpi (`npm run build && npx linkinator dist`). Listaa rikkinäiset linkit sivuittain ja korjaa ilmeiset kirjoitusvirheet omaan haaraansa. Vertaa edelliseen ajoon: kerro, mitkä linkit ovat uusia ja mitkä korjautuivat.',
    cadence: 'monthly', days: [], monthDay: 1, time: '8.00', zone: 'Europe/Helsinki', notify: 'always',
    made: {conv: 'make-links', title: 'Sivuston ylläpito', at: at('11-29T20:40:00'), what: 'loi'},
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
      done(5, '11-30T06:00:00', '11-30T06:11:00', 'Kaksi kuvaa päivitetty', ['Päivitti `docs/kuvat/etusivu.avif` ja `asetukset.avif`', 'Asennusohjeen Node-versio 20 → 22', 'Haara `readme/30-11`'],
        'Päivitin kaksi kuvaa ja yhden rivin asennusohjetta.\n\n- `docs/kuvat/etusivu.avif` ja `docs/kuvat/asetukset.avif` (uusi sivupalkki)\n- Asennusohjeen Node-versio 20 → 22\n- Haara `readme/30-11`. En yhdistänyt sitä päähaaraan.'),
      done(4, '11-23T06:00:00', '11-23T06:07:00', 'Ei muutoksia', ['README ja kuvat vastasivat sovellusta'], 'Muutoksia ei tarvittu: README ja kuvat vastaavat sovellusta.'),
      done(3, '11-16T06:00:00', '11-16T06:09:00', 'Asetussivun kuva päivitetty', ['Päivitti `docs/kuvat/asetukset.avif`'], 'Päivitin asetussivun kuvan. Haara `readme/16-11`.'),
    ],
  },
  {
    id: 'report', name: 'Viikkokooste', ws: 'muistiinpanot', model: 'claude-sonnet-4-5',
    prompt: 'Kokoa tämän viikon muistiinpanoista (`viikot/`) lyhyt kooste: mitä tehtiin, mikä jäi kesken, mitä ensi viikolla. Lue edellisen viikon kooste ja kerro, mikä siitä jäi yhä kesken. Kirjoita kooste tiedostoon `koosteet/<vuosi>-<viikko>.md`.',
    cadence: 'weekly', days: [5], monthDay: 1, time: '16.00', zone: 'Europe/Helsinki', notify: 'always',
    made: {conv: 'make-report', title: 'Viikkorutiini', at: at('11-06T12:00:00'), what: 'loi'},
    ask: 'Tee minulle perjantaisin viikkokooste muistiinpanoista.',
    runs: [
      {key: '3', n: 3, at: at('11-27T16:00:00'), started: at('11-27T16:00:00'), ended: at('11-27T16:00:15'), state: 'failed',
        why: 'Mallin käyttökiintiö oli täynnä (claude-sonnet-4-5). Ajoa ei yritetty uudelleen.', error: '429 rate_limit_error: usage limit reached for claude-sonnet-4-5.', title: 'Ei valmistunut'},
      done(2, '11-20T16:00:00', '11-20T16:06:00', 'Kooste kirjoitettu', ['Kirjoitti `koosteet/2026-47.md`', 'Kesken edelliseltä viikolta: laskutusnäkymä'], 'Kirjoitin koosteen tiedostoon `koosteet/2026-47.md`. Edelliseltä viikolta on yhä kesken laskutusnäkymä.'),
      done(1, '11-13T16:00:00', '11-13T16:05:00', 'Kooste kirjoitettu', ['Kirjoitti `koosteet/2026-46.md`'], 'Kirjoitin koosteen tiedostoon `koosteet/2026-46.md`.'),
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
      done(37, '11-20T03:00:00', '11-20T03:04:00', 'Varmuuskopio kunnossa', ['Palautti yön kopion testikantaan'], 'Varmuuskopio on kunnossa ja palautuu.'),
      done(36, '11-19T03:00:00', '11-19T03:04:00', 'Varmuuskopio kunnossa', ['Palautti yön kopion testikantaan'], 'Varmuuskopio on kunnossa ja palautuu.'),
    ],
  },
];
const clone = (): Schedule[] => JSON.parse(JSON.stringify(SEED));
const convOf = (s: Schedule, r: Run) => `run-${s.id}-${r.key}`;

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
function cadenceText(s: Pick<Schedule, 'cadence' | 'days' | 'monthDay' | 'time'>) {
  if (s.cadence === 'daily') return `Joka päivä klo ${s.time}`;
  if (s.cadence === 'weekdays') return `Arkisin klo ${s.time}`;
  if (s.cadence === 'monthly') return `Kuukauden ${s.monthDay}. päivä klo ${s.time}`;
  const names = [...s.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WD_LONG[d]);
  return names.length === 1 ? `Joka ${names[0]} klo ${s.time}` : `${names.join(', ')} klo ${s.time}`;
}
const NOTIFY = {always: 'Sinun vuorosi aina, kun ajo valmistuu', attention: 'Hiljaiset, paitsi jos agentti kysyy tai ajo epäonnistuu'};
const RUN_LABEL: Record<RunState, string> = {done: 'Valmis', asks: 'Kysyi sinulta', failed: 'Epäonnistui', skipped: 'Jäi väliin', running: 'Käynnissä'};
const RUN_TONE = {done: 'success', asks: 'info', failed: 'danger', skipped: 'warning', running: 'info'} as const;
const RUN_ICON: Record<RunState, IconName> = {done: 'check', asks: 'question', failed: 'warning', skipped: 'slash', running: 'run'};

type Health = 'ok' | 'paused' | 'failed';
function health(s: Schedule): Health {
  if (s.paused) return 'paused';
  const last = s.runs.find((r) => r.state !== 'running');
  return last?.state === 'failed' && s.runs[0] === last ? 'failed' : 'ok';
}
const HEALTH: Record<Health, {label: string; tone: 'neutral' | 'success' | 'danger'}> = {
  ok: {label: 'Käytössä', tone: 'success'}, paused: {label: 'Keskeytetty', tone: 'neutral'}, failed: {label: 'Viimeisin ajo epäonnistui', tone: 'danger'},
};
const needsYou = (s: Schedule) => s.isNew || health(s) === 'failed' || s.paused === 'failures';
const nextText = (s: Schedule) => { const n = nextRun(s); return n ? `Seuraava ${full(n)}` : s.paused === 'failures' ? 'Keskeytyi epäonnistumisiin' : 'Keskeytetty'; };

// ---------- One run, the words every direction draws from ----------
const late = (r: Run) => !!r.started && r.started - r.at > 5 * 60e3;
const older = (s: Schedule, r: Run) => s.runs[s.runs.indexOf(r) + 1];
const newer = (s: Schedule, r: Run) => s.runs[s.runs.indexOf(r) - 1];
const prevReal = (s: Schedule, r: Run) => s.runs.slice(s.runs.indexOf(r) + 1).find((x) => x.state !== 'skipped');
const nextReal = (s: Schedule, r: Run) => s.runs.slice(0, s.runs.indexOf(r)).reverse().find((x) => x.state !== 'skipped');
const byKey = (s: Schedule, k?: string) => s.runs.find((r) => r.key === k);
const runName = (r: Run) => r.n ? `${r.n}. ajo` : 'Väliin jäänyt ajo';
const durationText = (r: Run) => r.state === 'running' ? '' : r.state === 'skipped' ? 'ei aloitettu' : r.state === 'failed' && r.ended && r.started && r.ended - r.started < 60e3 ? 'pysähtyi heti' : r.ended && r.started ? minText(mins(r.ended - r.started)) : '';
const elapsedText = (since: number) => minText(mins(NOW - since + (Date.now() - LOADED)));
/** "valmis: 3 päivitystä…": a short reference to another run. */
const refText = (r: Run) => `${day(r.at)}, ${RUN_LABEL[r.state].toLowerCase()}${r.title && r.state !== 'failed' && r.state !== 'skipped' ? `: ${r.title.charAt(0).toLowerCase()}${r.title.slice(1)}` : ''}`;
/** The outcome as one sentence, without the state word. */
function outcome(r: Run): string {
  if (r.state === 'failed') return r.why?.split('. ')[0] ?? 'Ajo epäonnistui';
  if (r.state === 'skipped') return r.why?.replace(/\.$/, '') ?? 'Ajoa ei tehty';
  if (r.state === 'running') return r.step?.replace(/`/g, '') ?? 'Agentti työskentelee';
  return r.title ?? '';
}
/** The first sentence of the agent's own last reply. */
function firstSentence(r: Run): string | undefined {
  if (!r.reply) return undefined;
  const line = r.reply.split('\n')[0].replace(/\*\*|`/g, '');
  const m = /^(.+?[.?!])(\s|$)/.exec(line);
  return m ? m[1] : line;
}
/** When, said once: the start, and how late it was if it was late. */
function whenText(r: Run) {
  if (late(r)) return `${full(r.started!)}, ajastettu klo ${hm(r.at)}`;
  return full(r.at);
}
/** What happened after a failure, in the person's terms. */
function afterFailure(s: Schedule, r: Run) {
  const next = nextReal(s, r);
  if (next) return <>Ajastus jatkoi: seuraava ajo {day(next.at)} {next.state === 'running' ? 'on käynnissä' : RUN_LABEL[next.state].toLowerCase()}.</>;
  const n = nextRun(s);
  return <>Ajastus jatkuu: {n ? `seuraava ajo ${full(n)}` : 'se on keskeytetty'}. Kolmannen peräkkäisen epäonnistumisen jälkeen se keskeytyy itse.</>;
}

/** The running time; only its text updates, so buttons beside it stay put. */
function Elapsed({since}: {since: number}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const id = setInterval(() => { if (ref.current) ref.current.textContent = elapsedText(since); }, 10e3);
    return () => clearInterval(id);
  }, [since]);
  return <span ref={ref} data-testid="run-elapsed">{elapsedText(since)}</span>;
}

// ---------- Scenarios ----------
// A pane in the path (`/schedules/deps/runs`) opens that secondary detail in
// whatever way the direction reaches it: the popover, the disclosure or the
// sheet's tab.
type Pane = 'runs' | 'origin' | 'settings';
const PANES: Pane[] = ['runs', 'origin', 'settings'];
type SId = 'ajastus' | 'ajot' | 'muutettu' | 'virhe' | 'kiinni' | 'uusi' | 'keskustelu';
type Scenario = {label: string; path: string; select?: string};
const SCENARIOS: Record<SId, Scenario> = {
  ajastus: {label: 'Ajastus (ajo käynnissä)', path: '/schedules/deps', select: 'deps'},
  ajot: {label: 'Ajot avattuna', path: '/schedules/deps/runs', select: 'deps'},
  muutettu: {label: 'Agentti muutti ajastusta', path: '/schedules/readme', select: 'readme'},
  virhe: {label: 'Viimeisin ajo epäonnistui', path: '/schedules/report', select: 'report'},
  kiinni: {label: 'Keskeytetty ajastus', path: '/schedules/backup', select: 'backup'},
  uusi: {label: 'Uusi ajastus ilman ajoja', path: '/schedules/links'},
  keskustelu: {label: 'Ajon keskustelu', path: '/agents/run-deps-8'},
};
const SIDS = Object.keys(SCENARIOS) as SId[];
const param = new URLSearchParams(location.search);
let initialScenario: SId = (param.get('s') as SId) in SCENARIOS ? param.get('s') as SId : 'ajastus';
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
let toast: (s: string) => void = () => {};
const MAX_ACTIVE = 20;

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
    pause: () => { update((x) => ({...x, paused: 'person', pausedAt: NOW})); toast(`${s.name} keskeytetty. Ajoja ei tehdä ennen kuin jatkat.`); },
    resume: () => { update((x) => ({...x, paused: undefined, pausedAt: undefined})); const n = nextRun({...s, paused: undefined}); toast(`${s.name} jatkuu. Seuraava ajo ${n ? full(n) : '–'}.`); },
    runNow: () => {
      const n = (s.runs.find((r) => r.n)?.n ?? 0) + 1;
      update((x) => ({...x, isNew: false, runs: [{key: String(n), n, at: NOW, started: NOW, state: 'running', step: 'Lukee ohjetta'}, ...x.runs]}));
      toast('Ajo aloitettu uutena keskusteluna. Se näkyy Ajoissa ja Käynnissä-osiossa.');
    },
    remove: () => { store.set((l) => l.filter((x) => x.id !== s.id)); toast(`${s.name} poistettu. Sen ajot jäävät keskusteluiksi.`); navigate('/schedules'); },
    change: () => { store.setDraft(`Muutetaan ajastusta ${s.name} (sch_${s.id}): `); navigate(`/agents/${s.made.conv}`); },
    copyId: () => toast(`Tunniste sch_${s.id} kopioitu.`),
    openConv: (r: Run) => navigate(`/agents/${convOf(s, r)}`),
    openMade: () => navigate(`/agents/${s.made.conv}`),
    pane: (p?: Pane) => navigate(p ? `/schedules/${s.id}/${p}` : `/schedules/${s.id}`, {replace: true}),
  };
}

function StateBadge({s}: {s: Schedule}) {
  const h = HEALTH[health(s)];
  const running = s.runs[0]?.state === 'running';
  return <span className="aa-badges" data-testid="schedule-state" data-state={health(s)}>
    {s.isNew ? <span data-testid="schedule-new-badge"><Badge label="Uusi" tone="info" /></span> : null}
    {running ? <Badge label="Ajo käynnissä" tone="info" /> : <Badge label={h.label} tone={h.tone} />}
  </span>;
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

/** The header's actions: two everyday buttons and production's ⋯ menu. */
function Actions({store, s, extra}: {store: Store; s: Schedule; extra?: ReactNode}) {
  const a = useActions(store, s);
  const [deleting, setDeleting] = useState(false);
  const running = s.runs[0]?.state === 'running';
  return (
    <div className="aa-actions" data-testid="schedule-actions">
      {extra}
      <ControlButton data-testid="schedule-run-now" size="row" variant="secondary" isDisabled={running} title={running ? 'Ajo on jo käynnissä' : undefined} onPress={a.runNow}><Icon name="run" />Aja nyt</ControlButton>
      {s.paused
        ? <ControlButton data-testid="schedule-resume" size="row" variant="secondary" onPress={a.resume}><Icon name="restore" />Jatka</ControlButton>
        : <ControlButton data-testid="schedule-pause" size="row" variant="secondary" onPress={a.pause}><Icon name="stop" />Keskeytä</ControlButton>}
      <Menu label={`Ajastuksen ${s.name} toiminnot`} trigger={<Icon name="more" />} triggerPresentation="icon" triggerClassName="ah-rewind-more" triggerTestId="schedule-more" placement="bottom end"
        items={[
          {id: 'change', label: 'Muuta keskustelussa'},
          {id: 'copy', label: `Kopioi tunniste sch_${s.id}`},
          {id: 'delete', label: 'Poista…', danger: true},
        ]}
        onAction={(k) => { setTimeout(() => k === 'change' ? a.change() : k === 'copy' ? a.copyId() : setDeleting(true)); }} />
      {deleting ? <DeleteDialog s={s} onCancel={() => setDeleting(false)} onConfirm={() => { setDeleting(false); a.remove(); }} /> : null}
    </div>
  );
}

// ---------- The hero: when it runs and what the agent is told ----------
function nextLine(s: Schedule) {
  const n = nextRun(s);
  if (n) return <>Seuraava ajo <strong>{full(n)}</strong></>;
  if (s.paused === 'failures') return <>Ei ajoja: keskeytyi kolmeen epäonnistumiseen</>;
  return <>Ei ajoja: keskeytit {s.pausedAt ? day(s.pausedAt) : ''}</>;
}
function Hero({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  return (
    <section className="rs-hero" aria-label="Ajastus">
      <div className="rs-when" data-testid="schedule-when" data-paused={s.paused ? '' : undefined}>
        <Icon name="clock" className="rs-when-icon" aria-hidden="true" />
        <div>
          <p className="rs-when-main">{cadenceText(s)}</p>
          <p className="rs-when-sub">{nextLine(s)}<span aria-hidden="true"> · </span>työtilassa <code>{s.ws}</code><span aria-hidden="true"> · </span>Helsingin aikaa</p>
        </div>
      </div>
      <section className="rs-prompt" aria-labelledby={`rs-p-${s.id}`}>
        <h3 id={`rs-p-${s.id}`}>Agentti saa joka ajossa tämän ohjeen</h3>
        <div className="rs-prompt-text" data-testid="schedule-prompt"><Markdown text={s.prompt} /></div>
        <ControlButton size="inline" variant="quiet" className="rs-change" data-testid="schedule-change" onPress={a.change}><Icon name="message" />Muuta ohjetta tai aikaa keskustelussa</ControlButton>
      </section>
    </section>
  );
}

// ---------- Secondary details: the same content, reached three ways ----------
const lastDone = (s: Schedule) => s.runs.find((r) => r.state !== 'running');
function runsSummary(s: Schedule) {
  if (!s.runs.length) { const n = nextRun(s); return n ? `Ei vielä ajoja; ensimmäinen ${full(n)}` : 'Ei vielä ajoja'; }
  const count = s.runs.filter((r) => r.n).length;
  const r = s.runs[0];
  const l = lastDone(s);
  const head = `${count} ${count === 1 ? 'ajo' : 'ajoa'}`;
  if (r.state === 'running') return `${head} · nyt käynnissä${l ? `, edellinen ${day(l.at)} ${RUN_LABEL[l.state].toLowerCase()}` : ''}`;
  return `${head} · viimeisin ${day(r.at)} ${RUN_LABEL[r.state].toLowerCase()}`;
}
const originSummary = (s: Schedule) => `Agentti loi ${day(s.made.at)}${s.changed ? `, muutti ${day(s.changed.at)}` : ''}`;
const settingsSummary = (s: Schedule) => `${s.model} · ${s.notify === 'always' ? 'Sinun vuorosi' : 'Hiljaiset'}`;

function RunsPane({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  if (!s.runs.length) { const n = nextRun(s); return <div className="rs-pane" data-testid="pane-runs"><p className="aa-note">Ei vielä ajoja. {n ? `Ensimmäinen ajo ${full(n)}.` : 'Ajastus on keskeytetty.'}</p></div>; }
  const failedLatest = s.runs[0]?.state === 'failed' ? s.runs[0] : undefined;
  return (
    <div className="rs-pane" data-testid="pane-runs">
      {failedLatest ? (
        <p className="rs-fail" data-testid="run-failed-note"><Icon name="warning" aria-hidden="true" /><span>{failedLatest.why}{' '}
          <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="run-retry" onPress={a.runNow}>Aja nyt uudelleen</ControlButton></span></p>
      ) : null}
      <ol className="rs-runs" data-testid="run-list">
        {s.runs.map((r) => {
          const dur = durationText(r);
          const body = <>
            <span className="rs-run-icon" aria-hidden="true">{r.state === 'running' ? <span className="rr-pulse" /> : <Icon name={RUN_ICON[r.state]} />}</span>
            <span className="rs-run-when">{day(r.at)} {hm(r.started ?? r.at)}</span>
            <span className="rs-run-state">{RUN_LABEL[r.state]}{late(r) ? ', myöhässä' : ''}</span>
            <span className="rs-run-what">{r.state === 'running' ? <><Elapsed since={r.started ?? r.at} /> · {outcome(r)}</> : r.state === 'skipped' ? `${outcome(r)}; ei keskustelua` : `${outcome(r)}${dur ? ` · ${dur}` : ''}`}</span>
          </>;
          return (
            <li key={r.key} data-state={r.state}>
              {r.state === 'skipped'
                ? <div className="rs-run" data-testid={`run-row-${s.id}-${r.key}`}>{body}</div>
                : <button type="button" className="rs-run" data-testid={`run-row-${s.id}-${r.key}`} aria-label={`${runName(r)} ${full(r.at)}, ${RUN_LABEL[r.state]}: avaa keskustelu`} onClick={() => a.openConv(r)}>{body}</button>}
            </li>
          );
        })}
      </ol>
      <p className="aa-note">Jokainen ajo on oma keskustelunsa. Ajastuksen poistaminen ei poista niitä.</p>
    </div>
  );
}

function OriginPane({store, s}: {store: Store; s: Schedule}) {
  const a = useActions(store, s);
  return (
    <div className="rs-pane" data-testid="pane-origin">
      <p className="rs-fact"><Icon name="agent" aria-hidden="true" /><span>Agentti loi tämän {full(s.made.at)} keskustelussa{' '}
        <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="schedule-made-link" onPress={a.openMade}>{s.made.title}</ControlButton>, kun pyysit:</span></p>
      <blockquote className="rs-ask">{s.ask}</blockquote>
      <p className="rs-fact" data-testid="schedule-changed"><Icon name="pencil" aria-hidden="true" /><span>{s.changed ? <>Viimeksi muutettu {full(s.changed.at)}: agentti {s.changed.what} keskustelussa {s.changed.title}.</> : 'Ei muutoksia luonnin jälkeen.'}</span></p>
    </div>
  );
}

function SettingsPane({store, s}: {store: Store; s: Schedule}) {
  const active = store.list.filter((x) => !x.paused).length;
  const facts: [string, ReactNode][] = [
    ['Malli', <code key="m">{s.model}</code>],
    ['Kun ajo valmistuu', NOTIFY[s.notify]],
    ['Työtila', <code key="w">~/src/{s.ws}</code>],
    ['Aikavyöhyke', <code key="z">{s.zone}</code>],
    ['Rajat', `Käytössä ${active}/${MAX_ACTIVE} ajastusta. Tiheimmillään kerran päivässä; ylläpitäjä asettaa enimmäismäärän.`],
    ['Tunniste', <code key="i">sch_{s.id}</code>],
  ];
  return <dl className="rs-pane aa-facts" data-testid="pane-settings">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
const PANE_VIEW: Record<Pane, (p: {store: Store; s: Schedule}) => ReactNode> = {runs: RunsPane, origin: OriginPane, settings: SettingsPane};
const PANE_TITLE: Record<Pane, string> = {runs: 'Ajot', origin: 'Alkuperä', settings: 'Asetukset ja rajat'};

// ---------- 1 · Kuvakkeet ----------
type Chip = {pane: Pane; key: string; icon: IconName; label: string; tip: string; text?: string; tone?: string};
function chipsOf(store: Store, s: Schedule): Chip[] {
  const r = s.runs[0];
  return [
    {pane: 'runs', key: 'runs', icon: r ? (r.state === 'running' ? 'run' : RUN_ICON[r.state]) : 'clock', label: 'Ajot', tip: `Ajot: ${runsSummary(s)}`,
      text: `${s.runs.filter((x) => x.n).length} ajoa`, tone: r?.state},
    {pane: 'origin', key: 'made', icon: 'agent', label: 'Kuka loi', tip: `Agentti loi ${day(s.made.at)} keskustelussa ${s.made.title}`},
    ...(s.changed ? [{pane: 'origin' as Pane, key: 'changed', icon: 'pencil' as IconName, label: 'Viimeisin muutos', tip: `Muutettu ${day(s.changed.at)}: ${s.changed.what}`}] : []),
    {pane: 'settings', key: 'model', icon: 'spark', label: 'Malli', tip: `Malli: ${s.model}`},
    {pane: 'settings', key: 'notify', icon: 'bell', label: 'Ilmoitus', tip: `Kun ajo valmistuu: ${NOTIFY[s.notify]}`},
    {pane: 'settings', key: 'limits', icon: 'shield', label: 'Rajat', tip: `Rajat: käytössä ${store.list.filter((x) => !x.paused).length}/${MAX_ACTIVE} ajastusta, tiheimmillään kerran päivässä`},
  ];
}
function IconRow({store, s, pane}: {store: Store; s: Schedule; pane?: Pane}) {
  const a = useActions(store, s);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [anchor, setAnchor] = useState<string | undefined>(undefined);
  const [, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const chips = chipsOf(store, s);
  const openKey = pane ? (anchor && chips.find((c) => c.key === anchor)?.pane === pane ? anchor : chips.find((c) => c.pane === pane)?.key) : undefined;
  const trigger = useRef<HTMLButtonElement | null>(null);
  trigger.current = openKey ? refs.current[openKey] ?? null : null;
  const View = pane ? PANE_VIEW[pane] : undefined;
  return (
    <div className="v1-row" role="group" aria-label="Lisätiedot" data-testid="secondary">
      {chips.map((c) => (
        <ControlButton key={c.key} ref={(el: HTMLButtonElement | null) => { refs.current[c.key] = el; }} size="row" variant="quiet"
          presentation={c.text ? undefined : 'icon'} className="v1-chip" data-tone={c.tone} data-testid={`secondary-open-${c.key}`}
          aria-label={c.tip} aria-expanded={openKey === c.key} tooltip={c.tip}
          onPress={() => { setAnchor(c.key); a.pane(openKey === c.key ? undefined : c.pane); }}>
          <Icon name={c.icon} />{c.text ?? null}
        </ControlButton>
      ))}
      {pane && View && trigger.current ? (
        <Popover className="ah-popover v1-pop" triggerRef={trigger} isOpen placement="bottom start" onOpenChange={(o) => { if (!o) a.pane(); }}>
          <Dialog aria-label={PANE_TITLE[pane]} className="v1-pop-dialog" data-testid="secondary-panel" data-pane={pane}>
            <h4>{PANE_TITLE[pane]}</h4>
            <View store={store} s={s} />
          </Dialog>
        </Popover>
      ) : null}
    </div>
  );
}

// ---------- 2 · Avattavat ----------
function Disclosures({store, s, pane}: {store: Store; s: Schedule; pane?: Pane}) {
  const a = useActions(store, s);
  const sums: Record<Pane, string> = {runs: runsSummary(s), origin: originSummary(s), settings: settingsSummary(s)};
  return (
    <div className="v2-stack" data-testid="secondary">
      {PANES.map((p) => {
        const View = PANE_VIEW[p];
        return (
          <div key={p} className="v2-item" data-testid={`secondary-open-${p}`} data-pane={p} data-tone={p === 'runs' ? s.runs[0]?.state : undefined}>
            <Disclosure label={PANE_TITLE[p]} summary={sums[p]} expanded={pane === p} onToggle={() => a.pane(pane === p ? undefined : p)}>
              <View store={store} s={s} />
            </Disclosure>
          </div>
        );
      })}
    </div>
  );
}

// ---------- 3 · Sivupaneeli ----------
function SheetToggle({store, s, pane}: {store: Store; s: Schedule; pane?: Pane}) {
  const a = useActions(store, s);
  const r = s.runs[0];
  return (
    <ControlButton size="row" variant="quiet" className="v3-toggle" data-testid="secondary-open-sheet" aria-expanded={!!pane}
      data-tone={r?.state} tooltip={`Ajot ja tiedot: ${runsSummary(s)}`} onPress={() => a.pane(pane ? undefined : 'runs')}>
      <Icon name="info" />Tiedot{r?.state === 'failed' ? <span className="v3-dot" aria-label="viimeisin ajo epäonnistui" /> : null}
    </ControlButton>
  );
}
function SheetBody({store, s, pane}: {store: Store; s: Schedule; pane: Pane}) {
  const a = useActions(store, s);
  const tab = pane === 'runs' ? 'runs' : 'info';
  return (
    <div className="v3-body" data-testid="secondary-panel" data-pane={pane}>
      <header className="v3-head">
        <h3>{s.name}</h3>
        <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Sulje tiedot" data-testid="sheet-close" onPress={() => a.pane()}><Icon name="cross" /></ControlButton>
      </header>
      <p className="aa-note v3-sum">{runsSummary(s)}</p>
      <Tabs label="Ajastuksen tiedot" selected={tab} onChange={(t) => a.pane(t === 'runs' ? 'runs' : 'origin')}
        tabs={[
          {id: 'runs', label: 'Ajot', panel: <RunsPane store={store} s={s} />},
          {id: 'info', label: 'Tiedot', panel: <div className="v3-info"><OriginPane store={store} s={s} /><SettingsPane store={store} s={s} /></div>},
        ]} />
    </div>
  );
}
function Sheet({store, s, pane}: {store: Store; s: Schedule; pane: Pane}) {
  const a = useActions(store, s);
  useEffect(() => {
    if (store.phone) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ah-overlay, .ah-popover')) a.pane(); };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  });
  if (store.phone) return (
    <ModalOverlay className="ah-overlay v3-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) a.pane(); }}>
      <Modal className="ah-modal v3-bottom">
        <Dialog aria-label={`${s.name}: tiedot`} className="v3-dialog"><span className="v3-grip" aria-hidden="true" /><SheetBody store={store} s={s} pane={pane} /></Dialog>
      </Modal>
    </ModalOverlay>
  );
  return <aside className="v3-side" aria-label={`${s.name}: tiedot`}><SheetBody store={store} s={s} pane={pane} /></aside>;
}

// ---------- The page (round 2's A layout) ----------
function ListRow({s, current, onOpen}: {s: Schedule; current: boolean; onOpen: () => void}) {
  return (
    <li>
      <button type="button" className="aa-row" data-testid={`schedule-open-${s.id}`} data-state={health(s)} data-new={s.isNew ? '' : undefined} aria-current={current ? 'true' : undefined} onClick={onOpen}>
        <span className="aa-row-name">{s.name}</span>
        <span className="aa-row-state"><StateBadge s={s} /></span>
        <span className="aa-row-meta"><Icon name="clock" /><span>{cadenceText(s)}</span><span aria-hidden="true">·</span><code>{s.ws}</code></span>
        <span className="aa-row-meta">{nextText(s)}</span>
      </button>
    </li>
  );
}

function Detail({store, s, pane, onBack}: {store: Store; s: Schedule; pane?: Pane; onBack?: () => void}) {
  return (
    <article className="aa-detail rs-detail" data-testid="schedule-detail" data-schedule={s.id} aria-labelledby={`aa-t-${s.id}`}>
      {onBack ? <ControlButton className="aa-back" variant="quiet" size="row" presentation="back" data-testid="schedule-back" onPress={onBack}>Ajastukset</ControlButton> : null}
      <header className="aa-detail-head">
        <div className="aa-detail-title"><h2 id={`aa-t-${s.id}`} tabIndex={-1}>{s.name}</h2><StateBadge s={s} /></div>
        <Actions store={store} s={s} extra={store.d === 2 ? <SheetToggle store={store} s={s} pane={pane} /> : null} />
      </header>
      <Hero store={store} s={s} />
      {store.d === 0 ? <IconRow store={store} s={s} pane={pane} /> : null}
      {store.d === 1 ? <Disclosures store={store} s={s} pane={pane} /> : null}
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

function SchedulesPage({store, id, pane}: {store: Store; id?: string; pane?: Pane}) {
  const navigate = useNavigate();
  const sel = store.list.find((s) => s.id === id) ?? (store.phone ? undefined : store.list[0]);
  const open = (s: Schedule) => { if (s.isNew) store.set((l) => l.map((x) => x.id === s.id ? {...x, isNew: false} : x)); navigate(`/schedules/${s.id}`); };
  const side = store.d === 2 && sel && pane;
  // Direction 3 on a wide screen: the sheet takes the list's place, so the
  // hero keeps its width beside it; the list comes back when it closes.
  const showList = store.phone ? !id : !side;
  return (
    <section className="aa-page aa-page-a" data-testid="schedules-page" data-side={side && !store.phone ? '' : undefined}>
      {showList ? (
        <div className="aa-page-list">
          <PageHead store={store} />
          <ul className="aa-list" data-testid="schedule-list">
            {store.list.map((s) => <ListRow key={s.id} s={s} current={sel?.id === s.id} onOpen={() => open(s)} />)}
          </ul>
        </div>
      ) : null}
      {sel && (!store.phone || id) ? (
        <div className="aa-page-detail"><Detail store={store} s={sel} pane={pane} onBack={store.phone ? () => navigate('/schedules') : undefined} /></div>
      ) : null}
      {side ? <Sheet store={store} s={sel} pane={pane} /> : null}
    </section>
  );
}

// ---------- Conversations ----------
const MODEL = (m: string) => <ControlButton size="inline" variant="quiet" className="aa-model" onPress={() => toast('Mallin valinta ei ole tässä vedoksessa.')}>{m}</ControlButton>;

/** Habitat's first line in a run's conversation (and in direction 3's preview). */
function RunLine({store, s, r}: {store: Store; s: Schedule; r: Run}) {
  const navigate = useNavigate();
  const live = store.list.some((x) => x.id === s.id);
  const prev = prevReal(s, r);
  return (
    <aside className="ah-wake-line aa-run-line" role="note" data-testid="run-line" data-late={late(r) ? '' : undefined}>
      <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
      <span className="ah-wake-line-who">Open Habitat</span>{' '}
      <span>
        {r.state === 'skipped'
          ? <>ei aloittanut ajastettua ajoa <strong>{s.name}</strong> {full(r.at)}: {r.why?.toLowerCase()}</>
          : <>aloitti ajastetun ajon <strong>{s.name}</strong> ({runName(r)}) {late(r) ? <>vasta {full(r.started!)}, vaikka se oli ajastettu klo {hm(r.at)}: palvelin ei ollut käynnissä.</> : <>{full(r.at)}.</>}{' '}
            {prev ? <>Edellinen ajo:{' '}
              <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="run-line-prev" onPress={() => navigate(`/agents/${convOf(s, prev)}`)}>{day(prev.at)}, {RUN_LABEL[prev.state].toLowerCase()}</ControlButton>.</> : <>Tämä on ensimmäinen ajo.</>}</>}{' '}
        {live ? <ControlButton size="inline" variant="quiet" className="aa-line-link" data-testid="run-line-schedule" onPress={() => navigate(`/schedules/${s.id}/runs`)}>Avaa ajastus</ControlButton> : <>Ajastus on poistettu.</>}
      </span>
    </aside>
  );
}

function RunConversation({store, conv}: {store: Store; conv: string}) {
  const [field, setField] = useState('');
  const m = /^run-([a-z]+)-(.+)$/.exec(conv);
  const s = store.list.find((x) => x.id === m?.[1]) ?? SEED.find((x) => x.id === m?.[1]);
  const r = s?.runs.find((x) => x.key === m?.[2]);
  if (!s || !r || r.state === 'skipped') return <p className="aa-empty">Keskustelua ei löydy.</p>;
  const working = r.state === 'running';
  const failed = r.state === 'failed';
  const time = hm(r.started ?? r.at);
  const items = [
    {id: 'line', content: <RunLine store={store} s={s} r={r} />},
    {id: 'prompt', content: <UserMessage sourceText={s.prompt} time={time} onCopy={noop}><Markdown text={s.prompt} /></UserMessage>},
    ...(working ? [] : [{id: 'reply', content: (
      <AssistantMessage time={hm(r.ended ?? r.at)} streamState={failed ? 'failed' : 'complete'} onCopy={noop}>
        {failed ? <p className="r3-error"><code>{r.error}</code></p> : <Markdown text={r.reply ?? ''} />}
      </AssistantMessage>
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
          <ConversationTimeline state="ready" items={items} latestWorking={working} latestDuration={working ? elapsedText(r.started ?? r.at) : undefined} onJumpToLatest={noop} />
        </ConversationStream>
        <Composer value={field} onChange={setField} activity={working ? 'working' : 'idle'} selectedWorkingMode="follow_up" onModeChange={noop}
          onSendNow={() => setField('')} onSteer={noop} onFollowUp={noop} onInterrupt={noop} csrf="prototype" modelPicker={MODEL(s.model)} />
      </ConversationFrame>
    </div>
  );
}

/** The conversation that made a schedule (Muuta keskustelussa, the made-by link). */
function MadeConversation({store, conv}: {store: Store; conv: string}) {
  const seed = SEED.find((x) => x.made.conv === conv);
  if (!seed) return <p className="aa-empty">Keskustelua ei löydy.</p>;
  const s = store.list.find((x) => x.id === seed.id);
  const t = seed.made.at;
  const reply = `Loin ajastuksen **${seed.name}** (\`sch_${seed.id}\`). Se aloittaa ${cadenceText(seed).toLowerCase()} uuden keskustelun työtilaan \`${seed.ws}\`. Jokainen ajo näkee edellisen ajon keskustelun, joten voin verrata tuloksia kerrasta toiseen.`;
  const items = [
    {id: 'u', content: <UserMessage sourceText={seed.ask} time={hm(t - 60e3)} onCopy={noop}><Markdown text={seed.ask} /></UserMessage>},
    {id: 'a', content: <AssistantMessage time={hm(t)} streamState="complete" onCopy={noop}><Markdown text={reply} /></AssistantMessage>},
    {id: 'line', content: (
      <aside className="ah-wake-line aa-run-line" role="note" data-testid="made-line">
        <Icon name="clock" className="ah-wake-icon" aria-hidden="true" /><span className="ah-wake-line-who">Open Habitat</span>{' '}
        <span>{s ? <>Agentti loi ajastuksen <strong>{seed.name}</strong>: {cadenceText(seed).toLowerCase()} työtilassa <code>{seed.ws}</code>.</> : <>Ajastus <strong>{seed.name}</strong> on poistettu.</>}</span>
      </aside>
    )},
  ];
  return (
    <div className="aa-frame" data-testid="made-conversation">
      <ConversationFrame>
        <AgentHeader title={seed.made.title} workspaceLabel={seed.ws} workspaceHref={`/workspaces/ws_${seed.ws}`} activityLabel="Valmis" activityKind="success"
          controlLabel="" detailsExpanded={false} onToggleDetails={noop} detailsFacts={[{label: 'Työtila', value: `~/src/${seed.ws}`}]} />
        <ConversationStream><ConversationTimeline state="ready" items={items} onJumpToLatest={noop} /></ConversationStream>
        <Composer value={store.draft} onChange={store.setDraft} activity="idle" selectedWorkingMode="follow_up" onModeChange={noop}
          onSendNow={() => { store.setDraft(''); toast('Agentti muuttaisi ajastusta ja kertoisi, mitä muutti.'); }} onSteer={noop} onFollowUp={noop} onInterrupt={noop} csrf="prototype" modelPicker={MODEL(seed.model)} />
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
    {...base, agentId: links.made.conv, href: conv(links.made.conv), title: links.made.title, activityLabel: 'Uusi vastaus', attentionLabel: 'Uusi', workspaceId: 'ws_kotisivu', workspaceName: 'kotisivu', detail: 'kotisivu · Loi ajastuksen', selected: path === conv(links.made.conv), changedAt: ago(10 * 60 + 56)},
    runRow(readme, readme.runs[0], {activityLabel: 'Uusi vastaus', attentionLabel: 'Uusi', detail: `${readme.ws} · Ajastettu ajo · Uusi vastaus`, changedAt: ago(85)}),
    runRow(report, report.runs[0], {activityLabel: 'Epäonnistui', failed: true, detail: `${report.ws} · Ajastettu ajo epäonnistui`, changedAt: ago(3 * 1440)}),
  ];
  const quiet = [
    runRow(deps, byKey(deps, '8') ?? deps.runs[1], {activity: 'closed', activityLabel: 'Valmis', detail: `${deps.ws} · Ajastettu ajo · Valmis`, changedAt: ago(3 * 1440)}),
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

function Page({store}: {store: Store}) {
  const {pathname} = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  let main: ReactNode;
  let title = 'Ajastukset';
  if (parts[0] === 'schedules') main = <SchedulesPage store={store} id={parts[1]} pane={PANES.includes(parts[2] as Pane) ? parts[2] as Pane : undefined} />;
  else if (parts[0] === 'agents' && parts[1]?.startsWith('make-')) { title = 'Keskustelu'; main = <MadeConversation store={store} conv={parts[1]} />; }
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
  const fresh = (id: SId) => { const l = clone(); const sel = SCENARIOS[id].select; return sel ? l.map((s) => s.id === sel ? {...s, isNew: false} : s) : l; };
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
        <strong>Ajastetut ajot 4 · ajastuksen tiedot</strong>
        <label>Tilanne <select id="scenario" value={sid} onChange={(e) => choose(e.target.value as SId)}>
          {SIDS.map((id) => <option key={id} value={id}>{SCENARIOS[id].label}</option>)}</select></label>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="rq-state">Nyt: ma 30.11.2026 klo 7.36</span>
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
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
