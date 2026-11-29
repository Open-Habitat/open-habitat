// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Luku, 2 Pino, 3 Kaksi aikaa) at 1440 light, 1440
// dark and 390 light (--quick: 1440 light), with reduced motion, in every
// state (one, two and five wakes, five with the panel open). In every state:
// the picker contract, the two introducing sentences and one line per
// direction with the current one marked, the specimens for 1, 2 and 5
// wakes in this direction, the chip in the strip beside the files chip, one
// line high, saying the next time without the word Herätys and without a
// countdown or highlight, and telling the later wakes the direction's way
// (1 a "+N" pill, 2 one or two stacked edges and no number, 3 the second
// time and "…" beyond two), no document overflow, no running animation, a
// clean console and no external request. The panel, where open, floats
// above the chips with a card per wake. Then at 1440 light, for each
// direction: the chip opens and closes, Escape and an outside press close
// the panel, Muuta aikaa… rejects a past time and saves a future one (the
// chip then shows the new next time), Peru removes wakes one by one and the
// chip follows down to one and away, the files chip still opens its list,
// the Puhelin width shows the conversation in a 390 px column with the
// panel open, and the picker switches directions.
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
const round='2026-11-29-heratys-siruna-3';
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
// The live chip, not the review bar's specimens.
const sid=(page,t)=>page.locator('[data-testid="background-badges"]').getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(150);
const shot=(page,name)=>page.screenshot({path:`${out}/wk-${name}.png`});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const box=async(page,sel)=>page.locator(sel).first().boundingBox();
const TIME=/^(?:(?:su|ma|ti|ke|to|pe|la) |\d{1,2}\.\d{1,2}\.(?:\d{4})? )?\d{1,2}\.\d{2}$/;

const NAMES=['1 Luku','2 Pino','3 Kaksi aikaa'];
const COUNT={one:1,two:2,five:5,open:5};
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
 for(const n of [1,2,5]){
  const s=id(page,`rq-specimen-${n}`);
  ok(await s.isVisible(),`${what}: specimen ${n}`);
  eq(await s.locator('.wk-stack').getAttribute('data-depth'),String(d===1?Math.min(2,n-1):0),`${what}: specimen ${n} depth`);
 }
}
// How the chip tells the later wakes, in this direction, for n wakes.
async function face(page,what,d,n){
 const c=id(page,'wk-chip');
 eq(await c.getAttribute('data-count'),String(n),`${what}: count`);
 const text=(await sid(page,'wk-chip-text').textContent()).trim();
 ok(TIME.test(text),`${what}: the chip says the next time (${text})`);
 const all=(await c.textContent()).trim();
 ok(!/Herätys|min/.test(all),`${what}: no word, no countdown (${all})`);
 const more=sid(page,'wk-chip-more');
 const depth=await sid(page,'wk-stack').getAttribute('data-depth');
 if(d===0){
  eq(await more.count(),n>1?1:0,`${what}: 1 count pill`);
  if(n>1) eq((await more.textContent()).trim(),`+${n-1}`,`${what}: 1 says +${n-1}`);
  eq(depth,'0',`${what}: 1 no stack`);
 }else if(d===1){
  eq(await more.count(),0,`${what}: 2 no number`);
  eq(depth,String(Math.min(2,n-1)),`${what}: 2 stack depth`);
  if(n>1){
   const edge=await page.evaluate(()=>{const s=document.querySelector('[data-testid="background-badges"] [data-testid="wk-stack"]');const b=getComputedStyle(s,'::before');return b.display;});
   eq(edge,'block',`${what}: 2 edge drawn`);
  }
 }else{
  eq(await more.count(),n>1?1:0,`${what}: 3 second time`);
  if(n>1){
   const t=(await more.textContent()).replace(/[·…]/g,'').trim();
   ok(TIME.test(t),`${what}: 3 second time is a time (${t})`);
   eq((await more.textContent()).includes('…'),n>2,`${what}: 3 ellipsis beyond two`);
  }
  eq(depth,'0',`${what}: 3 no stack`);
 }
 ok((await c.getAttribute('aria-label')).startsWith(n>1?`${n} herätystä`:'Herätys'),`${what}: chip label`);
}
async function chip(page,what,d,n){
 ok(await vis(page,'wk-chip'),`${what}: chip`);
 eq(await page.locator('[data-testid="background-badges"] [data-testid="wk-chip"]').count(),1,`${what}: chip in the strip`);
 const order=await page.locator('[data-testid="background-badges"] button').evaluateAll(bs=>bs.map(b=>b.dataset.testid).filter(Boolean).filter(t=>t==='assets-chip'||t==='wk-chip'));
 eq(order,['assets-chip','wk-chip'],`${what}: beside the files chip`);
 const c=await box(page,'[data-testid="wk-chip"]'),f=await box(page,'.ah-composer-field, .ah-composer textarea');
 ok(c.y+c.height<=f.y+1,`${what}: chip above the field`);
 ok(c.height<=34,`${what}: chip is one line (${c.height})`);
 // A stacked edge must stay inside the strip, clear of the conversation.
 const s=await box(page,'[data-testid="background-badges"] [data-testid="wk-stack"]'),strip=await box(page,'[data-testid="background-work"]');
 ok(s.y-6>=strip.y-8,`${what}: stack inside the strip`);
 eq(await page.evaluate(()=>{const b=document.querySelector('[data-testid="wk-chip"]');return getComputedStyle(b).boxShadow.includes('inset');}),false,`${what}: no highlight ring`);
 await face(page,what,d,n);
}
async function details(page,what,n,open){
 eq(await id(page,'wk-chip').getAttribute('aria-expanded'),String(open),`${what}: aria-expanded`);
 if(!open){eq(await id(page,'wk-panel').count(),0,`${what}: no panel while closed`);return;}
 ok(await vis(page,'wk-panel'),`${what}: floating panel`);
 const p=await box(page,'[data-testid="wk-panel"]'),s=await box(page,'[data-testid="background-badges"]');
 ok(p.y+p.height<=s.y+1,`${what}: panel floats above the chips`);
 eq(await id(page,'wk-card').count(),n,`${what}: a card per wake`);
 eq(await id(page,'wk-change').count(),n,`${what}: every wake can be changed`);
 eq(await id(page,'wk-cancel').count(),n,`${what}: every wake can be cancelled`);
 if(n>1) eq((await id(page,'wk-panel-n').textContent()).trim(),String(n),`${what}: panel count`);
 ok(await id(page,'wk-note').first().isVisible(),`${what}: note`);
}
async function stateCheck(page,what){
 ok(await noOverflow(page),`${what}: document overflow`);
 eq(await running(page),0,`${what}: animation under reduced motion`);
}

