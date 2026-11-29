// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Avaimissa, 2 Malli, 3 Oma osio)
// at 1440 light, 1440 dark and 390 light (--quick: 1440 light), with reduced
// motion; the person's page with each key state (own key, the
// administrator's key, subscription only) and the administrator's page. In
// every state: the picker contract, the two introducing sentences and one
// line per direction at the top with the current one marked, the
// direction's difference on the default view (1: a "Käy moninpeleihin" mark
// on the API-key row, the subscription marked unusable, no model row; 2: the
// multiplayer model row inside Tekoäly under Oletusmalli; 3: a Moninpeli
// section with the model, who may invite and the tools choice), the
// unavailable state without an API key, no document overflow, no running
// animation, no two visible controls closer than --ah-control-gap, a clean
// console and no external request. Then at 1440 light: the administrator
// unticks the site key for multiplayer and the person's page with the
// administrator's key says so in every direction; Lisää API-avain makes the
// model row available; the picker switches directions and keeps the state;
// the nav's Ylläpito opens the administrator's page; direction 3's choices
// change; #ah-theme=dark opens dark. Screenshots mp2-<d>-<view>-<keys>-<tag>.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-moninpeli-2';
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
 await page.getByTestId('rq-page').waitFor();
 await page.waitForTimeout(200);
 return page;
}
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(120);
const shot=(page,name)=>page.screenshot({path:`${out}/mp2-${name}.png`,fullPage:true});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);

async function spacing(page,what){
 const r=await page.evaluate(()=>{
  const px=v=>{const e=document.createElement('div');e.style.width=`var(${v})`;document.body.append(e);const w=e.getBoundingClientRect().width;e.remove();return w;};
  const min=px('--ah-control-gap');
  const scope=document.querySelector('[data-testid=rq-page]');
  const els=[...scope.querySelectorAll('button,a[href],input,select,textarea,[role=button],summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden';});
  const name=e=>(e.dataset.testid||e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40);
  const gap=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();const gx=Math.max(q.left-p.right,p.left-q.right),gy=Math.max(q.top-p.bottom,p.top-q.bottom);return gx<0&&gy<0?Math.max(gx,gy):gx<0?gy:gy<0?gx:Math.max(gx,gy);};
  const bad=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
   const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;
   {const sa=a.closest('[data-ah-primitive="segmented"]');if(sa&&sa===b.closest('[data-ah-primitive="segmented"]'))continue;} // one segmented track
   if(a.closest('.s-nav')&&b.closest('.s-nav'))continue; // production's section list is one list of touching rows
   {const la=a.closest('label');if(la&&la===b.closest('label'))continue;} // a checkbox and its own label
   const g=gap(a,b);if(g<min-0.5)bad.push(`${name(a)} | ${name(b)}: ${g.toFixed(1)}px < ${min}`);
  }
  return bad;
 });
 eq(r.join('\n'),'',`${what}: spacing`);
}
async function state(page,what){
 ok(await noOverflow(page),`${what}: document overflow`);
 eq(await running(page),0,`${what}: animation under reduced motion`);
 await spacing(page,what);
}

const NAMES=['1 Avaimissa','2 Malli','3 Oma osio'];
async function common(page,what,d,theme){
 await checkPicker(page,round);
 eq(await page.locator('.proto-picker-item').allInnerTexts(),NAMES,`${what}: picker`);
 eq(await page.locator('.rq-review').getAttribute('data-direction'),String(d),`${what}: direction`);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${what}: theme`);
 const intro=await id(page,'rq-intro').innerText();
 eq(intro.split(/(?<=\.)\s+/).length,2,`${what}: two introducing sentences`);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${what}: a line per direction`);
 eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),1,`${what}: current line marked`);
 ok(await page.locator('[data-testid="direction-lines"] li[data-current]').innerText().then(t=>t.startsWith(NAMES[d])),`${what}: the current line is this direction's`);
}
async function person(page,what,d,keys,allow=true){
 const usable=keys==='own'||(keys==='site'&&allow);
 if(d===0){
  ok(await vis(page,'rq-section-tekoaly'),`${what}: Tekoäly`);
  eq(await id(page,'rq-mp-model-row').count(),0,`${what}: no model row`);
  eq(await id(page,'rq-nav-moninpeli').count(),0,`${what}: no Moninpeli section`);
  ok(await vis(page,'rq-mp-no-sub'),`${what}: subscription marked unusable`);
  ok(await vis(page,'rq-mp-keys-lead'),`${what}: API-key lead`);
  eq(await id(page,'rq-mp-yes').count(),usable?1:0,`${what}: key marked usable`);
  eq(await id(page,'rq-mp-no').count(),keys==='site'&&!allow?1:0,`${what}: site key marked unusable`);
 }else{
  if(d===1){
   ok(await vis(page,'rq-section-tekoaly'),`${what}: Tekoäly`);
   eq(await page.locator('[data-testid="rq-ai"] [data-testid="rq-mp-model-row"]').count(),1,`${what}: model row in Tekoäly`);
   eq(await page.locator('[data-testid="rq-ai"] .s-card').first().locator('.s-row').nth(1).getAttribute('data-testid'),'rq-mp-model-row',`${what}: right under Oletusmalli`);
   eq(await id(page,'rq-nav-moninpeli').count(),0,`${what}: no Moninpeli section`);
  }else{
   ok(await vis(page,'rq-section-moninpeli'),`${what}: Moninpeli section`);
   ok(await vis(page,'rq-mp-who'),`${what}: who may invite`);
   ok(await vis(page,'rq-mp-tools'),`${what}: tools choice`);
   ok(await vis(page,'rq-full-rights'),`${what}: full rights note`);
  }
  eq(await id(page,'rq-mp-yes').count(),0,`${what}: no key marks`);
  eq(await id(page,'rq-mp-model').count(),usable?1:0,`${what}: model select`);
  eq(await vis(page,'rq-mp-unavailable'),!usable,`${what}: unavailable`);
  if(usable) eq((await id(page,'rq-mp-model').locator('option').allInnerTexts()).every(t=>/avain/.test(t)),true,`${what}: only API-key models`);
 }
}

