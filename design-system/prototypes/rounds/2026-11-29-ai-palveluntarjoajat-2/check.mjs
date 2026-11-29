// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions and all four situations at 1440 and 390, light and
// dark (--quick: 1440 light only), with reduced motion: asserts the
// situation's view, no document or dialog overflow, no running animation,
// a clean console, and adjacency: no two visible controls in the page (or
// the open dialog) closer than --ah-control-gap (bounding boxes, so
// touching and overlapping fail). Then at 1440 light: each direction's door
// into the add flow, the region switch changing Pi's provider id, saving a
// key adding its row, a sign-in completing, a wrong key prefix, removal,
// Escape, the China server's folds (page and dialog) and its China-first
// region, and the prototype picker. Screenshots r2-<d>-<situation>-<tag>.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-ai-palveluntarjoajat-2';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
const SITUATIONS=['muutama','tyhja','lisays','kiina'];
const US=['chatgpt','claude','openai','anthropic','gemini','xai'];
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
 await page.getByTestId('rq-page').first().waitFor();
 await page.waitForTimeout(300);
 return page;
}
const shot=(page,name)=>page.screenshot({path:`${out}/r2-${name}.png`,fullPage:true});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const dialogNoOverflow=page=>page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].every(d=>d.scrollWidth<=d.clientWidth+1));
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);
const vis=async(page,id)=>(await page.getByTestId(id).count())>0&&await page.getByTestId(id).first().isVisible();
const count=(page,sel)=>page.locator(sel).count();
const visibleCount=(page,sel)=>page.locator(sel).evaluateAll(es=>es.filter(e=>e.getClientRects().length>0).length);

