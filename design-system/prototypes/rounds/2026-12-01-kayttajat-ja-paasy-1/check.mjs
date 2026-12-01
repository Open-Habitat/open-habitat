// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic lab, not a host-backed acceptance test. For all three
// directions (1 · Rivit, 2 · Ryhmät, 3 · Taulukko) it opens the page in
// Päivä and Yö at 1440 × 900 and at 390 × 844 (touch, reduced motion; Päivä
// only with --quick) and checks: the picker contract on the default view;
// the direction's one-line description at the top; production's settings
// frame on Käyttäjät ja pääsy with the GitHub/team field, the team line and
// the filter; all eleven people in the list; every login breaks only at its
// own hyphens; no person row is taller than a few lines; the missing
// repositories are a count on the default view and their names are not
// shown; the operator's own row says so and has no remove; nothing in the
// list draws a side stripe (a border-left wider than 1 px and wider than its
// right border, or an inset box-shadow); no horizontal overflow. Then the
// interactions, at desktop and phone, in each direction: the repository
// count opens the nine names; removing someone signed in asks access or
// person, and Vain pääsy moves them to the removed; Henkilö kokonaan needs
// the typed login and schedules the removal; removing someone not signed in
// asks no choice and drops the row; Tee ylläpitäjäksi asks and grants; the
// filter narrows the list. No external requests, clean console.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-12-01-kayttajat-ja-paasy-1';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};

const SELF='7100001',JP='7100004',LI='7100005',TUOMAS='7100006',OTTO='7100008',KIRSI='7100009';
async function open(width,height,query){
 const phone=width<600;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${query}: ${e.message}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${query}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto('http://prototype.test/'+query);
 await page.locator('[data-testid="people-list"]').waitFor({state:'visible'});
 await settle(page);
 return page;
}
const settle=page=>page.waitForTimeout(250);
const id=(page,t)=>page.getByTestId(t);
const click=async(page,t)=>{await id(page,t).first().click();await settle(page);};
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const shot=(page,name)=>page.screenshot({path:`${out}/${name}.png`});
const rowCount=page=>page.locator('[data-testid^="row-7"]').count();
const kindOf=(page,pid)=>id(page,`row-${pid}`).getAttribute('data-kind');
const toScroll=(page,sel)=>page.evaluate(s=>{const l=document.querySelector('.ah-settings-layer');const el=document.querySelector(s);if(l&&el)l.scrollTop+=el.getBoundingClientRect().top-l.getBoundingClientRect().top-12;},sel);
// design.md, Ilme ja luettavuus: no widened border-left and no inset side shadow.
const stripes=page=>page.evaluate(()=>[...document.querySelectorAll('[data-testid="server-access"] *')].filter(e=>{
 const c=getComputedStyle(e),l=parseFloat(c.borderLeftWidth)||0,r=parseFloat(c.borderRightWidth)||0;
 return (l>1&&l>r&&c.borderLeftStyle!=='none')||/inset/.test(c.boxShadow);}).map(e=>e.className||e.tagName));
// A login may wrap only right after one of its own hyphens.
const badBreaks=page=>page.evaluate(()=>[...document.querySelectorAll('[data-testid="people-list"] .ka-login')].filter(el=>{
 const t=el.firstChild?.nodeType===3?el.textContent:'';let prev=null;
 const text=el.childNodes;const nodes=[...text].filter(n=>n.nodeType===3);
 const node=nodes[nodes.length-1];if(!node)return false;const s=node.textContent;
 for(let i=0;i<s.length;i++){const r=document.createRange();r.setStart(node,i);r.setEnd(node,i+1);const top=Math.round(r.getBoundingClientRect().top);
  if(prev!==null&&top>prev+4&&s[i-1]!=='-')return true;prev=top;}
 return false;}).map(el=>el.textContent));

