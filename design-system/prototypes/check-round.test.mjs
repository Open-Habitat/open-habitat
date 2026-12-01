// Run with TMPDIR in task scratch; node --test design-system/prototypes/check-round.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {checkRound} from './check-round.mjs';

const html = action => `<!doctype html><html><body>
  <main><button id="action" onclick="${action}">Act</button></main>
  <nav class="proto-picker" style="position:fixed;bottom:20px;left:20px">
    <span class="proto-picker-highlight"></span>
    <button class="proto-picker-item">One</button>
    <button class="proto-picker-item">Two</button>
  </nav>
  <script>
    const query=new URLSearchParams(location.search);
    document.documentElement.dataset.theme=query.get('theme');
    const items=[...document.querySelectorAll('.proto-picker-item')];
    function select(n){items.forEach((el,i)=>{el.toggleAttribute('data-active',i===n);el.setAttribute('aria-current',String(i===n))})}
    items.forEach((el,i)=>el.onclick=()=>select(i));select(Number(query.get('v'))-1);
  </script></body></html>`;

test('shared browser gate runs each click list in both themes and widths, and fails real browser errors', async () => {
  const dir = mkdtempSync(join(process.env.TMPDIR || '/var/tmp/agent-scratch', 'round-check-'));
  const input = join(dir, 'offline.html');
  const out = join(dir, 'checks');
  const round = {dir, out:dir, name:'synthetic-round', check:{ready:'main', clicks:[['#action'], ['#action']]}};
  writeFileSync(join(dir, 'round.css'), '');
  try {
    writeFileSync(input, html('this.disabled=true'));
    const result = await checkRound(round, {input,out});
    assert.equal(result.captures, 16); // two directions × themes × widths × initial/acted
    for (const direction of [1,2]) for (const theme of ['light','dark']) for (const width of [1440,390]) {
      assert.ok(readdirSync(out).includes(`${direction}-${theme}-${width}-after-1.png`));
    }
    writeFileSync(input, html("throw new Error('fixture failure')"));
    await assert.rejects(checkRound(round, {input,out}), /fixture failure/);
    writeFileSync(input, html("fetch('https://outside.invalid/request').catch(()=>{})"));
    await assert.rejects(checkRound(round, {input,out}), /Unexpected request/);
    writeFileSync(input, html('').replace('class="proto-picker"', 'class="missing-picker"'));
    await assert.rejects(checkRound(round, {input,out}), /missing prototype picker/);
  } finally { rmSync(dir, {recursive:true, force:true}); }
});
