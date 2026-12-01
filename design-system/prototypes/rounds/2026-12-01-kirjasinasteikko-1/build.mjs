// node build.mjs [out-dir]
// Builds offline.html (one self-contained file with fonts) and index.html
// (the same without embedded fonts) from round.tsx, default out-dir
// design-system/prototypes/dist/2026-12-01-kirjasinasteikko-1.
// Needs web/node_modules from the committed lock (npm ci --prefix web).
//
// Production is not changed. The page renders production components from
// their own Storybook stories, twice: as they are (Nyt) and inside
// .kk-raised, where every font-size below --ah-size-meta that scan.mjs finds
// in web/src today is set to --ah-size-meta (Meta-kokoon nostettuna). The
// list and the raised stylesheet are made at build time, so a rebuild shows
// production as it then is. One load-time substitution, below, holds the
// workspace icon picker's popover open; production files are not changed.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {scan,raisedCss} from './scan.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../../..');
const require=createRequire(join(root,'web/package.json'));
const {build}=require('esbuild');
const ROUND='2026-12-01-kirjasinasteikko-1';
const out=resolve(process.argv[2]||join(root,'design-system/prototypes/dist',ROUND));
mkdirSync(out,{recursive:true});
const hits=scan(join(root,'web/src'));
const raise={name:'raise',setup(b){
 b.onResolve({filter:/^virtual:raise$/},()=>({path:'raise',namespace:'raise'}));
 b.onLoad({filter:/.*/,namespace:'raise'},()=>({contents:`export const hits=${JSON.stringify(hits)};export const raisedCss=${JSON.stringify(raisedCss(hits))};`,loader:'js'}));
}};
// The remote browser viewer (noVNC) is never opened in this view.
const novnc={name:'novnc',setup(b){
 b.onResolve({filter:/^@novnc/},a=>({path:a.path,namespace:'novnc'}));
 b.onLoad({filter:/.*/,namespace:'novnc'},()=>({contents:'export default class {}; export const lookup = () => 0;',loader:'js'}));
}};
// The workspace icon picker is a popover that closes when the page scrolls;
// here it is held open (its DialogTrigger gets isOpen={true}).
const iconPickerOpen={name:'icon-picker-open',setup(b){
 b.onLoad({filter:/web\/src\/components\/WorkspaceIconPicker\.tsx$/},a=>{
  const src=readFileSync(a.path,'utf8');
  if(!src.includes('isOpen={open}'))throw new Error('WorkspaceIconPicker: isOpen={open} not found');
  return {contents:src.replace('isOpen={open}','isOpen={true}'),loader:'tsx'};
 });
}};
const rawPicker={name:'raw-picker',setup(b){
 b.onResolve({filter:/\?raw$/},a=>({path:resolve(a.resolveDir,a.path.slice(0,-4)),namespace:'raw'}));
 b.onLoad({filter:/.*/,namespace:'raw'},a=>({contents:readFileSync(a.path,'utf8'),loader:'text'}));
}};
// Vite asset URLs (the PDF worker) are never fetched in this view.
const viteUrl={name:'vite-url',setup(b){
 b.onResolve({filter:/\?(url|worker)$/},a=>({path:a.path,namespace:'vite-url'}));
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
const result=await build({plugins:[novnc,iconPickerOpen,raise,rawPicker,viteUrl,exactCase],entryPoints:[join(here,'round.tsx')],bundle:true,write:false,outfile:'prototype.js',platform:'browser',format:'iife',jsx:'automatic',nodePaths:[join(root,'web/node_modules')],loader:{'.module.css':'local-css','.woff2':'dataurl','.woff':'dataurl','.svg':'dataurl','.avif':'dataurl','.png':'dataurl','.webp':'dataurl','.ttf':'dataurl'},define:{'process.env.NODE_ENV':'"production"','import.meta.env.VITE_SYNTHETIC_DEMO':'"false"','import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.MODE':'"production"'},minify:!process.env.PROTO_DEBUG,metafile:true,logLevel:'warning'});
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
const html=styles=>`<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="prototype-round" content="${ROUND}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kirjasinasteikko · kierros 1</title><style>${styles}</style><style id="kk-raised">${raisedCss(hits)}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
writeFileSync(join(out,'offline.html'),html(css));
// Glasspad's null-origin sandbox blocks data fonts. Keep production fallback stacks.
writeFileSync(join(out,'index.html'),html(css.replace(/@font-face\s*\{[^}]*\}/g,'')));
writeFileSync(join(out,'build-inputs.json'),JSON.stringify(Object.keys(result.metafile.inputs),null,2));
console.log(join(out,'offline.html'));
