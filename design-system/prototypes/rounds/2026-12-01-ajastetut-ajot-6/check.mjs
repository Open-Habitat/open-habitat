// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic lab, not a host-backed acceptance test. For all three
// directions (1 · Ajastuksen nimi, 2 · Ajastin, 3 · Agentin kirje) it opens
// every situation in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch,
// reduced motion; Päivä only with --quick): the picker contract on the
// default view; the direction's one-line description at the top; on a
// schedule the cadence and the prompt message are there, and the message's
// speaker is the direction's own (the schedule's name, Ajastin, or the
// creating conversation), never "Sinä"; type roles: no text in the detail is
// larger than --ah-size-h2, the cadence is --ah-size-title, the prompt's
// prose is the body size, the page title --ah-size-h1; at desktop width the
// prompt starts inside the viewport; the three disclosures are on the
// default view and closed; nothing in the schedule list or detail draws a
// side stripe (a border-left wider than 1 px and wider than its right
// border, or an inset box-shadow); the ⋯ trigger draws no menu chevron; a
// situation with a pane in its path has that pane open; no horizontal
// overflow. The run's conversation opens with the same speaker. Then the
// interactions, at desktop and phone: each direction opens and closes runs,
// origin and settings; a run row opens its conversation, whose Habitat line
// returns to the schedule's runs; in direction 1 the speaker opens the
// schedule and in direction 3 the creating conversation; the made-by link
// opens the creating conversation; Muuta ohjetta tai aikaa keskustelussa
// puts the draft in that conversation's field; the latest failed run offers
// Aja nyt uudelleen, which adds a running run; Keskeytä and Jatka change the
// next run; the ⋯ menu's Poista… asks and removes. No external requests,
// clean console.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-12-01-ajastetut-ajot-6';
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
const toggle=(page,v,p)=>page.locator(`[data-testid="secondary-open-${p}"] summary`).first().click();
async function openPane(page,v,p){await toggle(page,v,p);await settle(page);}
async function closePane(page,v,p){await toggle(page,v,p);await settle(page);}
// design.md, Ilme ja luettavuus: no widened border-left and no inset side shadow.
const stripes=page=>page.evaluate(()=>[...document.querySelectorAll('[data-testid="schedule-detail"] *, [data-testid="schedule-list"] *')].filter(e=>{
 const c=getComputedStyle(e),l=parseFloat(c.borderLeftWidth)||0,r=parseFloat(c.borderRightWidth)||0;
 return (l>1&&l>r&&c.borderLeftStyle!=='none')||/inset/.test(c.boxShadow);}).map(e=>e.className||e.tagName));

