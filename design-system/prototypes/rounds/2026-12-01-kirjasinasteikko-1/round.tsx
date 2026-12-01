import {Component, createElement, type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import {UNSAFE_PortalProvider} from 'react-aria';
import {hits} from 'virtual:raise';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import * as Sidebar from '../../../../web/src/components/SidebarV2.stories';
import * as SwitcherS from '../../../../web/src/components/Switcher.stories';
import * as ComposerS from '../../../../web/src/components/composer/Composer.stories';
import * as GitS from '../../../../web/src/components/GitStatus.stories';
import * as TerminalS from '../../../../web/src/components/TerminalPanel.stories';
import * as IntegrationsS from '../../../../web/src/components/Integrations.stories';
import * as ServerIntS from '../../../../web/src/components/ServerIntegrations.stories';
import * as ExperimentalS from '../../../../web/src/components/ExperimentalFeatures.stories';
import * as KeysS from '../../../../web/src/components/AccountKeys.stories';
import * as AIOfferS from '../../../../web/src/components/AIOfferList.stories';
import * as CloneS from '../../../../web/src/components/ClonePage.stories';
import * as IconPickerS from '../../../../web/src/components/WorkspaceIconPicker.stories';
import * as IconSuggS from '../../../../web/src/components/WorkspaceIconSuggestions.stories';
import * as IconS from '../../../../web/src/components/WorkspaceIcon.stories';
import * as BellS from '../../../../web/src/components/StatusBell.stories';
import * as SpinoffsS from '../../../../web/src/components/Spinoffs.stories';
import * as EditorS from '../../../../web/src/components/BrowserEditor.stories';
import * as OnboardingS from '../../../../web/src/components/OnboardingSettings.stories';
import * as JourneyS from '../../../../web/src/components/JourneyStates.stories';
import * as ConversationS from '../../../../web/src/components/ConversationStates.stories';
import {GitStatusDetails} from '../../../../web/src/components/GitStatus';
import {ParticipantMessage, SharedViewer} from '../../../../web/src/components/Multiplayer';
import {NextWaitingRow} from '../../../../web/src/components/NextWaitingRow';
import {TurnChanges} from '../../../../web/src/components/TurnChanges';
import {turnChanges} from '../../../../web/src/app/turnChanges';
import './round.css';

// design-instructions-quality, type scale round 1 (Jari 1.12.2026: raise the
// texts that are now below --ah-size-meta to meta rather than add a smaller
// step, but show first what it looks like). One direction, shown against
// production: every view below is a production component from its own
// Storybook story, rendered twice with the same props. The right copy sits in
// .kk-raised, where build.mjs's stylesheet sets every font-size under 12.5 px
// (scan.mjs, web/src/**/*.css) to --ah-size-meta. After rendering, the page
// pairs the two copies element by element and flags where the raised text
// wraps onto more lines, is cut, no longer fits its drawn shape, or makes its
// row taller. The picker flips between both side by side, Nyt alone and the
// raised copy alone, so the change can also be blinked at full size.

setPersonalLanguage('fi');
// Stories focus their fields when they mount, and an open modal keeps focus
// inside itself; on a long specimen page that would scroll the review away
// from the top, so focusing never scrolls here.
const focus = HTMLElement.prototype.focus;
HTMLElement.prototype.focus = function (options?: FocusOptions) { focus.call(this, {...options, preventScroll: true}); };
// Lists that bring their selected row into view would scroll the page too.
const intoView = Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) { if (!this.closest('.kk-box')) intoView.call(this, arg); };

type Hit = (typeof hits)[number];
type StoryModule = {default: any; [k: string]: any};
type Spec = {id: string; title: string; note: string; mod: StoryModule; story: (theme: string) => string; width: number; height?: number; ownRouter?: boolean; render?: () => ReactNode; open?: string};

