// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Ponnahdus, 2 Paikallaan, 3 Taustatyössä) at 1440
// light, 1440 dark and 390 light (--quick: 1440 light), with reduced motion,
// in every state (one wake, the chip opened, a wake that fires soon, three
// wakes). In every state: the picker contract, the two introducing
// sentences and one line per direction with the current one marked, the
// chip in the strip beside the files chip (and no wake bar while it is
// closed), what the chip says in this direction, the opened details where
// the direction puts them (1 and 3 a floating panel above the strip, 2
// production's bar above the composer), no document overflow, no running
// animation, a clean console and no external request. Then at 1440 light,
// for each direction: the chip opens and closes, Escape and an outside
// press close the floating panel, Muuta aikaa… rejects a past time and
// saves a future one, Peru herätys removes a wake and the last one removes
// the chip, the files chip still opens its list, the Puhelin width shows the
// conversation in a 390 px column, and the picker switches directions.
// #ah-theme=dark opens dark. Screenshots wk-<d>-<state>-<tag>.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-heratys-siruna-2';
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
 await page.getByTestId('wk-chip').waitFor();
 await page.waitForTimeout(250);
 return page;
}
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(150);
const shot=(page,name)=>page.screenshot({path:`${out}/wk-${name}.png`});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const box=async(page,sel)=>page.locator(sel).first().boundingBox();

const NAMES=['1 Ponnahdus','2 Paikallaan','3 Taustatyössä'];
async function common(page,what,d,theme){
 await checkPicker(page,round);
 eq(await page.locator('.proto-picker-item').allInnerTexts(),NAMES,`${what}: picker`);
 eq(await page.locator('.rq-review').getAttribute('data-direction'),String(d),`${what}: direction`);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${what}: theme`);
 const intro=await id(page,'rq-intro').textContent();
 eq(intro.trim().split(/(?<=\.)\s+/).length,2,`${what}: two introducing sentences`);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${what}: a line per direction`);
 eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),1,`${what}: current line marked`);
 ok((await page.locator('[data-testid="direction-lines"] li[data-current]').textContent()).startsWith(NAMES[d]),`${what}: the current line is this direction's`);
}
// The chip sits in production's strip, after the files chip, above the field.
async function chip(page,what,d,state){
 ok(await vis(page,'wk-chip'),`${what}: chip`);
 eq(await page.locator('[data-testid="background-badges"] [data-testid="wk-chip"]').count(),1,`${what}: chip in the strip`);
 const order=await page.locator('[data-testid="background-badges"] > button').evaluateAll(bs=>bs.map(b=>b.dataset.testid));
 eq(order,['assets-chip','wk-chip'],`${what}: beside the files chip`);
 const c=await box(page,'[data-testid="wk-chip"]'),f=await box(page,'.ah-composer-field, .ah-composer textarea');
 ok(c.y+c.height<=f.y+1,`${what}: chip above the field`);
 ok(c.height<=34,`${what}: chip is one line (${c.height})`);
 const text=(await id(page,'wk-chip-text').textContent()).trim();
 const soon=state==='soon';
 eq(await id(page,'wk-chip').getAttribute('data-soon'),soon?'true':null,`${what}: soon mark`);
 if(d===0) ok(soon?/^\d+ min$/.test(text):/\d{1,2}\.\d{2}$/.test(text)&&!/Herätys/.test(text),`${what}: 1 says the time (${text})`);
 if(d===1) ok(soon?/^Herätys \d+ min päästä$/.test(text):/^Herätys .*\d{1,2}\.\d{2}$/.test(text),`${what}: 2 says Herätys and the time (${text})`);
 if(d===2) ok(soon?/^\d+ min$/.test(text):text===(state==='many'?'3':'1'),`${what}: 3 says the count (${text})`);
 eq(await id(page,'wk-chip-more').count(),state==='many'&&d!==2?1:0,`${what}: the later wakes on the chip`);
 ok((await id(page,'wk-chip').getAttribute('aria-label')).startsWith(state==='many'?'3 herätystä':'Herätys'),`${what}: chip label`);
}
async function details(page,what,d,state,open){
 const n=state==='many'?3:1;
 eq(await id(page,'wk-chip').getAttribute('aria-expanded'),String(open),`${what}: aria-expanded`);
 if(!open){
  eq(await id(page,'wake-bar').count(),0,`${what}: no wake bar while closed`);
  eq(await id(page,'wk-panel').count(),0,`${what}: no panel while closed`);
  return;
 }
 if(d===1){
  ok(await vis(page,'wake-bar'),`${what}: production's bar`);
  eq(await id(page,'wk-panel').count(),0,`${what}: no floating panel in 2`);
  const b=await box(page,'[data-testid="wake-bar"]'),s=await box(page,'[data-testid="background-work"]');
  ok(b.y+b.height<=s.y+1,`${what}: the bar above the strip`);
  if(n>1) ok((await id(page,'wake-bar').textContent()).includes('ja 2 herätystä myöhemmin'),`${what}: bar names the later wakes`);
  return;
 }
 ok(await vis(page,'wk-panel'),`${what}: floating panel`);
 eq(await id(page,'wake-bar').count(),0,`${what}: no bar in ${d+1}`);
 const p=await box(page,'[data-testid="wk-panel"]'),s=await box(page,'[data-testid="background-badges"]');
 ok(p.y+p.height<=s.y+1,`${what}: panel floats above the chips`);
 if(d===0){
  eq(await id(page,'wk-card').count(),n,`${what}: a card per wake`);
  eq(await id(page,'wk-change').count(),n,`${what}: every wake can be changed`);
 }else{
  ok(await vis(page,'wk-tab'),`${what}: Herätykset tab`);
  ok((await id(page,'wk-tab').textContent()).includes(String(n)),`${what}: tab count`);
  eq(await id(page,'wk-row').count(),n,`${what}: a row per wake`);
  eq(await id(page,'wk-row-detail').count(),1,`${what}: the next wake open`);
 }
 ok(await vis(page,'wk-note'),`${what}: note`);
 eq(await id(page,'wk-soon').count(),state==='soon'?1:0,`${what}: countdown in the details`);
}
async function stateCheck(page,what){
 ok(await noOverflow(page),`${what}: document overflow`);
 eq(await running(page),0,`${what}: animation under reduced motion`);
}

