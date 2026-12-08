// The page's browser half: the screens' interactions, the Copy button and the
// feature rows' live demos. The page is rendered at build time; this script
// holds no content.

// ---------- Day and Night (the top bar's theme choice) ----------
// The choice is kept where the documentation's theme menu (Starlight) keeps
// it, localStorage['starlight-theme']: 'light', 'dark', or empty for Auto, so
// it carries between the front page and the documentation. Until the reader
// picks, the page follows the system as Starlight's Auto does (light only
// when the system asks for light). The site shell's head script sets
// data-theme the same way before the first paint; this keeps it current.
// Storage can be refused (a sandboxed frame, a private mode): the choice then
// lasts for the page.
(() => {
  const KEY = 'starlight-theme';
  const root = document.documentElement;
  const light = matchMedia('(prefers-color-scheme: light)');
  const stored = () => { try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : ''; } catch { return ''; } };
  let picked = stored();
  const buttons = [...document.querySelectorAll('[data-theme-choice]')];
  const apply = () => {
    const theme = picked || (light.matches ? 'light' : 'dark');
    root.dataset.theme = theme;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === theme));
  };
  for (const b of buttons)
    b.addEventListener('click', () => {
      picked = b.dataset.themeChoice;
      try { localStorage.setItem(KEY, picked); } catch { /* kept for this page only */ }
      apply();
    });
  light.addEventListener('change', () => { if (!picked) apply(); });
  // Picked in another tab, on this page or in the documentation.
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { picked = stored(); apply(); } });
  apply();
})();

// ---------- Interactions inside the screens and sections (delegated) ----------
document.addEventListener('click', (e) => {
  // The kit's screens: a stage's summary row opens its work, a tool row its output.
  const st = e.target.closest('.ah-stage-toggle');
  if (st) {
    const open = st.getAttribute('aria-expanded') !== 'true';
    st.setAttribute('aria-expanded', String(open));
    st.setAttribute('aria-label', open ? st.dataset.hide : st.dataset.show);
    st.parentElement.nextElementSibling.hidden = !open;
    const pill = st.querySelector('.ah-stage-pill'); if (pill) pill.textContent = open ? 'Hide work' : 'Show work';
    return;
  }
  const disc = e.target.closest('.ah-tool-disclosure');
  if (disc) {
    const open = disc.getAttribute('aria-expanded') !== 'true';
    disc.setAttribute('aria-expanded', String(open));
    disc.nextElementSibling.hidden = !open;
    return;
  }
  const dl = e.target.closest('.ah-offer-b');
  if (dl) { const s = dl.querySelector('span'); const t = s.textContent; s.textContent = dl.dataset.done; dl.dataset.done = t; dl.classList.toggle('done'); return; }
  const tg = e.target.closest('[data-set]');
  if (tg) {
    const host = tg.closest('[data-view]');
    host.dataset.state = tg.dataset.set;
    host.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(b === tg)));
    const lbl = host.querySelector(':not(button)[data-label]');
    if (lbl && tg.dataset.label) lbl.textContent = tg.dataset.label;
    return;
  }
  const cp = e.target.closest('[data-copy]');
  if (cp) {
    const text = cp.closest('.ag-win').querySelector('pre').textContent;
    const done = () => { cp.textContent = 'Copied'; setTimeout(() => { cp.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => { cp.textContent = 'Select and copy'; });
    else cp.textContent = 'Select and copy';
    return;
  }
});