async function spacing(page,what){
 const r=await page.evaluate(()=>{
  const px=v=>{const e=document.createElement('div');e.style.width=`var(${v})`;document.body.append(e);const w=e.getBoundingClientRect().width;e.remove();return w;};
  const min=px('--ah-control-gap');
  const dialogs=[...document.querySelectorAll('[role=dialog]')];
  const scope=dialogs.at(-1)||document.querySelector('[data-testid=rq-page]');
  const els=[...scope.querySelectorAll('button,a[href],input,select,textarea,[role=button],summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&e.checkVisibility({contentVisibilityAuto:true,visibilityProperty:true})&&!e.closest('.s-nav');});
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

async function assertView(page,d,s,what){
 ok(await noOverflow(page),`${what}: document overflow`);
 ok(await dialogNoOverflow(page),`${what}: dialog overflow`);
 eq(await running(page),0,`${what}: animation under reduced motion`);
 eq(await page.locator('.rq-review').getAttribute('data-scenario'),s,`${what}: situation`);
 eq(await vis(page,'rq-dialog'),s==='lisays',`${what}: dialog`);
 eq(await page.locator('[data-testid=direction-lines] li').count(),3,`${what}: one line per direction`);
 ok(await vis(page,'rq-group-sub')&&await vis(page,'rq-group-key'),`${what}: two payment groups`);
 const conns=await count(page,'[data-testid^=rq-conn-]');
 eq(conns,s==='tyhja'?0:3,`${what}: connected rows`);
 if(s==='muutama'){
  ok(await vis(page,'rq-conn-chatgpt')&&await vis(page,'rq-conn-glm-plan')&&await vis(page,'rq-conn-deepseek'),`${what}: subscription, plan and key`);
  if(d===0){ok(await vis(page,'rq-add-sub')&&await vis(page,'rq-add-key'),`${what}: add buttons`);eq(await count(page,'[data-testid^=rq-offer-],[data-testid^=rq-quick-]'),0,`${what}: no offers on page`);}
  if(d===1)eq(await count(page,'[data-testid^=rq-offer-]'),9,`${what}: nine offer rows`);
  if(d===2)eq(await count(page,'[data-testid^=rq-quick-]'),9,`${what}: nine quick buttons`);
 }
 if(s==='tyhja'){
  if(d===0)ok((await page.getByTestId('rq-missing-key').innerText()).startsWith('Ei API-avaimia'),`${what}: empty text`);
  if(d===1)eq(await count(page,'[data-testid^=rq-offer-]'),12,`${what}: twelve offer rows`);
  if(d===2)eq(await count(page,'[data-testid^=rq-quick-]'),12,`${what}: twelve quick buttons`);
 }
 if(s==='lisays'){
  eq(await page.getByTestId('rq-keyform').getAttribute('data-route'),'minimax-plan',`${what}: MiniMax flow`);
  eq(await page.getByTestId('rq-keyform').getAttribute('data-region'),'global',`${what}: global region`);
  ok(await vis(page,'rq-region'),`${what}: region choice`);
 }
 if(s==='kiina'){
  ok(await vis(page,'rq-server-china'),`${what}: China server line`);
  ok(await vis(page,'rq-conn-kimi-code'),`${what}: Kimi Code by key`);
  if(d>0){
   ok(await vis(page,'rq-fold-sub')&&await vis(page,'rq-fold-key'),`${what}: US folded per group`);
   for(const id of US)eq(await page.locator(`[data-testid=rq-offer-${id}],[data-testid=rq-quick-${id}]`).first().isVisible(),false,`${what}: ${id} folded`);
  }
 }
}

const tags=quick?[[1440,'light']]:[[1440,'light'],[390,'light'],[1440,'dark'],[390,'dark']];
for(const d of [0,1,2])for(const s of SITUATIONS)for(const [w,theme] of tags){
 const tag=`${w}-${theme}`;
 const what=`${d} ${s} ${tag}`;
 const page=await open(w,theme,d,s);
 await assertView(page,d,s,what);
 await spacing(page,what);
 if(w===1440&&theme==='light'&&d===0&&s==='muutama'){await checkPicker(page,round);checks++;}
 await shot(page,`${d}-${s}-${tag}`);
 await page.close();
}

// Interactions at 1440 light.
for(const d of [0,1,2]){
 // A key through each direction's door: region switch, save, row appears.
 let page=await open(1440,'light',d,'muutama');
 if(d===0){
  await page.getByTestId('rq-add-key').click();
  eq(await page.getByTestId('rq-dialog').getAttribute('data-step'),'group',`${d}: group list`);
  eq(await count(page,'[data-testid=rq-options] [data-testid^=rq-opt-]'),6,`${d}: six key routes`);
  await spacing(page,`${d} key list`);
  await page.getByTestId('rq-opt-moonshot').click();
 }else if(d===1)await page.getByTestId('rq-connect-moonshot').click();
 else await page.getByTestId('rq-quick-moonshot').click();
 eq(await page.getByTestId('rq-keyform').getAttribute('data-route'),'moonshot',`${d}: Moonshot flow`);
 ok((await page.getByTestId('rq-pi-id').innerText()).endsWith('moonshotai'),`${d}: global id`);
 await page.getByTestId('rq-region').getByTestId('segment-cn').click();
 ok((await page.getByTestId('rq-pi-id').innerText()).endsWith('moonshotai-cn'),`${d}: China id`);
 await page.getByTestId('rq-key-input').fill('xx');
 ok(await page.locator('[role=dialog] [role=alert]').isVisible(),`${d}: wrong prefix flagged`);
 await page.getByTestId('rq-key-input').fill('sk-abcdefghijklmnop');
 await spacing(page,`${d} key form`);
 await shot(page,`${d}-flow-moonshot-cn`);
 await page.getByTestId('rq-key-save').click();
 await page.waitForTimeout(200);
 eq(await vis(page,'rq-dialog'),false,`${d}: saved closes`);
 ok(await vis(page,'rq-conn-moonshot'),`${d}: Moonshot row added`);
 ok((await page.getByTestId('rq-conn-moonshot').innerText()).includes('Manner-Kiina'),`${d}: row names the region`);
 if(d===1)eq(await count(page,'[data-testid=rq-offer-moonshot]'),0,`${d}: offer row became a connection`);
 if(d===2)eq(await count(page,'[data-testid=rq-quick-moonshot]'),0,`${d}: quick button gone`);
 // Removal.
 await page.getByTestId('rq-remove-deepseek').click();
 eq(await count(page,'[data-testid=rq-conn-deepseek]'),0,`${d}: removed`);
 // Qwen: edition changes the provider id.
 if(d===0){await page.getByTestId('rq-add-sub').click();await page.getByTestId('rq-opt-qwen-plan').click();}
 else await page.getByTestId(d===1?'rq-connect-qwen-plan':'rq-quick-qwen-plan').click();
 ok((await page.getByTestId('rq-pi-id').innerText()).includes('qwen-token-plan-individual'),`${d}: Qwen personal`);
 await page.getByTestId('rq-edition').getByTestId('segment-team').click();
 eq((await page.getByTestId('rq-pi-id').innerText()).includes('individual'),false,`${d}: Qwen team`);
 if(d===0){await page.getByTestId('rq-back').click();eq(await page.getByTestId('rq-dialog').getAttribute('data-step'),'group',`${d}: back to list`);}
 await page.getByTestId('rq-cancel').focus();
 await page.keyboard.press('Escape');
 await page.waitForTimeout(200);
 eq(await vis(page,'rq-dialog'),false,`${d}: Escape closes`);
 // Kimi Code and xAI explain their terms.
 if(d===0){await page.getByTestId('rq-add-sub').click();await page.getByTestId('rq-opt-kimi-code').click();}
 else await page.getByTestId(d===1?'rq-connect-kimi-code':'rq-quick-kimi-code').click();
 ok((await page.getByTestId('rq-note').innerText()).includes('vuorovaikutteiseen'),`${d}: Kimi Code terms note`);
 ok((await page.getByTestId('rq-key-input').getAttribute('placeholder')).startsWith('sk-kimi-'),`${d}: Kimi Code key`);
 await page.getByTestId('rq-cancel').click();
 await page.waitForTimeout(200);
 await page.close();

 // A sign-in through the door.
 page=await open(1440,'light',d,'muutama');
 if(d===0){await page.getByTestId('rq-add-sub').click();await page.getByTestId('rq-opt-claude').click();}
 else await page.getByTestId(d===1?'rq-connect-claude':'rq-quick-claude').click();
 ok(await vis(page,'rq-signin'),`${d}: sign-in flow`);
 await page.getByTestId('rq-simulate').click();
 ok(await vis(page,'rq-signed'),`${d}: signed in`);
 await page.waitForTimeout(1200);
 eq(await vis(page,'rq-dialog'),false,`${d}: sign-in closes`);
 ok(await vis(page,'rq-conn-claude'),`${d}: Claude row added`);
 await page.close();

 // China server: the folds open, and a new key starts in Manner-Kiina.
 page=await open(1440,'light',d,'kiina');
 if(d===0){
  await page.getByTestId('rq-add-key').click();
  eq(await visibleCount(page,'[data-testid=rq-options] [data-testid^=rq-opt-]'),2,`${d}: China list: DeepSeek and Moonshot`);
  ok(await vis(page,'rq-fold-dialog'),`${d}: dialog fold`);
  eq(await page.getByTestId('rq-opt-openai').isVisible(),false,`${d}: OpenAI folded`);
  await page.getByTestId('rq-fold-dialog-toggle').click();
  ok(await page.getByTestId('rq-opt-openai').isVisible(),`${d}: OpenAI unfolded`);
  await spacing(page,`${d} China dialog open`);
  await shot(page,`${d}-kiina-dialog-open`);
  await page.getByTestId('rq-opt-moonshot').click();
 }else{
  await page.getByTestId('rq-fold-key-toggle').click();
  ok(await page.locator(`[data-testid=${d===1?'rq-offer':'rq-quick'}-openai]`).isVisible(),`${d}: OpenAI unfolded`);
  await spacing(page,`${d} China fold open`);
  await shot(page,`${d}-kiina-fold-open`);
  await page.getByTestId(d===1?'rq-connect-moonshot':'rq-quick-moonshot').click();
 }
 eq(await page.getByTestId('rq-keyform').getAttribute('data-region'),'cn',`${d}: China region first`);
 await page.close();

 // Phone dialog.
 page=await open(390,'light',d,'lisays');
 ok(await dialogNoOverflow(page),`${d}: phone dialog`);
 await spacing(page,`${d} phone dialog`);
 await page.close();
}

await browser.close();
eq(errors.join('\n'),'','console clean');
console.log(`${checks} checks passed`);
