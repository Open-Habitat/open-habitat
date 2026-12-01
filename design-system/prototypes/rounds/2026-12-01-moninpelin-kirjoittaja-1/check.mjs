// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic lab, not a host-backed acceptance test. For all three
// directions (1 Kasvot, 2 Nimirivi, 3 Raita) it opens the page in Päivä and
// Yö at 1440 × 900 and at 390 × 844 (touch, reduced motion; Päivä only with
// --quick), as Aino (owner) and as Ville (participant), and checks: the
// picker contract and the three direction lines on the default view; the
// whole conversation (six people's messages, five agent replies, seven
// Habitat lines including "Maija ei liity."); every message of someone else
// names its author for a screen reader and, except direction 1's
// and 3's continuations, visibly; own messages say Sinä, sit on the right in 1 and 3
// and in the shared column in 2; direction 1 draws one avatar per run of
// one person; directions 1 and 2 draw no side stripe (a border-left wider
// than 1 px and wider than its right border, or an inset box-shadow), so
// they are judged without one; direction 3 draws a 2 px stripe in each
// author's own colour that runs unbroken along one person's consecutive
// messages; every message's text keeps a contrast of at least 4.5:1; no
// horizontal overflow. "Näytä nykyinen tuotanto" brings production's
// ParticipantMessage back. No external requests, clean console. Screenshots
// go to <out-dir>.
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const require=createRequire(resolve(here,'../../../../web/package.json'));
const {chromium}=require('playwright');
const round='2026-12-01-moninpelin-kirjoittaja-1';
const [input,out,flag]=process.argv.slice(2);
if(!input||!out){console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]');process.exit(2);}
const quick=flag==='--quick';
mkdirSync(out,{recursive:true});
let checks=0;const errors=[];const external=[];
const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};


const browser=await chromium.launch(process.env.PROTO_CHROMIUM?{executablePath:process.env.PROTO_CHROMIUM}:{});
const html=readFileSync(input,'utf8');
async function open(width,height,query){
 const phone=width<600;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',hasTouch:phone});
 page.on('pageerror',e=>errors.push(`${query}: ${e.message}`));
 page.on('console',m=>{if(m.type()==='error')errors.push(`${query}: ${m.text()}`);});
 await page.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('http://prototype.test/'))return r.fulfill({contentType:'text/html',body:html});
  if(u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
  external.push(u);return r.abort();});
 await page.goto('http://prototype.test/'+query);
 await page.locator('[data-testid="conversation-timeline"]').waitFor({state:'visible'});
 await page.waitForTimeout(250);
 return page;
}
const stripes=page=>page.evaluate(()=>[...document.querySelectorAll('.mpk-thread *')].filter(e=>{
 const s=getComputedStyle(e),l=parseFloat(s.borderLeftWidth),r=parseFloat(s.borderRightWidth);
 return (s.borderLeftStyle!=='none'&&l>1&&l>r)||/inset/.test(s.boxShadow);
}).map(e=>e.className||e.tagName));
// Paint a colour on a canvas to read it as sRGB whatever syntax getComputedStyle returns (color-mix → oklab).
const facts=page=>page.evaluate(()=>{
 const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d',{willReadFrequently:true});
 const rgb=v=>{x.clearRect(0,0,1,1);x.fillStyle='#000';x.fillStyle=v;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data].slice(0,3);};
 const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);};
 const contrast=(a,b)=>{const [l1,l2]=[lum(a),lum(b)].sort((p,q)=>q-p);return (l1+0.05)/(l2+0.05);};
 const stream=document.querySelector('.mpk-thread').getBoundingClientRect();
 return [...document.querySelectorAll('[data-testid="person-message"]')].map(el=>{
  const bubble=el.matches('article')?el:el.querySelector('article');
  const b=bubble.getBoundingClientRect(),s=getComputedStyle(bubble);
  const name=el.closest('li').querySelector('strong');
  let o=bubble;while(o&&/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(o).backgroundColor))o=o.parentElement;
  const bg=rgb(o?getComputedStyle(o).backgroundColor:'#fff'),fg=rgb(getComputedStyle(bubble.querySelector('.ah-prose')).color);
  return {who:el.dataset.who,own:el.hasAttribute('data-own')||!!el.closest('[data-own]'),
   name:name?.textContent??'',nameVisible:!!name&&!name.closest('.mpk-sr')&&name.getBoundingClientRect().width>1,
   avatar:!!el.closest('li').querySelector('.mpk-gutter .ah-mp-avatar'),
   right:stream.right-b.right,left:b.left-stream.left,top:b.top,bottom:b.bottom,stripe:parseFloat(s.borderLeftWidth),stripeColor:rgb(s.borderLeftColor).join(','),bg:bg.join(','),contrast:contrast(fg,bg)};
 });
});
// The thread scrolls inside the shell: one shot at its top, one at its end.
async function shots(page,tag){
 const scroll=pos=>page.evaluate(p=>{let e=document.querySelector('.mpk-thread');while(e&&!(e.scrollHeight>e.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)))e=e.parentElement;if(e)e.scrollTop=p==='top'?0:e.scrollHeight;},pos);
 await scroll('top');await page.waitForTimeout(80);await page.screenshot({path:`${out}/${tag}-a.png`});
 await scroll('end');await page.waitForTimeout(80);await page.screenshot({path:`${out}/${tag}-b.png`});
}
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const NAME={aino:'Aino Laine',ville:'Ville Virtanen',juha:'Juha Mäkelä'};

