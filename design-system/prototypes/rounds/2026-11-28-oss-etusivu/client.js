// The page's browser half: the screens' interactions, the Copy button and the
// feature rows' live demos. The page is rendered at build time; this script
// holds no content.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
// A scene plays by itself in a loop once loaded. Its iframe is made only when
// the demo comes into view, and only one scene plays at a time: the demo most
// in view (at least a third of it) plays, every other one is paused and keeps
// its frame, so scrolling back continues where it stopped. The control sends
// {scenecast:'pause'|'play'} and shows the state the scene answers with
// (accepted only from that scene's own window). A demo the reader paused
// stays paused until they press play, and pressing play on a demo makes it the
// one that plays. Under reduced motion every demo shows its poster until the
// reader presses play, and nothing starts by itself.
const demos = [...document.querySelectorAll('[data-demo]')].map((fig) => {
  const box = fig.querySelector('.demo-box'), btn = fig.querySelector('.demo-ctl');
  const d = { fig, box, btn, frame: null, ratio: 0, held: reduced(), chosen: false, want: false };
  const send = (m) => d.frame?.contentWindow?.postMessage({ scenecast: m }, '*');
  const show = (playing) => { btn.dataset.paused = String(!playing); btn.setAttribute('aria-label', playing ? 'Pause the demo' : 'Play the demo'); };
  // Play or pause; the iframe is made on the first play.
  d.set = (on) => {
    d.want = on;
    if (!d.frame) {
      if (!on) return;
      const f = (d.frame = document.createElement('iframe'));
      f.className = 'demo-frame'; f.src = fig.dataset.demo; f.title = fig.querySelector('.demo-poster').alt; f.setAttribute('sandbox', 'allow-scripts'); f.tabIndex = -1;
      f.addEventListener('load', () => send(d.want ? 'play' : 'pause'), { once: true });
      box.insertBefore(f, btn);
      show(true);
      return;
    }
    send(on ? 'play' : 'pause');
  };
  addEventListener('message', (e) => { if (!d.frame || e.source !== d.frame.contentWindow || !e.data || e.data.scenecast !== 'state') return; show(!!e.data.playing); fig.dataset.t = e.data.t; });
  show(false);
  btn.hidden = false;
  btn.addEventListener('click', () => {
    if (btn.dataset.paused === 'true') { d.held = false; d.chosen = true; pick(d); } else { d.held = true; d.chosen = false; d.set(false); }
  });
  return d;
});
// The demo that should play: the one the reader just pressed play on, else the
// one most in view that the reader has not paused.
function pick(chosen) {
  const best = chosen || demos.filter((d) => !d.held && d.ratio >= 1 / 3).sort((a, b) => b.ratio - a.ratio)[0];
  for (const d of demos) {
    if (d === best || !d.want) continue;
    d.set(false);
    d.chosen = false;
    if (reduced()) d.held = true; // under reduced motion nothing starts again by itself
  }
  if (best && !best.want) best.set(true);
}
if (demos.length) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) demos.find((d) => d.box === e.target).ratio = e.isIntersecting ? e.intersectionRatio : 0;
    // The playing demo keeps playing while it is well in view and either the reader chose it or no other demo is more in view.
    const cur = demos.find((d) => d.want);
    if (cur && cur.ratio >= 1 / 3 && (cur.chosen || !demos.some((d) => d !== cur && !d.held && d.ratio > cur.ratio))) return;
    pick();
  }, { threshold: [0, 1 / 3, 0.5, 2 / 3, 1] });
  for (const d of demos) io.observe(d.box);
}
