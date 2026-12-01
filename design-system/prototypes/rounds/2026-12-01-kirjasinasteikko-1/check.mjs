// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic check, not a host-backed acceptance test. Opens the
// page in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch, reduced motion;
// Päivä only with --quick) and checks: the picker contract on the default
// view; the direction's one line at the top; the summary with the count of
// places, the count shown in the views and the breakages; every view drawn
// (no story failed) with both copies of the same structure; the raised copy
// really larger where production is below meta; every breakage in the list
// flagged in its view; the full table of places; Nyt and Nostettu showing
// one copy each; no horizontal overflow of the review chrome; no external
// requests; clean console; document scrolling by wheel and touch through
// the final section, both standalone and in an opaque sandbox. Writes a
// screenshot of the top and breakages.json per state into <out-dir>, which
// it empties first.
import {createRequire} from 'node:module';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-12-01-kirjasinasteikko-1';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};

const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
async function open(width,height,theme){
 const phone=width<600;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:true});
 const tag=`${width}/${theme}`;
 page.on('pageerror',e=>errors.push(`${tag}: ${e.message}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto(`http://prototype.test/?theme=${theme}`);
 await page.locator('[data-testid="break-count"]').waitFor({state:'visible',timeout:60000});
 return page;
}
async function checkScrolling(page, doc, tag, w, h){
 const metrics=()=>doc.evaluate(()=>({height:document.scrollingElement.scrollHeight,viewport:innerHeight,y:scrollY}));
 const initial=await metrics();
 ok(initial.height>initial.viewport,`${tag}: document taller than viewport`);
 // The outer gutter belongs to the review page, not a specimen's own scroller.
 await page.mouse.move(w-3,h/2);
 await page.mouse.wheel(0,600);
 await doc.waitForFunction(()=>scrollY>100,{},{timeout:5000});
 ok((await metrics()).y>100,`${tag}: wheel/trackpad scrolls document`);
 await page.mouse.wheel(0,initial.height);
 await doc.waitForFunction(()=>Math.abs(document.scrollingElement.scrollHeight-innerHeight-scrollY)<=2,{},{timeout:5000}).catch(async e=>{throw new Error(`${tag}: bottom not reached ${JSON.stringify(await metrics())}`,{cause:e});});
 ok(await doc.locator('[data-testid="places"] tbody tr').last().evaluate(e=>{
  const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;
 }),`${tag}: last table row reachable at bottom`);
 await page.screenshot({path:`${out}/${tag.replaceAll('/','-')}-bottom.png`});
 {
  await doc.evaluate(()=>scrollTo(0,0));
  await doc.waitForFunction(()=>scrollY===0);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:w-3,y:h-100}]});
  for(let y=h-120;y>=200;y-=40){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:w-3,y}]});
  }
  // Cancel instead of releasing into a fling: the following checks start at top.
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await doc.waitForFunction(()=>scrollY>100,{},{timeout:5000});
  ok((await metrics()).y>100,`${tag}: touch scrolls document`);
  await cdp.detach();
 }
 await doc.evaluate(()=>scrollTo(0,0));
 await doc.waitForFunction(()=>scrollY===0);
}
const states=quick?[[1440,900,'light'],[390,844,'light']]:[[1440,900,'light'],[1440,900,'dark'],[390,844,'light'],[390,844,'dark']];
const report={};
for(const [w,h,theme] of states){
 const tag=`${w}-${theme}`;
 const page=await open(w,h,theme);
 await checkPicker(page,round);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}: theme`);
 const line=await page.getByTestId('direction-lines').innerText();
 ok(/Meta-kokoon nostettuna/.test(line)&&/12,5 px/.test(line),`${tag}: direction line`);
 const summary=await page.getByTestId('summary').innerText();
 ok(/\d+ kohtaa \d+ tiedostossa/.test(summary),`${tag}: count of places`);
 ok(/Rikkoutumia \d+/.test(summary),`${tag}: count of breakages`);
 eq(await page.getByTestId('story-error').count(),0,`${tag}: every view drawn`);
 const specs=await page.evaluate(()=>[...document.querySelectorAll('.kk-spec')].map(s=>{
  const a=s.querySelector('[data-box="now"]'),b=s.querySelector('[data-box="meta"]');
  const ea=[...a.querySelectorAll('*:not(.kk-flag)')],eb=[...b.querySelectorAll('*:not(.kk-flag)')];
  let raised=0,smallNow=0;
  if(ea.length===eb.length)for(let i=0;i<ea.length;i++){const fa=parseFloat(getComputedStyle(ea[i]).fontSize),fb=parseFloat(getComputedStyle(eb[i]).fontSize);if(fa<12.4&&[...ea[i].childNodes].some(n=>n.nodeType===3&&n.textContent.trim())){smallNow++;if(fb>=12.49)raised++;}}
  return {id:s.dataset.spec,same:ea.length===eb.length,smallNow,raised};
 }));
 ok(specs.length>=20,`${tag}: views`);
 for(const s of specs) ok(s.same,`${tag}: ${s.id} copies have the same structure`);
 ok(specs.reduce((n,s)=>n+s.raised,0)>100,`${tag}: raised copies are larger`);
 const breaks=await page.evaluate(()=>[...document.querySelectorAll('[data-testid="breaks"] li')].map(l=>l.innerText.replace(/\s+/g,' ').trim()));
 const flags=await page.locator('.kk-flag').count();
 eq(flags,breaks.length,`${tag}: every breakage flagged in its view`);
 const rows=await page.locator('[data-testid="places"] tbody tr').count();
 const total=Number(/(\d+) kohtaa/.exec(summary)[1]);
 eq(rows,total,`${tag}: table lists every place`);
 const covered=Number(await page.getByTestId('covered').innerText());
 eq(await page.locator('[data-testid="places"] tbody td:last-child',{hasText:'kyllä'}).count(),covered,`${tag}: table marks the shown places`);
 ok(await page.evaluate(()=>document.querySelector('.rq-bar').scrollWidth<=innerWidth+1),`${tag}: chrome fits`);
 eq(await page.evaluate(()=>scrollY),0,`${tag}: starts at the top`);
 await checkScrolling(page,page,tag,w,h);
 await page.screenshot({path:`${out}/${tag}-top.png`});
 report[tag]={summary,breaks,specs};
 if(theme==='light'){
  await page.locator('.proto-picker-item',{hasText:'Nyt'}).click();
  await page.locator('.kk-review[data-mode="1"]').waitFor();
  ok(await page.locator('.kk-now').first().isVisible()&&!(await page.locator('.kk-meta').first().isVisible()),`${tag}: Nyt shows production only`);
  await page.locator('.proto-picker-item',{hasText:'Nostettu'}).click();
  await page.locator('.kk-review[data-mode="2"]').waitFor();
  ok(!(await page.locator('.kk-now').first().isVisible())&&await page.locator('.kk-meta').first().isVisible(),`${tag}: Nostettu shows the raised copy only`);
  await page.locator('[data-spec="rail"]').scrollIntoViewIfNeeded();
  await page.screenshot({path:`${out}/${tag}-nostettu-rail.png`});
  await page.locator('.proto-picker-item',{hasText:'Rinnakkain'}).click();
  await page.locator('.kk-review[data-mode="0"]').waitFor();
  ok(await page.locator('.kk-now').first().isVisible()&&await page.locator('.kk-meta').first().isVisible(),`${tag}: Rinnakkain shows both`);
 }
 await page.close();
 // Habitat views have an opaque origin: do not accidentally qualify only a
 // top-level page or a same-origin frame. Reuse the same built offline bytes.
 const framed=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce'});
 await framed.route('http://prototype.test/**',r=>r.fulfill({contentType:'text/html',body:new URL(r.request().url()).pathname==='/view'?html:`<style>html,body{margin:0;height:100%;overflow:hidden}iframe{border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts" src="/view?theme=${theme}"></iframe>`}));
 await framed.goto('http://prototype.test/');
 const doc=framed.frames().find(f=>f.parentFrame());
 await doc.locator('[data-testid="break-count"]').waitFor({state:'visible',timeout:60000});
 eq(await doc.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}/sandbox: theme`);
 await checkScrolling(framed,doc,`${tag}/sandbox`,w,h);
 await framed.close();
}
await browser.close();
writeFileSync(`${out}/breakages.json`,JSON.stringify(report,null,1));
eq(external,[],'external requests');
if(errors.length)console.error(errors.join('\n'));
eq(errors,[],'console clean');
console.log(`check.mjs: ${checks} checks passed (${states.length} states); breakages per state:`);
for(const [k,v] of Object.entries(report))console.log(`  ${k}: ${v.breaks.length}`);
