// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic lab, not a host-backed acceptance test. For all three
// directions (A · Lista ja ajot, B · Ajonauhat, C · Aikajana) it opens every
// situation in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch, reduced
// motion; Päivä only with --quick): the picker contract on the default view;
// the direction's one-line description at the top; the situation's own view
// is there; no horizontal overflow; the schedule's actions sit side by side
// without overlapping. Then the interactions, at desktop and phone: the
// Ajastukset place counts the new agent-made schedule, the failed one and
// nothing else, and opening the new schedule takes it off the count; pause
// and resume change the state and the next run; Aja nyt adds a running run;
// a run opens its conversation, whose Habitat line links to the previous run
// and back to the schedule; Muuta keskustelussa opens the conversation that
// made the schedule with the draft in the field; Poista… asks and removes;
// the creation line's Keskeytä and Poista… work. No external requests,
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
const round='2026-11-29-ajastetut-ajot-2';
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
const openNav=async page=>{if(await vis(page,'navigation-open'))await click(page,'navigation-open');};
const detail=(page,s)=>page.locator(`[data-testid="schedule-detail"][data-schedule="${s}"]`);
const inDetail=(page,s,t)=>detail(page,s).locator(`[data-testid="${t}"]`).first();
const placeCount=async page=>{await openNav(page);const t=(await id(page,'rail-schedules').first().innerText()).replace(/\D/g,'');return t;};

async function adjacent(page,loc,tag,oneLine){
 if(!(await loc.count())||!(await loc.isVisible()))return;
 const r=await loc.evaluate(row=>{const b=row.getBoundingClientRect();
  const items=[...row.children].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none').map(e=>{const x=e.getBoundingClientRect();return {l:x.left,r:x.right,t:x.top,b:x.bottom};});
  return {b:{l:b.left,r:b.right,t:b.top,b:b.bottom},items};});
 const {items}=r;
 for(let i=0;i<items.length;i++){const a=items[i];
  ok(a.l>=r.b.l-1&&a.r<=r.b.r+1,`${tag}: actions item ${i} leaves its row`);
  for(let j=i+1;j<items.length;j++){const c=items[j];
   ok(!(Math.min(a.r,c.r)-Math.max(a.l,c.l)>1&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>1),`${tag}: actions ${i} and ${j} overlap`);}}
 const gaps=[];for(let i=1;i<items.length;i++)if(Math.abs(items[i].t-items[i-1].t)<4)gaps.push(Math.round(items[i].l-items[i-1].r));
 if(gaps.length>1)ok(Math.max(...gaps)-Math.min(...gaps)<=1,`${tag}: uneven gaps ${gaps}`);
 if(oneLine)ok(items.every(x=>Math.abs(x.t-items[0].t)<4),`${tag}: actions wrap at desktop width`);
}

