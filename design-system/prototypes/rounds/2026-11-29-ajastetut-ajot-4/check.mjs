// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic lab, not a host-backed acceptance test. For all three
// directions (1 · Kuvakkeet, 2 · Avattavat, 3 · Sivupaneeli) it opens every
// situation in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch, reduced
// motion; Päivä only with --quick): the picker contract on the default view;
// the direction's one-line description at the top; on a schedule the hero
// (cadence and prompt) is there, the prompt's text is the largest body text
// on the page and, at desktop width, the prompt starts inside the viewport;
// the direction's way into the secondary details is visible on the default
// view; the ⋯ trigger draws no menu chevron; a situation with a pane in its
// path has that pane open; no horizontal overflow. Then the interactions, at
// desktop and phone: each direction opens and closes runs, origin and
// settings; a direction-1 icon's tooltip says its fact; a run row opens its
// conversation, whose Habitat line returns to the schedule's runs; the
// made-by link opens the creating conversation; Muuta keskustelussa puts the
// draft in that conversation's field; the latest failed run offers Aja nyt
// uudelleen, which adds a running run; Keskeytä and Jatka change the next
// run; the ⋯ menu's Poista… asks and removes. No external requests, clean
// console.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-ajastetut-ajot-4';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};

async function open(width,height,query){
 const phone=width<600;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${query}: ${e.message}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${query}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto('http://prototype.test/'+query);
 await page.locator('.rq-review').waitFor({state:'attached'});
 await settle(page);
 return page;
}
const settle=page=>page.waitForTimeout(250);
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const click=async(page,t)=>{await id(page,t).first().click();await settle(page);};
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const shot=(page,name)=>page.screenshot({path:`${out}/${name}.png`});
const paneOpen=async(page,p)=>(await page.locator(`[data-testid="pane-${p}"]:visible`).count())>0;
// The way into the details per direction: 1 an icon, 2 a disclosure, 3 the sheet toggle (+ tab).
async function openPane(page,v,p){
 if(v===1)await click(page,{runs:'secondary-open-runs',origin:'secondary-open-made',settings:'secondary-open-model'}[p]);
 if(v===2)await page.locator(`[data-testid="secondary-open-${p}"] button`).first().click();
 if(v===3){
  if(!(await vis(page,'secondary-panel')))await click(page,'secondary-open-sheet');
  if(p!=='runs')await page.getByRole('tab',{name:'Tiedot'}).click();
 }
 await settle(page);
}
async function closePane(page,v,p){
 if(v===1)await page.keyboard.press('Escape');
 if(v===2)await page.locator(`[data-testid="secondary-open-${p}"] button`).first().click();
 if(v===3)await click(page,'sheet-close');
 await settle(page);
}

