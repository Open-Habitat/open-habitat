// node design-system/prototypes/build-round.mjs rounds/<name>
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname, resolve, join} from 'node:path';
import {roundInfo, root, requireWeb, checkSources, escapeHTML} from './round-config.mjs';

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log('Usage: node design-system/prototypes/build-round.mjs rounds/<name>');
} else {
  try {
    if (args.length !== 1) throw new Error('Expected exactly one argument: rounds/<name>');
    const round = roundInfo(args[0]);
    checkSources(round);
    const {build} = requireWeb('esbuild');
    const rawPicker = {name:'raw-picker', setup(b) {
      b.onResolve({filter:/\?raw$/}, a => ({path:resolve(a.resolveDir,a.path.slice(0,-4)),namespace:'raw'}));
      b.onLoad({filter:/.*/,namespace:'raw'}, a => ({contents:readFileSync(a.path,'utf8'),loader:'text'}));
    }};
    // Vite asset URLs (the PDF worker) are never fetched in this view.
    const viteUrl = {name:'vite-url', setup(b) {
      b.onResolve({filter:/\?(url|worker)$/}, a => ({path:a.path,namespace:'vite-url'}));
      b.onLoad({filter:/.*/,namespace:'vite-url'}, () => ({contents:'export default ""',loader:'js'}));
    }};
    // esbuild's directory cache confuses AccountKeys.tsx and accountKeys.ts.
    const exactCase = {name:'exact-case', setup(b) {
      b.onResolve({filter:/^\.\.?\/.*\/?[A-Za-z0-9_-]+$/}, a => {
        const base=resolve(a.resolveDir,a.path), dir=dirname(base), name=base.slice(dir.length+1);
        let entries; try { entries=readdirSync(dir); } catch { return undefined; }
        const hit=['.tsx','.ts','.jsx','.js'].map(e=>name+e).find(f=>entries.includes(f));
        return hit ? {path:join(dir,hit)} : undefined;
      });
    }};
    // The account button reaches the live server browser's client, which awaits
    // at top level and never runs in an offline view.
    const noVnc = {name:'no-vnc', setup(b) {
      b.onResolve({filter:/^@novnc/}, a => ({path:a.path,namespace:'no-vnc'}));
      b.onLoad({filter:/.*/,namespace:'no-vnc'}, () => ({contents:'export default class {}',loader:'js'}));
    }};
    const result = await build({plugins:[noVnc,rawPicker,viteUrl,exactCase],entryPoints:[join(round.dir,'round.tsx')],bundle:true,write:false,outfile:'prototype.js',platform:'browser',format:'iife',jsx:'automatic',nodePaths:[join(root,'web/node_modules')],loader:{'.module.css':'local-css','.woff2':'dataurl','.woff':'dataurl','.svg':'dataurl','.avif':'dataurl','.png':'dataurl','.webp':'dataurl'},define:{'process.env.NODE_ENV':'"production"','import.meta.env.VITE_SYNTHETIC_DEMO':'"false"'},minify:true,metafile:true,logLevel:'error'});
    const js = result.outputFiles.find(f=>f.path.endsWith('.js')).text;
    const css = result.outputFiles.find(f=>f.path.endsWith('.css'))?.text ?? '';
    const html = styles => `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="prototype-round" content="${round.name}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHTML(round.title)}</title><style>${styles}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
    mkdirSync(round.out, {recursive:true});
    writeFileSync(join(round.out,'offline.html'),html(css));
    // Null-origin sandboxes block data fonts; retain production fallback stacks.
    writeFileSync(join(round.out,'index.html'),html(css.replace(/@font-face\s*\{[^}]*\}/g,'')));
    writeFileSync(join(round.out,'build-inputs.json'),JSON.stringify(Object.keys(result.metafile.inputs),null,2));
    console.log(round.out);
  } catch (error) {
    console.error(error.message);
    process.exitCode = error.code ? 2 : 1;
  }
}
