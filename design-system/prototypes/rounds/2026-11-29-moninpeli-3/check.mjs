// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Heti, 2 Ketä kutsut, 3 Ikkuna) at 1440 light,
// 1440 dark and 390 light (--quick: 1440 light), with reduced motion. In
// every state: the picker contract, the two introducing sentences and one
// line per direction with the current one marked, no document overflow, no
// running animation, no two visible controls closer than --ah-control-gap
// (inside the open dialog or menu when one is open), a clean console and no
// external request. States: the default view with each of Aino's situations
// (own key, the administrator's key, no API key, multiplayer not in use) and
// Ville's invitation. The default view shows the direction's difference: 1 the
// new conversation with its invite panel and the settings model; 2 the menu
// beside the button with only the people and the settings model as a line;
// 3 the dialog with name, model, people and note. Then at 1440 light, per
// direction: starting with Ville and Maija, the owner's waiting state, Ville
// joining and Maija declining, writing before anyone joins, inviting more,
// converting the ordinary conversation (model change stated), the no-key
// dialog leading to settings, and Ville joining or declining the invitation
// (the note only in 3). #ah-theme=dark opens dark. Screenshots mp3-*.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-moninpeli-3';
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
 await page.locator('.ra-bar').waitFor();
 await page.waitForTimeout(250);
 return page;
}
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(150);
const shot=(page,name)=>page.screenshot({path:`${out}/mp3-${name}.png`,fullPage:false});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const texts=async(page,t)=>(await id(page,t).allInnerTexts()).join('\n');

async function spacing(page,what){
 const r=await page.evaluate(()=>{
  const px=v=>{const e=document.createElement('div');e.style.width=`var(${v})`;document.body.append(e);const w=e.getBoundingClientRect().width;e.remove();return w;};
  const min=px('--ah-control-gap');
  const layer=document.querySelector('.ah-modal [role=dialog],.ah-modal [role=alertdialog],.mp3-popover');
  const scope=layer||document.querySelector('.ra-stage');
  const els=[...scope.querySelectorAll('button,a[href],input,select,textarea,[role=button],summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[aria-hidden=true],[inert]')&&(()=>{const h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return h&&(e.contains(h)||h.contains(e)||(e.closest('label')&&h.closest('label')===e.closest('label')));})();});
  const name=e=>(e.dataset.testid||e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40);
  const gap=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();const gx=Math.max(q.left-p.right,p.left-q.right),gy=Math.max(q.top-p.bottom,p.top-q.bottom);return gx<0&&gy<0?Math.max(gx,gy):gx<0?gy:gy<0?gx:Math.max(gx,gy);};
  const bad=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
   const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;
   // Production's own rail and conversation chrome are checked by production; the round checks what it adds.
   if(a.closest('.ah-rail')||b.closest('.ah-rail'))continue;
   {const own=e=>!!e.closest('.mp3-ws,.mp3-panel,.mp3-invite,.mp3-head-extra,.mp3-menu,.ah-dialog,.ah-mp-band');if(!own(a)&&!own(b))continue;}
   if(a.closest('.ah-agent-header')&&b.closest('.ah-agent-header')&&!a.closest('.mp3-head-extra')&&!b.closest('.mp3-head-extra'))continue;
   if(a.closest('.ah-composer, [class*=composer]')&&b.closest('.ah-composer, [class*=composer]'))continue;
   if(a.closest('[data-item]')&&b.closest('[data-item]'))continue;
   {const la=a.closest('label');if(la&&la===b.closest('label'))continue;}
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

const NAMES=['1 Heti','2 Ketä kutsut','3 Ikkuna'];
async function common(page,what,d,theme){
 await checkPicker(page,round);
 eq(await page.locator('.proto-picker-item').allInnerTexts(),NAMES,`${what}: picker`);
 eq(await page.locator('.ra-review').getAttribute('data-direction'),String(d),`${what}: direction`);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${what}: theme`);
 eq((await id(page,'rq-intro').innerText()).split(/(?<=\.)\s+/).length,2,`${what}: two introducing sentences`);
 ok(await page.evaluate(()=>{const bar=document.querySelector('.ra-bar').getBoundingClientRect();const shell=[...document.querySelectorAll('.ra-stage .ah-app-shell, .ra-stage .ah-shell-body, .ra-stage .ah-rail')].map(e=>e.getBoundingClientRect()).filter(r=>r.height>0);return bar.bottom<=innerHeight&&shell.every(r=>r.top>=bar.bottom-1);}),`${what}: intro and direction lines visible on top`);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${what}: a line per direction`);
 eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),1,`${what}: current line marked`);
 ok((await page.locator('[data-testid="direction-lines"] li[data-current]').innerText()).startsWith(NAMES[d]),`${what}: the current line is this direction's`);
}
/** The default view: the direction's start step is already open. */
async function defaults(page,what,d,keys){
 if(keys==='off'){
  ok(await vis(page,'workspace-page'),`${what}: workspace page`);
  eq(await id(page,'mp-start').count(),0,`${what}: no Moninpeli button when not in use`);
  ok(await vis(page,'conversation-start'),`${what}: Uusi keskustelu stays`);
  return;
 }
 if(keys==='none'){
  ok(await vis(page,'nokey-dialog'),`${what}: no-key dialog`);
  return;
 }
 const route=keys==='own'?'oma OpenAI-avain':'ylläpitäjän antama avain';
 if(d===0){
  ok(await vis(page,'invite-panel'),`${what}: invite panel`);
  ok(await vis(page,'mp-mark'),`${what}: multiplayer mark`);
  ok(await vis(page,'people-band'),`${what}: people row`);
  ok((await texts(page,'habitat-line')).includes(route),`${what}: started on the settings model`);
  ok((await id(page,'panel-model').locator('option').allInnerTexts()).every(t=>t.includes('avain')),`${what}: only API-key models`);
  eq(await id(page,'start-menu').count()+await id(page,'start-dialog').count(),0,`${what}: nothing asked`);
 }else if(d===1){
  ok(await vis(page,'start-menu'),`${what}: menu open`);
  ok(await vis(page,'start-people'),`${what}: people`);
  ok((await id(page,'start-model-line').innerText()).includes(route),`${what}: settings model as a line`);
  eq(await page.locator('[data-testid=start-menu] select,[data-testid=start-menu] input:not([type=checkbox]),[data-testid=start-menu] textarea').count(),0,`${what}: nothing but people`);
 }else{
  ok(await vis(page,'start-dialog'),`${what}: dialog open`);
  for(const t of ['start-name','start-model','start-people','start-saate'])ok(await vis(page,t),`${what}: ${t}`);
  ok((await id(page,'start-model').locator('option').first().innerText()).includes(route),`${what}: settings model preselected`);
 }
}

