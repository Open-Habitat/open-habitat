// node check.mjs <offline.html> <out-dir>
// Authored synthetic component lab, not a host-backed acceptance test.
// Every direction (Tilarivi, Merkit, Otsikkorivi) at 1440 and 390, light and
// dark, with reduced motion: the picker, the three direction lines with the
// current one marked, the compact card with one account-wide ok state and no
// per-service state while everything works, the agent summary 7/10, the card
// clearly shorter than production's AccountCard with the same account (shown
// under it through Nykyinen kortti), no horizontal overflow, no running
// animation and a clean console. Then per direction and width (light): the
// details on demand (Palvelut / a chip / the … menu) show the service rows or
// detail, the agent opens round 3's Nipuittain window, allowing sharing there
// changes the card's summary, and Tila › kalenteri vanhentunut shows that one
// service's problem with Kirjaudu uudelleen. Screenshots r4-<d>-<width>-<theme>[-<tag>].png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-microsoft-agentin-rajaus-4';
const [input,out]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir>');process.exit(2);}
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];const heights=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.equal(a,b,m);checks++;};
const DIR=['status','chips','one'];

async function open(width,theme,d,extra=''){
 const phone=width===390;
 const page=await browser.newPage({viewport:{width,height:phone?844:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${d} ${width} ${theme}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(`${d} ${width} ${theme}: ${m.text()}`);});
 await page.route('http://prototype.test/**',r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(`http://prototype.test/?v=${d+1}&theme=${theme}${extra}`);
 await page.locator(`.rq-review[data-direction="${d}"]`).waitFor({state:'attached'});
 await page.getByTestId('r4-card').waitFor();
 await page.waitForTimeout(200);
 return page;
}
const shot=(page,name)=>page.screenshot({path:`${out}/r4-${name}.png`,fullPage:true});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('[data-testid=r4-card] *, [data-testid=rq-dialog] *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1));
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const height=(page,sel)=>page.locator(sel).evaluate(e=>Math.round(e.getBoundingClientRect().height));
const summary=async page=>{const s=page.getByTestId('r4-agent-summary').first();return (await s.getAttribute('data-summary'))??(await s.textContent());};

async function openDetails(page,d){
 if(d===0) await page.getByTestId('r4-more').click();
 if(d===1) await page.getByTestId('r4-chip-onedrive').click();
 if(d===2){await page.getByTestId('r4-menu').click();await page.getByTestId('menu-details').click();}
 await page.waitForTimeout(100);
}

for(const d of [0,1,2]){
 for(const width of [1440,390]) for(const theme of ['light','dark']){
  const page=await open(width,theme,d,'&compare=1');
  await checkPicker(page,round);checks++;
  eq(await page.locator('[data-testid=direction-lines] li').count(),3,'three direction lines');
  eq(await page.getByTestId('direction-line').count(),1,'one current line');
  eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,'theme applied');
  eq(await page.getByTestId('r4-card').getAttribute('data-direction'),DIR[d],'direction card');
  eq(await page.getByTestId('r4-status').getAttribute('data-state'),'ok','one ok state');
  eq(await page.locator('[data-testid=r4-card] [data-testid=integration-service-state]').count(),0,'no per-service state while all works');
  ok((await summary(page)).includes('7/10'),'agent summary 7/10');
  ok(await page.getByTestId('integration-account-level').first().isVisible(),'level pill');
  const compact=await height(page,'[data-testid=r4-card]');
  const prod=await height(page,'[data-testid=r4-current] article');
  heights.push(`${['Tilarivi','Merkit','Otsikkorivi'][d]} ${width} ${theme}: ${compact}px vs ${prod}px`);
  ok(compact*2<prod,`compact card at most half of production (${compact} vs ${prod})`);
  ok(await noOverflow(page),`overflow ${d} ${width} ${theme}`);
  eq(await running(page),0,'no running animation');
  await page.getByTestId('r4-compare').uncheck();
  await page.waitForTimeout(80);
  await shot(page,`${d}-${width}-${theme}`);
  await page.close();
 }
 for(const width of [1440,390]){
  const tag=`${d}-${width}-light`;
  const page=await open(width,'light',d);
  await openDetails(page,d);
  if(d===1) ok((await page.getByTestId('r4-panel').textContent()).includes('Poisto ja jako kysyvät luvan'),'chip detail');
  else {eq(await page.locator('[data-testid=r4-rows] [data-testid^=integration-service-]').count(),5,'five service rows on demand');
   ok((await page.getByTestId('r4-rows').textContent()).includes('personal-data'),'skill said once');
   eq((await page.getByTestId('r4-rows').textContent()).split('personal-data').length-1,1,'skill sentence once');}
  ok(await noOverflow(page),'overflow with details');
  await shot(page,`${tag}-details`);
  await page.getByTestId('r4-agent').click();
  await page.getByTestId('rq-dialog').waitFor();
  eq(await page.getByTestId('rq-layout').getAttribute('data-layout'),'bundles','Nipuittain in the window');
  eq(await page.locator('[data-testid^=rq-bundle-][data-state]').count(),3,'three bundles');
  ok(await noOverflow(page),'overflow dialog');
  await shot(page,`${tag}-window`);
  await page.getByTestId('rq-allow-filesShare').click();
  eq(await page.getByTestId('rq-allow-filesShare').getAttribute('data-allowed'),'true','sharing allowed');
  await page.keyboard.press('Escape');
  await page.getByTestId('rq-dialog').waitFor({state:'detached'});
  const s=await summary(page);
  ok(s.includes('8/10')&&!s.includes('jakaminen'),`summary follows the window (${s})`);
  await page.getByTestId('r4-problem').selectOption('calendar');
  await page.waitForTimeout(120);
  eq(await page.getByTestId('r4-status').getAttribute('data-state'),'problem','problem state');
  ok(await page.getByTestId('integration-reauth').isVisible(),'sign in again visible');
  const cardText=await page.getByTestId('r4-card').textContent();
  ok(/[Kk]irjautuminen vanhentunut/.test(cardText),'the failing service is named');
  if(d===0) ok(await page.getByTestId('r4-problem-calendar').isVisible(),'problem line for calendar');
  if(d===1) eq(await page.getByTestId('r4-panel').getAttribute('data-sel'),'calendar','calendar detail opens on a problem');
  ok(await noOverflow(page),'overflow problem');
  await shot(page,`${tag}-problem`);
  await page.close();
 }
}
await browser.close();
console.log(heights.join('\n'));
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log(`ok: ${checks} checks, screenshots in ${out}`);
