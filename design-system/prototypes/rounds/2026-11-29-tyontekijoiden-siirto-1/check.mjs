// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Arkistosta, 2 Riveittäin, 3 Tarjous) at
// 1440 light, 1440 dark and 390 light (--quick: 1440 light), with reduced
// motion, in every scene (list, confirm, new, old). In every state: the
// picker contract, the two introducing sentences and one line per direction
// with the current one marked, no document overflow, no running animation,
// a clean console and no external request. Per scene: list shows the four
// runs where the direction offers them (1 the archived foot and Siirrä
// työntekijät…, 2 the dashed pill and a Ota tähän per row in the open
// panel, 3 the offer card with four checked runs); confirm shows the
// consequences with the open question (1 the dialog, 2 under the question
// row, 3 in the card); new shows the four runs as this conversation's in
// the panel with the open question, the host note, and no offer left; old
// shows where the runs went, a row per run, and no move action. Then at
// 1440 light, per direction, the whole flow by clicking: 1 Escape closes
// the dialog, one unchecked run stays behind with the action, the rest move
// and the view goes to the new conversation; 2 one row is taken, then the
// rest with Ota kaikki; 3 Takaisin returns to the list, Ei nyt hides the
// card, and Alusta brings it back to take all. Afterwards the rail opens
// the old conversation, its Avaa button returns, Puhelin shows a 390 px
// column, and the picker switches directions.
// #ah-theme=dark opens dark. Screenshots tk-<d>-<scene>-<tag>.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-tyontekijoiden-siirto-1';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};

