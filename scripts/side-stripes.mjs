import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Exact file + selector exceptions, never a component-wide exemption.
const replacement = 'replace-remaining-production-side-stripes';
export const exceptions = [
  ['web/src/components/Settings.css', '[data-settings-row][data-hit]', `Search-hit marker awaits replacement: ${replacement}`],
  ['web/src/components/Switcher.css', '.ah-switcher [role="option"][aria-selected="true"]', `Selected option awaits replacement: ${replacement}`],
  ['web/src/components/ServerBrowser.css', '.sb-card[data-state="control"]', `Control state awaits replacement: ${replacement}`],
  ['web/src/components/Multiplayer.css', '.ah-mp-message', `Author colour awaits replacement: ${replacement}`],
  ['web/src/components/RiskyFeatures.css', '.rk-member[data-on] .rk-allows', `Risk marker awaits replacement: ${replacement}`],
  ['web/src/components/InstructionsEditor.css', '.ie-added', `Addition marker awaits replacement: ${replacement}`],
  ['web/src/app/StorageBreakdown.css', '.ah-sb-tag-live', `Source marker awaits replacement: ${replacement}`],
  ['web/src/components/AgentNoteStep.css', '.an-thread blockquote', `Accent quote awaits replacement: ${replacement}`],
  ['web/src/components/components.css', '.ah-think-long blockquote', 'Neutral quotation guide'],
  ['web/src/components/components.css', '.ah-markdown blockquote', 'Neutral quotation guide'],
  ['web/src/components/ScheduledWake.css', '.ah-wake-line', 'Quotation/turn timeline guide'],
  ['web/src/components/YamlPreview.css', '.ah-yaml .ah-yaml-block', 'Neutral YAML nesting guide'],
  ['web/src/app/StorageBreakdown.css', '.ah-sb-warnline', 'Meter threshold tick, not surface emphasis'],
  ['web/src/app/StorageBreakdown.css', '.ah-sb-aftertick', 'Meter position tick, not surface emphasis'],
  ...['.ah-menu-chevron', '.ah-disclosure-chevron', 'summary:not([class])::before'].map(selector =>
    ['web/src/components/components.css', selector, 'Rotated border draws a disclosure icon']),
  ['web/src/components/GitStatus.css', '.ah-gs-fold > summary::before', 'Rotated border draws a disclosure icon'],
  ['web/src/components/WorktreeAttention.css', '.ah-wt-chev', 'Rotated border draws a disclosure icon'],
  ...['.think-quote', '.think-live', '.prose blockquote'].map(selector =>
    ['design-system/prototypes/lib/language.css', selector, 'Neutral quotation guide']),
];

export function historicalRound(name) {
  const date = /^(\d{4}-\d{2}-\d{2})-.+/.exec(name)?.[1];
  return !!date && !Number.isNaN(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date && date < '2026-12-01';
}

// Split only at top level: commas in rgb()/var() are not shadow layers.
function split(value, separator) {
  let depth = 0;
  return value.replace(/[(),]/g, c => {
    if (c === '(') depth++;
    if (c === ')') depth--;
    return c === ',' && depth === 0 && separator === ',' ? '\n' : c;
  }).split(separator === ',' ? '\n' : separator);
}

function stripe(property, value) {
  if (/^border-(left|right|inline-start|inline-end)(-width)?$/.test(property)) {
    if (/^(none|hidden|0)(\s|$)/.test(value)) return false;
    // Literal CSS lengths; unresolved widths are rejected rather than silently bypassing the rule.
    const width = value.match(/(?:^|\s)(\d*\.?\d+)(px|rem|em)?(?=\s|$)/);
    if (!width) return true;
    if (Number(width[1]) === 0) return false;
    if (Number(width[1]) > (width[2] === 'em' || width[2] === 'rem' ? 1 / 16 : 1)) return true;
    return !property.endsWith('-width') && !/\btransparent\b|var\(--ah-line(?:-[\w-]+)?\)/.test(value);
  }
  if (property !== 'box-shadow') return false;
  return split(value, ',').some(layer => {
    if (!/\binset\b/.test(layer)) return false;
    const lengths = layer.replace(/(?:var|rgba?|hsla?)\([^)]*\)/g, '').split(/\s+/)
      .filter(token => /^[-+]?\d*\.?\d+(?:px|rem|em)?$/.test(token));
    const [x, y, blur = '0', spread = '0'] = lengths;
    return x && Number.parseFloat(x) !== 0 && Number.parseFloat(y) === 0 &&
      Number.parseFloat(blur) === 0 && Number.parseFloat(spread) === 0 &&
      (Math.abs(Number.parseFloat(x)) > (/em$/.test(x) ? 1 / 16 : 1) ||
        !/var\(--ah-(?:line(?:-[\w-]+)?|surface)\)/.test(layer));
  });
}

export function scanText(source, file, allow = exceptions) {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, text => text.replace(/[^\n]/g, ' '));
  const failures = [];
  const inspect = (selector, declarations, offset) => {
    for (const match of declarations.matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)) {
      const property = match[1].toLowerCase();
      const value = match[2].trim().replace(/\s*!important\s*$/, '');
      if (stripe(property, value) && !allow.some(([path, sel]) => path === file && sel === selector)) {
        failures.push(`${file}:${source.slice(0, offset).split('\n').length}: ${selector}: ${property}: ${value}`);
      }
    }
  };
  // CSS rules also appear inside HTML <style> and JS template literals in rounds.
  for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].replace(/^[\s\S]*`/, '').replace(/^[\s\S]*<style[^>]*>/i, '').trim();
    inspect(selector, match[2], match.index + match[1].length);
  }
  for (const match of clean.matchAll(/\bstyle\s*=\s*(["'])([\s\S]*?)\1/g)) {
    inspect('<inline style>', match[2], match.index);
  }
  return failures;
}

export function scanSources(root) {
  const failures = [];
  const walk = (dir, production = false) => {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (['dist', 'node_modules', 'vendor'].includes(entry.name)) continue;
        if (dir === 'design-system/prototypes/rounds' && historicalRound(entry.name)) continue;
        walk(path, production);
      } else if (entry.isFile() && (production ? /\.css$/ : /\.(css|html|js|mjs)$/).test(entry.name)) {
        failures.push(...scanText(readFileSync(join(root, path), 'utf8'), relative(root, join(root, path))));
      }
    }
  };
  walk('web/src', true);
  walk('design-system/prototypes/lib');
  walk('design-system/prototypes/rounds');
  return failures;
}
