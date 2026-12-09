// Screens of our own, drawn in the product's shapes: the connectors as a hub
// (Settings → Integrations' providers and services), the programs as a cloud
// of logos, and the feature rows' live demos.
import { esc, mark } from './kit.mjs';

// ---------- Logos (Simple Icons, logos/; each one's source and licence in logos/index.json, credited in the footer) ----------
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const LOGO_DIR = join(dirname(fileURLToPath(import.meta.url)), 'logos');
const META = JSON.parse(readFileSync(join(LOGO_DIR, 'index.json'), 'utf8'));
const path = (slug) => readFileSync(join(LOGO_DIR, `${slug}.svg`), 'utf8').match(/<path d="([^"]+)"/)[1];
export const logo = (slug, color = 'currentColor') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="${color}" d="${path(slug)}"/></svg>`;
// Drawn here: a neutral glyph for the standard mail and calendar protocols. Microsoft 365, which Simple Icons does not carry, shows as its name.
const GLYPH = {
  dav: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="12" height="9" rx="1.5"/><path d="m2.5 6.5 6 4.2 6-4.2"/><rect x="11" y="11" width="10.5" height="9" rx="1.5" fill="var(--ah-surface)"/><path d="M11 14h10.5M14 9.8v2.4M18.5 9.8v2.4"/></svg>',
};

// The connectors as a hub: the services around, a line from each to Open Habitat.
const HUB = [
  ['google', 'Google', 'Gmail, Calendar, Drive'],
  ['m365', 'Microsoft 365', 'Outlook, OneDrive'],
  ['icloud', 'Apple iCloud', 'Mail, Calendar'],
  ['dropbox', 'Dropbox', 'Files'],
  ['atlassian', 'Atlassian', 'Jira, Confluence'],
  ['trello', 'Trello', 'Boards'],
  ['modelcontextprotocol', 'MCP', 'Any MCP server'],
  ['tailscale', 'Tailscale', 'Devices you already use'],
  ['github', 'GitHub', 'Repositories'],
  ['gitea', 'Gitea', 'Repositories'],
  ['gitlab', 'GitLab', 'Repositories'],
  ['dav', 'IMAP · CalDAV', 'Any mail or calendar server'],
];
export function connectors() {
  const n = HUB.length;
  const pos = HUB.map((_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [50 + 41 * Math.cos(a), 50 + 41 * Math.sin(a)]; });
  const lines = pos.map(([x, y], i) => `<line pathLength="100" x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="50" y2="50" style="--d:${(i * 0.37) % 3}s"/>`).join('');
  const tiles = HUB.map(([slug, name, what], i) => `<li class="hub-t${pos[i][1] < 49 ? ' hub-up' : ''}" style="--x:${pos[i][0].toFixed(2)}%;--y:${pos[i][1].toFixed(2)}%">${slug === 'm365' ? `<span class="hub-l hub-pill">${esc(name)}</span>` : `<span class="hub-l">${GLYPH[slug] || logo(slug)}</span><b>${esc(name)}</b>`}<small>${esc(what)}</small></li>`).join('');
  return `<figure class="hub" aria-label="Services Open Habitat connects to: ${HUB.map((h) => h[1]).join(', ')}">
  <svg class="hub-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="hub-base">${lines}</g><g class="hub-pulse">${lines}</g><g class="hub-pulse hub-back">${lines}</g></svg>
  <div class="hub-c">${mark(26)}<b>Open Habitat</b><small>your server</small></div>
  <ul class="hub-ts">${tiles}</ul>