// ---------- every state ----------
const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light']];
for(const [width,theme] of tags)for(const d of [0,1,2]){
 for(const keys of ['own','site','none']){
  const what=`${d+1}-person-${keys}-${width}${theme}`;
  const page=await open(width,`?v=${d+1}&view=person&keys=${keys}&theme=${theme}`);
  await common(page,what,d,theme);
  await person(page,what,d,keys);
  await state(page,what);
  await shot(page,`${d+1}-person-${keys}-${width}${theme}`);
  await page.close();
 }
 for(const allow of [true,false]){
  const what=`${d+1}-admin-${allow?'on':'off'}-${width}${theme}`;
  const page=await open(width,`?v=${d+1}&view=admin&allow=${allow?1:0}&theme=${theme}`);
  await common(page,what,d,theme);
  ok(await vis(page,'rq-admin'),`${what}: administrator's page`);
  eq(await id(page,'rq-allow-mp').locator('input[type=checkbox]').isChecked(),allow,`${what}: checkbox`);
  eq(await vis(page,'rq-allow-off'),!allow,`${what}: what unticking does`);
  eq(await id(page,'rq-keys').count(),0,`${what}: key selector only for the person`);
  await state(page,what);
  await shot(page,`${d+1}-admin-${allow?'on':'off'}-${width}${theme}`);
  await page.close();
 }
}

// ---------- interactions, 1440 light ----------
for(const d of [0,1,2]){
 const what=`${d+1}-flow`;
 const page=await open(1440,`?v=${d+1}&theme=light`);
 // The nav's Ylläpito opens the administrator's page; untick the site key.
 await id(page,'rq-nav-aiavain').click();await settle(page);
 ok(await vis(page,'rq-admin'),`${what}: nav opens administration`);
 await id(page,'rq-allow-mp').locator('label').first().click();await settle(page);
 ok(await vis(page,'rq-allow-off'),`${what}: unticked`);
 await state(page,`${what} unticked`);
 await id(page,'rq-own-back').click();await settle(page);
 eq(await page.locator('.rq-review').getAttribute('data-view'),'person',`${what}: back to own settings`);
 await id(page,'rq-keys').selectOption('site');await settle(page);
 await person(page,`${what} site disallowed`,d,'site',false);
 if(d>0) ok((await id(page,'rq-mp-model-desc').innerText()).includes('Ylläpitäjä ei salli'),`${what}: says why`);
 await state(page,`${what} site disallowed`);
 // Without a key, adding one makes multiplayer available.
 await id(page,'rq-keys').selectOption('none');await settle(page);
 await person(page,`${what} none`,d,'none');
 await id(page,d===0?'rq-add-key':'rq-mp-add-key').click();await settle(page);
 ok(await vis(page,'rq-toast'),`${what}: toast`);
 eq(await page.locator('.rq-review').getAttribute('data-keys'),'own',`${what}: key added`);
 await person(page,`${what} added`,d,'own');
 if(d>0){
  await id(page,'rq-mp-model').selectOption('gpt-5.5-mini');await settle(page);
  eq(await id(page,'rq-mp-model').inputValue(),'gpt-5.5-mini',`${what}: model chosen`);
 }
 if(d===2){
  await id(page,'rq-mp-who').getByRole('button',{name:'Ei kukaan'}).click();await settle(page);
  eq(await id(page,'rq-mp-who').getByRole('button',{name:'Ei kukaan'}).getAttribute('aria-pressed'),'true',`${what}: nobody may invite`);
  await id(page,'rq-mp-tools-choice').selectOption('never');await settle(page);
  eq(await id(page,'rq-mp-tools-choice').inputValue(),'never',`${what}: tools never`);
  await id(page,'rq-nav-tekoaly').click();await settle(page);
  ok(await vis(page,'rq-section-tekoaly'),`${what}: Tekoäly opens`);
  eq(await id(page,'rq-mp-model-row').count(),0,`${what}: Tekoäly has no multiplayer row in 3`);
 }
 // The picker switches direction and keeps the key state.
 const next=(d+1)%3;
 await page.locator('.proto-picker-item').nth(next).click();await settle(page);
 eq(await page.locator('.rq-review').getAttribute('data-direction'),String(next),`${what}: picker switches`);
 eq(await page.locator('.rq-review').getAttribute('data-keys'),'own',`${what}: state kept across directions`);
 await id(page,'rq-reset').click();await settle(page);
 await person(page,`${what} reset`,next,'own');
 await page.close();
}
{
 const page=await open(1440,'?v=1','#ah-theme=dark');
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),'dark',`#ah-theme=dark opens dark`);
 await page.close();
}

await browser.close();
eq(external,[],'no external requests');
eq(errors,[],'clean console');
console.log(`${checks} checks pass`);
