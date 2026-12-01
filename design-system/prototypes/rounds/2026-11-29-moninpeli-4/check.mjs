// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Otsakkeessa, 2 Kentässä, 3 Plussan nuoli) at 1440
// and 390 in light and dark (--quick: 1440 light), with reduced motion. In
// every state: the picker contract, one line per direction with the current
// one marked and visible above the stage, no document overflow, no running
// animation, no two visible controls the round adds closer than
// --ah-control-gap to a neighbour (the split chevron and its + are one
// control), a clean console and no external request. Default views with each
// of Aino's situations (own key, the administrator's key, no API key,
// multiplayer not in use): 1 the front page with the labelled button right
// before the green +; 2 the new conversation with the chip before the model
// chip and no button on the front page; 3 the front page with the chevron
// right after + and no other button. Then the Ketä kutsut step opened from
// the direction's button at every width and theme (the popover inside the
// viewport), and per direction at 1440 light: starting with Ville and Maija,
// the waiting state, writing before anyone joins, Ville joining and Maija
// declining as lines, inviting more, the new conversation on the front page
// and in the rail, the no-key dialog leading to settings, Escape closing the
// step, + still starting an ordinary conversation, and the picker. In 2 a
// draft written before pressing the chip is kept. #ah-theme=dark opens
// dark. Screenshots mp4-*.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-moninpeli-4';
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
 await page.waitForTimeout(300);
 return page;
}
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(150);
const shot=(page,name)=>page.screenshot({path:`${out}/mp4-${name}.png`,fullPage:false});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const texts=async(page,t)=>(await id(page,t).allInnerTexts()).join('\n');
const opened=page=>page.locator('.ra-review').getAttribute('data-open');
const box=(page,t)=>id(page,t).first().boundingBox();

async function spacing(page,what){
 const r=await page.evaluate(()=>{
  const px=v=>{const e=document.createElement('div');e.style.width=`var(${v})`;document.body.append(e);const w=e.getBoundingClientRect().width;e.remove();return w;};
  const min=px('--ah-control-gap');
  const layer=document.querySelector('.ah-modal [role=dialog],.ah-modal [role=alertdialog],.mp4-popover,.mp4-split-menu');
  const scope=layer||document.querySelector('.ra-stage');
  const els=[...scope.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=menuitem],summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[aria-hidden=true],[inert]')&&(()=>{const h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return h&&(e.contains(h)||h.contains(e)||(e.closest('label')&&h.closest('label')===e.closest('label')));})();});
  const name=e=>(e.dataset.testid||e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40);
  const gap=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();const gx=Math.max(q.left-p.right,p.left-q.right),gy=Math.max(q.top-p.bottom,p.top-q.bottom);return gx<0&&gy<0?Math.max(gx,gy):gx<0?gy:gy<0?gx:Math.max(gx,gy);};
  // Production's own pieces are checked by production; the round checks what it adds and its neighbours.
  const own=e=>!!e.closest('.mp4-head-button,.mp4-split,.mp4-chip,.mp4-menu,.mp4-split-menu,.ah-dialog,.ah-mp-band');
  const bad=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
   const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;
   if(a.closest('.ah-rail')||b.closest('.ah-rail'))continue;
   if(!own(a)&&!own(b))continue;
   const pair=[a.dataset.testid,b.dataset.testid].sort().join('+');
   if(pair==='conversation-start+mp-split')continue;
   // The field box above the composer row is production's layout; the model chip sits as close to it.
   if(a.dataset.testid==='message-input'||b.dataset.testid==='message-input')continue;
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

const NAMES=['1 Otsakkeessa','2 Kentässä','3 Plussan nuoli'];
async function common(page,what,d,theme){
 await checkPicker(page,round);
 eq(await page.locator('.proto-picker-item').allInnerTexts(),NAMES,`${what}: picker`);
 eq(await page.locator('.ra-review').getAttribute('data-direction'),String(d),`${what}: direction`);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${what}: theme`);
 ok(await page.evaluate(()=>{const bar=document.querySelector('.ra-bar').getBoundingClientRect();const shell=[...document.querySelectorAll('.ra-stage .ah-app-shell, .ra-stage .ah-shell-body, .ra-stage .ah-rail')].map(e=>e.getBoundingClientRect()).filter(r=>r.height>0);return bar.bottom<=innerHeight&&shell.every(r=>r.top>=bar.bottom-1);}),`${what}: direction lines visible on top`);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${what}: a line per direction`);
 eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),1,`${what}: current line marked`);
 ok((await page.locator('[data-testid="direction-lines"] li[data-current]').innerText()).startsWith(NAMES[d]),`${what}: the current line is this direction's`);
}

