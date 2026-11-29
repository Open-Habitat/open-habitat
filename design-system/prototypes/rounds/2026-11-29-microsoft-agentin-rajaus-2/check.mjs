// node check.mjs <offline.html> <out-dir>
// Authored synthetic component lab, not a host-backed acceptance test.
// Every direction (Kortissa, Ikkunassa, Palveluriveillä) at 1440 and 390,
// light and dark, with reduced motion: the picker, the three direction lines
// with the current one marked, production's Microsoft card with the round's
// policy in its place, the honest note (in Ikkunassa its summary sentence on
// the card and the full note in the dialog), the conversation example blocked
// by the person's choice, no horizontal overflow, no running animation and a
// clean console. Then at 1440 light per direction: allowing sharing turns the
// example into a permission question, the level Luonnokset turns sharing
// into "Ei myönnetty" with a disabled checkbox and the example into Microsoft's
// refusal, and Ikkunassa's dialog opens, changes the summary and closes with
// Escape. Screenshots r2-<d>-<width>-<theme>[-<tag>].png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-microsoft-agentin-rajaus-2';
const [input,out]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir>');process.exit(2);}
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.equal(a,b,m);checks++;};

async function open(width,theme,d){
 const phone=width===390;
 const page=await browser.newPage({viewport:{width,height:phone?844:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${d} ${width} ${theme}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(`${d} ${width} ${theme}: ${m.text()}`);});
 await page.route('http://prototype.test/**',r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(`http://prototype.test/?v=${d+1}&theme=${theme}`);
 await page.locator(`.rq-review[data-direction="${d}"]`).waitFor({state:'attached'});
 await page.getByTestId('rq-policy').waitFor();
 await page.waitForTimeout(250);
 return page;
}
const shot=(page,name)=>page.screenshot({path:`${out}/r2-${name}.png`,fullPage:true});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const state=page=>page.getByTestId('rq-convo').getAttribute('data-state');
const allow=(page,id)=>page.getByTestId(`rq-allow-${id}`).first();
const toggle=async(page,id)=>{await allow(page,id).locator('label, .ah-checkbox').first().click();};

for(const d of [0,1,2]){
 for(const width of [1440,390]) for(const theme of ['light','dark']){
  const page=await open(width,theme,d);
  await checkPicker(page,round);checks++;
  eq(await page.locator('[data-testid=direction-lines] li').count(),3,'three direction lines');
  eq(await page.getByTestId('direction-line').count(),1,'one current line');
  eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,'theme applied');
  ok(await page.getByTestId('integration-account-microsoft').isVisible(),'production card');
  ok(await page.getByTestId('integration-limits').isVisible(),'page limits note');
  if(d===1){
   ok(await page.locator('.rq-sumnote').isVisible(),'summary honest sentence');
   ok((await page.getByTestId('rq-summary').textContent()).includes('Estetty'),'summary names blocked');
  }else ok(await page.getByTestId('rq-honest').first().isVisible(),'honest note on the default view');
  if(d===0) eq(await page.locator('[data-testid=rq-card] [data-testid=rq-table]').count(),1,'table inside the card');
  if(d===2) eq(await page.locator('[data-testid^=rq-row-]').count(),5,'policy on every service row');
  eq(await state(page),'blocked','example blocked by default');
  ok(await page.getByTestId('rq-blocked').isVisible(),'blocked line visible');
  ok(await noOverflow(page),`overflow ${d} ${width} ${theme}`);
  eq(await running(page),0,'no running animation');
  await shot(page,`${d}-${width}-${theme}`);
  await page.close();
 }
 // Interactions at 1440 light.
 const page=await open(1440,'light',d);
 if(d===1){
  await page.getByTestId('rq-open').click();
  await page.getByTestId('rq-dialog').waitFor();
  ok(await page.getByTestId('rq-honest').isVisible(),'honest note in dialog');
  await shot(page,`${d}-1440-light-dialog`);
 }
 eq(await allow(page,'filesShare').getAttribute('data-allowed'),'false','sharing starts blocked');
 await toggle(page,'filesShare');
 eq(await allow(page,'filesShare').getAttribute('data-allowed'),'true','sharing allowed after click');
 if(d===1){
  ok((await page.getByTestId('rq-dialog').textContent()).includes('Kysyy luvan'),'asks hint in dialog');
  await page.keyboard.press('Escape');
  await page.getByTestId('rq-dialog').waitFor({state:'detached'});
  ok(!(await page.getByTestId('rq-summary').textContent()).includes('jakaminen'),'summary follows the change');
 }
 eq(await state(page),'asks','example asks permission once allowed');
 ok(await page.getByTestId('permission-line').isVisible(),'production permission line');
 await shot(page,`${d}-1440-light-allowed`);
 await page.getByTestId('rq-level').selectOption('drafts');
 await page.waitForTimeout(150);
 if(d===1){await page.getByTestId('rq-open').click();await page.getByTestId('rq-dialog').waitFor();}
 eq(await page.getByTestId('rq-grant-filesShare').count()>0?await page.getByTestId('rq-grant-filesShare').getAttribute('data-granted'):'false','false','drafts does not grant sharing');
 ok(await allow(page,'filesShare').locator('[data-disabled], [aria-disabled=true], input:disabled').count()>0,'sharing checkbox disabled');
 eq(await allow(page,'filesShare').getAttribute('data-allowed'),'false','not granted is not allowed');
 if(d===1){await page.keyboard.press('Escape');await page.getByTestId('rq-dialog').waitFor({state:'detached'});}
 eq(await state(page),'notgranted','example shows Microsoft refusal');
 ok(await noOverflow(page),'overflow after level change');
 await shot(page,`${d}-1440-light-drafts`);
 await page.close();
}
await browser.close();
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log(`ok: ${checks} checks, screenshots in ${out}`);
