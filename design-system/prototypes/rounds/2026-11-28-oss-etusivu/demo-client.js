// The live demo frame (demo.mjs).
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
const minVisible = 0.2;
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
  d.play = (start) => {
    for (const o of demos) if (o !== d && o.want) o.pause();
    d.want = true;
    if (start !== undefined) d.start = start;
    const begin = () => {
      if (d.start !== undefined) { send('seek', { t: d.start }); delete d.start; }
      send(d.want ? 'play' : 'pause');
    };
    if (d.frame) { if (d.loaded) begin(); return; }
    const f = (d.frame = document.createElement('iframe'));
    f.className = 'demo-frame'; f.src = `${fig.dataset.demo}?theme=${currentTheme()}`; f.title = box.querySelector('.demo-poster').alt; f.setAttribute('sandbox', 'allow-scripts'); f.tabIndex = -1;
    f.addEventListener('load', () => {
      // A theme change during navigation may have reached the previous document.
      d.loaded = true;
      d.syncTheme();
      if (d.chapters) send('follow');
      begin();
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
  const list = fig.nextElementSibling?.matches('[data-demo-chapter-list]') ? fig.nextElementSibling : null;
  const listButtons = new Map(Array.from(list?.querySelectorAll('button[data-start]') ?? [], (button) => [Number(button.dataset.start), button]));
  // Newer packed scenes report chapters and support seek/follow. Explicit
  // chapter metadata lets a reader pick a chapter without loading the scene.
  const addChapters = (chapters, length) => {
    if (d.chapters || !Array.isArray(chapters) || chapters.length < 2 || !Number.isFinite(length)) return;
    if (!chapters.every((c, i) => typeof c?.label === 'string' && Number.isFinite(c.start) &&
      c.start < length && (i === 0 ? c.start === 0 : c.start > chapters[i - 1].start))) return;
    const bar = document.createElement('div');
    bar.className = 'demo-chapters';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Demo chapters');
    d.chapters = chapters.map(({ label, start }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.start = start;
      button.textContent = label;
      const time = document.createElement('span');
      const seconds = Math.floor(start);
      time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      button.prepend(time, ' ');
      const end = chapters[i + 1]?.start ?? length;
      button.style.setProperty('--chapter-length', end - start);
      button.addEventListener('click', () => d.play(start));
      bar.append(button);
      const listButton = listButtons.get(start);
      if (listButton) {
        listButton.disabled = false;
        listButton.addEventListener('click', () => {
          // On a narrow screen the list can still be visible after the video has scrolled away.
          const { top, bottom, height } = box.getBoundingClientRect();
          if (Math.min(bottom, innerHeight) - Math.max(top, 0) < height * minVisible) box.scrollIntoView({ block: 'nearest' });
          d.play(start);
        });
      }
      return { button, listButton, start, end };
    });
    box.after(bar);
    if (d.loaded) send('follow');
  };
  if (fig.dataset.chapters) addChapters(JSON.parse(fig.dataset.chapters), Number(fig.dataset.dur));
  d.answer = (data) => {
    d.playing = !!data.playing;
    const t = +data.t || 0;
    box.dataset.t = String(t);
    if (data.duration) box.dataset.duration = String(+data.duration);
    addChapters(data.chapters, data.duration);
    let current;
    for (const chapter of d.chapters || []) {
      const { button, start, end } = chapter;
      button.style.setProperty('--chapter-progress', `${Math.min(1, Math.max(0, (t - start) / (end - start))) * 100}%`);
      if (start <= t) current = chapter;
    }
    if (current !== d.currentChapter) {
      for (const button of [d.currentChapter?.button, d.currentChapter?.listButton]) button?.removeAttribute('aria-current');
      for (const button of [current?.button, current?.listButton]) button?.setAttribute('aria-current', 'true');
      d.currentChapter = current;
    }
    d.show();
    if (data.theme === currentTheme()) d.reveal();
  };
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
      if (d.want && e.intersectionRatio < minVisible && !fsElement()) d.pause();
    }
  }, { threshold: [0, minVisible] });
  for (const d of demos) io.observe(d.box);
}