const SPECS: Spec[] = [
  {id: 'rail', title: 'Sivupalkki', note: 'Osioiden otsikot, lukumäärät, ajat, hiljaiset keskustelut; puhelimessa valikosta avattuna.', mod: Sidebar, story: (t) => (t === 'dark' ? 'Dark' : 'Light'), width: 380, height: 640, ownRouter: true, open: '.ah-navigation-open'},
  {id: 'rail-collapsed', title: 'Sivupalkki kapeana', note: 'Kirjainmerkit ja lukumäärät kapeassa palkissa.', mod: Sidebar, story: (t) => (t === 'dark' ? 'CollapsedDark' : 'CollapsedLight'), width: 84, height: 620, ownRouter: true},
  {id: 'switcher', title: 'Vaihtaja (Ctrl K)', note: 'Osumarivien laji, kirjoittaja, aika ja lisätieto.', mod: SwitcherS, story: () => 'ManyHits', width: 680, height: 560},
  {id: 'conversation', title: 'Keskustelu', note: 'Yhteisen keskustelun viestit (rooli, aika, nimikirjaimet), vuoron muutokset auki ja seuraava odottava.', mod: ConversationS, story: () => '', width: 680, render: () => <Conversation />, open: '[data-testid="turn-changes-toggle"]'},
  {id: 'composer-queue', title: 'Alakerta: jono', note: 'Jonon otsikko, viestin laji ja aika.', mod: ComposerS, story: () => 'QueuedSteerAndFollowUp', width: 680},
  {id: 'composer-shell', title: 'Alakerta: komento käynnissä', note: 'Komentorivin tila ja ajo.', mod: ComposerS, story: () => 'ShellCommandRunning', width: 680},
  {id: 'composer-dictation', title: 'Alakerta: sanelu', note: 'Sanelun vihje.', mod: ComposerS, story: () => 'DictationBar', width: 680},
  {id: 'git', title: 'Git-tiedot', note: 'Polku, hash, aika, osioiden otsikot, lukumäärät (paneelin sisältö ilman ponnahdusikkunaa).', mod: GitS, story: () => '', width: 420, render: () => <Git />},
  {id: 'terminal', title: 'Pääte', note: 'Välilehtien työtila, vain luku -merkki, numero, vihje.', mod: TerminalS, story: () => 'TaskfleetReadOnly', width: 680, height: 420},
  {id: 'bell', title: 'Tilakello', note: 'Ryhmän otsikko ja vakava tila.', mod: BellS, story: () => 'Several', width: 420, height: 420},
  {id: 'spinoffs', title: 'Työntekijän näkymä', note: 'Työntekijän laji.', mod: SpinoffsS, story: () => 'Landed', width: 680},
  {id: 'integrations', title: 'Asetukset: integraatiot', note: 'Pienet merkit ja hienopainatus.', mod: IntegrationsS, story: () => 'Connected', width: 680},
  {id: 'server-int', title: 'Asetukset: palvelinintegraatiot', note: 'Vaiheiden tila, komennot.', mod: ServerIntS, story: () => 'GoogleSet', width: 680},
  {id: 'ms-levels', title: 'Asetukset: Microsoftin tasot', note: 'Tasojen tila, varoitukset, sarakkeet.', mod: ServerIntS, story: () => 'MicrosoftLevelsStart', width: 680, height: 900},
  {id: 'experimental', title: 'Asetukset: kokeelliset', note: 'Seuraava askel ja avaa-linkki.', mod: ExperimentalS, story: () => 'On', width: 680, height: 760},
  {id: 'keys', title: 'Asetukset: avaimet', note: 'Lyhyt sormenjälki.', mod: KeysS, story: () => 'Both', width: 680},
  {id: 'onboarding', title: 'Asetukset: käyttöönotto', note: 'Yläotsikko ja vaiheiden numerot.', mod: OnboardingS, story: () => 'Repositories', width: 680},
  {id: 'ai-offer', title: 'Käyttöönotto: tekoälypalvelu', note: 'Ryhmän otsikko, merkit, merkinnät.', mod: AIOfferS, story: () => 'All', width: 680},
  {id: 'clone', title: 'Uusi työtila', note: 'Rivin lisätieto, alaviite, vihje.', mod: CloneS, story: () => 'CommonList', width: 680, height: 640},
  {id: 'icon-picker', title: 'Työtilan kuvake', note: 'Vaihtoehtojen selitteet ja otsikot.', mod: IconPickerS, story: () => 'ChosenEmoji', width: 520, height: 520},
  {id: 'icon-sugg', title: 'Kuvake-ehdotukset', note: 'Selitteet, kierrokset, alaviite.', mod: IconSuggS, story: () => 'Suggestions', width: 520},
  {id: 'icons', title: 'Työtilojen kuvakkeet', note: 'Kirjainkuvakkeet eri kokoina.', mod: IconS, story: (t) => (t === 'dark' ? 'Dark' : 'Light'), width: 680, ownRouter: true},
  {id: 'editor', title: 'Selaineditori', note: 'Tiedostopuun rivit ja yhdistämisen merkinnät.', mod: EditorS, story: () => 'ImportedWithConflict', width: 900, height: 560},
  {id: 'journey', title: 'Työtilan sivu', note: 'Työtilan aloitus pitkällä otsikolla.', mod: JourneyS, story: () => 'WorkspaceLandingAndLongTitle', width: 900, height: 640},
];