/** The default view shows the direction's place and form. */
async function defaults(page,what,d,keys,width){
 const on=keys!=='off';
 if(d===1){
  eq(await opened(page),'new',`${what}: opens on the new conversation`);
  ok(await vis(page,'start-here'),`${what}: production start page`);
  eq(await id(page,'mp-start').count(),on?1:0,`${what}: chip ${on?'present':'absent'}`);
  if(on){
   ok(await page.evaluate(()=>{const row=document.querySelector('[data-testid=composer-model-row]');return !!row&&row.firstElementChild?.matches('[data-testid=mp-start]')&&!!row.closest('.ah-composer-model');}),`${what}: chip before the model chip in the composer row`);
   eq(await id(page,'mp-start').getAttribute('aria-label'),'Aloita moninpeli',`${what}: chip named`);
   if(width>=600) ok((await id(page,'mp-start').innerText()).includes('Moninpeli'),`${what}: chip word on desktop`);
  }
  await id(page,'rq-front').click();await settle(page);
  eq(await id(page,'mp-start').count()+await id(page,'mp-split').count(),0,`${what}: no button on the front page`);
  return;
 }
 eq(await opened(page),'front',`${what}: opens on the front page`);
 ok(await vis(page,'workspace-actions'),`${what}: production icon row`);
 ok(await vis(page,'landing'),`${what}: production intro`);
 ok(await vis(page,'conversation-start'),`${what}: + stays`);
 const sel=d===0?'mp-start':'mp-split';
 eq(await id(page,sel).count(),on?1:0,`${what}: ${sel} ${on?'present':'absent'}`);
 eq(await id(page,d===0?'mp-split':'mp-start').count(),0,`${what}: only this direction's control`);
 if(!on)return;
 ok(await page.evaluate(([s,d])=>{const plus=document.querySelector('[data-testid=workspace-actions] [data-testid=conversation-start]');const el=document.querySelector(`[data-testid=${s}]`);if(!plus||!el||!plus.closest('[data-testid=workspace-actions]').contains(el))return false;const a=el.getBoundingClientRect(),p=plus.getBoundingClientRect();return Math.abs(a.top-p.top)<2&&(d===0?a.right<=p.left&&p.left-a.right<16:a.left>=p.right-1&&a.left-p.right<8);},[sel,d]),`${what}: ${d===0?'right before':'joined right after'} the green +`);
 if(d===0){
  eq(await id(page,'mp-start').getAttribute('aria-label'),'Aloita moninpeli',`${what}: button named`);
  eq(((await page.locator('[data-testid=mp-start] .mp4-head-word').boundingBox())?.width??0)>2,width>=600,`${what}: word shown ${width>=600?'on desktop':'only to assistive tech on a phone'}`);
 }else eq(await id(page,'mp-split').getAttribute('aria-label'),'Muut tavat aloittaa',`${what}: chevron named`);
}

/** Opens the direction's Ketä kutsut step from its own control. */
async function openStep(page,d){
 if(d===1&&(await opened(page))!=='new'){await id(page,'conversation-start').click();await settle(page);}
 if(d===2){await id(page,'mp-split').click();await settle(page);await id(page,'split-mp').click();}
 else await id(page,'mp-start').click();
 await settle(page);
}

// ---------- every width and theme ----------
const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light'],[390,'dark']];
for(const [width,theme] of tags)for(const d of [0,1,2]){
 for(const keys of ['own','site','none','off']){
  if(width<600&&keys==='site')continue;
  const what=`${d+1}-${keys}-${width}${theme}`;
  const page=await open(width,`?v=${d+1}&keys=${keys}&theme=${theme}`);
  await common(page,what,d,theme);
  await state(page,what);
  await shot(page,`${d+1}-${keys}-${width}${theme}`);
  await defaults(page,what,d,keys,width);
  if(keys==='none'){
   if(d===1){await id(page,'conversation-start').click();await settle(page);}
   await openStep(page,d);
   ok(await vis(page,'nokey-dialog'),`${what}: no-key dialog`);
   eq(await id(page,'start-menu').count(),0,`${what}: no Ketä kutsut without a key`);
   await state(page,`${what} nokey`);
   await shot(page,`${d+1}-nokey-${width}${theme}`);
  }
  if(keys==='own'){
   await openStep(page,d);
   ok(await vis(page,'start-menu'),`${what}: Ketä kutsut open`);
   ok((await id(page,'start-model-line').innerText()).includes('oma OpenAI-avain'),`${what}: settings model as a line`);
   eq(await page.locator('[data-testid=start-menu] select,[data-testid=start-menu] input:not([type=checkbox]),[data-testid=start-menu] textarea').count(),0,`${what}: nothing but people`);
   const b=await box(page,'start-menu');
   ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+0.5&&b.y+b.height<=(width<600?844:900)+0.5,`${what}: step inside the viewport`);
   await state(page,`${what} step`);
   await shot(page,`${d+1}-step-${width}${theme}`);
  }
  if(keys==='site'){
   await openStep(page,d);
   ok((await id(page,'start-model-line').innerText()).includes('ylläpitäjän antama avain'),`${what}: administrator's key model`);
  }
  await page.close();
 }
}

