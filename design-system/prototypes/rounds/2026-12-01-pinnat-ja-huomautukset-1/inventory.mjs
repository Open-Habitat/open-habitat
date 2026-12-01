// node inventory.mjs [--json]
// Lists production rules (web/src CSS, no tests or stories) that draw a box:
// a selector whose last compound names a card/panel/box class or a
// notice/warning/problem/error/alert/empty/note class, and whose declarations
// set a background or a border. Prints file, selector and the box properties
// the round compares (background, border, border-left, radius, padding,
// shadow). The round's summary numbers come from this list.
import {createRequire} from 'node:module';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {dirname,resolve,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../../..');
const postcss=createRequire(join(root,'web/package.json'))('postcss');
const files=[];
(function walk(d){for(const f of readdirSync(d)){const p=join(d,f);if(statSync(p).isDirectory())walk(p);else if(p.endsWith('.css'))files.push(p);}})(join(root,'web/src'));
const CARD=/\.[\w-]*(card|panel|box|Card|Panel|Box)\b/;
const NOTE=/\.[\w-]*(warn|notice|alert|problem|error|callout|banner|empty|note|hint|info|tone)[\w-]*/;
const PROPS=['background','background-color','border','border-color','border-left','border-left-width','border-left-color','border-radius','padding','box-shadow','color'];
const rows=[];
for(const f of files){
 const ast=postcss.parse(readFileSync(f,'utf8'));
 ast.walkRules(r=>{
  if(r.parent?.type==='atrule'&&/keyframes/.test(r.parent.name))return;
  const d={};r.walkDecls(x=>{if(PROPS.includes(x.prop))d[x.prop]=x.value;});
  const boxy=d.background||d['background-color']||d.border||d['border-color']||d['border-left']||d['box-shadow'];
  if(!boxy)return;
  for(const raw of r.selectors){const sel=raw.replace(/\s+/g,' ');
   const last=sel.split(/\s+|>|\+|~/).filter(Boolean).pop()||'';
   const kind=CARD.test(last)?'card':NOTE.test(last)?'note':null;
   if(!kind)continue;
   const media=r.parent?.type==='atrule'?`@${r.parent.name} ${r.parent.params}`:'';
   rows.push({kind,file:relative(root,f),line:r.source.start.line,sel,media,...d});
  }
 });
}
if(process.argv.includes('--json'))console.log(JSON.stringify(rows,null,1));
else for(const r of rows){const {kind,file,line,sel,media,...d}=r;console.log(`${kind}\t${file}:${line}\t${sel}${media?' '+media:''}\t${Object.entries(d).map(([k,v])=>k+': '+v).join('; ')}`);}