const LINE = 'Meta-kokoon nostettuna: jokainen tuotannon teksti, joka on nyt alle 12,5 px (12, 11,5, 11, 10,5, 10, 9,5 ja 7 px, label-token 11 px ja kentän sisäisten kontrollien 12 px), on 12,5 px. Uutta askelta ei tule; rivikorkeudet, välit ja muodot pysyvät ennallaan.';
const NAMES = ['Rinnakkain', 'Nyt', 'Nostettu'];
const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

function renderStory(mod: StoryModule, name: string): ReactNode {
  const meta = mod.default, s = mod[name];
  if (!s) throw new Error(`story ${name} missing`);
  const args = {...(meta.args ?? {}), ...(s.args ?? {})};
  const render = s.render ?? meta.render;
  let node: ReactNode = render ? render(args, {args}) : createElement(meta.component, args);
  for (const dec of [...(s.decorators ?? []), ...(meta.decorators ?? [])]) {
    const inner = node;
    node = dec(() => inner, {args, globals: {}, parameters: {}});
  }
  return node;
}
class Guard extends Component<{children: ReactNode}, {error: string}> {
  state = {error: ''};
  static getDerivedStateFromError(e: Error) { return {error: e.message}; }
  render() { return this.state.error ? <p className="kk-error" data-testid="story-error">Näkymä ei piirtynyt: {this.state.error}</p> : this.props.children; }
}
// Overlays (react-aria Modal, Popover) portal into their own copy's frame,
// not document.body, so the raised class reaches them and each copy keeps
// its own; the story renders once the frame exists.
function Story({spec, name}: {spec: Spec; name: string}) { return <>{spec.render ? spec.render() : renderStory(spec.mod, name)}</>; }
function StoryHost({spec, name, frame}: {spec: Spec; name: string; frame: HTMLElement | null}) {
  useEffect(() => {
    if (!frame || !spec.open) return;
    const id = setTimeout(() => frame.querySelector<HTMLElement>(spec.open!)?.click(), 50);
    return () => clearTimeout(id);
  }, [frame, spec.open]);
  if (!frame) return null;
  const story = <Story spec={spec} name={name} />;
  return <Guard><UNSAFE_PortalProvider getContainer={() => frame}>{spec.ownRouter ? story : <MemoryRouter>{story}</MemoryRouter>}</UNSAFE_PortalProvider></Guard>;
}
function Frame({raised, style, spec, name}: {raised: boolean; style: object; spec: Spec; name: string}) {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  return (
    <div className={raised ? 'kk-box kk-raised' : 'kk-box'} style={style} data-box={raised ? 'meta' : 'now'} ref={setFrame}>
      <StoryHost spec={spec} name={name} frame={frame} />
    </div>
  );
}