const sizes=[[1440,900,'desk'],[390,844,'phone']];
const themes=quick?['light']:['light','dark'];
for(let d=0;d<3;d++)for(const theme of themes)for(const [w,h,size] of sizes)for(const as of ['aino','ville']){
 const tag=`v${d+1}-${theme}-${size}-${as}`;
 const page=await open(w,h,`?v=${d+1}&theme=${theme}&as=${as}`);
 if(as==='aino')await checkPicker(page,round);
 eq(await page.locator('[data-testid="direction-lines"] li').count(),3,`${tag}: three direction lines`);
 eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),1,`${tag}: current direction marked`);
 eq(await page.locator('[data-testid="person-message"]').count(),6,`${tag}: six people's messages`);
 eq(await page.locator('[data-testid="agent-reply"]').count(),5,`${tag}: five agent replies`);
 eq(await page.locator('[data-testid="habitat-line"]').count(),7,`${tag}: seven Habitat lines`);
 ok((await page.locator('[data-testid="habitat-line"][data-kind="declined-invite"]').textContent()).includes('Maija ei liity.'),`${tag}: declined invitation line`);
 const f=await facts(page);
 eq(f.map(m=>m.who),['aino','ville','ville','juha','aino','juha'],`${tag}: order`);
 for(const [i,m] of f.entries()){
  eq(m.own,m.who===as,`${tag} #${i}: own is the viewer's`);
  if(m.own){
   ok(m.name.includes('Sinä'),`${tag} #${i}: own says Sinä`);
   if(d===1)ok(m.left<2,`${tag} #${i}: own in the shared column`);else ok(m.right<2,`${tag} #${i}: own on the right`);
  }else{
   ok(m.name.includes(NAME[m.who]),`${tag} #${i}: names ${m.who}`);
   const cont=i>0&&f[i-1].who===m.who;
   if(d===0)eq(m.avatar,!cont,`${tag} #${i}: one avatar per run`);
   if(d!==1)eq(m.nameVisible,!cont,`${tag} #${i}: visible name on the run's first`);
   else ok(m.nameVisible,`${tag} #${i}: visible name`);
   ok(m.left<48,`${tag} #${i}: others on the left`);
  }
  ok(m.contrast>=4.5,`${tag} #${i}: text contrast ${m.contrast.toFixed(2)}`);
 }
 if(d===2){
  const others=f.filter(m=>!m.own);
  for(const m of others)eq(m.stripe,2,`${tag}: 2 px stripe for ${m.who}`);
  eq(new Set(others.map(m=>m.stripeColor)).size,new Set(others.map(m=>m.who)).size,`${tag}: one stripe colour per author`);
  for(const [i,m] of f.entries())if(i>0&&!m.own&&f[i-1].who===m.who)ok(Math.abs(m.top-f[i-1].bottom)<1,`${tag} #${i}: the run's stripe is unbroken`);
 }else eq(await stripes(page),[],`${tag}: no side stripe`);
 ok(await fits(page),`${tag}: no horizontal overflow`);
 await shots(page,tag);
 if(theme==='light'&&as==='aino'){
  await page.locator('[data-testid="rq-baseline"]').check();await page.waitForTimeout(150);
  ok(await page.locator('.ah-mp-message').count()>=4,`${tag}: Näytä nykyinen tuotanto draws ParticipantMessage`);
  eq(await page.locator('[data-testid="direction-lines"] li[data-current]').count(),0,`${tag}: no direction current in the baseline`);
  await shots(page,`${tag}-nykyinen`);
 }
 await page.close();
}
await browser.close();
eq(external,[],'no external requests');
eq(errors,[],'clean console');
console.log(`ok ${checks} checks; screenshots in ${out}`);
