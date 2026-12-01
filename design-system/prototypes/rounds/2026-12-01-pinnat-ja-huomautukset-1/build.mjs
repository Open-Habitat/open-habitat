// node build.mjs [out-dir]
// Builds offline.html (one self-contained file with fonts) and index.html
// (the same without embedded fonts) from round.tsx, default out-dir
// design-system/prototypes/dist/2026-12-01-pinnat-ja-huomautukset-1.
// Needs web/node_modules from the committed lock (npm ci --prefix web).
// Production is not changed: the round imports production CSS and the
// WarningBanner and InlineNotice components as they are.
import {createRequire} from 'node:module';
import {writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../../..');
const require=createRequire(join(root,'web/package.json'));
const {build}=require('esbuild');
const ROUND='2026-12-01-pinnat-ja-huomautukset-1';
const out=resolve(process.argv[2]||join(root,'design-system/prototypes/dist',ROUND));
mkdirSync(out,{recursive:true});
// Vite asset URLs are never fetched in this view.
const viteUrl={name:'vite-url',setup(b){
 b.onResolve({filter:/\?(url|worker|raw)$/},a=>({path:a.path,namespace:'vite-url'}));
 b.onLoad({filter:/.*/,namespace:'vite-url'},()=>({contents:'export default ""',loader:'js'}));
}};
// web/src has modules that differ only in case; resolve exact names.
const exactCase={name:'exact-case',setup(b){
 b.onResolve({filter:/^\.\.?\/.*\/?[A-Za-z0-9_-]+$/},a=>{
  const base=resolve(a.resolveDir,a.path),dir=dirname(base),name=base.slice(dir.length+1);
  let entries;try{entries=readdirSync(dir);}catch{return undefined;}
  const hit=['.tsx','.ts','.jsx','.js'].map(e=>name+e).find(f=>entries.includes(f));
  return hit?{path:join(dir,hit)}:undefined;
 });
}};
const result=await build({plugins:[viteUrl,exactCase],entryPoints:[join(here,'round.tsx')],bundle:true,write:false,outfile:'prototype.js',platform:'browser',format:'iife',jsx:'automatic',nodePaths:[join(root,'web/node_modules')],loader:{'.module.css':'local-css','.woff2':'dataurl','.woff':'dataurl','.svg':'dataurl','.avif':'dataurl','.png':'dataurl','.webp':'dataurl'},define:{'process.env.NODE_ENV':'"production"','import.meta.env.VITE_SYNTHETIC_DEMO':'"false"'},minify:!process.env.PROTO_DEBUG});
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
const html=styles=>`<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="prototype-round" content="${ROUND}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pinnat ja huomautukset · kierros 1</title><style>${styles}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
writeFileSync(join(out,'offline.html'),html(css));
writeFileSync(join(out,'index.html'),html(css.replace(/@font-face\s*\{[^}]*\}/g,'')));
console.log(out);
