import {createRequire} from 'node:module';
import {readFileSync, realpathSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const here = dirname(fileURLToPath(import.meta.url));
export const root = resolve(here, '../..');
export const requireWeb = createRequire(join(root, 'web/package.json'));

// Read data, not the browser entrypoint: importing round.tsx would mount React
// and execute DOM code in Node. Literal exports keep configuration next to it.
export function readConfig(source) {
  const {parse} = requireWeb('@babel/parser');
  const tree = parse(source, {sourceType:'module', plugins:['typescript', 'jsx']});
  function literal(node) {
    if (!node) throw new Error('Round configuration needs an initializer');
    if (['TSAsExpression', 'TSSatisfiesExpression', 'ParenthesizedExpression'].includes(node.type)) return literal(node.expression);
    if (['StringLiteral', 'NumericLiteral', 'BooleanLiteral'].includes(node.type)) return node.value;
    if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
    if (node.type === 'ArrayExpression') return node.elements.map(literal);
    if (node.type === 'ObjectExpression') return Object.fromEntries(node.properties.map(p => {
      if (p.type !== 'ObjectProperty' || p.computed || !['Identifier', 'StringLiteral'].includes(p.key.type)) throw new Error('Round configuration needs literal properties');
      return [p.key.name ?? p.key.value, literal(p.value)];
    }));
    throw new Error('Round configuration must contain only literal data (no calls or references)');
  }
  const config = {};
  for (const statement of tree.program.body) {
    if (statement.type !== 'ExportNamedDeclaration' || statement.declaration?.type !== 'VariableDeclaration') continue;
    for (const declaration of statement.declaration.declarations) {
      if (!['title', 'check'].includes(declaration.id.name)) continue;
      if (statement.declaration.kind !== 'const') throw new Error('Round title and check must be exported constants');
      config[declaration.id.name] = literal(declaration.init);
    }
  }
  if (typeof config.title !== 'string' || !config.title.trim()) throw new Error('round.tsx must export a non-empty const title');
  return config;
}

export function roundInfo(arg) {
  if (!/^rounds\/[A-Za-z0-9][A-Za-z0-9_-]*$/.test(arg ?? '')) throw new Error('Expected rounds/<name>');
  const dir = join(here, arg);
  if (realpathSync(dir) !== dir) throw new Error('Round directory must not be a symlink');
  return {dir, name: arg.slice(7), out: join(here, 'dist', arg.slice(7)), ...readConfig(readFileSync(join(dir, 'round.tsx'), 'utf8'))};
}

// This source check catches explicit hiding before bundling; only checkPicker
// in a real browser can establish visibility, placement and active wiring.
export function checkRoundCSS(css, file) {
  const failures = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selector, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/\.proto-picker(?:\b|-)/.test(selector) && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse)|opacity\s*:\s*0(?:\.0+)?|content-visibility\s*:\s*hidden)\s*(?:!important\s*)?(?:;|$)/i.test(body)) {
      failures.push(`${file}: picker must not be hidden: ${selector.trim()}`);
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
}

export function checkSources(round) {
  checkRoundCSS(readFileSync(join(round.dir, 'round.css'), 'utf8'), relative(root, join(round.dir, 'round.css')));
}

export function escapeHTML(text) {
  return text.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
}