const SITUATIONS={
 sivu:['schedules-page','schedule-list'],ajastus:['schedule-detail','run-list'],uusi:['schedule-detail','schedule-made'],
 luonti:['made-conversation','made-line'],ajo:['run-conversation','run-line','run-line-prev'],
 virhe:['banner-failed'],tauko:['schedule-detail'],ohitettu:['banner-missed'],
};
const SEL={ajastus:'readme',uusi:'links',virhe:'report',tauko:'backup',ohitettu:'deps'};
const sizes=quick?[['light',1440,900],['light',390,844]]:[['light',1440,900],['dark',1440,900],['light',390,844],['dark',390,844]];
const DIRS=[[1,'A'],[2,'B'],[3,'C']];
for(const [v,vname] of DIRS){
 for(const [theme,w,h] of sizes){
  const phone=w<600;
  for(const [s,need] of Object.entries(SITUATIONS)){
   const tag=`${vname} ${theme} ${w} ${s}`;
   const page=await open(w,h,`?v=${v}&s=${s}&theme=${theme}`);
   eq(await page.locator('.rq-review').getAttribute('data-direction'),String(v-1),`${tag}: direction`);
   eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}: theme`);
   if(s==='sivu')await checkPicker(page,round);
   ok((await page.locator('[data-testid="direction-lines"] li[aria-current]').innerText()).startsWith(vname+' ·'),`${tag}: direction line`);
   for(const t of need)ok(await vis(page,t),`${tag}: ${t} visible`);
   if(SEL[s]){ok(await detail(page,SEL[s]).isVisible(),`${tag}: ${SEL[s]} shown`);await adjacent(page,inDetail(page,SEL[s],'schedule-actions'),tag,!phone);}
   if(s==='sivu'){
    // The new agent-made schedule is marked on the default view in every direction.
    ok(await vis(page,'schedule-new-badge')||await vis(page,'new-note-links')||(await id(page,'schedule-open-links').innerText()).includes('Uusi'),`${tag}: new schedule marked`);
    if(v===2)ok(await vis(page,'run-strip'),`${tag}: run strips`);
    if(v===3)ok(await vis(page,'timeline-coming'),`${tag}: timeline`);
    if(v===1&&!phone)ok(await detail(page,'readme').isVisible(),`${tag}: detail beside list`);
   }
   if(s==='tauko')eq(await inDetail(page,'backup','schedule-state').getAttribute('data-state'),'paused',`${tag}: paused`);
   ok(await fits(page),`${tag}: horizontal overflow`);
   await shot(page,`${vname}-${theme}-${w}-${s}`);
   await page.close();
  }
 }
}

for(const [v,vname] of DIRS)for(const [w,h] of [[1440,900],[390,844]]){
 const tag=`${vname} ${w}`;const phone=w<600;
 // The place counts the new schedule and the failed one; opening the new one clears it.
 let page=await open(w,h,`?v=${v}&s=sivu&theme=light`);
 eq(await placeCount(page),'2',`${tag}: place count`);
 if(phone)await click(page,'rail-schedules');// closes the drawer on the phone
 await click(page,'schedule-open-links');
 ok(await detail(page,'links').isVisible(),`${tag}: new schedule opens`);
 ok((await inDetail(page,'links','schedule-made').innerText()).includes('Sivuston ylläpito'),`${tag}: made by`);
 eq(await detail(page,'links').locator('[data-testid="schedule-new-badge"]').count(),0,`${tag}: no longer new`);
 eq(await placeCount(page),'1',`${tag}: count after opening`);
 await shot(page,`${vname}-${w}-opened-new`);
 await page.close();

 // One schedule: pause, resume, run now, a run and its previous run, Muuta keskustelussa, delete.
 page=await open(w,h,`?v=${v}&s=ajastus&theme=light`);
 await inDetail(page,'readme','schedule-pause').click();await settle(page);
 eq(await inDetail(page,'readme','schedule-state').getAttribute('data-state'),'paused',`${tag}: paused`);
 ok(await vis(page,'rq-toast'),`${tag}: pause toast`);
 await inDetail(page,'readme','schedule-resume').click();await settle(page);
 eq(await inDetail(page,'readme','schedule-state').getAttribute('data-state'),'ok',`${tag}: resumed`);
 ok((await inDetail(page,'readme','schedule-facts').innerText()).includes('ma 7.12. klo 6.00'),`${tag}: next run after resume`);
 await inDetail(page,'readme','schedule-run-now').click();await settle(page);
 ok((await id(page,'run-list').first().innerText()).includes('Käynnissä'),`${tag}: run now adds a running run`);
 await id(page,'run-open-readme-5').first().click();await settle(page);
 eq(await id(page,'run-conversation').getAttribute('data-conv'),'run-readme-5',`${tag}: run opens`);
 ok((await id(page,'run-line').innerText()).includes('5. ajo'),`${tag}: run number`);
 await click(page,'run-line-prev');
 eq(await id(page,'run-conversation').getAttribute('data-conv'),'run-readme-4',`${tag}: previous run`);
 await click(page,'run-line-schedule');
 ok(await detail(page,'readme').isVisible(),`${tag}: line returns to schedule`);
 await inDetail(page,'readme','schedule-more').click();await page.getByRole('menuitem',{name:'Muuta keskustelussa'}).click();await settle(page);
 ok(await vis(page,'made-conversation'),`${tag}: change opens the making conversation`);
 ok((await page.locator('textarea').first().inputValue()).startsWith('Muutetaan ajastusta README-tarkistus (sch_readme)'),`${tag}: draft in field`);
 await click(page,'made-open');
 await inDetail(page,'readme','schedule-more').click();await page.getByRole('menuitem',{name:'Poista…'}).click();await settle(page);
 ok(await vis(page,'delete-dialog'),`${tag}: delete asks`);
 await click(page,'delete-confirm');
 eq(await detail(page,'readme').count(),0,`${tag}: schedule gone`);
 eq(await id(page,'schedule-open-readme').count(),0,`${tag}: row gone`);
 await shot(page,`${vname}-${w}-after-delete`);
 await page.close();

 // The creation line: pause from the conversation, then delete.
 page=await open(w,h,`?v=${v}&s=luonti&theme=light`);
 await click(page,'made-pause');
 eq(await id(page,'made-line').getAttribute('data-state'),'paused',`${tag}: creation line pause`);
 ok(await vis(page,'made-resume'),`${tag}: creation line resume`);
 await click(page,'made-delete');await click(page,'delete-confirm');
 eq(await id(page,'made-line').getAttribute('data-state'),'deleted',`${tag}: creation line after delete`);
 eq(await placeCount(page),'1',`${tag}: count after delete`);
 await page.close();
}

await browser.close();
eq(external,[],'external requests');
if(errors.length){console.error(errors.join('\n'));}
eq(errors,[],'console clean');
console.log(`ok: ${checks} checks, shots in ${out}`);