const SITUATIONS={ajastus:{sch:'deps'},ajot:{sch:'deps',pane:'runs'},muutettu:{sch:'readme'},virhe:{sch:'report'},kiinni:{sch:'backup'},uusi:{sch:'links'},keskustelu:{conv:true}};
const sizes=quick?[['light',1440,900],['light',390,844]]:[['light',1440,900],['dark',1440,900],['light',390,844],['dark',390,844]];
const DIRS=[[1,'1'],[2,'2'],[3,'3']];
const ENTRY={1:'secondary-open-runs',2:'secondary-open-runs',3:'secondary-open-sheet'};
for(const [v,vname] of DIRS){
 for(const [theme,w,h] of sizes){
  for(const [s,want] of Object.entries(SITUATIONS)){
   const tag=`${vname} ${theme} ${w} ${s}`;
   const page=await open(w,h,`?v=${v}&s=${s}&theme=${theme}`);
   eq(await page.locator('.rq-review').getAttribute('data-direction'),String(v-1),`${tag}: direction`);
   eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}: theme`);
   if(s==='ajastus')await checkPicker(page,round);
   ok((await page.locator('[data-testid="direction-lines"] li[aria-current]').innerText()).startsWith(vname+' ·'),`${tag}: direction line`);
   if(want.conv){ok(await vis(page,'run-conversation'),`${tag}: conversation`);ok(await vis(page,'run-line'),`${tag}: run line`);}
   else if(want.list&&w<600){ok(await vis(page,'schedule-list'),`${tag}: list first on a phone`);}
   else{
    const sch=want.sch??'deps';
    ok(await page.locator(`[data-testid="schedule-detail"][data-schedule="${sch}"]`).isVisible(),`${tag}: schedule shown`);
    ok(await vis(page,'schedule-when'),`${tag}: when`);
    ok(await vis(page,'schedule-prompt'),`${tag}: prompt`);
    ok(await vis(page,ENTRY[v]),`${tag}: the way into the details is on the default view`);
    // The prompt and the cadence outweigh everything else in the detail.
    const sizes=await page.evaluate(()=>{const fs=e=>parseFloat(getComputedStyle(e).fontSize);
     const p=document.querySelector('[data-testid="schedule-prompt"]');const when=document.querySelector('.rs-when-main');
     const rest=[...document.querySelectorAll('[data-testid="schedule-detail"] *')].filter(e=>!p.contains(e)&&!when.contains(e)&&!e.closest('h2')&&e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
     return {p:fs(p),when:fs(when),rest:Math.max(...rest.map(fs))};});
    ok(sizes.p>sizes.rest&&sizes.when>sizes.p,`${tag}: prompt and cadence dominate (${JSON.stringify(sizes)})`);
    if(w>600&&!want.pane)ok(await id(page,'schedule-prompt').evaluate(el=>el.getBoundingClientRect().top<innerHeight-80),`${tag}: prompt in view`);
    eq(await page.locator('[data-testid="schedule-more"] .ah-menu-chevron').evaluate(el=>getComputedStyle(el).display),'none',`${tag}: ⋯ draws no chevron`);
    if(want.pane)ok(await paneOpen(page,want.pane),`${tag}: ${want.pane} open`);
    else for(const p of ['runs','origin','settings'])ok(!(await paneOpen(page,p)),`${tag}: ${p} closed by default`);
   }
   ok(await fits(page),`${tag}: horizontal overflow`);
   await shot(page,`${vname}-${theme}-${w}-${s}`);
   await page.close();
  }
 }
}

for(const [v,vname] of DIRS)for(const [w,h] of [[1440,900],[390,844]]){
 const tag=`${vname} ${w}`;
 const start=`?v=${v}&s=ajastus&theme=light`;
 // Each secondary detail opens and closes.
 let page=await open(w,h,start);
 for(const p of ['runs','origin','settings']){
  await openPane(page,v,p);
  ok(await paneOpen(page,p),`${tag}: ${p} opens`);
  if(p==='runs')await shot(page,`${vname}-${w}-runs-open`);
  if(v!==3||p==='settings'){await closePane(page,v,p);ok(!(await paneOpen(page,p)),`${tag}: ${p} closes`);}
 }
 ok(await fits(page),`${tag}: no overflow with details`);
 await page.close();

 // Direction 1: the tooltip already says the fact.
 if(v===1&&w>600){
  page=await open(w,h,start);
  await page.mouse.move(1,1);await id(page,'secondary-open-model').hover();await page.getByRole('tooltip').waitFor({timeout:4000});
  ok((await page.getByRole('tooltip').innerText()).includes('gpt-5-mini'),`${tag}: tooltip names the model`);
  await page.close();
 }

 // A run opens its conversation; its Habitat line returns to the runs.
 page=await open(w,h,start);
 await openPane(page,v,'runs');
 await click(page,'run-row-deps-8');
 eq(await id(page,'run-conversation').getAttribute('data-conv'),'run-deps-8',`${tag}: conversation opens`);
 await click(page,'run-line-schedule');
 ok(await paneOpen(page,'runs'),`${tag}: line returns to the runs`);
 await page.close();

 // Made by, and Muuta keskustelussa with its draft.
 page=await open(w,h,start);
 await openPane(page,v,'origin');
 await click(page,'schedule-made-link');
 ok(await vis(page,'made-conversation'),`${tag}: made-by conversation`);
 await page.close();
 page=await open(w,h,start);
 await click(page,'schedule-change');
 ok(await vis(page,'made-conversation'),`${tag}: change opens the conversation`);
 ok((await page.locator('textarea').first().inputValue()).includes('sch_deps'),`${tag}: draft in the field`);
 await page.close();

 // The latest failed run: Aja nyt uudelleen adds a running run.
 page=await open(w,h,`?v=${v}&s=virhe&theme=light`);
 await openPane(page,v,'runs');
 await click(page,'run-retry');
 ok(await vis(page,'rq-toast'),`${tag}: retry toast`);
 eq(await page.locator('[data-testid="run-list"] li').first().getAttribute('data-state'),'running',`${tag}: retry running`);
 await page.close();

 // Pause and resume.
 page=await open(w,h,`?v=${v}&s=muutettu&theme=light`);
 await click(page,'schedule-pause');
 ok((await id(page,'schedule-when').innerText()).includes('keskeytit'),`${tag}: paused`);
 await click(page,'schedule-resume');
 ok((await id(page,'schedule-when').innerText()).includes('Seuraava ajo'),`${tag}: resumed`);
 await page.close();

 // ⋯ → Poista… asks and removes.
 page=await open(w,h,`?v=${v}&s=muutettu&theme=light`);
 await click(page,'schedule-more');
 await shot(page,`${vname}-${w}-menu`);
 await click(page,'menu-delete');
 ok(await vis(page,'delete-dialog'),`${tag}: delete asks`);
 await click(page,'delete-confirm');
 eq(await page.locator('[data-testid="schedule-detail"][data-schedule="readme"]').count(),0,`${tag}: removed`);
 await page.close();
}

await browser.close();
eq(external,[],'external requests');
if(errors.length){console.error(errors.join('\n'));}
eq(errors,[],'console clean');
console.log(`ok: ${checks} checks, shots in ${out}`);
