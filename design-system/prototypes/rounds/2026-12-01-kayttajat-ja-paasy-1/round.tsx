import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/Rewind.css';
import {AccountSettings, AccountShelf} from '../../../../web/src/components/Account';
import {AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {PiModelsProvider} from '../../../../web/src/app/PiModels';
import {connectionStatus} from '../../../../web/src/app/WorkspaceRailView';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {setDirection, setToastSink} from './store';
import './round.css';

// users-access-page-layout, round 1 (Jari 1.12.2026: on a pilot
// installation with about ten people, Asetukset › Käyttäjät ja pääsy is
// cramped: the person column is narrow, every detail stacks in it, one
// onboarding receipt lists its repositories character by character, the
// role and buttons take the width, the buttons differ by row and the
// operator's own row overlaps). Production's settings frame (AccountSettings
// on section kayttajat, ServerAdministration, its lead and the shared-links
// row) is unchanged; build.mjs puts page.tsx in place of
// ServerAccessSettings. The picker's one axis is the layout of the people
// list:
//   1 · Rivit     a row is the login and one status line; the row opens its
//                 details and actions in place.
//   2 · Ryhmät    one card per state under its own heading; a row is one
//                 line with the same icon actions in the same places.
//   3 · Taulukko  a table whose person column takes the room; state and
//                 last seen in narrow columns, every action in a ⋯ menu.
// Shared: the GitHub/team field and the team line (production), the filter
// (production Segmented), eleven synthetic people, one action set per state
// in one order, one remove dialog that asks access or person, and the
// onboarding's missing repositories as a count with the names on demand.
// No network: /api answers are synthetic, nothing is fetched.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['1 · Rivit', '2 · Ryhmät', '3 · Taulukko'];
const LINES = [
  '1 · Rivit: jokainen henkilö on yksi rivi, jossa on tunnus ja yksi tilarivi; rivi avaa paikalleen tiedot ja toiminnot.',
  '2 · Ryhmät: henkilöt ovat tilan mukaan omissa korteissaan otsikoineen; rivi on yksi rivi, ja toiminnot ovat samat kuvakkeet samoilla paikoilla.',
  '3 · Taulukko: Henkilö-sarake saa leveyden, tila ja viimeksi ovat kapeina sarakkeina, ja kaikki toiminnot ovat rivin ⋯-valikossa.',
];
const RECOMMEND = 'Suositus: 1. Rivi kertoo tilan yhdellä silmäyksellä, eikä mikään toiminto ole näkyvissä ennen kuin henkilö valitaan, joten oikea reuna ei rönsyile ja poisto on aina harkittu teko. 2 näyttää ryhmät parhaiten mutta toistaa suodattimen. 3 on tiivein, mutta toiminnot ovat piilossa valikossa ja puhelimessa sarakkeet katoavat.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

function Rail() {
  const status = connectionStatus('live' as never, 'confirmed');
  return (
    <WorkspaceRail collapsed={false} serverLabel="habitat" connectionLabel={status.label} connectionTone={status.tone}
      sessionActions={<AccountShelf profile={{name: 'Aino Virtanen', email: 'aino@example.org', avatar_url: ''}} onSettings={noop} onLogout={noop} />}
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}}
      now={<NowSections yours={[]} running={[]} />}
      onCreateWorkspace={noop} onToggle={noop} onFilter={noop} onRefresh={noop}
      // biome-ignore lint/suspicious/noExplicitAny: the round passes what the rail draws here.
      {...({} as any)}>
      {['kotisivu', 'mittausraportit', 'tuulimalli'].map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/ws_${w}`} selected={false} />)}
    </WorkspaceRail>
  );
}

function Page() {
  const [section, setSection] = useState('kayttajat');
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle="" rail={<Rail />} main={
        <div className="ah-settings-layer" data-testid="settings-layer">
          <div className="ah-state">
            <AccountSettings profile={{name: 'Aino Virtanen', email: 'aino@example.org', avatar_url: ''}} name="Aino Virtanen" csrf="prototype"
              routeSection={section} onNavigate={(p) => {
                const next = p.split('#')[0].split('/').filter(Boolean)[1];
                if (next && next !== 'kayttajat') toast('Muut osiot eivät ole tässä vedoksessa.');
                else setSection('kayttajat');
              }}
              onClose={() => toast('Asetusten sulkeminen ei ole tässä vedoksessa.')} onLogout={noop} />
          </div>
        </div>
      } />
    </StatusBellProvider>
  );
}

// ---------- Review chrome ----------

let toast: (text: string) => void = () => {};
const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'habitat', administrator: true, version: '0.1.9'});
  if (path === '/api/v1/server/view-publications') return json({enabled: false, publications: []});
  if (path === '/api/v1/pi/models') return json({schema_version: 1, catalog_status: 'native_cached', models: []});
  return new Response('', {status: 404});
};

function App({direction}: {direction: number}) {
  setDirection(direction);
  const [theme, setTheme] = useState(reviewTheme);
  const [note, setNote] = useState('');
  const [gen, setGen] = useState(0);
  const bar = useRef<HTMLElement>(null);
  toast = setNote;
  setToastSink(setNote);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 4000); return () => clearTimeout(id); }, [note]);
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction}>
      <header className="rq-bar" ref={bar}>
        <strong>Käyttäjät ja pääsy 1 · henkilölista, kun ihmisiä on paljon</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <button type="button" data-testid="reset" onClick={() => { setNote(''); setGen((g) => g + 1); }}>Alusta</button>
        <span className="rq-state">Nyt: ti 1.12.2026 · kaikki nimet keksittyjä</span>
        <ol className="rq-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
      </header>
      <div className="rq-stage">
        <PiModelsProvider key={gen} enabled={false}>
          <MemoryRouter key={gen} initialEntries={['/settings/kayttajat']}>
            <Page />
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
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
