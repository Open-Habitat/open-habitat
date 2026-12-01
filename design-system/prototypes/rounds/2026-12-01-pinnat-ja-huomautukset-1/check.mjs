// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic showcase, not a host-backed acceptance test, and not a
// comparison between directions, so there is no picker to check. It opens
// the page in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch, reduced
// motion; Päivä only with --quick) and checks: the two lines at the top
// (Nyt, Ehdotus); the summary has numbers and the five dimension rows; every
// group has production specimens and proposal specimens; every specimen got
// its measured line with file and class named; the proposal draws no side
// stripe and no inset edge (border-left wider than 1 px and wider than its
// right border, or an inset box-shadow); the theme buttons switch the page;
// no horizontal overflow; no external requests; clean console.
import {createRequire} from 'node:module';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../../..');
const require=createRequire(join(root,'web/package.json'));
const {chromium}=require('playwright');
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};


const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
async function open(width,height,theme){
 const phone=width<600,tag=`${theme}-${width}`;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto(`http://prototype.test/?theme=${theme}`);
 await page.locator('[data-testid="showcase"][data-ready]').waitFor();
 await page.waitForTimeout(200);
 return page;
}
const modes=[[1440,900,'light'],[1440,900,'dark'],[390,844,'light'],[390,844,'dark']].filter(([,,t])=>!quick||t==='light');
for(const [w,h,theme] of modes){
 const tag=`${theme}-${w}`;const page=await open(w,h,theme);
 ok(await page.evaluate(t=>document.documentElement.dataset.theme===t,theme),`${tag}: theme`);
 const lines=await page.locator('[data-testid="direction-lines"] li').allTextContents();
 ok(lines.length===2&&lines[0].startsWith('Nyt')&&lines[1].startsWith('Ehdotus'),`${tag}: top lines`);
 const now=Number(await page.getByTestId('count-now').textContent()),after=Number(await page.getByTestId('count-after').textContent());
 ok(now>30&&after>0&&after<=12&&after<now,`${tag}: counts ${now} → ${after}`);
 ok(Number(await page.getByTestId('count-stripes').textContent())>=1,`${tag}: stripe count`);
 ok(await page.locator('.pr-dims tbody tr').count()===5,`${tag}: dimension rows`);
 const groups=await page.locator('[data-testid^="group-"]').all();
 ok(groups.length===10,`${tag}: ten groups`);
 for(const g of groups){
  const id=await g.getAttribute('data-testid');
  ok(await g.locator('[data-testid="specimen-now"]').count()>=3,`${tag}: ${id} production specimens`);
  ok(await g.locator('[data-testid="specimen-after"]').count()>=1,`${tag}: ${id} proposal`);
 }
 const unmeasured=await page.evaluate(()=>[...document.querySelectorAll('.pr-tile')].filter(t=>!/^pohja .* reuna .* kulma .* täyte /.test(t.querySelector('.pr-measured')?.textContent||'')).map(t=>t.querySelector('.pr-cls')?.textContent));
 ok(!unmeasured.length,`${tag}: unmeasured ${unmeasured.join(', ')}`);
 const unnamed=await page.evaluate(()=>[...document.querySelectorAll('[data-testid="specimen-now"]')].filter(t=>!/^web\/src\/\S+\.css/.test(t.querySelector('.pr-file')?.textContent||'')).length);
 ok(unnamed===0,`${tag}: specimens without file`);
 const stripes=await page.evaluate(()=>[...document.querySelectorAll('[data-proposal], [data-proposal] *')].filter(e=>{
  const c=getComputedStyle(e),l=parseFloat(c.borderLeftWidth)||0,r=parseFloat(c.borderRightWidth)||0;
  return (l>1&&l>r&&c.borderLeftStyle!=='none')||/inset/.test(c.boxShadow);}).map(e=>e.className));
 ok(!stripes.length,`${tag}: proposal stripes ${stripes.join(', ')}`);
 ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${tag}: horizontal overflow`);
 await page.screenshot({path:`${out}/${tag}-top.png`});
 await page.locator('#valittu').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/${tag}-valittu.png`});
 await page.locator('#virhe').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/${tag}-virhe.png`});
 if(w===1440)await page.screenshot({path:`${out}/${tag}-full.png`,fullPage:true});
 const other=theme==='light'?'dark':'light';
 await page.locator(`[data-theme-choice="${other}"]`).click();await page.waitForTimeout(150);
 ok(await page.evaluate(t=>document.documentElement.dataset.theme===t,other),`${tag}: theme switch`);
 ok(/^pohja /.test(await page.locator('.pr-measured').first().textContent()),`${tag}: remeasured after switch`);
 await page.close();
}
await browser.close();
ok(!external.length,`external requests: ${external.join(', ')}`);
ok(!errors.length,`console errors: ${errors.join(' | ')}`);
console.log(`ok ${checks} checks, ${modes.length} modes`);
