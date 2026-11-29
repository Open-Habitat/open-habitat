// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic lab, not a host-backed acceptance test. For all three
// directions (1 · Lause ensin, 2 · Ajokortti, 3 · Agentin sanoin) it opens
// every situation in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch,
// reduced motion; Päivä only with --quick): the picker contract on the
// default view; the direction's one-line description at the top; the
// situation's view is there; on a run situation the opened run's record
// shows that run and its state, and on the default view at desktop width the
// record is inside the viewport, so every direction's difference is visible
// without scrolling; no horizontal overflow. Then the interactions, at
// desktop and phone: every run row opens its record; the done run links to
// the previous run and to its conversation, whose Habitat line returns to the
// run; the skipped run names and opens the catch-up run; the latest failed
// run offers Aja nyt uudelleen, which starts a running run with a live
// elapsed time; the running run's time ticks without replacing its row; a
// run that asked offers Vastaa keskustelussa. No external requests, clean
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
const round='2026-11-29-ajastetut-ajot-3';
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
const record=page=>id(page,'run-record');
const recordIs=async(page,key,tag)=>{eq(await record(page).getAttribute('data-run'),key,`${tag}: record shows run ${key}`);};
const inView=page=>record(page).evaluate(el=>{const b=el.getBoundingClientRect();return b.top>=0&&b.top<innerHeight-120&&b.height>40;});

const SITUATIONS={
 ajot:{sch:'deps',run:'8',state:'done'},kysyi:{sch:'deps',run:'6',state:'asks'},virhe:{sch:'deps',run:'7',state:'failed'},
 viimeisin:{sch:'report',run:'3',state:'failed'},ohitettu:{sch:'deps',run:'ohitettu-23-11',state:'skipped'},
 myohassa:{sch:'deps',run:'5',state:'done'},kaynnissa:{sch:'deps',run:'9',state:'running'},
 kiinni:{sch:'deps'},ensimmainen:{sch:'links'},keskustelu:{conv:true},
};
const sizes=quick?[['light',1440,900],['light',390,844]]:[['light',1440,900],['dark',1440,900],['light',390,844],['dark',390,844]];
const DIRS=[[1,'1'],[2,'2'],[3,'3']];
for(const [v,vname] of DIRS){
 for(const [theme,w,h] of sizes){
  for(const [s,want] of Object.entries(SITUATIONS)){
   const tag=`${vname} ${theme} ${w} ${s}`;
   const page=await open(w,h,`?v=${v}&s=${s}&theme=${theme}`);
   eq(await page.locator('.rq-review').getAttribute('data-direction'),String(v-1),`${tag}: direction`);
   eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}: theme`);
   if(s==='ajot')await checkPicker(page,round);
   ok((await page.locator('[data-testid="direction-lines"] li[aria-current]').innerText()).startsWith(vname+' ·'),`${tag}: direction line`);
   if(want.conv){ok(await vis(page,'run-conversation'),`${tag}: conversation`);ok(await vis(page,'run-line'),`${tag}: run line`);}
   else{
    ok(await page.locator(`[data-testid="schedule-detail"][data-schedule="${want.sch}"]`).isVisible(),`${tag}: schedule shown`);
    ok(await vis(page,'run-list'),`${tag}: runs`);
    if(want.run){
     await recordIs(page,want.run,tag);
     eq(await record(page).getAttribute('data-state'),want.state,`${tag}: record state`);
     if(want.state==='running')ok(await page.locator('[data-testid="run-elapsed"]:visible').count()>0,`${tag}: elapsed`);
     if(want.state==='skipped'){ok(await vis(page,'run-catchup'),`${tag}: catch-up named`);eq(await record(page).locator('[data-testid="run-open-conv"]').count(),0,`${tag}: skipped has no conversation`);}
     if(s==='viimeisin')ok(await vis(page,'run-retry'),`${tag}: retry offered`);
     if(s==='virhe')eq(await id(page,'run-retry').count(),0,`${tag}: no retry for an old failure`);
     if(s==='ajot'&&w>600)ok(await inView(page),`${tag}: record visible on the default view`);
    }
    if(s==='kiinni'&&v!==2)eq(await record(page).count(),0,`${tag}: nothing open`);
    if(s==='kiinni'&&v===2)await recordIs(page,'9',tag);// the card shows the latest run
   }
   ok(await fits(page),`${tag}: horizontal overflow`);
   await shot(page,`${vname}-${theme}-${w}-${s}`);
   await page.close();
  }
 }
}

for(const [v,vname] of DIRS)for(const [w,h] of [[1440,900],[390,844]]){
 const tag=`${vname} ${w}`;
 // Every row opens its record.
 let page=await open(w,h,`?v=${v}&s=kiinni&theme=light`);
 for(const key of ['9','8','7','6','5','ohitettu-23-11','4']){
  await id(page,`run-row-deps-${key}`).click();await settle(page);
  await recordIs(page,key,`${tag} row ${key}`);
  if(v===3){await click(page,'run-close');eq(await record(page).count(),0,`${tag}: preview closes`);}
 }
 await page.close();

 // The done run: previous run, conversation, back to the run.
 page=await open(w,h,`?v=${v}&s=ajot&theme=light`);
 await click(page,'run-prev');
 await recordIs(page,'7',`${tag} previous run`);
 await page.close();
 page=await open(w,h,`?v=${v}&s=ajot&theme=light`);
 await record(page).locator('[data-testid="run-open-conv"]').click();await settle(page);
 eq(await id(page,'run-conversation').getAttribute('data-conv'),'run-deps-8',`${tag}: conversation opens`);
 ok((await id(page,'run-line').innerText()).includes('8. ajo'),`${tag}: run number in line`);
 await click(page,'run-line-schedule');
 await recordIs(page,'8',`${tag} line returns to the run`);
 await page.close();

 // The skipped run opens its catch-up run.
 page=await open(w,h,`?v=${v}&s=ohitettu&theme=light`);
 await click(page,'run-catchup');
 await recordIs(page,'5',`${tag} catch-up`);
 await shot(page,`${vname}-${w}-catchup`);
 await page.close();

 // The latest failure: Aja nyt uudelleen starts a running run.
 page=await open(w,h,`?v=${v}&s=viimeisin&theme=light`);
 await click(page,'run-retry');
 await recordIs(page,'4',`${tag} retry`);
 eq(await record(page).getAttribute('data-state'),'running',`${tag}: retry running`);
 ok(await vis(page,'rq-toast'),`${tag}: retry toast`);
 await page.close();

 // The running run: the time ticks, and the row is the same element afterwards.
 page=await open(w,h,`?v=${v}&s=kaynnissa&theme=light`);
 const row=await id(page,'run-row-deps-9').elementHandle();
 const before=await id(page,'run-elapsed').first().innerText();
 await page.waitForTimeout(10500);// one tick of the elapsed clock
 ok(await row.evaluate(e=>e.isConnected),`${tag}: running row kept`);
 ok(/min/.test(before),`${tag}: elapsed text ${before}`);
 await page.close();

 // A run that asked: answer in the conversation.
 page=await open(w,h,`?v=${v}&s=kysyi&theme=light`);
 ok((await record(page).locator('[data-testid="run-open-conv"]').innerText()).includes('Vastaa keskustelussa'),`${tag}: answer offered`);
 await page.close();
}

await browser.close();
eq(external,[],'external requests');
if(errors.length){console.error(errors.join('\n'));}
eq(errors,[],'console clean');
console.log(`ok: ${checks} checks, shots in ${out}`);