// Composed from production components where no story shows them.
const t0 = Date.parse('2026-12-01T09:00:00Z');
const changed = turnChanges([
  {callId: 'r', tool: 'read', args: JSON.stringify({path: 'src/haku.ts'}), output: 'a\nb\nc\n', failed: false, at: t0 + 5_000},
  {callId: 'e1', tool: 'edit', args: JSON.stringify({path: 'src/haku.ts', edits: [{oldText: 'b', newText: 'B'}]}), failed: false, at: t0 + 20_000},
  {callId: 'w', tool: 'write', args: JSON.stringify({path: 'docs/aukioloajat-ja-poikkeuspaivat.md', content: 'Aukiolo\n'}), failed: false, at: t0 + 30_000},
  {callId: 'b', tool: 'bash', args: JSON.stringify({command: 'git rm src/vanha.ts'}), failed: false, at: t0 + 50_000},
] as never);
function Conversation() {
  return (
    <div style={{padding: 16, display: 'grid', gap: 12}}>
      <SharedViewer.Provider value={{subject: 'u-aino', display_name: 'Aino Virtanen'} as never}>
        <ParticipantMessage fact={{subject: 'u-aino', display_name: 'Aino Virtanen', role: 'owner', text: 'Katsotaan ensin aukioloajat, sitten poikkeuspäivät.', message_id: 'm1'} as never} at="9.12" />
        <ParticipantMessage fact={{subject: 'u-matti', display_name: 'Matti Laaksonen', role: 'full_rights', text: 'Lisäsin joulun poikkeukset listaan.', message_id: 'm2'} as never} at="9.14" />
      </SharedViewer.Provider>
      <TurnChanges files={changed} start={t0} end={t0 + 60_000} />
      <NextWaitingRow waiting={[{title: 'Etusivun kuvagalleria'}, {title: 'Lokakuun kuukausiraportti'}] as never} onStart={() => {}} />
    </div>
  );
}
function Git() {
  const meta = GitS.default; const args = {...meta.args, ...GitS.Incoming.args, embedded: true};
  return <div className="ah-gs-layer" style={{position: 'static', width: '100%'}}><GitStatusDetails {...(args as never)} /></div>;
}

// ---------- Pairing and measuring ----------

type Break = {spec: string; kind: 'rivittyy' | 'katkeaa' | 'ei mahdu' | 'rivi korkeampi'; hit: Hit | null; text: string; detail: string; el: Element};

