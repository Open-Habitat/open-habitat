// node build.mjs [out-dir]
// Builds offline.html (one self-contained file with fonts) and index.html
// (the same without embedded fonts) from round.tsx, default out-dir
// design-system/prototypes/dist/2026-12-01-kayttajat-ja-paasy-1.
// Needs web/node_modules from the committed lock (npm ci --prefix web).
//
// Production is not changed. Two load-time substitutions keep the round on
// production's own page:
// - app/ServerAccessSettings, which ServerAdministration imports for the
//   Käyttäjät ja pääsy section, resolves to the round's page.tsx, so the
//   settings frame, the section lead and the shared-links row stay
//   production while the people list is the direction being judged;
// - components/ServerAccess.tsx is loaded with an appended export line, so
//   page.tsx can use its private parts (the GitHub/team field, team lines,
//   the state mark, the reason chips, the grant dialog) as they ship.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../../..');
const require=createRequire(join(root,'web/package.json'));
const {build}=require('esbuild');
const ROUND='2026-12-01-kayttajat-ja-paasy-1';
const out=resolve(process.argv[2]||join(root,'design-system/prototypes/dist',ROUND));
mkdirSync(out,{recursive:true});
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
const accessSettings=join(root,'web/src/app/ServerAccessSettings');
const exactCase={name:'exact-case',setup(b){
 b.onResolve({filter:/^\.\.?\/.*\/?[A-Za-z0-9_-]+$/},a=>{
  const base=resolve(a.resolveDir,a.path),dir=dirname(base),name=base.slice(dir.length+1);
  if(base===accessSettings)return {path:join(here,'page.tsx')};
  let entries;try{entries=readdirSync(dir);}catch{return undefined;}
  const hit=['.tsx','.ts','.jsx','.js'].map(e=>name+e).find(f=>entries.includes(f));
  return hit?{path:join(dir,hit)}:undefined;
 });
}};
const PARTS=['AddLogin','TeamLine','StateMark','Reasons','GrantDialog','DetachDialog'];
const accessParts={name:'access-parts',setup(b){
 b.onLoad({filter:/web\/src\/components\/ServerAccess\.tsx$/},a=>({
  contents:readFileSync(a.path,'utf8')+`\nexport {${PARTS.join(',')}};\n`,loader:'tsx'}));
}};
const result=await build({plugins:[rawPicker,viteUrl,exactCase,accessParts],entryPoints:[join(here,'round.tsx')],bundle:true,write:false,outfile:'prototype.js',platform:'browser',format:'iife',jsx:'automatic',nodePaths:[join(root,'web/node_modules')],loader:{'.module.css':'local-css','.woff2':'dataurl','.woff':'dataurl','.svg':'dataurl','.avif':'dataurl','.png':'dataurl','.webp':'dataurl'},define:{'process.env.NODE_ENV':'"production"','import.meta.env.VITE_SYNTHETIC_DEMO':'"false"'},minify:!process.env.PROTO_DEBUG,metafile:true});
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
const html=styles=>`<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="prototype-round" content="${ROUND}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Käyttäjät ja pääsy · kierros 1</title><style>${styles}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
writeFileSync(join(out,'offline.html'),html(css));
// Glasspad's null-origin sandbox blocks data fonts. Keep production fallback stacks.
writeFileSync(join(out,'index.html'),html(css.replace(/@font-face\s*\{[^}]*\}/g,'')));
writeFileSync(join(out,'build-inputs.json'),JSON.stringify(Object.keys(result.metafile.inputs),null,2));
console.log(out);