// ---------- flows, 1440 light ----------
async function pick(page,scope,who){for(const w of who){await id(page,scope).getByTestId(`pick-${w}`).locator('xpath=ancestor-or-self::label').first().click();await settle(page);}}
for(const d of [0,1,2]){
 const what=`${d+1}-flow`;
 const page=await open(1440,`?v=${d+1}&theme=light`);
 // + still starts an ordinary conversation (3: also from the menu).
 if(d!==1){
  await id(page,'conversation-start').click();await settle(page);
  eq(await opened(page),'new',`${what}: + opens an ordinary new conversation`);
  eq(await id(page,'mp-start').count(),0,`${what}: no chip in the composer`);
  await id(page,'rq-front').click();await settle(page);
 }
 if(d===2){
  await id(page,'mp-split').click();await settle(page);
  ok(await vis(page,'split-new')&&await vis(page,'split-mp'),`${what}: menu has both starts`);
  await state(page,`${what} menu`);
  await shot(page,'3-flow-menu');
  await id(page,'split-new').click();await settle(page);
  eq(await opened(page),'new',`${what}: menu's Uusi keskustelu opens an ordinary one`);
  await id(page,'rq-front').click();await settle(page);
 }
 // Escape closes the step.
 await openStep(page,d);
 ok(await vis(page,'start-menu'),`${what}: step open`);
 await page.keyboard.press('Escape');await settle(page);
 eq(await vis(page,'start-menu'),false,`${what}: Escape closes the step`);
 // 2 keeps a draft written before the chip.
 if(d===1){await page.locator('textarea').last().fill('Tehdään kevätkokouksen sivu.');await settle(page);}
 await openStep(page,d);
 await pick(page,'start-people',['ville','maija']);
 eq(await id(page,'start-confirm').innerText(),'Aloita ja kutsu (2)',`${what}: count on the button`);
 await state(page,`${what} chosen`);
 await id(page,'start-confirm').click();await settle(page);
 eq(await opened(page),'mp',`${what}: multiplayer open`);
 ok(await vis(page,'mp-mark'),`${what}: multiplayer mark`);
 ok((await texts(page,'habitat-line')).includes('Kutsuit: Ville ja Maija'),`${what}: invited line`);
 ok((await id(page,'owner-waiting').innerText()).startsWith('Kukaan ei ole vielä liittynyt'),`${what}: waiting state`);
 ok((await id(page,'people-count').innerText()).includes('2 kutsuttu'),`${what}: people row counts invited`);
 ok(await page.locator('[data-testid=agent-item-mp-uusi]').isVisible(),`${what}: rail row`);
 if(d===1) eq(await page.locator('textarea').last().inputValue(),'Tehdään kevätkokouksen sivu.',`${what}: draft kept`);
 await state(page,`${what} waiting`);
 await shot(page,`${d+1}-flow-waiting`);
 // Writing before anyone joins: the agent answers.
 await page.locator('textarea').last().fill('Tehdään kokoussivu.');
 await page.locator('textarea').last().press('Enter');await settle(page);
 ok(await vis(page,'agent-reply'),`${what}: agent answers before anyone joins`);
 await id(page,'event-ville').click();await settle(page);
 ok((await texts(page,'habitat-line')).includes('Ville liittyi.'),`${what}: joined line`);
 eq(await id(page,'owner-waiting').count(),0,`${what}: waiting state ends`);
 await id(page,'event-maija').click();await settle(page);
 ok((await texts(page,'habitat-line')).includes('Maija ei liity.'),`${what}: declined line`);
 await id(page,'people-invite').click();await settle(page);
 ok(await vis(page,'more-dialog'),`${what}: invite more`);
 await state(page,`${what} more`);
 await pick(page,'more-people',['sanna']);
 await id(page,'more-send').click();await settle(page);
 ok((await texts(page,'habitat-line')).includes('Kutsuit: Sanna'),`${what}: invited more`);
 await shot(page,`${d+1}-flow-answered`);
 // The front page lists it; its card opens it again.
 await id(page,'rq-front').click();await settle(page);
 ok((await id(page,'open-conversations').innerText()).includes('Ainon moninpeli'),`${what}: on the front page`);
 await id(page,'open-conversations').getByText('Ainon moninpeli').first().click();await settle(page);
 eq(await opened(page),'mp',`${what}: card opens it`);
 // No key: the control explains and leads to settings.
 await id(page,'rq-keys').selectOption('none');await settle(page);
 if(d===1){await id(page,'rq-front').click();await settle(page);}
 await openStep(page,d);
 ok(await vis(page,'nokey-dialog'),`${what}: no-key dialog`);
 await id(page,'nokey-settings').click();await settle(page);
 ok((await id(page,'rq-toast').innerText()).includes('Moninpeli'),`${what}: leads to Moninpeli settings`);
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