// Act on a row in each direction's own way.
async function act(page,v,pid,action,label){
 if(v===1){await click(page,`open-${pid}`);await click(page,`action-${action}-${pid}`);}
 else if(v===2){await click(page,`action-${action}-${pid}`);}
 else{await click(page,`menu-${pid}`);await page.getByRole('menuitem',{name:label}).click();await settle(page);}
}

const sizes=quick?[['light',1440,900],['light',390,844]]:[['light',1440,900],['dark',1440,900],['light',390,844],['dark',390,844]];
for(const v of [1,2,3]){
 const vname=String(v);
 for(const [theme,w,h] of sizes){
  const tag=`${vname} ${theme} ${w}`;
  const page=await open(w,h,`?v=${v}&theme=${theme}`);
  eq(await page.locator('.rq-review').getAttribute('data-direction'),String(v-1),`${tag}: direction`);
  eq(await page.evaluate(()=>document.documentElement.dataset.theme),theme,`${tag}: theme`);
  await checkPicker(page,round);
  ok((await page.locator('[data-testid="direction-lines"] li[aria-current]').innerText()).startsWith(vname+' ·'),`${tag}: direction line`);
  ok(await page.locator('[data-testid="settings-kayttajat"][aria-current="page"]').count()>0||w<600,`${tag}: Käyttäjät ja pääsy current in the settings frame`);
  ok(await page.locator('[data-settings-row="access-add"] textarea').isVisible(),`${tag}: GitHub/team field`);
  ok(await page.locator('[data-testid="access-team-880001-kehitys"]').isVisible(),`${tag}: team line`);
  ok(await id(page,'access-filter').isVisible(),`${tag}: filter`);
  eq(await rowCount(page),11,`${tag}: eleven people`);
  eq(await badBreaks(page),[],`${tag}: logins break only at hyphens`);
  const tallest=await page.evaluate(()=>Math.max(...[...document.querySelectorAll('[data-testid^="row-7"]')].map(e=>e.getBoundingClientRect().height)));
  ok(tallest<=(w<600?150:110),`${tag}: no row taller than a few lines (${tallest})`);
  ok(await id(page,`repos-count-${JP}`).count()+await page.locator(`[data-testid="row-${JP}"] .ka-warn`).count()>0,`${tag}: missing repositories as a count`);
  eq(await page.locator('[data-testid^="repos-list-"]').count(),0,`${tag}: repository names not shown by default`);
  eq(await page.locator(`[data-testid^="action-remove-${SELF}"]`).count(),0,`${tag}: own row has no remove`);
  ok((await id(page,`row-${SELF}`).innerText()).includes('Sinä'),`${tag}: own row says so`);
  eq(await stripes(page),[],`${tag}: no side stripe`);
  ok(await fits(page),`${tag}: horizontal overflow`);
  await shot(page,`${vname}-${theme}-${w}-top`);
  await toScroll(page,'.ah-section-subhead');await settle(page);
  await shot(page,`${vname}-${theme}-${w}-list`);
  await page.evaluate(()=>{const l=document.querySelector('.ah-settings-layer');l.scrollTop+=innerHeight-300;});await settle(page);
  await shot(page,`${vname}-${theme}-${w}-list2`);
  await page.close();
 }
}

