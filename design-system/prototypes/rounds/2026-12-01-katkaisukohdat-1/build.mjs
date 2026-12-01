// node build.mjs [out-dir]
// Builds offline.html (one self-contained file with fonts) and index.html
// (the same without embedded fonts) from round.tsx, default out-dir
// design-system/prototypes/dist/2026-12-01-katkaisukohdat-1.
// Needs web/node_modules from the committed lock (npm ci --prefix web).
//
// The round has its own build because it shows production at several
// viewport sizes on one page without iframes. A media query asks about the
// real window, so every production stylesheet is rewritten while it loads:
//
// - A size query (`@media (max-width: 800px)`, `(min-height: 601px)`,
//   `(width <= 800px)`) becomes a class on the frame's root, `.bk-vp.bkq-N`,
//   and its rules are prefixed with `:where(.bk-vp.bkq-N)`, which adds no
//   specificity. round.tsx sets the classes of each frame from the frame's
//   own width and height (the list of queries is written into the page as
//   window.__BKQ). Non-size parts of a query (hover, pointer) stay real.
// - `:root`, `html` and `body` inside such a query become the frame's root.
// - Viewport units (vw, vh, dvh, svh, lvh) become `calc(N * var(--bk-vw))`
//   and `--bk-vh`, which the frame sets; outside a frame they fall back to
//   the real unit.
//
// Container queries are left alone: they already ask about their own
// container, which is the point of the proposal.
//
// MOVED names the queries the proposal changes. They get their own class so
// that a frame on the proposal's side can evaluate them with another
// condition (or never), while the production side evaluates them as written.
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname, resolve, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../../../..');
const require = createRequire(join(root, 'web/package.json'));
const {build} = require('esbuild');
const postcss = require('postcss');
const ROUND = '2026-12-01-katkaisukohdat-1';
const out = resolve(process.argv[2] || join(root, 'design-system/prototypes/dist', ROUND));
mkdirSync(out, {recursive: true});

// file (relative to the repository) + size query as written → tag. `to` is
// the condition a proposal frame uses instead; null means the proposal's own
// rule in round.css replaces it.
const MOVED = [
  // shell-compact: viewport sheets follow the frame boundary.
  {file: 'web/src/components/GitStatus.css', query: '(max-width: 700px)', tag: 'sheet-git', to: '(max-width: 800px)'},
  {file: 'web/src/components/ChoiceMenu.css', query: '(max-width: 760px)', tag: 'sheet-choice', to: '(max-width: 800px)'},
  {file: 'web/src/components/ModelPicker.css', query: '(max-width: 760px)', tag: 'sheet-model', to: '(max-width: 800px)'},
  {file: 'web/src/components/composer/composer.css', query: '(max-width: 760px)', tag: 'sheet-composer', to: '(max-width: 800px)'},
  {file: 'web/src/components/composer/composer.css', query: '(min-width: 761px)', tag: 'sheet-composer-wide', to: '(min-width: 801px)'},
  // The editor's stack stays only where the window is narrow and tall enough
  // for both stacked minimums; elsewhere the split's own rule decides.
  {file: 'web/src/components/EditorSplit.css', query: '(max-width: 800px)', tag: 'editor-stack', to: '(max-width: 800px) and (min-height: 601px)'},
  // content-columns: the sound tiles' window ladder gives way to an
  // intrinsic grid (round.css). The home cards keep their phone rule and get
  // a container rule beside it.
  {file: 'web/src/app/SoundSettings.css', query: '(max-width: 1100px)', tag: 'sound-4', to: null},
  {file: 'web/src/app/SoundSettings.css', query: '(max-width: 900px)', tag: 'sound-3', to: null},
];

const registry = new Map(); // class → {cls, query, tag?, to?}
const used = new Set();
const SIZE = /\(\s*(?:(?:min|max)-(?:width|height)\s*:\s*[^)]+|(?:width|height)\s*[<>]=?\s*[^)]+)\)/g;
const norm = (s) => s.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();

function classFor(file, query) {
  const moved = MOVED.find((m) => m.file === file && m.query === query);
  if (moved) {
    used.add(moved.tag);
    const cls = `bkq-${moved.tag}`;
    registry.set(cls, {cls, query, tag: moved.tag, to: moved.to});
    return cls;
  }
  const cls = 'bkq-' + query.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').replace(/<-/g, 'lt').toLowerCase()
    + (query.includes('<=') ? '-le' : query.includes('>=') ? '-ge' : query.includes('<') ? '-lt' : query.includes('>') ? '-gt' : '');
  registry.set(cls, {cls, query});
  return cls;
}

const ROOT = /^(:root|html|body)((?:\[[^\]]*\]|:not\([^)]*\)|\.[\w-]+)*)(?=$|[\s>+~])/;
function scope(selector, cls, wrap) {
  const mark = (inner) => wrap(inner);
  // Already scoped by an outer query: both classes sit on the same root.
  const merged = selector.replace(/:where\((:global\()?\.bk-vp((?:\.bkq-[\w-]+)+)\)?\)/, (_m, g, list) => `:where(${mark(`.bk-vp${list}.${cls}`)})`);
  if (merged !== selector) return merged;
  const m = ROOT.exec(selector);
  if (m) {
    const rest = selector.slice(m[0].length);
    if (!m[2]) return rest.trim() ? `:where(${mark(`.bk-vp.${cls}`)})${rest}` : `${mark('.bk-vp')}:where(${mark(`.${cls}`)})`;
    return rest.trim() ? `${m[0]} :where(${mark(`.bk-vp.${cls}`)})${rest}` : `${m[0]} ${mark('.bk-vp')}:where(${mark(`.${cls}`)})`;
  }
  return `:where(${mark(`.bk-vp.${cls}`)}) ${selector}`;
}