const media = (at: string[]) => at.every((a) => !a.startsWith('@media') || matchMedia(a.slice(6).trim()).matches);
function hitOf(el: Element, box: Element): Hit | null {
  for (let e: Element | null = el; e && e !== box; e = e.parentElement) {
    for (const h of hits) {
      if (!media(h.at)) continue;
      for (const s of h.selectors) { try { if (e.matches(s)) return h; } catch { /* selector the browser cannot test */ } }
    }
  }
  return null;
}
const TOKEN = hits.find((h) => h.cat === 'kontrolli') ?? null;
function attribute(el: Element, box: Element, before: number): Hit | null {
  return hitOf(el, box) ?? (TOKEN && Math.abs(before - TOKEN.px) < 0.05 ? TOKEN : null);
}
function ownText(el: Element) {
  return [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
}
// Lines of text: rectangles that do not overlap vertically start a new line,
// so a small count beside an uppercase label stays on the label's line.
function lines(el: Element) {
  const r = document.createRange(); r.selectNodeContents(el);
  const rects = [...r.getClientRects()].filter((x) => x.width > 0.5 && x.height > 0.5).sort((a, b) => a.top - b.top);
  let n = 0, bottom = -Infinity;
  for (const x of rects) {
    if (x.top >= bottom - 1) { n++; bottom = x.bottom; } else bottom = Math.max(bottom, x.bottom);
  }
  return n;
}
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const cut = (el: Element) => {
  const cs = getComputedStyle(el);
  const clips = cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis';
  return clips && (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
};
// The nearest ancestor that clips its content, inside the copy's frame.
function clipper(el: Element, box: Element): Element | null {
  for (let e = el.parentElement; e && e !== box; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') return e;
  }
  return null;
}
const hiddenBy = (el: Element, box: Element) => {
  const c = clipper(el, box); if (!c) return 0;
  const r = el.getBoundingClientRect(), o = c.getBoundingClientRect();
  return Math.max(0, r.right - o.right, o.left - r.left, r.bottom - o.bottom);
};
const ROW = 'li, tr, summary, a, button, [role="row"], [role="option"], [role="listitem"], label';

function measure(spec: string, a: Element, b: Element): {breaks: Break[]; affected: Set<string>; changed: number} {
  const ea = [...a.querySelectorAll('*')], eb = [...b.querySelectorAll('*')];
  const breaks: Break[] = []; const affected = new Set<string>(); let changed = 0;
  if (ea.length !== eb.length) return {breaks, affected, changed};
  const rowsSeen = new Set<Element>();
  for (let i = 0; i < eb.length; i++) {
    const x = ea[i], y = eb[i];
    if (x.tagName !== y.tagName) continue;
    const fx = parseFloat(getComputedStyle(x).fontSize), fy = parseFloat(getComputedStyle(y).fontSize);
    if (!(fy > fx + 0.1) || !ownText(y) || !visible(y)) continue;
    // Outside what the copy's frame shows (the frame crops wide layouts).
    const rx0 = x.getBoundingClientRect(), fa = a.getBoundingClientRect();
    if (rx0.left >= fa.right || rx0.top >= fa.bottom || rx0.right <= fa.left) continue;
    changed++;
    const hit = attribute(y, b, fx);
    if (hit) affected.add(hit.id);
    const text = (y.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48);
    const add = (kind: Break['kind'], detail: string, el: Element = y) => breaks.push({spec, kind, hit, text, detail, el});
    const lx = lines(x), ly = lines(y);
    if (lx === 0) continue;
    if (ly > lx) { add('rivittyy', `${lx} → ${ly} riviä`); continue; }
    if (cut(y) && !cut(x)) { add('katkeaa', 'teksti ei enää mahdu, loppu katkeaa'); continue; }
    const hx = hiddenBy(x, a), hy = hiddenBy(y, b);
    if (hx < 0.5 && hy > 2) { add('katkeaa', `${Math.round(hy)} px jää piiloon`); continue; }
    const yh = y as HTMLElement, xh = x as HTMLElement;
    if (yh.scrollWidth > yh.clientWidth + 1 && !(xh.scrollWidth > xh.clientWidth + 1) && getComputedStyle(y).display !== 'inline') {
      add('ei mahdu', `${xh.clientWidth}×${xh.clientHeight} px muoto, teksti ${yh.scrollWidth} px`); continue;
    }
    const ry = y.closest(ROW), rx = ry ? ea[eb.indexOf(ry)] : null;
    if (ry && rx && b.contains(ry) && !rowsSeen.has(ry)) {
      const d = ry.getBoundingClientRect().height - rx.getBoundingClientRect().height;
      if (d >= 4) { rowsSeen.add(ry); add('rivi korkeampi', `+${Math.round(d)} px`, ry); }
    }
  }
  return {breaks, affected, changed};
}

// ---------- Page ----------

type Result = {breaks: Break[]; affected: Set<string>; changed: Record<string, number>; heights: Record<string, number>};

function Pair({spec, theme}: {spec: Spec; theme: string}) {
  const name = spec.story(theme);
  const side = {width: `min(${spec.width}px, 100%)`};
  const style = {height: spec.height ? `${spec.height}px` : undefined};
  return (
    <section className="kk-spec" data-spec={spec.id} data-testid={`spec-${spec.id}`}>
      <header className="kk-spec-head"><h2>{spec.title}</h2><p>{spec.note}</p><p className="kk-spec-flags" data-flags={spec.id} /></header>
      <div className="kk-pair">
        <figure className="kk-side kk-now" style={side}><figcaption>Nyt</figcaption>
          <Frame raised={false} style={style} spec={spec} name={name} /></figure>
        <figure className="kk-side kk-meta" style={side}><figcaption>Meta-kokoon nostettuna</figcaption>
          <Frame raised style={style} spec={spec} name={name} /></figure>
      </div>
    </section>
  );
}

const CAT: Record<string, string> = {kontrolli: 'kontrollin koko (token)', teksti: 'teksti', mono: 'monospace', label: 'label-token (isot kirjaimet)', merkki: 'merkki muodon sisällä'};
const fmt = (n: number) => String(n).replace('.', ',');
const hitsByPx = () => { const m = new Map<number, number>(); for (const h of hits) m.set(h.px, (m.get(h.px) ?? 0) + 1); return [...m].sort((a, b) => b[0] - a[0]); };
const files = new Set(hits.map((h) => h.file)).size;

function Summary({result}: {result: Result | null}) {
  if (!result) return <p className="kk-summary" data-testid="summary">Mitataan…</p>;
  const by = (k: Break['kind']) => result.breaks.filter((b) => b.kind === k).length;
  const total = Object.values(result.changed).reduce((a, b) => a + b, 0);
  return (
    <div className="kk-summary" data-testid="summary">
      <p><strong>{hits.length} kohtaa {files} tiedostossa</strong> on nyt alle meta-koon ({hitsByPx().map(([px, n]) => `${fmt(px)} px ${n}`).join(', ')}).
        Alla {SPECS.length} tuotannon näkymää, joissa niistä näkyy <strong data-testid="covered">{result.affected.size}</strong>; nostettuja tekstejä {total}.</p>
      <p data-testid="break-count"><strong>Rikkoutumia {result.breaks.length}</strong> ({new Set(result.breaks.map((b) => b.hit?.id ?? b.text)).size} eri sääntöä, mitattu tällä leveydellä, {innerWidth} px): rivittyy {by('rivittyy')}, katkeaa {by('katkeaa')}, ei mahdu muotoonsa {by('ei mahdu')}, rivi korkeampi {by('rivi korkeampi')}.
        Näkymien korkeus kasvaa: {Object.entries(result.heights).filter(([, d]) => d >= 2).map(([id, d]) => `${SPECS.find((s) => s.id === id)!.title} +${d} px`).join(', ') || 'ei missään'}.</p>
      {result.breaks.length ? <ol className="kk-breaks" data-testid="breaks">{result.breaks.map((b, i) => (
        <li key={i}><span className="kk-n">{i + 1}</span> {SPECS.find((s) => s.id === b.spec)!.title}: <em>{b.kind}</em> ({b.detail}) · ”{b.text}” · <code>{b.hit ? `${b.hit.sel} ${b.hit.value} · ${b.hit.id}` : 'peritty'}</code></li>
      ))}</ol> : null}
    </div>
  );
}

function Places({result}: {result: Result | null}) {
  return (
    <section className="kk-places" data-testid="places">
      <h2>Kaikki {hits.length} kohtaa</h2>
      <p>Tuotannon CSS:n jokainen alle 12,5 px:n kirjasinkoko. Näkyy-sarake kertoo, missä alla olevista näkymistä kohta on mukana.</p>
      <table><thead><tr><th>Tiedosto:rivi</th><th>Valitsin</th><th>Nyt</th><th>Laji</th><th>Näkyy</th></tr></thead>
        <tbody>{hits.map((h) => (
          <tr key={h.id} data-cat={h.cat}><td><code>{h.id}</code></td><td><code>{h.sel}{h.at.length ? ` (${h.at.join(' ')})` : ''}</code></td>
            <td>{h.value === 'var(--ah-size-label)' ? 'label 11 px' : h.token ? `token ${fmt(h.px)} px` : `${fmt(h.px)} px`}{h.shorthand ? ' (font)' : ''}</td><td>{CAT[h.cat]}</td>
            <td>{result ? (result.affected.has(h.id) ? 'kyllä' : '–') : ''}</td></tr>
        ))}</tbody></table>
    </section>
  );
}

function App({mode}: {mode: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [result, setResult] = useState<Result | null>(null);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => {
    let live = true; setResult(null);
    document.querySelectorAll('.kk-flag').forEach((n) => n.remove());
    (async () => {
      await document.fonts.ready; await new Promise((r) => setTimeout(r, 600));
      if (!live) return;
      const all: Break[] = []; const affected = new Set<string>(); const changed: Record<string, number> = {}; const heights: Record<string, number> = {};
      // Focus moves inside the copies (drawers, modals) can leave one of them
      // scrolled; both start from the top so they compare line for line.
      for (const box of document.querySelectorAll<HTMLElement>('.kk-box')) {
        box.scrollTop = 0;
        for (const e of box.querySelectorAll<HTMLElement>('*')) if (e.scrollTop) e.scrollTop = 0;
      }
      for (const sec of document.querySelectorAll<HTMLElement>('.kk-spec')) {
        const id = sec.dataset.spec!; const a = sec.querySelector('[data-box="now"]')!, b = sec.querySelector('[data-box="meta"]')!;
        const m = measure(id, a, b);
        all.push(...m.breaks); m.affected.forEach((h) => affected.add(h)); changed[id] = m.changed;
        heights[id] = Math.round(b.scrollHeight - a.scrollHeight);
      }
      all.forEach((br, i) => {
        // A popover in the browser's top layer covers anything drawn in the
        // frame, so its flags go inside the popover.
        const box = (br.el.closest('[popover]') ?? br.el.closest('.kk-box')) as HTMLElement; const r = br.el.getBoundingClientRect(), o = box.getBoundingClientRect();
        const f = document.createElement('span'); f.className = 'kk-flag'; f.dataset.kind = br.kind; f.dataset.n = String(i + 1);
        f.style.left = `${r.left - o.left + box.scrollLeft}px`; f.style.top = `${r.top - o.top + box.scrollTop}px`; f.style.width = `${r.width}px`; f.style.height = `${r.height}px`;
        if (r.left - o.left < 12) f.dataset.edgeX = '';
        if (r.top - o.top < 12) f.dataset.edgeY = '';
        box.append(f);
      });
      for (const sec of document.querySelectorAll<HTMLElement>('.kk-spec')) {
        const id = sec.dataset.spec!; const own = all.map((b, i) => [b, i + 1] as const).filter(([b]) => b.spec === id);
        sec.querySelector('[data-flags]')!.textContent = `${changed[id]} tekstiä nousee` + (own.length ? ` · rikkoutumat ${own.map(([, n]) => n).join(', ')}` : ' · ei rikkoutumia') + (heights[id] >= 2 ? ` · korkeus +${heights[id]} px` : '');
      }
      setResult({breaks: all, affected, changed, heights});
      window.scrollTo(0, 0);
    })();
    return () => { live = false; };
  }, [theme]);
  return (
    // The specimens include open react-aria modals; marking the review as a
    // top layer keeps them from treating the page as outside themselves
    // (closing, holding focus, making the rest inert).
    <div className="kk-review" data-mode={mode} data-react-aria-top-layer="">
      <header className="rq-bar" ref={bar}>
        <strong>Kirjasinasteikko 1 · alle meta-koon jäävät tekstit nostettuina meta-kokoon</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <p className="rq-lines" data-testid="direction-lines">{LINE}</p>
      </header>
      <main className="kk-main">
        <Summary result={result} />
        {SPECS.map((s) => <Pair key={`${s.id}-${theme}`} spec={s} theme={theme} />)}
        <Places result={result} />
      </main>
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// The picker clears the stage before drawing the next variant; here the
// variants are one page in three modes, so the clear is skipped and the page
// keeps its measurement while the mode changes.
const stageSink = {set innerHTML(view: ReactNode) { if (view !== '') flushSync(() => reactRoot.render(view)); }};
const variants = NAMES.map((_, mode) => () => <App mode={mode} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants'); picker.setAttribute('data-react-aria-top-layer', '');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
