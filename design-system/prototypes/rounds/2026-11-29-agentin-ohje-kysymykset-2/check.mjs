// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic component lab, not a host-backed acceptance test.
// All three directions (1 Kysymyslista, 2 Aiheet, 3 Vapaa ohje), every
// situation of both views at 1440 light, 1440 dark and 390 light (--quick:
// 1440 light), with reduced motion: the picker contract, one line per
// direction at the top, the round's route row after AI-tili with production
// marking no row of its own current, the panel with Habitat's questions and
// a hide button each, the direction's own editor, the compiled instruction,
// no document overflow, no running animation, a clean console and no external
// request. Adjacency in every state: no two visible controls closer than
// --ah-control-gap, and a removal (.rq-destructive) at least --ah-s4 from the
// control before it. Then at 1440 light: hiding a Habitat question takes it
// out of the compiled instruction and out of the person's conversation; in 1
// a question is added (it reaches the compiled text and the agent asks it), a
// sixth cannot be added; in 2 a topic moves and its why and note reach the
// compiled text; in 3 the free text reaches it and clearing it leaves only
// Habitat's questions. The person's conversation is sent through to the
// written note: the agent states the house rule without asking, the note
// carries the answers, the write row names ~/.pi/agent/AGENTS.md, and an
// edited reply is shown as written. #ah-theme=dark opens dark.
// Screenshots r2-<d>-<view>-<situation>-<tag>.png.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-11-29-agentin-ohje-kysymykset-2';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
const SITUATIONS={admin:['oletus','tyhja','piilotettu'],person:['kesken','alku','valmis']};
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};