// ---------- every state ----------
const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light']];
for(const [width,theme] of tags)for(const d of [0,1,2]){
 for(const keys of ['own','site','none','off']){
  if(width<600&&keys==='site')continue;
  const what=`${d+1}-owner-${keys}-${width}${theme}`;
  const page=await open(width,`?v=${d+1}&view=owner&keys=${keys}&theme=${theme}`);
  await common(page,what,d,theme);
  await defaults(page,what,d,keys);
  await state(page,what);
  await shot(page,`${d+1}-owner-${keys}-${width}${theme}`);
  await page.close();
 }
 const what=`${d+1}-guest-${width}${theme}`;
 const page=await open(width,`?v=${d+1}&view=guest&theme=${theme}`);
 await common(page,what,d,theme);
 if(width<600){await page.locator('.ah-mobile-toolbar button, [data-testid=rail-open]').first().click().catch(()=>{});await settle(page);await page.keyboard.press('Escape');await settle(page);}
 ok(await vis(page,'invite-page'),`${what}: invitation`);
 eq(await vis(page,'invite-saate'),d===2,`${what}: note only in 3`);
 ok((await id(page,'invite-title').innerText())===(d===2?'Kevätkokouksen sivu':'Ainon moninpeli'),`${what}: title`);
 await state(page,what);
 await shot(page,`${d+1}-guest-${width}${theme}`);
 await page.close();
}

