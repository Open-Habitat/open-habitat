// Finds every font-size in production CSS (web/src/**/*.css) that is below
// --ah-size-meta (12.5px): literal px values under 12.5 and the label token
// (11px). build.mjs embeds the list in the page and turns it into the raised
// stylesheet, so the round always shows what production has today.
import {readFileSync, readdirSync} from 'node:fs';
import {join, relative} from 'node:path';

const META = 12.5, LABEL = 11;

// Glyphs that sit inside a drawn shape of fixed size (avatar, icon tile,
// count bubble, dot). They are marks, not running text: raising them is a
// question of whether the shape still holds them.
const MARKS = [
  '.ah-mp-avatar', '.ah-wsi', '.ah-quiet-letters', '.ah-quiet-stack', '.ah-quiet-tile-count',
  '.ah-now-dot-letters', '.ah-navigation-badge', 'offer-mark', '.ah-choice-mark', '.ah-ai-mark',
  '.ig-mark', '.dot', '.ml-dot', '.ah-rail-collapsed .ah-rail-title > strong', '.ah-terminal-n',
  '.ah-place-tile', '.number', '.ob-num', '.ml-rail-n',
];
const MONO = /(^|[\s>])(code|pre|kbd)\b|\.ah-mono|\.si-cmd|-hash\b|-path\b|-cmd\b/;

function category(sel, value) {
  if (MARKS.some(m => new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![-\\w])').test(sel))) return 'merkki';
  if (value === 'var(--ah-size-label)') return 'label';
  if (MONO.test(sel)) return 'mono';
  return 'teksti';
}

// font-size: X, or the size inside a font shorthand (font: 600 11px/1.3 …).
function sizeOf(decl) {
  const fs = /^font-size:\s*(.+)$/.exec(decl);
  if (fs) return fs[1].trim();
  const f = /^font:\s*(.+)$/.exec(decl);
  if (!f) return null;
  return /(?:^|\s)([0-9.]+px|var\(--ah-size-label\))(?=\s*\/|\s)/.exec(f[1])?.[1] ?? null;
}

function splitSelectors(sel) {
  const out = []; let depth = 0, cur = '';
  for (const c of sel) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function scanFile(path, root, out) {
  const src = readFileSync(path, 'utf8');
  const stack = []; let buf = '', line = 1, startLine = 1;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      for (let k = i; k < end; k++) if (src[k] === '\n') line++;
      i = end + 1; continue;
    }
    if (c === '\n') line++;
    if (c === '{') { stack.push(buf.trim().replace(/\s+/g, ' ')); buf = ''; continue; }
    if (c === '}') { stack.pop(); buf = ''; continue; }
    if (c === ';') {
      const decl = buf.trim(); buf = '';
      const value = sizeOf(decl);
      if (value === null) continue;
      const px = value === 'var(--ah-size-label)' ? LABEL : (/^([0-9.]+)px$/.exec(value)?.[1] ?? null);
      if (px === null || +px >= META) continue;
      const rules = stack.filter(s => !s.startsWith('@'));
      const at = stack.filter(s => s.startsWith('@'));
      const sel = rules.at(-1) ?? '';
      out.push({
        id: `${relative(root, path)}:${line}`, file: relative(root, path), line,
        sel, selectors: splitSelectors(sel), at, value, px: +px, cat: category(sel, value),
        shorthand: decl.startsWith('font:'),
      });
      continue;
    }
    if (!buf.trim()) startLine = line;
    buf += c;
  }
}

export function scan(root) {
  const out = [];
  const walk = d => {
    for (const f of readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = join(d, f.name);
      if (f.isDirectory()) walk(p); else if (p.endsWith('.css')) scanFile(p, root, out);
    }
  };
  walk(root);
  // The inline control role (pills, segments, controls inside a field or a
  // bar) is a token, not a rule: one entry for it.
  const spacing = join(root, '../../design-system/tokens/spacing.css');
  const src = readFileSync(spacing, 'utf8').split('\n');
  const at = src.findIndex(l => /--ah-control-inline-font:\s*([0-9.]+)px/.test(l));
  if (at >= 0) {
    const px = +/--ah-control-inline-font:\s*([0-9.]+)px/.exec(src[at])[1];
    if (px < META) out.push({id: `design-system/tokens/spacing.css:${at + 1}`, file: 'design-system/tokens/spacing.css', line: at + 1,
      sel: '--ah-control-inline-font', selectors: [], at: [], value: '--ah-control-inline-font', px, cat: 'kontrolli', shorthand: false, token: true});
  }
  return out;
}

// The direction: every such text at --ah-size-meta. One more class than the
// production rule, so it wins without !important; same @media/@container.
export function raisedCss(hits) {
  return hits.map(h => {
    if (h.token) return `/* ${h.id} */\n.kk-raised { ${h.sel}: var(--ah-size-meta); }`;
    let rule = `${h.selectors.map(s => `.kk-raised ${s}`).join(',\n')} { font-size: var(--ah-size-meta); }`;
    for (const at of [...h.at].reverse()) rule = `${at} { ${rule} }`;
    return `/* ${h.id} ${h.value} */\n${rule}`;
  }).join('\n');
}