async function open(width,query){
 const phone=width<600;
 const page=await browser.newPage({viewport:{width,height:phone?844:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${query}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(`${query}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto(`http://prototype.test/${query}`);
 await page.getByTestId('rq-page').waitFor();
 await page.waitForTimeout(250);
 return page;
}
const id=(page,t)=>page.getByTestId(t);
const vis=async(page,t)=>(await id(page,t).count())>0&&await id(page,t).first().isVisible();
const settle=page=>page.waitForTimeout(120);
const shot=(page,name)=>page.screenshot({path:`${out}/r2-${name}.png`,fullPage:true});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&!a.effect?.target?.closest?.('.proto-picker')).length);

async function spacing(page,what){
 const r=await page.evaluate(()=>{
  const px=v=>{const e=document.createElement('div');e.style.width=`var(${v})`;document.body.append(e);const w=e.getBoundingClientRect().width;e.remove();return w;};
  const min=px('--ah-control-gap'),far=px('--ah-s4');
  const dialogs=[...document.querySelectorAll('[role=dialog]')];
  const scope=dialogs.at(-1)||document.querySelector('[data-testid=rq-page]');
  const els=[...scope.querySelectorAll('button,a[href],input,select,textarea,[role=button],summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden';});
  const name=e=>(e.dataset.testid||e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40);
  const gap=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();const gx=Math.max(q.left-p.right,p.left-q.right),gy=Math.max(q.top-p.bottom,p.top-q.bottom);return gx<0&&gy<0?Math.max(gx,gy):gx<0?gy:gy<0?gx:Math.max(gx,gy);};
  const bad=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
   const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;
   if(a.closest('.ob-steplist')&&b.closest('.ob-steplist'))continue; // production's route is one list of touching rows
   {const oa=a.closest('.ah-output-box');if(oa&&oa===b.closest('.ah-output-box'))continue;} // production's code-block toolbar, unchanged
   {const sa=a.closest('[data-ah-primitive="segmented"]');if(sa&&sa===b.closest('[data-ah-primitive="segmented"]'))continue;} // one segmented track
   const g=gap(a,b);if(g<min-0.5)bad.push(`${name(a)} | ${name(b)}: ${g.toFixed(1)}px < ${min}`);
  }
  for(const d of scope.querySelectorAll('.rq-destructive')){
   const i=els.indexOf(d);if(i<1)continue;const g=gap(els[i-1],d);
   if(g<far-0.5)bad.push(`removal ${name(d)} after ${name(els[i-1])}: ${g.toFixed(1)}px < ${far}`);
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

const NAMES=['1 Kysymyslista','2 Aiheet','3 Vapaa ohje'];
const compiledText=page=>page.getByTestId('rq-compiled-text').innerText();
async function openCompiled(page){ if(!(await vis(page,'rq-compiled-text'))){await id(page,'rq-compiled').getByRole('button').first().click();await settle(page);} }

// ---------- every situation ----------
const tags=quick?[[1440,'light']]:[[1440,'light'],[1440,'dark'],[390,'light']];
for(const [width,theme] of tags)for(const d of [0,1,2])for(const view of ['admin','person'])for(const s of SITUATIONS[view]){
 const what=`${d+1}-${view}-${s}-${width}${theme}`;
 const page=await open(width,`?v=${d+1}&view=${view}&s=${s}&theme=${theme}`);
 await checkPicker(page,round);
 eq(await page.locator('.proto-picker-item').allInnerTexts(),NAMES,`${what}: picker`);
 eq(await page.locator('.rq-review').getAttribute('data-direction'),String(d),`${what}: direction`);
 eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${what}: theme`);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${what}: a line per direction`);
 eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),1,`${what}: current line marked`);
 if(view==='admin'){
  ok(await vis(page,'onboarding-route-instructions'),`${what}: route row`);
  eq(await page.locator('.ob-steplist li:last-child [data-testid="onboarding-route-instructions"]').count(),1,`${what}: last on the route`);
  eq(await page.locator('.ob-steplist [aria-current="step"]').count(),1,`${what}: one current row`);
  eq(await id(page,'onboarding-route-instructions').getAttribute('aria-current'),'step',`${what}: ours current`);
  ok(await vis(page,'rq-note-panel'),`${what}: panel`);
  eq(await page.locator('.ob-cfg-card .ob-config:visible').count(),1,`${what}: only our panel shows`);
  eq(await page.locator('[data-testid^="rq-h-"] [data-testid="rq-toggle"]').count(),4,`${what}: a hide button for each Habitat question`);
  eq(await page.locator('[data-testid^="rq-h-"][data-off]').count(),s==='piilotettu'?1:0,`${what}: hidden count`);
  eq(await id(page,'rq-site').getAttribute('data-kind'),['list','topics','free'][d],`${what}: direction's editor`);
  const hint=await id(page,'onboarding-route-instructions-hint').innerText();
  if(s==='tyhja') eq(hint,'Vain Habitatin kysymykset',`${what}: hint`);
  else eq(hint,['2 omaa kysymystä','3 aihetta','Oma ohje'][d]+(s==='piilotettu'?' · 1 piilotettu':''),`${what}: hint`);
  ok(await vis(page,'rq-after'),`${what}: what a change does`);
  await openCompiled(page);
  const c=await compiledText(page);
  ok(c.includes('~/.pi/agent/AGENTS.md'),`${what}: frame in compiled`);
  eq(c.includes('Ylläpitäjän'),s!=='tyhja',`${what}: site part in compiled`);
  eq(c.includes('Millaisia vastauksia'),s!=='piilotettu',`${what}: hidden question out of compiled`);
 }else{
  ok(await vis(page,'instructions-step'),`${what}: note step`);
  eq(await page.locator('.ah-onboarding-frame').getAttribute('data-step'),'instructions',`${what}: last step of the route`);
  ok(await vis(page,'rq-person-instructions'),`${what}: the person can see the instruction`);
  const replies=await id(page,'person-message').count();
  if(s==='valmis'){ok(await vis(page,'rq-write'),`${what}: note written`);ok(await vis(page,'rq-finish'),`${what}: finish`);}
  else{eq(replies,s==='alku'?0:3,`${what}: replies so far`);ok(await vis(page,'rq-composer'),`${what}: composer`);}
 }
 await state(page,what);
 await shot(page,`${d+1}-${view}-${s}-${width}${theme}`);
 await page.close();
}

// ---------- interactions, 1440 light ----------
const agentTexts=page=>page.getByTestId('agent-reply').allInnerTexts();
async function sendAll(page,tag){
 for(let n=0;n<15;n++){
  if(await vis(page,'rq-write'))break;
  await id(page,'rq-send').click();await settle(page);
 }
 ok(await vis(page,'rq-write'),`${tag}: the note written`);
 await state(page,`${tag} written`);
}
{ // hiding reaches the person
 const page=await open(1440,'?v=1&view=admin&s=oletus&theme=light');
 await page.getByTestId('rq-h-style').getByTestId('rq-toggle').click();await settle(page);
 eq(await page.getByTestId('rq-h-style').getAttribute('data-off'),'true','hide: style hidden');
 await openCompiled(page);
 ok(!(await compiledText(page)).includes('Millaisia vastauksia'),'hide: out of compiled');
 await id(page,'rq-try').click();await settle(page);
 eq(await id(page,'rq-page').getAttribute('data-side'),'person','hide: Kokeile henkilönä opens the person');
 await sendAll(page,'hide');
 ok(!(await agentTexts(page)).join('\n').includes('Millaisia vastauksia'),'hide: agent does not ask style');
 await page.close();
}
{ // 1: add a question
 const page=await open(1440,'?v=1&view=admin&s=oletus&theme=light');
 await id(page,'rq-add').click();await settle(page);
 await page.getByTestId('rq-question').last().fill('Mitä ohjelmointikieltä käytät eniten?');await settle(page);
 eq(await id(page,'onboarding-route-instructions-hint').innerText(),'3 omaa kysymystä','1: three');
 await openCompiled(page);
 ok((await compiledText(page)).includes('- Mitä ohjelmointikieltä käytät eniten?'),'1: new question in compiled');
 await page.getByTestId('rq-item-projects').getByTestId('rq-up').click();await settle(page);
 eq(await page.getByTestId('rq-question').first().inputValue(),'Mitä projekteja teet juuri nyt?','1: moved up');
 await state(page,'1 edited');
 await shot(page,'1-admin-edited-1440');
 for(let i=0;i<2;i++){await id(page,'rq-add').click();await settle(page);}
 ok(await id(page,'rq-add').isDisabled(),'1: no sixth');
 for(let i=0;i<2;i++){await page.getByTestId('rq-remove').last().click();await settle(page);}
 await id(page,'rq-view-person').click();await settle(page);
 await sendAll(page,'1 person');
 ok((await agentTexts(page)).join('\n').includes('Mitä ohjelmointikieltä käytät eniten?'),'1: agent asks the new question');
 await page.close();
}
{ // 2: topics
 const page=await open(1440,'?v=2&view=admin&s=oletus&theme=light');
 await page.getByTestId('rq-item-projects').getByTestId('rq-up').click();await settle(page);
 eq(await page.getByTestId('rq-topic').nth(1).inputValue(),'Mitä projekteja henkilö tekee juuri nyt','2: moved');
 await page.getByTestId('rq-item-team').getByTestId('rq-why').fill('Tukitiimin vastaukset menevät asiakkaille.');await settle(page);
 await openCompiled(page);
 const c=await compiledText(page);
 ok(c.includes('Miksi: Tukitiimin vastaukset menevät asiakkaille.')&&c.includes('Lappuun: Älä vie muutoksia'),'2: why and note in compiled');
 await state(page,'2 edited');
 await shot(page,'2-admin-edited-1440');
 await page.getByTestId('rq-item-publish').getByTestId('rq-remove').click();await settle(page);
 eq(await id(page,'onboarding-route-instructions-hint').innerText(),'2 aihetta','2: removed');
 await id(page,'rq-view-person').click();await settle(page);
 await sendAll(page,'2 person');
 ok(!(await agentTexts(page)).join('\n').includes('katselmoinnin kautta'),'2: removed rule not stated');
 await page.close();
}
{ // 3: free text
 const page=await open(1440,'?v=3&view=admin&s=oletus&theme=light');
 await id(page,'rq-free').fill('Kysy, millä kurssilla henkilö on.');await settle(page);
 await openCompiled(page);
 ok((await compiledText(page)).includes('Kysy, millä kurssilla henkilö on.'),'3: free text in compiled');
 await id(page,'rq-free').fill('');await settle(page);
 eq(await id(page,'onboarding-route-instructions-hint').innerText(),'Vain Habitatin kysymykset','3: cleared');
 ok(!(await compiledText(page)).includes('Ylläpitäjän'),'3: no site part');
 await page.close();
}
{ // the person's conversation through to the note
 const page=await open(1440,'?v=1&view=person&s=alku&theme=light');
 eq(await id(page,'person-message').count(),0,'person: starts with the agent');
 await id(page,'rq-draft').fill('Suomeksi, kiitos.');
 await id(page,'rq-send').click();await settle(page);
 ok((await id(page,'person-message').first().innerText()).trim().endsWith('Suomeksi, kiitos.'),'person: edited reply shown as written');
 await sendAll(page,'person');
 const all=(await agentTexts(page)).join('\n');
 ok(all.includes('Täällä muutokset kulkevat aina katselmoinnin kautta'),'person: rule stated, not asked');
 ok(all.includes('voit välittää ne sellaisenaan'),'person: adapts to the team');
 ok((await id(page,'rq-write').innerText()).includes('~/.pi/agent/AGENTS.md'),'person: write row');
 await id(page,'rq-write').getByRole('button').first().click();await settle(page);
 const note=await page.locator('.rq-written').innerText();
 for(const t of ['Olen Aino Laine.','Älä vie muutoksia suoraan päähaaraan.','## Mitä teen nyt','## Omin sanoin'])ok(note.includes(t),`person: note has ${t}`);
 await state(page,'person written open');
 await shot(page,'1-person-written-1440');
 await page.close();
}
{const page=await open(1440,'?view=admin#ah-theme=dark');eq(await page.evaluate(()=>document.documentElement.dataset.theme),'dark','#ah-theme=dark opens dark');await page.close();}

eq(external,[],'no external requests');
eq(errors,[],'clean console');
await browser.close();
console.log(`${checks} checks passed`);
