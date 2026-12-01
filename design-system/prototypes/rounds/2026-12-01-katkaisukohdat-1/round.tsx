import {type ReactNode, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import {UNSAFE_PortalProvider} from 'react-aria';
import {frameClasses, pageRect, realInnerWidth, setCurrent, type Viewport} from './harness';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {CASES, RECAPS} from './cases';
import type {Case, FrameSpec, Finding} from './kit';
import './round.css';

// design-instructions-quality, breakpoints round 1 (Jari 1.12.2026: show the
// hard places before any implementation). Every case is production's own
// components and stylesheets in fixed-size frames, twice: as production
// behaves today, and with the rule breakpoints.md proposes. harness.ts and
// build.mjs make a frame answer production's viewport questions with its own
// size; cases.tsx composes the views and names what to measure in each.

setPersonalLanguage('fi');
// No host: the few reads production components make themselves get a
// synthetic answer (a conversation's recap) or a quiet refusal.
window.fetch = async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
  const recap = /\/agents\/([^/]+)\/recap$/.exec(url);
  if (recap) return json({schema_version: 1, recap: null, latest_message: RECAPS[decodeURIComponent(recap[1])] ?? 'Valmis. Katso muutokset ja kerro, jatkanko.', latest_message_at: '2026-12-01T09:40:00Z'});
  return json({schema_version: 1, error: {code: 'not_found', message: 'synthetic'}}, 404);
};
// Components focus fields and bring rows into view when they mount; on a long
// page that would scroll the review away from the top.
const focus = HTMLElement.prototype.focus;
HTMLElement.prototype.focus = function (options?: FocusOptions) { focus.call(this, {...options, preventScroll: true}); };
const intoView = Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) { if (!this.closest('.bk-frame')) intoView.call(this, arg); };

const NAMES = ['Rinnakkain', 'Nyt', 'Ehdotus'];
const params = new URLSearchParams(location.search);
const startAt = Math.min(NAMES.length - 1, Math.max(0, Number(params.get('v') || 1) - 1));
let theme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const setTheme = (t: 'light' | 'dark') => {
  theme = t; document.documentElement.dataset.theme = t; document.documentElement.style.colorScheme = t;
  for (const b of document.querySelectorAll<HTMLElement>('[data-theme-choice]')) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === t));
};

const SIDE = {now: 'Nyt', next: 'Ehdotus', alt: 'Vaihtoehto'} as const;

function Page() {
  return (
    <div className="bk-review" data-testid="review" data-react-aria-top-layer="">
      <header className="bk-bar">
        <strong>Katkaisukohdat 1 · tuotanto nyt ja ehdotettu sääntö vaikeissa kohdissa</strong>
        <span className="bk-theme" role="group" aria-label="Teema">
          <button type="button" data-theme-choice="light" onClick={() => setTheme('light')}>Päivä</button>
          <button type="button" data-theme-choice="dark" onClick={() => setTheme('dark')}>Yö</button>
        </span>
        <ul className="bk-lines" data-testid="direction-lines">
          <li><b>Nyt</b>: asettelu kysyy ikkunan leveyttä (800, 760, 700 ja 600 px), ja paneelin leveys lasketaan ikkunasta, vaikka navigaatio vie siitä osan.</li>
          <li><b>Ehdotus</b>: 800 px on vain kehyksen raja (navigaatio, yläpalkki, koko näytön valikot). Paneelit, rivit ja kortit katsovat omaa palstaansa: näkymä 320 + 360, editori 560 + 320, rivi pinoon alle 520, kortit yhteen palstaan alle 760.</li>
        </ul>
      </header>
      <main className="bk-main">
        <section className="bk-summary" data-testid="summary">
          <p><b data-testid="count-now">…</b> mitattua kohtaa rikki nyt, <b data-testid="count-next">…</b> ehdotuksessa. Kehykset ovat tuotannon komponentteja ja tuotannon CSS:ää tarkassa koossaan; punainen kehys ja numero merkitsevät kohdan, joka ei täytä alla olevaa mittaa. Kehyksiä voi käyttää: valikot aukeavat, jakajaa voi vetää.</p>
          <p className="bk-dim" data-testid="scale-note" />
        </section>
        {CASES.map((c) => <CaseView key={c.id} c={c} />)}
      </main>
    </div>
  );
}

