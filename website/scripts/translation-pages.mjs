// node scripts/translation-pages.mjs <site-dir>
// Writes <site-dir>/translate/<tag>.html, the page where a native reader
// checks an interface language, for each language of the newest release that
// this commit contains. The words are the release's, because those are what
// people have on their servers; the page around them is this commit's
// (web/scripts/native-review.mjs). Needs `npm ci --prefix web` and the
// repository's tags. AGENTS.md, "Translation review pages".
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const [dir, ...extra] = process.argv.slice(2);
if (!dir || extra.length || !existsSync(dir)) {
  console.error('usage: node scripts/translation-pages.mjs <site-dir> (an existing build)');
  process.exit(2);
}
const modules = path.join(repo, 'web/node_modules');
if (!existsSync(modules)) {
  console.error('error: web/node_modules is missing; run npm ci --prefix web --ignore-scripts');
  process.exit(1);
}
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
const release = git('tag', '--merged', 'HEAD', '--list', 'v*', '--sort=-v:refname')
  .split('\n')
  .find((tag) => /^v\d+\.\d+\.\d+$/.test(tag));
if (!release) {
  console.error('error: this commit contains no release tag; fetch the tags');
  process.exit(1);
}

const tmp = mkdtempSync(path.join(os.tmpdir(), 'translation-pages-'));
try {
  const source = path.join(tmp, 'source');
  mkdirSync(source);
  execFileSync('git', ['archive', '--format=tar', '-o', path.join(tmp, 'source.tar'), release], { cwd: repo });
  execFileSync('tar', ['-xf', path.join(tmp, 'source.tar'), '-C', source]);
  const web = path.join(source, 'web');
  const locales = path.join(web, 'src/text/locales');
  const tags = existsSync(locales) ? readdirSync(locales).sort() : [];
  if (!tags.length) {
    // Before the first translated release the rest of the site still publishes.
    console.log(`::warning::${release} has no translated interface, so there are no review pages`);
  } else {
    symlinkSync(modules, path.join(web, 'node_modules'));
    execFileSync(
      process.execPath,
      [path.join(repo, 'web/scripts/native-review.mjs'), '--out', path.resolve(dir, 'translate'), '--web', web, '--release', release, ...tags],
      { stdio: 'inherit' },
    );
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