// ---------- flows, 1440 light ----------
async function pick(page,prefix,who){for(const w of who){await id(page,`${prefix}`).getByTestId(`pick-${w}`).locator('xpath=ancestor-or-self::label').first().click();await settle(page);}}
for(const d of [0,1,2]){
 const what=`${d+1}-flow`;
 const page=await open(1440,`?v=${d+1}&theme=light`);
 // Start with Ville and Maija.
 if(d===0){
  await pick(page,'panel-people',['ville','maija']);
  await id(page,'panel-model').selectOption('mini');await settle(page);
  ok((await texts(page,'habitat-line')).includes('GPT-5.5 mini'),`${what}: model changed before inviting`);
  await id(page,'panel-send').click();await settle(page);
  eq(await vis(page,'invite-panel'),false,`${what}: panel closes once invited`);
 }else{
  await pick(page,'start-people',['ville','maija']);
  if(d===1) eq(await id(page,'start-confirm').innerText(),'Aloita ja kutsu (2)',`${what}: count on the button`);
  if(d===2){await id(page,'start-name').fill('Kevätkokouksen sivu');await id(page,'start-saate').fill('Katsotaan yhdessä.');}
  await state(page,`${what} chosen`);
  await id(page,'start-confirm').click();await settle(page);
 }
 eq(await page.locator('.ra-review').getAttribute('data-open'),'mp',`${what}: conversation open`);
 ok((await texts(page,'habitat-line')).includes('Kutsuit: Ville ja Maija'),`${what}: invited line`);
 ok((await id(page,'owner-waiting').innerText()).startsWith('Kukaan ei ole vielä liittynyt'),`${what}: waiting state`);
 ok((await id(page,'people-count').innerText()).includes('2 kutsuttu'),`${what}: people row counts invited`);
 if(d===2) ok((await page.locator('.ah-agent-header').innerText()).includes('Kevätkokouksen sivu'),`${what}: named`);
 await state(page,`${what} waiting`);
 await shot(page,`${d+1}-flow-waiting`);
 // Writing before anyone joins: the agent answers.
 await page.locator('textarea').last().fill('Tehdään kokoussivu.');
 await page.locator('textarea').last().press('Enter');await settle(page);
 ok(await vis(page,'agent-reply'),`${what}: agent answers before anyone joins`);
 // Ville joins, Maija declines.
 await id(page,'event-ville').click();await settle(page);
 ok((await texts(page,'habitat-line')).includes('Ville liittyi.'),`${what}: joined line`);
 eq(await id(page,'owner-waiting').count(),0,`${what}: waiting state ends`);
 await id(page,'event-maija').click();await settle(page);
 ok((await texts(page,'habitat-line')).includes('Maija ei liity.'),`${what}: declined line`);
 eq(await id(page,'event-maija').isDisabled(),true,`${what}: Maija answered`);
 // Inviting more.
 await id(page,'people-invite').click();await settle(page);
 if(d===0){
  ok(await vis(page,'invite-panel'),`${what}: panel reopens`);
  eq(await id(page,'panel-model').count(),0,`${what}: model fixed once the conversation has started`);
  await pick(page,'panel-people',['sanna']);
  await id(page,'panel-send').click();await settle(page);
 }else{
  ok(await vis(page,'more-dialog'),`${what}: invite more`);
  await state(page,`${what} more`);
  await pick(page,'more-people',['sanna']);
  await id(page,'more-send').click();await settle(page);
 }
 ok((await texts(page,'habitat-line')).includes('Kutsuit: Sanna'),`${what}: invited more`);
 await shot(page,`${d+1}-flow-answered`);
 // Converting the ordinary conversation.
 await page.locator('[data-testid="agent-item-jasen"] a').first().click();await settle(page);
 eq(await page.locator('.ra-review').getAttribute('data-open'),'ordinary',`${what}: ordinary open`);
 await id(page,'mp-convert').click();await settle(page);
 ok(await vis(page,'convert-dialog'),`${what}: convert dialog`);
 ok((await id(page,'convert-model').innerText()).includes('ChatGPT-tilaus'),`${what}: model change stated`);
 eq(await id(page,'convert-people').count(),d>0?1:0,`${what}: convert asks what the start asks`);
 eq(await id(page,'convert-model-select').count(),d===2?1:0,`${what}: model only in 3`);
 await state(page,`${what} convert`);
 await shot(page,`${d+1}-flow-convert`);
 if(d>0) await pick(page,'convert-people',['juha']);
 await id(page,'convert-confirm').click();await settle(page);
 ok((await texts(page,'habitat-line')).includes('Keskustelu on nyt moninpeli'),`${what}: converted`);
 eq(await vis(page,'invite-panel'),false,`${what}: converted opens without the panel`);
 // The no-key path.
 await id(page,'rq-keys').selectOption('none');await settle(page);
 ok(await vis(page,'nokey-dialog'),`${what}: no-key dialog`);
 await id(page,'nokey-settings').click();await settle(page);
 ok((await id(page,'rq-toast').innerText()).includes('Moninpeli'),`${what}: leads to Moninpeli settings`);
 await id(page,'mp-start').click();await settle(page);
 ok(await vis(page,'nokey-dialog'),`${what}: button explains again`);
 await id(page,'nokey-cancel').click();await settle(page);
 // Back to a key: the start step reopens; direction 2's menu closes and reopens.
 await id(page,'rq-keys').selectOption('own');await settle(page);
 if(d===1){
  await id(page,'start-cancel').click();await settle(page);
  eq(await vis(page,'start-menu'),false,`${what}: menu closes`);
  await id(page,'mp-start').click();await settle(page);
  ok(await vis(page,'start-menu'),`${what}: menu reopens`);
 }
 // The invitee. The direction's start step is open again; close it first.
 if(d>0){await page.keyboard.press('Escape');await settle(page);eq(await vis(page,d===1?'start-menu':'start-dialog'),false,`${what}: Escape closes the start step`);}
 await id(page,'rq-view-guest').click();await settle(page);
 ok(await vis(page,'invite-page'),`${what}: invitation`);
 ok(await vis(page,'rail-shared'),`${what}: under Jaettu kanssasi`);
 await id(page,'invite-join').click();await settle(page);
 ok(await vis(page,'guest-joined'),`${what}: joined`);
 await id(page,'rq-reset').click();await settle(page);
 await id(page,'invite-decline').click();await settle(page);
 ok(await vis(page,'guest-declined'),`${what}: declined`);
 eq(await id(page,'rail-shared').count(),0,`${what}: invitation gone from the rail`);
 await state(page,`${what} declined`);
 // The picker switches direction.
 await page.locator('.proto-picker-item').nth((d+1)%3).click();await settle(page);
 eq(await page.locator('.ra-review').getAttribute('data-direction'),String((d+1)%3),`${what}: picker switches`);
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