function CaseView({c}: {c: Case}) {
  return (
    <section className="bk-case" id={c.id} data-testid={`case-${c.id}`}>
      <div className="bk-case-head">
        <h2>{c.title}</h2>
        <p>{c.note}</p>
      </div>
      {c.rows.map((row) => (
        <div className="bk-row" key={row.id} data-row={row.id}>
          <h3>{row.title} <span className="bk-size">{row.frames[0].w} × {row.frames[0].h}</span></h3>
          <div className="bk-pair">
            {row.frames.map((f) => (
              <figure className={`bk-side bk-${f.side}`} key={f.side} data-side={f.side}>
                <figcaption><b>{SIDE[f.side]}</b> {f.label}</figcaption>
                <div className="bk-fit">
                  <div className="bk-frame" data-frame={`${row.id}-${f.side}`} style={{width: f.w, height: f.h}} />
                </div>
                <ol className="bk-findings" data-findings={`${row.id}-${f.side}`} />
              </figure>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

const root = createRoot(document.getElementById('root')!);
setTheme(theme);
flushSync(() => root.render(<Page />));

type Mounted = {spec: FrameSpec; frame: HTMLElement; vpEl: HTMLElement; vp: Viewport; key: string};
const mounted: Mounted[] = [];
for (const c of CASES) for (const row of c.rows) for (const spec of row.frames) {
  const key = `${row.id}-${spec.side}`;
  const frame = document.querySelector<HTMLElement>(`[data-frame="${key}"]`)!;
  const vp: Viewport = {w: spec.w, h: spec.h, side: spec.side === 'now' ? 'now' : 'next'};
  const vpEl = document.createElement('div');
  vpEl.className = ['bk-vp', ...frameClasses(vp)].join(' ');
  vpEl.style.setProperty('--bk-vw', `${spec.w / 100}px`);
  vpEl.style.setProperty('--bk-vh', `${spec.h / 100}px`);
  vpEl.style.setProperty('--bk-h', `${spec.h}px`);
  frame.append(vpEl);
  const host = document.createElement('div'); host.className = 'bk-host'; vpEl.append(host);
  // Anything a person does in a frame is answered for that frame.
  // React commits the event's updates and their effects before a timer runs;
  // after that the page's own code (and the editor's visibility check) gets
  // the real window again.
  for (const type of ['pointerdown', 'keydown', 'focusin', 'click', 'input']) frame.addEventListener(type, () => { setCurrent(vp); setTimeout(() => setCurrent(null), 0); }, true);
  setCurrent(vp);
  flushSync(() => createRoot(host).render(
    <UNSAFE_PortalProvider getContainer={() => vpEl}>
      <MemoryRouter initialEntries={[spec.route ?? '/agents/pi:example']}>{spec.render(vp)}</MemoryRouter>
    </UNSAFE_PortalProvider>,
  ));
  mounted.push({spec, frame, vpEl, vp, key});
}
setCurrent(null);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Frames keep their exact size; a pair that does not fit is shown smaller. */
function fit() {
  const main = document.querySelector<HTMLElement>('.bk-main')!;
  const avail = main.clientWidth - parseFloat(getComputedStyle(main).paddingLeft) - parseFloat(getComputedStyle(main).paddingRight);
  const scales = new Set<number>();
  for (const pair of document.querySelectorAll<HTMLElement>('.bk-pair')) {
    const shown = [...pair.querySelectorAll<HTMLElement>('.bk-side')].filter((s) => getComputedStyle(s).display !== 'none');
    const w = Number(shown[0]?.querySelector<HTMLElement>('.bk-frame')!.style.width.replace('px', '') || 0);
    const stacked = avail < 2 * 380 + 16;
    const per = stacked ? avail : (avail - 16 * (shown.length - 1)) / shown.length;
    const s = Math.min(1, Math.floor((per / (w + 2)) * 1000) / 1000);
    pair.toggleAttribute('data-stacked', stacked);
    for (const side of pair.querySelectorAll<HTMLElement>('.bk-side')) {
      const frame = side.querySelector<HTMLElement>('.bk-frame')!, box = side.querySelector<HTMLElement>('.bk-fit')!;
      frame.dataset.scale = String(s);
      frame.style.transform = s === 1 ? '' : `scale(${s})`;
      box.style.width = `${(frame.offsetWidth) * s}px`; box.style.height = `${frame.offsetHeight * s}px`;
      side.style.width = `${frame.offsetWidth * s}px`;
    }
    scales.add(s);
  }
  const small = [...scales].filter((s) => s < 1);
  document.querySelector('[data-testid="scale-note"]')!.textContent = small.length
    ? `Osa kehyksistä näkyy pienennettynä (pienin ${Math.round(Math.min(...small) * 100)} %), jotta molemmat mahtuvat rinnakkain; mitat ovat silti kehyksen omia pikseleitä. Nyt ja Ehdotus alapalkista näyttävät yhden puolen kerrallaan ${realInnerWidth() >= 1100 ? 'täydessä koossa' : 'isompana'}.`
    : 'Kehykset ovat täydessä koossaan.';
}

function measure() {
  document.querySelectorAll('.bk-flag').forEach((n) => n.remove());
  let n = 0; const broken = {now: 0, next: 0, alt: 0};
  for (const m of mounted) {
    const list = document.querySelector<HTMLElement>(`[data-findings="${m.key}"]`)!;
    list.textContent = '';
    const f = pageRect(m.frame);
    const findings: Finding[] = m.spec.probes.flatMap((p) => p(m.vpEl, m.vp));
    for (const finding of findings) {
      const li = document.createElement('li');
      li.dataset.ok = String(finding.ok);
      if (!finding.ok) {
        n++; broken[m.spec.side]++;
        li.innerHTML = `<span class="bk-n">${n}</span>`;
        if (finding.el) {
          const r = finding.el.getBoundingClientRect();
          const flag = document.createElement('span');
          flag.className = 'bk-flag'; flag.dataset.n = String(n);
          const left = Math.max(0, r.left - f.left), top = Math.max(0, r.top - f.top);
          flag.style.left = `${left}px`; flag.style.top = `${top}px`;
          flag.style.width = `${Math.max(8, Math.min(m.vp.w - left, r.right - f.left - left))}px`;
          flag.style.height = `${Math.max(8, Math.min(m.vp.h - top, r.bottom - f.top - top))}px`;
          m.vpEl.append(flag);
        }
      } else li.innerHTML = '<span class="bk-ok" aria-hidden="true">✓</span>';
      li.append(document.createTextNode(finding.text));
      list.append(li);
    }
  }
  document.querySelector('[data-testid="count-now"]')!.textContent = String(broken.now);
  document.querySelector('[data-testid="count-next"]')!.textContent = String(broken.next);
}

async function settle() {
  await document.fonts.ready;
  for (const m of mounted) {
    for (const selector of m.spec.open ?? []) {
      setCurrent(m.vp);
      const el = m.vpEl.querySelector<HTMLElement>(selector);
      if (!el) throw new Error(`${m.key}: nothing to open at ${selector}`);
      el.click();
      await wait(60);
      setCurrent(null);
    }
  }
  await wait(500);
  for (const m of mounted) for (const e of m.vpEl.querySelectorAll<HTMLElement>('*')) if (e.scrollLeft && !e.closest('.cm-editor')) e.scrollLeft = 0;
  measure();
  window.scrollTo(0, 0);
  document.querySelector('[data-testid="review"]')!.setAttribute('data-ready', '');
}

let timer = 0;
const remeasure = () => { clearTimeout(timer); timer = window.setTimeout(measure, 250); };
for (const type of ['click', 'pointerup', 'keyup']) document.addEventListener(type, (e) => { if ((e.target as Element).closest?.('.bk-frame')) remeasure(); });
window.addEventListener('resize', () => { fit(); remeasure(); });

// The picker: one page in three modes (both sides, production alone, the
// proposal alone at full size), so nothing is remounted when it flips.
const stageSink = {set innerHTML(view: ReactNode) { if (view !== '') { document.documentElement.dataset.mode = String(view); fit(); remeasure(); } }};
const variants = NAMES.map((_, mode) => () => mode);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants'); picker.setAttribute('data-react-aria-top-layer', '');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
document.documentElement.dataset.mode = '0';
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
fit();
void settle();
