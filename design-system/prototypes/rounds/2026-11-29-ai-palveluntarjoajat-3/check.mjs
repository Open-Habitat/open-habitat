// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions and all five situations at 1440 and 390, light and
// dark (--quick: 1440 light only), with reduced motion: asserts the
// situation's view (picker open, groups in Settings' order, the China
// server's unavailable route, the empty state's quick buttons and fold), no
// document or popover overflow, the popover inside the viewport and below
// the review bar, no running animation, a clean console, and adjacency: no
// two visible controls in the open picker closer than --ah-control-gap.
// Then at 1440 light: choosing another route's model in each direction and
// committing it to the composer's pill, Escape and reopening, Kimi Code's
// terms note, the empty state's quick button and fold, and at 390 the two
// panes' back step. Screenshots r3-<d>-<situation>-<tag>.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-ai-palveluntarjoajat-3';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
const SITUATIONS=['muutama','monta','tyhja','kiina','kiina-tyhja'];
let checks=0;const errors=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.equal(a,b,m);checks++;};

async function open(width,theme,d,s){
 const phone=width===390;
 const page=await browser.newPage({viewport:{width,height:phone?844:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${d} ${s}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(`${d} ${s}: ${m.text()}`);});
 await page.route('http://prototype.test/**',r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(`http://prototype.test/?v=${d+1}&s=${s}&theme=${theme}`);
 await page.locator(`.rq-review[data-direction="${d}"]`).waitFor({state:'attached'});
 await page.getByTestId('rq-picker').first().waitFor();
 await page.waitForTimeout(300);
 return page;
}
const shot=(page,name)=>page.screenshot({path:`${out}/r3-${name}.png`,fullPage:true});
const vis=async(page,id)=>(await page.getByTestId(id).count())>0&&await page.getByTestId(id).first().isVisible();
const count=(page,sel)=>page.locator(sel).count();
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const geometry=page=>page.evaluate(()=>{
 const pop=document.querySelector('[data-testid=rq-picker]');const b=pop.getBoundingClientRect();
 const bar=document.querySelector('.rq-bar').getBoundingClientRect();
 return {doc:document.documentElement.scrollWidth<=innerWidth,popX:pop.scrollWidth<=pop.clientWidth+1,inside:b.left>=0&&b.right<=innerWidth+0.5&&b.bottom<=innerHeight+0.5,belowBar:b.top>=bar.bottom-0.5};
});

async function spacing(page,what){
 const r=await page.evaluate(()=>{
  const px=v=>{const e=document.createElement('div');e.style.width=`var(${v})`;document.body.append(e);const w=e.getBoundingClientRect().width;e.remove();return w;};
  const min=px('--ah-control-gap');
  // The open popover lies over the composer, so it is its own scope.
  const pop=document.querySelector('[data-testid=rq-picker]');
  const scope=pop&&pop.checkVisibility()?pop:document.querySelector('[data-testid=rq-page]');
  const els=[...scope.querySelectorAll('button,a[href],input,select,textarea,[role=button],summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&e.checkVisibility({contentVisibilityAuto:true,visibilityProperty:true});});
  const name=e=>(e.dataset.testid||e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40);
  const gap=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();const gx=Math.max(q.left-p.right,p.left-q.right),gy=Math.max(q.top-p.bottom,p.top-q.bottom);return gx<0&&gy<0?Math.max(gx,gy):gx<0?gy:gy<0?gx:Math.max(gx,gy);};
  const bad=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
   const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;
   if(a.closest('label')&&a.closest('label')===b.closest('label'))continue;
   // Production's Segmented is one control whose segments touch by design.
   const seg=e=>e.closest('[data-ah-primitive=segmented]');if(seg(a)&&seg(a)===seg(b))continue;
   const g=gap(a,b);if(g<min-0.5)bad.push(`${name(a)} | ${name(b)}: ${g.toFixed(1)}px < ${min}`);
  }
  return bad;
 });
 eq(r.join('\n'),'',`${what}: spacing`);
}

const CONNECTED={muutama:['chatgpt','glm-plan','deepseek'],monta:['chatgpt','claude','kimi-code','supergrok','glm-plan','qwen-plan','openai','deepseek','moonshot'],kiina:['kimi-code','glm-plan','minimax-plan','chatgpt','deepseek']};
async function routeOrder(page,d){
 // The routes in the order the direction shows them.
 if(d===0){await page.getByTestId('rq-route-field').click();const ids=await page.locator('[data-testid^=rq-route-]:not([data-testid=rq-route-field]):not([data-testid=rq-route-list])').evaluateAll(es=>es.map(e=>e.dataset.testid.slice(9)));await page.getByTestId('rq-route-field').click();return ids;}
 if(d===1)return page.locator('[data-testid^=rq-sec-]').evaluateAll(es=>es.map(e=>e.dataset.testid.slice(7)));
 return page.locator('[data-testid^=rq-route-]').evaluateAll(es=>es.map(e=>e.dataset.testid.slice(9)));
}

async function assertView(page,d,s,w,what){
 const g=await geometry(page);
 ok(g.doc,`${what}: document overflow`);ok(g.popX,`${what}: popover overflow`);
 ok(g.inside,`${what}: popover inside viewport`);ok(g.belowBar,`${what}: popover below review bar`);
 eq(await running(page),0,`${what}: animation under reduced motion`);
 eq(await page.locator('.rq-review').getAttribute('data-scenario'),s,`${what}: situation`);
 eq(await page.locator('[data-testid=direction-lines] li').count(),3,`${what}: one line per direction`);
 ok(await vis(page,'rq-picker'),`${what}: picker open`);
 const empty=s.endsWith('tyhja');
 eq(await vis(page,'rq-empty'),empty,`${what}: empty state`);
 if(empty){
  eq(await page.getByTestId('composer-model-picker').innerText(),'Ei mallia',`${what}: pill without model`);
  ok(await page.getByTestId('rq-send').isDisabled(),`${what}: send disabled`);
  const china=s==='kiina-tyhja';
  eq(await count(page,'[data-testid=rq-quicks-sub] [data-testid^=rq-quick-]'),china?4:7,`${what}: subscription quicks`);
  eq(await count(page,'[data-testid=rq-quicks-key] [data-testid^=rq-quick-]'),china?2:6,`${what}: key quicks`);
  eq(await count(page,'[data-testid^=rq-fold-]:not([data-testid$=toggle])'),china?2:0,`${what}: US folds`);
  if(china)eq(await page.getByTestId('rq-quick-chatgpt').isVisible(),false,`${what}: ChatGPT folded`);
  return;
 }
 // The phone's two panes start at the models; Reitti ensin shows groups only when its field opens.
 const pane=w===390&&d===2;
 ok(await vis(page,'rq-gh-sub')||d===0||pane,`${what}: subscriptions heading`);
 if(!pane){
  const order=await routeOrder(page,d);
  eq(order.join(','),CONNECTED[s].join(','),`${what}: Settings' order`);
 }
 if(s==='kiina'){
  if(d===1)ok(await vis(page,'rq-unavailable-chatgpt'),`${what}: unavailable route explained`);
  if(d!==1&&!pane)ok(await page.getByTestId('rq-route-chatgpt').isDisabled().catch(()=>true),`${what}: ChatGPT disabled`);
 }
 ok(await page.locator('[data-testid=rq-picker] input[type=radio]:checked').count()===1,`${what}: current model checked`);
}

const tags=quick?[[1440,'light']]:[[1440,'light'],[390,'light'],[1440,'dark'],[390,'dark']];
for(const d of [0,1,2])for(const s of SITUATIONS)for(const [w,theme] of tags){
 const tag=`${w}-${theme}`;
 const what=`${d} ${s} ${tag}`;
 const page=await open(w,theme,d,s);
 await assertView(page,d,s,w,what);
 await spacing(page,what);
 if(w===1440&&theme==='light'&&d===0&&s==='muutama'){await checkPicker(page,round);checks++;}
 await shot(page,`${d}-${s}-${tag}`);
 await page.close();
}

// Interactions at 1440 light.
for(const d of [0,1,2]){
 let page=await open(1440,'light',d,'muutama');
 // Another route's model, committed to the pill.
 if(d===0){
  await page.getByTestId('rq-route-field').click();
  ok(await vis(page,'rq-route-list'),`${d}: route list`);
  await spacing(page,`${d} route list`);
  await shot(page,`${d}-muutama-routes-open`);
  await page.getByTestId('rq-route-deepseek').click();
  eq(await vis(page,'rq-route-list'),false,`${d}: list closes`);
  eq(await count(page,'[data-testid^=rq-models-]'),1,`${d}: one route's models`);
 }else if(d===2){
  await page.getByTestId('rq-route-deepseek').click();
  ok(await vis(page,'rq-models-deepseek'),`${d}: DeepSeek models`);
 }
 await page.getByTestId('model-deepseek-deepseek-v4-pro').check();
 // DeepSeek takes off/high only: the level follows.
 ok(await page.locator('[data-testid=rq-picker] [data-ah-primitive=segmented] button:has-text("medium")').isDisabled(),`${d}: unsupported level disabled`);
 await page.getByTestId('model-commit').click();
 await page.waitForTimeout(150);
 eq(await vis(page,'rq-picker'),false,`${d}: choosing closes`);
 eq(await page.getByTestId('composer-model-picker').getAttribute('data-model'),'deepseek/deepseek-v4-pro',`${d}: pill model`);
 eq(await page.getByTestId('composer-model-picker').getAttribute('data-thinking'),'high',`${d}: pill level`);
 ok((await page.getByTestId('rq-toast').innerText()).includes('DeepSeek API'),`${d}: confirmation names the route`);
 // Reopen at the chosen model; Escape closes.
 await page.getByTestId('composer-model-picker').click();
 ok(await page.getByTestId('model-deepseek-deepseek-v4-pro').isChecked(),`${d}: reopens at choice`);
 await page.getByTestId('model-deepseek-deepseek-v4-pro').focus();
 await page.keyboard.press('Escape');
 eq(await vis(page,'rq-picker'),false,`${d}: Escape closes`);
 await page.close();

 // Many routes: Kimi Code's terms note is with its models.
 page=await open(1440,'light',d,'monta');
 if(d===0){await page.getByTestId('rq-route-field').click();await page.getByTestId('rq-route-kimi-code').click();}
 if(d===2)await page.getByTestId('rq-route-kimi-code').click();
 ok((await page.getByTestId('rq-note-kimi-code').innerText()).includes('vuorovaikutteiseen'),`${d}: Kimi Code note`);
 if(d===1){ok(await vis(page,'rq-note-supergrok'),`${d}: SuperGrok note`);}
 await page.close();

 // Nothing connected: a quick button names its settings place; the China fold opens.
 page=await open(1440,'light',d,'kiina-tyhja');
 await page.getByTestId('rq-quick-glm-plan').click();
 ok((await page.getByTestId('rq-toast').innerText()).includes('Asetukset › Tekoäly › GLM'),`${d}: quick opens settings`);
 await page.getByTestId('rq-fold-sub-toggle').click();
 ok(await page.getByTestId('rq-quick-chatgpt').isVisible(),`${d}: fold opens`);
 await spacing(page,`${d} China fold open`);
 await shot(page,`${d}-kiina-tyhja-fold-open`);
 await page.close();
}

// Phone: the two panes' back step.
{
 const page=await open(390,'light',2,'monta');
 eq(await page.getByTestId('rq-panes').getAttribute('data-pane'),'models',`2 phone: starts at models`);
 await page.getByTestId('rq-back').click();
 ok(await page.getByTestId('rq-route-moonshot').isVisible(),`2 phone: routes`);
 eq(await vis(page,'rq-models-claude'),false,`2 phone: models hidden`);
 await spacing(page,'2 phone routes');
 await shot(page,'2-monta-390-routes');
 await page.getByTestId('rq-route-moonshot').click();
 ok(await vis(page,'rq-models-moonshot'),`2 phone: Moonshot models`);
 await page.close();
}

await browser.close();
eq(errors.join('\n'),'','console clean');
console.log(`${checks} checks passed`);