async function open(width,query,hash=''){
 const phone=width<600;
 const page=await browser.newPage({viewport:{width,height:phone?844:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${query}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(`${query}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto(`http://prototype.test/${query}${hash}`);
 await page.locator('.ah-conversation-frame').first().waitFor();
 await page.waitForTimeout(250);
 return page;
}
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(150);
const shot=(page,name)=>page.screenshot({path:`${out}/tk-${name}.png`});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const view=async page=>page.locator('[data-view]').first().getAttribute('data-view');
const RUNS=['r1','r2','r3','r4'];

const NAMES=['1 Arkistosta','2 Riveittäin','3 Tarjous'];
async function common(page,what,d,theme){
 await checkPicker(page,round);
 eq(await page.locator('.proto-picker-item').allInnerTexts(),NAMES,`${what}: picker`);
 eq(await page.locator('.rq-review').getAttribute('data-direction'),String(d),`${what}: direction`);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${what}: theme`);
 const intro=await id(page,'rq-intro').textContent();
 eq(intro.trim().split(/(?<=[a-zåäö]\.)\s+/).length,2,`${what}: two introducing sentences`);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${what}: a line per direction`);
 ok((await page.locator('[data-testid="direction-lines"] li[data-current]').textContent()).startsWith(NAMES[d]),`${what}: current line`);
}
async function stateCheck(page,what){
 ok(await noOverflow(page),`${what}: document overflow`);
 eq(await running(page),0,`${what}: animation under reduced motion`);
}
async function listScene(page,what,d){
 if(d===0){
  eq(await view(page),'old',`${what}: old conversation`);
  ok(await vis(page,'tk-move'),`${what}: move action in the foot`);
  for(const r of RUNS) ok(await page.locator(`[data-testid="tk-foot-left"] [data-testid="tk-row-${r}"]`).isVisible(),`${what}: foot row ${r}`);
  ok(await vis(page,'tk-question-r2'),`${what}: open question shown`);
 }else if(d===1){
  eq(await view(page),'new',`${what}: new conversation`);
  ok(await vis(page,'tk-pill-foreign'),`${what}: dashed pill`);
  ok(await vis(page,'tk-panel'),`${what}: panel open`);
  for(const r of RUNS) ok(await vis(page,`tk-take-${r}`),`${what}: Ota tähän ${r}`);
  ok(await vis(page,'tk-take-all'),`${what}: take all`);
 }else{
  eq(await view(page),'new',`${what}: new conversation`);
  ok(await vis(page,'tk-offer'),`${what}: offer card`);
  for(const r of RUNS) ok(await id(page,`tk-pick-${r}`).isChecked(),`${what}: ${r} checked`);
  const o=await page.getByTestId('tk-offer').boundingBox(),f=await page.locator('.ah-composer textarea, .ah-composer-field').first().boundingBox();
  ok(o.y+o.height<=f.y+1,`${what}: card above the field`);
 }
}
async function confirmScene(page,what,d){
 ok(await vis(page,'tk-consequences'),`${what}: consequences`);
 ok(await vis(page,'tk-cons-ask'),`${what}: the open question is named`);
 if(d===0) ok(await vis(page,'tk-dialog'),`${what}: dialog`);
 if(d===1) ok(await page.locator('[data-testid="tk-row-r2"] [data-testid="tk-confirm"]').isVisible(),`${what}: under the question row`);
 if(d===2) eq(await id(page,'tk-offer').getAttribute('data-step'),'confirm',`${what}: card confirm step`);
}
async function newScene(page,what,n=4){
 eq(await view(page),'new',`${what}: new conversation`);
 ok(await vis(page,'tk-panel'),`${what}: panel`);
 eq(await page.locator('[data-testid="tk-own"] .tk-row').count(),n,`${what}: ${n} own runs`);
 ok(await page.locator('[data-testid="tk-panel"] [data-testid="tk-question-r2"]').isVisible(),`${what}: question here`);
 ok((await page.locator('[data-testid="tk-row-r2"] .ah-bg-word').textContent()).includes('kysyy pääagentilta'),`${what}: asks this agent`);
 ok(await vis(page,'tk-host-note'),`${what}: host note`);
 eq(await id(page,'tk-offer').count(),0,`${what}: no offer left`);
 eq(await id(page,'tk-pill-foreign').count(),0,`${what}: no foreign pill`);
 ok(await vis(page,'tk-pill-workers'),`${what}: workers pill`);
}
async function oldScene(page,what,n=4){
 eq(await view(page),'old',`${what}: old conversation`);
 ok(await vis(page,'tk-foot-moved'),`${what}: says where they went`);
 eq(await page.locator('[data-testid^="tk-gone-"]').count(),n,`${what}: a line per moved run`);
 ok((await id(page,'tk-foot-moved').textContent()).includes('ei enää vastaa'),`${what}: no longer answers`);
 ok(await vis(page,'tk-host-note'),`${what}: host note`);
 ok(await vis(page,'tk-open-target'),`${what}: open target`);
}

const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light']];
for(const [width,theme] of tags)for(const d of [0,1,2])for(const scene of ['list','confirm','new','old']){
 const what=`${d+1}-${scene}-${width}${theme}`;
 const page=await open(width,`?v=${d+1}&state=${scene}&theme=${theme}`);
 await common(page,what,d,theme);
 if(scene==='list') await listScene(page,what,d);
 if(scene==='confirm') await confirmScene(page,what,d);
 if(scene==='new') await newScene(page,what);
 if(scene==='old'){await oldScene(page,what);eq(await id(page,'tk-move').count(),0,`${what}: no move action`);}
 await stateCheck(page,what);
 await shot(page,what);
 await page.close();
}
{
 const page=await open(1440,'?theme=light');
 eq(await page.locator('.rq-review').getAttribute('data-scene'),'list','default scene is the list');
 await page.close();
}

// ---------- flows, 1440 light ----------
const toast=async(page,re,what)=>ok(re.test(await id(page,'rq-toast').textContent()),`${what}: toast`);
for(const d of [0,1,2]){
 const what=`${d+1}-flow`;
 const page=await open(1440,`?v=${d+1}&state=list&theme=light`);
 if(d===0){
  await id(page,'tk-move').click();await settle(page);
  ok(await vis(page,'tk-dialog'),`${what}: dialog opens`);
  await page.keyboard.press('Escape');await settle(page);
  eq(await id(page,'tk-dialog').count(),0,`${what}: Escape closes`);
  await id(page,'tk-move').click();await settle(page);
  await id(page,'tk-pick-r4').uncheck();
  ok((await id(page,'tk-confirm-yes').textContent()).includes('3'),`${what}: three to move`);
  await id(page,'tk-confirm-yes').click();await settle(page);
  await toast(page,/siirrettiin 3 työntekijää/,what);
  await newScene(page,`${what} three`,3);
  await shot(page,`${what}-three`);
  await id(page,'tk-rail-old').click();await settle(page);
  await oldScene(page,`${what} old`,3);
  ok(await page.locator('[data-testid="tk-foot-left"] [data-testid="tk-row-r4"]').isVisible(),`${what}: the unchecked run stays`);
  ok(await vis(page,'tk-move'),`${what}: action stays for it`);
  await shot(page,`${what}-old-one-left`);
  await id(page,'tk-open-target').click();await settle(page);
  eq(await view(page),'new',`${what}: Avaa returns`);
 }else if(d===1){
  await id(page,'tk-take-r1').click();await settle(page);
  ok(await page.locator('[data-testid="tk-row-r1"] [data-testid="tk-confirm"]').isVisible(),`${what}: row confirm`);
  await id(page,'tk-confirm-no').click();await settle(page);
  eq(await id(page,'tk-confirm').count(),0,`${what}: Peru`);
  await id(page,'tk-take-r1').click();await settle(page);
  await id(page,'tk-confirm-yes').click();await settle(page);
  await toast(page,/siirrettiin 1 työntekijä\./,what);
  eq(await page.locator('[data-testid="tk-own"] .tk-row').count(),1,`${what}: one own`);
  eq(await page.locator('[data-testid="tk-foreign"] .tk-row').count(),3,`${what}: three left`);
  ok(await vis(page,'tk-pill-foreign'),`${what}: dashed pill stays`);
  await shot(page,`${what}-one`);
  await id(page,'tk-take-all').click();await settle(page);
  await id(page,'tk-confirm-yes').click();await settle(page);
  await toast(page,/siirrettiin 3 työntekijää/,what);
  await newScene(page,`${what} all`);
  eq(await page.locator('[data-testid="tk-host-note"]').count(),2,`${what}: a note per move`);
  await id(page,'tk-rail-old').click();await settle(page);
  await oldScene(page,`${what} old`);
 }else{
  await id(page,'tk-offer-next').click();await settle(page);
  eq(await id(page,'tk-offer').getAttribute('data-step'),'confirm',`${what}: confirm step`);
  await id(page,'tk-confirm-no').click();await settle(page);
  eq(await id(page,'tk-offer').getAttribute('data-step'),'list',`${what}: Takaisin`);
  await id(page,'tk-offer-dismiss').click();await settle(page);
  eq(await id(page,'tk-offer').count(),0,`${what}: Ei nyt hides`);
  await toast(page,/jäävät/,what);
  await id(page,'rq-reset').click();await settle(page);
  ok(await vis(page,'tk-offer'),`${what}: Alusta brings the card back`);
  await id(page,'tk-offer-next').click();await settle(page);
  await id(page,'tk-confirm-yes').click();await settle(page);
  await toast(page,/siirrettiin 4 työntekijää/,what);
  await newScene(page,`${what} all`);
  await id(page,'tk-rail-old').click();await settle(page);
  await oldScene(page,`${what} old`);
 }
 await id(page,'rq-width-phone').click();await settle(page);
 const ph=await page.getByTestId('tk-phone').boundingBox();
 ok(Math.abs(ph.width-390)<2,`${what}: phone column`);
 await shot(page,`${what}-phone`);
 await id(page,'rq-width-desk').click();await settle(page);
 const next=(d+1)%3;
 await page.locator('.proto-picker-item').nth(next).click();await settle(page);
 eq(await page.locator('.rq-review').getAttribute('data-direction'),String(next),`${what}: picker switches`);
 await page.close();
}
{
 const page=await open(1440,'?v=1','#ah-theme=dark');
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),'dark','#ah-theme=dark opens dark');
 await page.close();
}
await browser.close();
eq(external,[],'no external requests');
eq(errors,[],'clean console');
console.log(`${checks} checks pass`);