for(const v of [1,2,3])for(const [w,h] of [[1440,900],[390,844]]){
 const tag=`${v} ${w}`;const start=`?v=${v}&theme=light`;
 // The repository count opens the nine names.
 let page=await open(w,h,start);
 await toScroll(page,`[data-testid="row-${JP}"]`);
 if(v===1)await click(page,`open-${JP}`);
 await click(page,`repos-count-${JP}`);
 eq(await page.locator(`[data-testid="repos-list-${JP}"] li`).count(),9,`${tag}: nine repositories`);
 if(v===3)ok(await id(page,'repos-dialog').isVisible(),`${tag}: repositories in a dialog`);
 eq(await badBreaks(page),[],`${tag}: logins still whole`);
 ok(await fits(page),`${tag}: no overflow with the repositories open`);
 await shot(page,`${v}-${w}-repos`);
 await page.close();

 // Removing someone signed in: access only.
 page=await open(w,h,start);
 await toScroll(page,`[data-testid="row-${LI}"]`);
 await act(page,v,LI,'remove','Poista…');
 ok(await id(page,'remove-dialog').isVisible(),`${tag}: remove asks`);
 ok(await page.getByRole('radio',{name:/Vain pääsy/}).count()>0&&await page.getByRole('radio',{name:/Henkilö kokonaan/}).count()>0,`${tag}: access or person`);
 await shot(page,`${v}-${w}-remove-dialog`);
 await click(page,'remove-confirm');
 eq(await kindOf(page,LI),'removed',`${tag}: access removed`);
 ok((await id(page,'rq-toast').innerText()).includes('Unix-tili li'),`${tag}: toast says the account stays`);
 await page.close();

 // Removing the whole person needs the typed login and schedules it.
 page=await open(w,h,start);
 await toScroll(page,`[data-testid="row-${TUOMAS}"]`);
 await act(page,v,TUOMAS,'remove','Poista…');
 await page.getByRole('radio',{name:/Henkilö kokonaan/}).check({force:true});await settle(page);
 ok(await id(page,'remove-confirm').isDisabled(),`${tag}: person removal waits for the login`);
 await page.locator('[data-testid="remove-login"]').locator('xpath=self::input | .//input').first().fill('tuomas-k');await settle(page);
 await shot(page,`${v}-${w}-remove-person`);
 await click(page,'remove-confirm');
 eq(await kindOf(page,TUOMAS),'removed',`${tag}: person removal scheduled`);
 ok((await id(page,`row-${TUOMAS}`).innerText()).includes('15.12.'),`${tag}: row shows the due day`);
 await page.close();

 // Someone not signed in: no choice, the row goes.
 page=await open(w,h,start);
 await toScroll(page,`[data-testid="row-${OTTO}"]`);
 await act(page,v,OTTO,'remove','Poista…');
 eq(await page.getByRole('radio').count(),0,`${tag}: no choice for someone not signed in`);
 await click(page,'remove-confirm');
 eq(await rowCount(page),10,`${tag}: allowed row removed`);
 await page.close();

 // Grant.
 page=await open(w,h,start);
 await toScroll(page,`[data-testid="row-${KIRSI}"]`);
 await act(page,v,KIRSI,'grant','Tee ylläpitäjäksi');
 ok(await id(page,'access-grant-dialog').isVisible(),`${tag}: grant asks`);
 await click(page,'access-grant-confirm');
 ok((await id(page,'rq-toast').innerText()).includes('ylläpitäjä'),`${tag}: granted`);
 await page.close();

 // The filter narrows the list; the own row has no actions to offer.
 page=await open(w,h,start);
 await id(page,'access-filter').getByText(/^Ei kirjautuneet/).click();await settle(page);
 eq(await rowCount(page),4,`${tag}: filter Ei kirjautuneet`);
 await id(page,'access-filter').getByText('Kaikki').click();await settle(page);
 if(v===1){await click(page,`open-${SELF}`);ok((await id(page,`body-${SELF}`).innerText()).includes('palvelimen asetuksista'),`${tag}: own row explains`);await shot(page,`${v}-${w}-own-row`);}
 if(v===3){await click(page,`menu-${SELF}`);eq(await page.getByRole('menuitem').count(),1,`${tag}: own row menu has only Tiedot`);await page.getByRole('menuitem',{name:'Tiedot…'}).click();await settle(page);ok(await id(page,'details-dialog').isVisible(),`${tag}: details dialog`);await shot(page,`${v}-${w}-details`);}
 await page.close();
}

await browser.close();
eq(external,[],'external requests');
if(errors.length){console.error(errors.join('\n'));}
eq(errors,[],'console clean');
console.log(`ok: ${checks} checks, shots in ${out}`);