// ---------- every state ----------
const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light']];
for(const [width,theme] of tags)for(const d of [0,1,2])for(const state of ['one','two','five','open']){
 const what=`${d+1}-${state}-${width}${theme}`;
 const page=await open(width,`?v=${d+1}&state=${state}&theme=${theme}`);
 await common(page,what,d,theme);
 await chip(page,what,d,COUNT[state]);
 await details(page,what,COUNT[state],state==='open');
 await stateCheck(page,what);
 await shot(page,`${d+1}-${state}-${width}${theme}`);
 if(state==='two'){
  await id(page,'wk-chip').click();await settle(page);
  await details(page,`${what} opened`,2,true);
  await stateCheck(page,`${what} opened`);
  await shot(page,`${d+1}-two-open-${width}${theme}`);
 }
 await page.close();
}
{
 // The default view is two wakes, where the directions already differ.
 const page=await open(1440,'?theme=light');
 eq(await page.locator('.rq-review').getAttribute('data-scene'),'two','default scene is two wakes');
 await page.close();
}

// ---------- interactions, 1440 light ----------
for(const d of [0,1,2]){
 const what=`${d+1}-flow`;
 const page=await open(1440,`?v=${d+1}&state=five&theme=light`);
 await id(page,'wk-chip').click();await settle(page);
 await details(page,`${what} open`,5,true);
 await id(page,'wk-chip').click();await settle(page);
 await details(page,`${what} closed`,5,false);
 await id(page,'wk-chip').click();await settle(page);
 await page.keyboard.press('Escape');await settle(page);
 await details(page,`${what} escape`,5,false);
 await id(page,'wk-chip').click();await settle(page);
 await page.locator('.ah-conversation-stream').click({position:{x:40,y:40}});await settle(page);
 await details(page,`${what} outside`,5,false);
 // The files chip still opens its own list.
 await id(page,'assets-chip').click();await settle(page);
 ok(await vis(page,'assets-list'),`${what}: files list opens`);
 await id(page,'assets-close').click();await settle(page);
 // Change the next wake: a past time is refused, a future one saved; it
 // moves last and the chip shows the new next time.
 const before=(await sid(page,'wk-chip-text').textContent()).trim();
 await id(page,'wk-chip').click();await settle(page);
 await id(page,'wk-change').first().click();await settle(page);
 await id(page,'wk-input').fill('2020-01-01T10:00');
 await id(page,'wk-save').click();await settle(page);
 ok(await page.getByRole('alert').filter({hasText:'tulevaisuudessa'}).isVisible(),`${what}: past time refused`);
 const y=new Date().getFullYear()+1;
 await id(page,'wk-input').fill(`${y}-01-02T08:15`);
 await id(page,'wk-save').click();await settle(page);
 ok((await id(page,'rq-toast').textContent()).includes('8.15'),`${what}: moved to 8.15`);
 ok((await id(page,'wk-card-time').last().textContent()).includes('8.15'),`${what}: moved wake is last`);
 ok((await sid(page,'wk-chip-text').textContent()).trim()!==before,`${what}: chip shows the new next time`);
 await shot(page,`${d+1}-flow-moved`);
 // Cancel every wake: the chip follows to one and leaves with the last.
 for(let left=5;left>0;left--){
  if(!(await vis(page,'wk-panel'))){await id(page,'wk-chip').click();await settle(page);}
  await id(page,'wk-cancel').first().click();await settle(page);
  if(left>1){
   await face(page,`${what} ${left-1} left`,d,left-1);
   if(left-1===1) await shot(page,`${d+1}-flow-one-left`);
  }
 }
 eq(await id(page,'wk-chip').count(),0,`${what}: no chip without wakes`);
 ok(await vis(page,'assets-chip'),`${what}: files chip stays`);
 ok((await id(page,'rq-toast').textContent()).includes('peruttu'),`${what}: cancelled toast`);
 // Alusta brings them back; Puhelin shows the conversation in a 390 px column.
 await id(page,'rq-reset').click();await settle(page);
 eq(await id(page,'wk-chip').getAttribute('data-count'),'5',`${what}: reset`);
 await id(page,'rq-width-phone').click();await settle(page);
 const ph=await box(page,'[data-testid="wk-phone"]');
 ok(Math.abs(ph.width-390)<2,`${what}: phone column`);
 await face(page,`${what} phone`,d,5);
 await id(page,'wk-chip').click();await settle(page);
 await details(page,`${what} phone open`,5,true);
 await shot(page,`${d+1}-flow-phone`);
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