const SITUATIONS={ajastus:{sch:'deps'},ajot:{sch:'deps',pane:'runs'},muutettu:{sch:'readme'},virhe:{sch:'report'},kiinni:{sch:'backup'},uusi:{sch:'links'},keskustelu:{conv:true}};
const sizes=quick?[['light',1440,900],['light',390,844]]:[['light',1440,900],['dark',1440,900],['light',390,844],['dark',390,844]];
const DIRS=[[1,'1'],[2,'2'],[3,'3']];
const NAMES={deps:'Riippuvuuksien päivitys',readme:'README-tarkistus',report:'Viikkokooste',backup:'Varmuuskopioiden tarkistus',links:'Rikkinäiset linkit'};
const MADE={deps:'Riippuvuudet ajan tasalle',readme:'README ja kuvat',report:'Viikkorutiini',backup:'Varmuuskopiot',links:'Sivuston ylläpito'};
const map=f=>Object.fromEntries(Object.keys(NAMES).map(k=>[k,f(k)]));
const SPEAKER={1:NAMES,2:map(()=>'Ajastin'),3:MADE};
for(const [v,vname] of DIRS){
 for(const [theme,w,h] of sizes){
  for(const [s,want] of Object.entries(SITUATIONS)){
   const tag=`${vname} ${theme} ${w} ${s}`;
   const page=await open(w,h,`?v=${v}&s=${s}&theme=${theme}`);
   eq(await page.locator('.rq-review').getAttribute('data-direction'),String(v-1),`${tag}: direction`);
   eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}: theme`);
   if(s==='ajastus')await checkPicker(page,round);
   ok((await page.locator('[data-testid="direction-lines"] li[aria-current]').innerText()).startsWith(vname+' ·'),`${tag}: direction line`);
   if(want.conv){ok(await vis(page,'run-conversation'),`${tag}: conversation`);ok(await vis(page,'run-line'),`${tag}: run line`);
    eq((await page.locator('[data-testid="prompt-message"] header strong').first().textContent()).trim(),SPEAKER[v].deps,`${tag}: run opens with the same speaker`);}
   else if(want.list&&w<600){ok(await vis(page,'schedule-list'),`${tag}: list first on a phone`);}
   else{
    const sch=want.sch??'deps';
    ok(await page.locator(`[data-testid="schedule-detail"][data-schedule="${sch}"]`).isVisible(),`${tag}: schedule shown`);
    ok(await vis(page,'schedule-when'),`${tag}: when`);
    ok(await vis(page,'schedule-prompt'),`${tag}: prompt`);
    for(const p of ['runs','origin','settings'])ok(await vis(page,`secondary-open-${p}`),`${tag}: ${p} disclosure on the default view`);
    eq(await stripes(page),[],`${tag}: no side stripe`);
    // Production type roles, and the cadence above the prompt's body size.
    const t=await page.evaluate(()=>{const fs=e=>parseFloat(getComputedStyle(e).fontSize);const root=getComputedStyle(document.documentElement);const tok=n=>parseFloat(root.getPropertyValue(n));
     const texts=[...document.querySelectorAll('[data-testid="schedule-detail"] *')].filter(e=>e.offsetParent&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
     const prose=document.querySelector('[data-testid="schedule-prompt"] .ah-prose, [data-testid="schedule-prompt"] p');
     return {max:Math.max(...texts.map(fs)),h2:tok('--ah-size-h2'),when:fs(document.querySelector('.rs-when-main')),title:tok('--ah-size-title'),prose:fs(prose),body:tok('--ah-size-body'),
      h1:fs(document.querySelector('[data-testid="schedules-title"]')||document.body),h1tok:tok('--ah-size-h1'),hasH1:!!document.querySelector('[data-testid="schedules-title"]')};});
    ok(t.max<=t.h2,`${tag}: nothing larger than h2 in the detail (${JSON.stringify(t)})`);
    eq(t.when,t.title,`${tag}: cadence is the title role`);
    eq(t.prose,t.body,`${tag}: prompt is the body role`);
    if(t.hasH1)eq(t.h1,t.h1tok,`${tag}: page title is h1`);
    const speaker=(await page.locator('[data-testid="prompt-message"] header strong').first().textContent()).trim();
    eq(speaker,SPEAKER[v][sch],`${tag}: speaker`);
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
  await closePane(page,v,p);ok(!(await paneOpen(page,p)),`${tag}: ${p} closes`);
 }
 ok(await fits(page),`${tag}: no overflow with details`);
 await page.close();

 // A run opens its conversation; its Habitat line returns to the runs.
 page=await open(w,h,start);
 await openPane(page,v,'runs');
 await click(page,'run-row-deps-8');
 eq(await id(page,'run-conversation').getAttribute('data-conv'),'run-deps-8',`${tag}: conversation opens`);
 await click(page,'run-line-schedule');
 ok(await paneOpen(page,'runs'),`${tag}: line returns to the runs`);
 await page.close();

 // The speaker's link in the run's conversation: the schedule (1) or the creating conversation (3).
 if(v!==2){
  page=await open(w,h,`?v=${v}&s=keskustelu&theme=light`);
  await page.locator(v===1?'[data-testid="prompt-speaker-link"]':'[data-testid="agent-letter-peer"]').first().click();await settle(page);
  ok(v===1?await page.locator('[data-testid="schedule-detail"][data-schedule="deps"]').isVisible():await vis(page,'made-conversation'),`${tag}: speaker opens its source`);
  await page.close();
 }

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