function transform(css, file, isModule) {
  const tree = postcss.parse(css, {from: file});
  const rel = relative(root, file);
  const wrap = isModule ? (s) => `:global(${s})` : (s) => s;
  // Inner queries first, so a rule nested in two gets both classes merged.
  const medias = [];
  tree.walkAtRules('media', (at) => { medias.push(at); });
  for (const at of medias) {
    const sizes = at.params.match(SIZE);
    if (!sizes) continue;
    if (at.params.includes(',')) throw new Error(`${rel}: media list with a size query is not handled: ${at.params}`);
    const query = norm(sizes.join(' and '));
    const cls = classFor(rel, query);
    const rest = at.params.replace(SIZE, '').split(/\s+and\s+/).map((s) => s.trim()).filter((s) => s && s !== 'and' && s !== 'screen' && s !== 'only');
    at.walkRules((rule) => {
      let p = rule.parent;
      while (p && p !== at) { if (p.type === 'atrule' && /keyframes$/.test(p.name)) return; p = p.parent; }
      if (rule.parent.type === 'rule') return; // nested rule: its parent carries the scope
      rule.selectors = rule.selectors.map((s) => scope(s.trim(), cls, wrap));
    });
    if (rest.length) at.params = rest.join(' and ');
    else at.replaceWith(at.nodes);
  }
  tree.walkDecls((decl) => {
    if (!/\d(?:vw|vh|dvh|svh|lvh|dvw)\b/.test(decl.value)) return;
    decl.value = decl.value.replace(/(?<![\w.#-])(\d*\.?\d+)(d|s|l)?(vw|vh)\b/g, (_m, n, _k, unit) => `calc(${n} * var(--bk-${unit}, 1${unit}))`);
  });
  return tree.toString();
}

const viewport = {name: 'viewport-to-frame', setup(b) {
  b.onLoad({filter: /\.css$/}, (a) => {
    if (a.path.includes('/design-system/prototypes/')) return undefined;
    const isModule = a.path.endsWith('.module.css');
    return {contents: transform(readFileSync(a.path, 'utf8'), a.path, isModule), loader: isModule ? 'local-css' : 'css'};
  });
}};
const raw = {name: 'raw', setup(b) {
  b.onResolve({filter: /\?raw$/}, (a) => ({path: resolve(a.resolveDir, a.path.slice(0, -4)), namespace: 'raw'}));
  b.onLoad({filter: /.*/, namespace: 'raw'}, (a) => ({contents: readFileSync(a.path, 'utf8'), loader: 'text'}));
}};
// Vite asset URLs are never fetched in this view.
const viteUrl = {name: 'vite-url', setup(b) {
  b.onResolve({filter: /\?(url|worker)$/}, (a) => ({path: a.path, namespace: 'vite-url'}));
  b.onLoad({filter: /.*/, namespace: 'vite-url'}, () => ({contents: 'export default ""', loader: 'js'}));
}};
// web/src has modules that differ only in case; resolve exact names.
const exactCase = {name: 'exact-case', setup(b) {
  b.onResolve({filter: /^\.\.?\/.*\/?[A-Za-z0-9_-]+$/}, (a) => {
    const base = resolve(a.resolveDir, a.path), dir = dirname(base), name = base.slice(dir.length + 1);
    let entries; try { entries = readdirSync(dir); } catch { return undefined; }
    const hit = ['.tsx', '.ts', '.jsx', '.js'].map((e) => name + e).find((f) => entries.includes(f));
    return hit ? {path: join(dir, hit)} : undefined;
  });
}};
const result = await build({plugins: [raw, viewport, viteUrl, exactCase], entryPoints: [join(here, 'round.tsx')], bundle: true, write: false, outfile: 'prototype.js', platform: 'browser', format: 'iife', jsx: 'automatic', nodePaths: [join(root, 'web/node_modules')], loader: {'.woff2': 'dataurl', '.woff': 'dataurl', '.svg': 'dataurl', '.avif': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl'}, define: {'process.env.NODE_ENV': '"production"', 'import.meta.env.VITE_SYNTHETIC_DEMO': '"false"'}, minify: !process.env.PROTO_DEBUG, logLevel: 'error'});
const unused = MOVED.filter((m) => !used.has(m.tag));
if (unused.length) throw new Error(`MOVED names queries production no longer has: ${unused.map((m) => `${m.file} ${m.query}`).join('; ')}`);
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = result.outputFiles.find((f) => f.path.endsWith('.css')).text;
const queries = JSON.stringify([...registry.values()]).replace(/</g, '\\u003c');
const html = (styles) => `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="prototype-round" content="${ROUND}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Katkaisukohdat · kierros 1</title><style>${styles}</style></head><body><div id="root"></div><script>window.__BKQ=${queries};</script><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
writeFileSync(join(out, 'offline.html'), html(css));
writeFileSync(join(out, 'index.html'), html(css.replace(/@font-face\s*\{[^}]*\}/g, '')));
console.log(out);