// ---------- every state ----------
const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light']];
for(const [width,theme] of tags)for(const d of [0,1,2])for(const state of ['one','open','soon','many']){
 const what=`${d+1}-${state}-${width}${theme}`;
 const page=await open(width,`?v=${d+1}&state=${state}&theme=${theme}`);
 await common(page,what,d,theme);
 await chip(page,what,d,state);
 await details(page,what,d,state,state==='open');
 await stateCheck(page,what);
 await shot(page,`${d+1}-${state}-${width}${theme}`);
 if(state==='many'){
  await id(page,'wk-chip').click();await settle(page);
  await details(page,`${what} opened`,d,state,true);
  await stateCheck(page,`${what} opened`);
  await shot(page,`${d+1}-many-open-${width}${theme}`);
 }
 if(state==='soon'){
  await id(page,'wk-chip').click();await settle(page);
  await details(page,`${what} opened`,d,state,true);
  await shot(page,`${d+1}-soon-open-${width}${theme}`);
 }
 await page.close();
}

// ---------- interactions, 1440 light ----------
for(const d of [0,1,2]){
 const what=`${d+1}-flow`;
 const page=await open(1440,`?v=${d+1}&state=many&theme=light`);
 // Open and close by the chip.
 await id(page,'wk-chip').click();await settle(page);
 await details(page,`${what} open`,d,'many',true);
 await id(page,'wk-chip').click();await settle(page);
 await details(page,`${what} closed`,d,'many',false);
 if(d!==1){
  // Escape and an outside press close the floating panel.
  await id(page,'wk-chip').click();await settle(page);
  await page.keyboard.press('Escape');await settle(page);
  await details(page,`${what} escape`,d,'many',false);
  await id(page,'wk-chip').click();await settle(page);
  await page.locator('.ah-conversation-stream').click({position:{x:40,y:40}});await settle(page);
  await details(page,`${what} outside`,d,'many',false);
 }
 // The files chip still opens its own list, and the wake closes for it.
 await id(page,'assets-chip').click();await settle(page);
 ok(await vis(page,'assets-list'),`${what}: files list opens`);
 await id(page,'assets-close').click();await settle(page);
 // Change the next wake: a past time is refused, a future one saved.
 await id(page,'wk-chip').click();await settle(page);
 const change=d===1?'wake-change':'wk-change',input=d===1?'wake-input':'wk-input',save=d===1?'wake-save':'wk-save';
 await id(page,change).first().click();await settle(page);
 await id(page,input).fill('2020-01-01T10:00');
 await id(page,save).click();await settle(page);
 ok(await page.getByRole('alert').filter({hasText:'tulevaisuudessa'}).isVisible(),`${what}: past time refused`);
 const y=new Date().getFullYear()+1;
 await id(page,input).fill(`${y}-01-02T08:15`);
 await id(page,save).click();await settle(page);
 if(d!==1){
  ok(await vis(page,'rq-toast'),`${what}: moved toast`);
  ok((await id(page,'rq-toast').textContent()).includes('8.15'),`${what}: moved to 8.15`);
 }
 await shot(page,`${d+1}-flow-moved`);
 // Cancel every wake: the chip leaves with the last.
 for(let left=3;left>0;left--){
  if(!(await vis(page,d===1?'wake-bar':'wk-panel'))){await id(page,'wk-chip').click();await settle(page);}
  if(d===2&&!(await vis(page,'wk-cancel'))){await id(page,'wk-row-main').first().click();await settle(page);}
  await id(page,d===1?'wake-cancel':'wk-cancel').first().click();await settle(page);
  if(left>1) eq(await id(page,'wk-chip').getAttribute('data-count'),String(left-1),`${what}: ${left-1} left`);
 }
 eq(await id(page,'wk-chip').count(),0,`${what}: no chip without wakes`);
 ok(await vis(page,'assets-chip'),`${what}: files chip stays`);
 ok((await id(page,'rq-toast').textContent()).includes('peruttu'),`${what}: cancelled toast`);
 // Alusta brings them back; Puhelin shows the conversation in a 390 px column.
 await id(page,'rq-reset').click();await settle(page);
 eq(await id(page,'wk-chip').getAttribute('data-count'),'3',`${what}: reset`);
 await id(page,'rq-width-phone').click();await settle(page);
 const ph=await box(page,'[data-testid="wk-phone"]');
 ok(Math.abs(ph.width-390)<2,`${what}: phone column`);
 await id(page,'wk-chip').click();await settle(page);
 await details(page,`${what} phone open`,d,'many',true);
 await shot(page,`${d+1}-flow-phone`);
 await id(page,'rq-width-desk').click();await settle(page);
 // The picker switches direction.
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
