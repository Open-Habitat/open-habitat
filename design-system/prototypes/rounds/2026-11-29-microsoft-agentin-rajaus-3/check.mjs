// node check.mjs <offline.html> <out-dir>
// Authored synthetic component lab, not a host-backed acceptance test.
// Every direction (Palveluittain, Lyhyesti, Nipuittain) at 1440 and 390,
// light and dark, with reduced motion: the picker, the three direction lines
// with the current one marked, the dialog open on the default view with the
// direction's own layout, the shared rules (guarded calls ask and fail closed
// in background work, new groups arrive blocked), the new badge, the honest
// note, no horizontal overflow, no running animation and a clean console;
// then Escape closes the dialog onto production's card with its summary row
// and the conversation example blocked by the person's choice. Then at 1440
// light per direction: the direction's own way of allowing sharing turns the
// example into a permission question and changes the summary, the level
// Luonnokset shows sharing as Microsoft's refusal (not a choice) and the
// example as Microsoft's refusal. Screenshots r3-<d>-<width>-<theme>[-<tag>].png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-microsoft-agentin-rajaus-3';
const [input,out]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir>');process.exit(2);}
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.equal(a,b,m);checks++;};
const LAYOUT=['services','brief','bundles'];

async function open(width,theme,d){
 const phone=width===390;
 const page=await browser.newPage({viewport:{width,height:phone?844:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${d} ${width} ${theme}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(`${d} ${width} ${theme}: ${m.text()}`);});
 await page.route('http://prototype.test/**',r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(`http://prototype.test/?v=${d+1}&theme=${theme}`);
 await page.locator(`.rq-review[data-direction="${d}"]`).waitFor({state:'attached'});
 await page.getByTestId('rq-dialog').waitFor();
 await page.waitForTimeout(250);
 return page;
}
const shot=(page,name)=>page.screenshot({path:`${out}/r3-${name}.png`,fullPage:true});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('[data-testid=rq-dialog] *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1));
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const state=page=>page.getByTestId('rq-convo').getAttribute('data-state');
const allow=(page,id)=>page.getByTestId(`rq-allow-${id}`).first();
const close=async page=>{await page.keyboard.press('Escape');await page.getByTestId('rq-dialog').waitFor({state:'detached'});};
const reopen=async page=>{await page.getByTestId('rq-open').click();await page.getByTestId('rq-dialog').waitFor();};
const dialogText=page=>page.getByTestId('rq-dialog').textContent();

for(const d of [0,1,2]){
 for(const width of [1440,390]) for(const theme of ['light','dark']){
  const page=await open(width,theme,d);
  await checkPicker(page,round);checks++;
  eq(await page.locator('[data-testid=direction-lines] li').count(),3,'three direction lines');
  eq(await page.getByTestId('direction-line').count(),1,'one current line');
  eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,'theme applied');
  eq(await page.getByTestId('rq-layout').getAttribute('data-layout'),LAYOUT[d],'direction layout in the open dialog');
  ok(await page.getByTestId('rq-rules').isVisible(),'shared rules');
  ok((await page.getByTestId('rq-rules').textContent()).includes('Taustatyössä'),'guarded calls fail closed in background');
  ok(await page.locator('[data-testid=rq-dialog] .rq-new').first().isVisible(),'new badge');
  ok(await page.getByTestId('rq-honest').isVisible(),'honest note');
  if(d===0){
   eq(await page.locator('[data-testid^=rq-svc-toggle-]').count(),5,'five service rows');
   eq(await page.locator('.rq-svcbody').count(),0,'all collapsed');
   ok((await page.getByTestId('rq-svcsum-files').textContent()).includes('estetty: jakaa'),'files summary names the blocked group');
  }
  if(d===1){
   ok(await page.getByTestId('rq-may').isVisible(),'may sentences');
   eq(await page.locator('[data-testid^=rq-off-]').count(),3,'three blocked items');
   ok(await page.getByTestId('rq-refused').isVisible(),'Microsoft refusals apart');
   eq(await page.getByTestId('rq-all-list').count(),0,'checklist hidden by default');
  }
  if(d===2){
   eq(await page.locator('[data-testid^=rq-bundle-][data-state]').count(),3,'three bundles');
   eq(await page.getByTestId('rq-bundle-change').getAttribute('data-state'),'some','change bundle partial');
   eq(await page.locator('.rq-chip:disabled').count(),2,'two refused chips');
  }
  ok(await noOverflow(page),`overflow ${d} ${width} ${theme}`);
  eq(await running(page),0,'no running animation');
  await shot(page,`${d}-${width}-${theme}`);
  await close(page);
  ok(await page.getByTestId('integration-account-microsoft').isVisible(),'production card');
  ok((await page.getByTestId('rq-summary').textContent()).includes('Estetty'),'summary names blocked');
  eq(await state(page),'blocked','example blocked by default');
  ok(await page.getByTestId('rq-blocked').isVisible(),'blocked line visible');
  ok(await noOverflow(page),`overflow page ${d} ${width} ${theme}`);
  if(width===1440&&theme==='light') await shot(page,`${d}-${width}-${theme}-closed`);
  await page.close();
 }
 // Interactions at 1440 light.
 const page=await open(1440,'light',d);
 await page.getByTestId('rq-honest-more').click();
 ok((await page.getByTestId('rq-honest').textContent()).includes('komentotulkilla'),'honest limits on demand');
 if(d===0){
  await page.getByTestId('rq-svc-toggle-files').click();
  eq(await page.locator('.rq-svcbody').count(),1,'one service open');
 }
 if(d===1){
  await page.getByTestId('rq-all').click();
  ok(await page.getByTestId('rq-all-list').isVisible(),'checklist on demand');
  await page.getByTestId('rq-all').click();
 }
 await shot(page,`${d}-1440-light-detail`);
 eq(await allow(page,'filesShare').count()?await allow(page,'filesShare').getAttribute('data-allowed'):'false','false','sharing starts blocked');
 if(d===0) await allow(page,'filesShare').locator('label, .ah-checkbox').first().click();
 if(d===1) await page.getByTestId('rq-unblock-filesShare').click();
 if(d===2) await allow(page,'filesShare').click();
 if(d!==1) eq(await allow(page,'filesShare').getAttribute('data-allowed'),'true','sharing allowed after click');
 else eq(await page.getByTestId('rq-off-filesShare').count(),0,'sharing left the blocked list');
 ok((await dialogText(page)).includes('Kysyy luvan')||(await dialogText(page)).includes('kysyy luvan'),'asks hint in dialog');
 await close(page);
 ok(!(await page.getByTestId('rq-summary').textContent()).includes('jakaminen'),'summary follows the change');
 eq(await state(page),'asks','example asks permission once allowed');
 ok(await page.getByTestId('permission-line').isVisible(),'production permission line');
 await shot(page,`${d}-1440-light-allowed`);
 await page.getByTestId('rq-level').selectOption('drafts');
 await page.waitForTimeout(150);
 await reopen(page);
 if(d===0) await page.getByTestId('rq-svc-toggle-files').click();
 eq(await page.locator('[data-testid=rq-grant-filesShare]').first().getAttribute('data-granted'),'false','drafts does not grant sharing');
 if(d===0) ok(await allow(page,'filesShare').locator('[data-disabled], input:disabled').count()>0,'sharing checkbox disabled');
 if(d===2) ok(await allow(page,'filesShare').isDisabled(),'sharing chip disabled');
 if(d===2) eq(await page.getByTestId('rq-bundle-send').getAttribute('data-state'),'none','send bundle not granted');
 if(d===1) ok((await page.getByTestId('rq-refused').textContent()).includes('Tiedostot: jakaminen'),'sharing among refusals');
 if(d!==1) eq(await allow(page,'filesShare').getAttribute('data-allowed'),'false','not granted is not allowed');
 ok(await noOverflow(page),'overflow after level change');
 await shot(page,`${d}-1440-light-drafts`);
 await close(page);
 eq(await state(page),'notgranted','example shows Microsoft refusal');
 await page.close();
}
await browser.close();
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log(`ok: ${checks} checks, screenshots in ${out}`);