// ---------- The feature rows' live demos (screens.mjs demo) ----------
// Every demo starts on its poster with a play button. Play makes the scene's
// iframe (sandboxed to allow-scripts, no same origin, no pointer events, so
// the wheel over it scrolls the page) under the poster and sends it
// {scenecast:'play'}. The poster stays on top until the scene's first answer:
// before that the iframe paints a blank page, then the stage at full size
// before it scales, then the scene's state before its first frame, which
// showed as a flash. The scene answers only once it is ready and has drawn
// its first frame; two frames later, so that frame is on the screen, the
// poster fades out (CSS; no fade under reduced motion). The
// corner button sends 'pause' and 'play', and the frame shows the state the
// scene answers with ({scenecast:'state', playing, t, duration}, accepted only
// from that iframe's own window), so play continues from the paused frame.
// Only one demo plays: playing one pauses the one that played, and a demo that
// leaves the screen pauses. Full screen is the frame's own requestFullscreen()
// (Esc is the browser's way out), offered only where the page may go full
// screen. While focus is in a frame, Space or K plays and pauses and F toggles
// full screen.
const pageRoot = document.documentElement;
const currentTheme = () => pageRoot.dataset.theme === 'dark' ? 'dark' : 'light';
const canFs = () => !!(document.fullscreenEnabled ?? document.webkitFullscreenEnabled) && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const demos = [...document.querySelectorAll('[data-demo]')].map((fig) => {
  const box = fig.querySelector('.demo-box'), big = box.querySelector('.demo-big'), toggle = box.querySelector('.demo-toggle'), fsBtn = box.querySelector('.demo-fs');
  const d = { fig, box, frame: null, playing: false, want: false };
  const send = (m, fields) => d.frame?.contentWindow?.postMessage({ scenecast: m, ...fields }, '*');
  d.syncTheme = () => send('theme', { theme: currentTheme() });
  d.show = () => {
    box.dataset.state = d.playing ? 'playing' : d.frame ? 'paused' : 'idle';
    toggle.setAttribute('aria-label', d.playing ? 'Pause the demo' : 'Play the demo');
  };
  d.play = () => {
    for (const o of demos) if (o !== d && o.want) o.pause();
    d.want = true;
    if (d.frame) return send('play');
    const f = (d.frame = document.createElement('iframe'));
    f.className = 'demo-frame'; f.src = `${fig.dataset.demo}?theme=${currentTheme()}`; f.title = box.querySelector('.demo-poster').alt; f.setAttribute('sandbox', 'allow-scripts'); f.tabIndex = -1;
    f.addEventListener('load', () => {
      // A theme change during navigation may have reached the previous document.
      d.syncTheme();
      send(d.want ? 'play' : 'pause');
      setTimeout(d.reveal, 4000); // a scene that never answers still shows
    }, { once: true });
    box.dataset.loading = '';
    box.querySelector('.demo-poster').before(f);
    d.playing = true; // shown as playing until the scene answers
    d.show();
  };
  d.reveal = () => {
    if (!('loading' in box.dataset) || d.revealing) return;
    d.revealing = true;
    requestAnimationFrame(() => requestAnimationFrame(() => delete box.dataset.loading));
  };
  d.pause = () => { d.want = false; if (d.frame) send('pause'); };
  d.toggle = () => (d.want ? d.pause() : d.play());
  d.fs = () => {
    if (!canFs()) return;
    const r = fsElement() === box ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (box.requestFullscreen || box.webkitRequestFullscreen).call(box);
    r?.catch?.(() => {}); // refused: the frame stays in the page
  };
  d.answer = (data) => { d.playing = !!data.playing; box.dataset.t = String(+data.t || 0); if (data.duration) box.dataset.duration = String(+data.duration); d.show(); if (data.theme === currentTheme()) d.reveal(); };
  if (!canFs()) fsBtn.hidden = true;
  big.hidden = false;
  big.addEventListener('click', () => {
    d.play();
    // The big button goes; keep keyboard focus in the frame.
    toggle.focus({ preventScroll: true });
  });
  toggle.addEventListener('click', d.toggle);
  box.querySelector('.demo-hit').addEventListener('click', d.toggle);
  fsBtn.addEventListener('click', d.fs);
  box.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === 'k' || e.key === 'K' || e.key === ' ') { e.preventDefault(); d.toggle(); }
    else if ((e.key === 'f' || e.key === 'F') && canFs()) { e.preventDefault(); d.fs(); }
  });
  d.show();
  return d;
});
// Use the root's resolved theme, whatever changed it (the switch, OS or another tab).
const themeImages = [...document.querySelectorAll('img[data-dark-src]')].map((img) => [img, img.getAttribute('src')]);
function syncTheme() {
  const dark = currentTheme() === 'dark';
  for (const [img, day] of themeImages) {
    const src = dark ? img.dataset.darkSrc : day;
    if (img.getAttribute('src') !== src) img.src = src;
  }
  for (const d of demos) d.syncTheme();
}
new MutationObserver(syncTheme).observe(pageRoot, { attributeFilter: ['data-theme'] });
syncTheme();

if (demos.length) {
  addEventListener('message', (e) => {
    const d = demos.find((x) => x.frame && e.source === x.frame.contentWindow);
    if (d && e.data && e.data.scenecast === 'state') d.answer(e.data);
  });
  const onFs = () => {
    const fe = fsElement();
    for (const d of demos) {
      const on = fe === d.box;
      if (on === d.box.hasAttribute('data-fs')) continue;
      d.box.toggleAttribute('data-fs', on);
      d.box.querySelector('.demo-fs').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
      if (on) d.box.querySelector('.demo-big:not([hidden]), .demo-toggle')?.focus({ preventScroll: true });
    }
    // A demo in full screen is the one that plays; the rest pause.
    const cur = demos.find((d) => d.box === fe);
    if (cur) for (const d of demos) if (d !== cur && d.want) d.pause();
  };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);
  // A playing demo that leaves the screen pauses (not while it fills the screen).
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const d = demos.find((x) => x.box === e.target);
      if (d.want && e.intersectionRatio < 0.2 && !fsElement()) d.pause();
    }
  }, { threshold: [0, 0.2] });
  for (const d of demos) io.observe(d.box);
}