</figure>`;
}

// In Yö a logo keeps its own colour where that stands out from the page; a
// black one (Rust, Inkscape) takes the page's ink, as the hub's one-colour
// logos do, and another dark one (Audacity's blue) is mixed towards white
// until it reaches 4.5:1 against Yö's page (--ah-bg, read from the design
// system's tokens), so its hue stays and it reads as clearly as the text
// beside it. --c is Päivä's colour, --cd Yö's.
const YO_BG = readFileSync(fileURLToPath(new URL('../../../tokens/colors.css', import.meta.url)), 'utf8').match(/\[data-theme="dark"\]\s*\{[^}]*?--ah-bg:\s*(#[0-9a-f]{6})/i)[1];
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16));
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
export function onNight(color, min = 4.5) {
  if (contrast(color, YO_BG) >= min) return color;
  const c = rgb(color);
  if (Math.max(...c) - Math.min(...c) < 16) return 'var(--ah-ink)';
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const t = (lo + hi) / 2; if (contrast(hex(c.map((v) => v + (255 - v) * t)), YO_BG) >= min) hi = t; else lo = t; }
  return hex(c.map((v) => v + (255 - v) * hi));
}

// The programs: a cloud of logos in their own colours, no lines, no claims.
// Every one is an Ubuntu 24.04 package (checked by the v1 library-intro block with apt-cache show).
export const PROGRAMS = [
  ['ffmpeg', 'FFmpeg', 'ffmpeg'], ['libreoffice', 'LibreOffice', 'libreoffice'], ['blender', 'Blender', 'blender'], ['gimp', 'GIMP', 'gimp'],
  ['inkscape', 'Inkscape', 'inkscape'], ['pandoc', 'Pandoc', 'pandoc'], ['python', 'Python', 'python3'], ['nodedotjs', 'Node.js', 'nodejs'],
  ['postgresql', 'PostgreSQL', 'postgresql'], ['qgis', 'QGIS', 'qgis'], ['audacity', 'Audacity', 'audacity'], ['git', 'Git', 'git'],
  ['openscad', 'OpenSCAD', 'openscad'], ['sqlite', 'SQLite', 'sqlite3'], ['r', 'R', 'r-base'], ['krita', 'Krita', 'krita'],
  ['kdenlive', 'Kdenlive', 'kdenlive'], ['latex', 'TeX Live', 'texlive'], ['jupyter', 'Jupyter', 'jupyter-notebook'], ['octave', 'GNU Octave', 'octave'],
  ['nginx', 'nginx', 'nginx'], ['hugo', 'Hugo', 'hugo'], ['rust', 'Rust', 'rustc'], ['go', 'Go', 'golang'],
];
// A deterministic scatter: sizes from a seeded generator, each logo placed at the
// first free spot on a spiral from the centre, with its label counted in.
function scatter(W, H, seed, scale = 1) {
  const sx = W > H ? 1.5 : 0.75, sy = W > H ? 0.62 : 1.6, ch = W > H ? 7.2 : 6.6;
  let x = seed >>> 0; const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
  const placed = [];
  return PROGRAMS.map(([, name]) => {
    const s = Math.round((30 + rnd() * 30) * scale); // logo size, px
    const w = Math.max(s, name.length * ch) + (W > H ? 22 : 10), h = s + (W > H ? 34 : 26); // box with its label and gap
    for (let t = 0; t < 4000; t++) {
      const a = t * 0.37 + rnd() * 0.3, r = 3.2 * Math.sqrt(t) * 6;
      const cx = W / 2 + r * Math.cos(a) * sx + (rnd() - 0.5) * 18, cy = H / 2 + r * Math.sin(a) * sy + (rnd() - 0.5) * 12;
      const box = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
      if (box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H) continue;
      if (placed.some((p) => box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3])) continue;
      placed.push(box);
      return { s, x: (cx / W) * 100, y: (cy / H) * 100 };
    }
    throw new Error(`program cloud: no room for ${name} in ${W}×${H}`);
  });
}
export function programCloud() {
  const wide = scatter(1040, 440, 7), narrow = scatter(350, 760, 11, 0.8);
  return `<ul class="pc" aria-label="Some of the open-source programs in Ubuntu 24.04">${PROGRAMS.map(([slug, name, pkg], i) => `<li class="pc-i" style="--c:#${META[slug].hex};--cd:${onNight(`#${META[slug].hex}`)};--x:${wide[i].x.toFixed(2)}%;--y:${wide[i].y.toFixed(2)}%;--s:${wide[i].s}px;--mx:${narrow[i].x.toFixed(2)}%;--my:${narrow[i].y.toFixed(2)}%;--ms:${narrow[i].s}px" title="apt install ${esc(pkg)}"><span class="pc-l">${logo(slug)}</span><b>${esc(name)}</b></li>`).join('')}</ul>`;
}

// The demo frame's icons, drawn at build time on each button's own box, so a
// glyph scales with its button. The play triangle is equilateral with rounded
// corners (a stroke in the fill's colour, round joins); its height with the
// stroke is 40 % of the box, and its centroid, which for an equilateral
// triangle is also the centre of the rounded shape, sits on the box's centre:
// the bounding box is therefore 1/6 of its width right of centre, which is
// what makes it look centred in the circle.
function tri(size) {
  const stroke = size * 0.06, a = size * 0.4 - stroke, w = (a * Math.sqrt(3)) / 2, c = size / 2, x0 = c - w / 3;
  const f = (n) => +n.toFixed(3);
  return `<path d="M${f(x0)} ${f(c - a / 2)}L${f(x0 + w)} ${f(c)}L${f(x0)} ${f(c + a / 2)}Z" fill="currentColor" stroke="currentColor" stroke-width="${f(stroke)}" stroke-linejoin="round"/>`;
}
// The corner buttons are 40 units across; each glyph is 16 units (40 %) tall and centred.
const ICON = {
  big: `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${tri(100)}</svg>`,
  play: `<svg class="demo-i-play" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${tri(40)}</svg>`,
  pause: '<svg class="demo-i-pause" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect x="13.5" y="12" width="4.5" height="16" rx="1.5" fill="currentColor"/><rect x="22" y="12" width="4.5" height="16" rx="1.5" fill="currentColor"/></svg>',
  fs: '<svg class="demo-i-fs" viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 17v-4h4M27 17v-4h-4M13 23v4h4M27 23v4h-4"/></svg>',
  fsExit: '<svg class="demo-i-fs-exit" viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 13v4h-4M23 13v4h4M17 27v-4h-4M23 27v-4h4"/></svg>',
};
const clock = (s) => { const n = Math.max(0, Math.round(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// A row's demo: a live scene (a self-contained HTML file that scales to its
// box) behind its poster. The demo starts on the poster with a glass play
// button and the scene's length; client.js makes the sandboxed iframe only
// when the reader presses play, so a reader who never plays loads no scene.
// Once it plays, a pause/play and a full-screen button sit in the corner. The
// iframe takes no pointer events, so the wheel over it scrolls the page; the
// buttons send the scene {scenecast:'pause'|'play'} and show the state it
// answers with, so play continues from the paused frame. The buttons stay
// hidden without JavaScript, which leaves the Day poster. With JavaScript,
// the poster and scene follow the page theme.
// [scene file, poster, the poster's description, caption, the scene's length in seconds]
export const DEMOS = {
  workers: ['01-parallel-agents-live.html', '01-parallel-agents-poster.webp',
    'Demo: the agent splits a change across many pages between workers in their own Git worktrees, and the person keeps working while they run',
    'The agent splits one request between workers, each in its own Git worktree, and reviews each result as it lands.', 32.8],
  linux: ['02-real-computer-live.html', '02-real-computer-poster.webp',
    'Demo: the agent installs ffmpeg in the person’s own account and cuts market clips into a 30-second video',
    'There is no ffmpeg on the server, so the agent installs it in its own account and cuts the video.', 26.5],
  browser: ['05-server-browser-live.html', '05-server-browser-poster.webp',
    'Demo: the agent opens a service with no API in the server browser, and the person signs in there',
    'The agent opens a service that has no API in the server browser, and the person signs in there.', 51],
  server: ['03-while-away-live.html', '03-while-away-poster.webp',
    'Demo: the agent sorts October’s receipts on the server while the laptop is closed, and the person picks the conversation up on a phone',
    'The agent keeps working with the laptop closed, and the conversation continues on the phone.', 24.5],
  history: ['04-every-step-live.html', '04-every-step-poster.webp',
    'Demo: the agent undoes one page of an earlier change, and the undo appears in the page’s Git history',
    'The agent undoes one page of an earlier change. Every command shows, and the undo is its own entry in the history.', 26.0],
};
const darkPoster = (poster) => poster.replace('-poster.webp', '-poster-dark.webp');
export const demoAssets = () => Object.values(DEMOS).flatMap(([src, poster]) => [src, poster, darkPoster(poster)].map((name) => `assets/demo/${name}`));
export function demo(key) {
  const [src, poster, alt, caption, dur] = DEMOS[key];
  return `<figure class="demo" data-demo="assets/demo/${src}" data-dur="${dur}">
  <div class="demo-box" data-state="idle"><img class="demo-poster" src="assets/demo/${poster}" data-dark-src="assets/demo/${darkPoster(poster)}" width="1920" height="1080" loading="lazy" decoding="async" alt="${esc(alt)}"><div class="demo-hit" aria-hidden="true"></div><button type="button" class="demo-big" hidden aria-label="Play the demo, ${clock(dur)}"><span class="demo-big-i">${ICON.big}</span><span class="demo-len" aria-hidden="true">${clock(dur)}</span></button><div class="demo-corner"><button type="button" class="demo-btn demo-toggle" aria-label="Play the demo">${ICON.play}${ICON.pause}</button><button type="button" class="demo-btn demo-fs" aria-label="Full screen">${ICON.fs}${ICON.fsExit}</button></div></div>
  <figcaption>${esc(caption)}</figcaption>
</figure>`;
}

export const OWN = { connectors, ...Object.fromEntries(Object.keys(DEMOS).map((k) => [`demo-${k}`, () => demo(k)])) };
