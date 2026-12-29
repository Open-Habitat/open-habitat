import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, open, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import * as pi from './node_modules/@earendil-works/pi-coding-agent/dist/index.js';
import { resolveConfigValue, resolveConfigValueUncached } from './node_modules/@earendil-works/pi-coding-agent/dist/core/resolve-config-value.js';
import { createSideAnswerHandler, guardedSideTools } from '../side-answer-extension.mjs';

const scope = Symbol.for('open-habitat.side-request');
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'oh-side-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
const text = (result) => result.content.map(part => part.text).join('\n');
const stream = response => ({async *[Symbol.asyncIterator]() {}, result: async () => response});

test('guarded grep streams past oversized lines, refuses binary prefixes and cannot block on ignore files', async t => {
  const root = await fixture(t);
  assert.equal(spawnSync('mkfifo', [join(root, '.gitignore')]).status, 0);
  const large = await open(join(root, 'large.txt'), 'w');
  try {
    await large.write('prefix\n' + 'x'.repeat(8000));
    // Sparse so the test cannot pass by depending on installed memory or disk.
    await large.write('\nfixture match\n', 1 << 20, 'utf8');
  } finally { await large.close(); }
  await writeFile(join(root, 'binary.txt'), 'fixture match\0\n');
  await writeFile(join(root, 'normal.txt'), 'before\nfixture match\nafter\n');
  const grep = guardedSideTools(root, pi).find(tool => tool.name === 'grep');
  const result = await grep.execute('call', { pattern: 'fixture match', context: 1 }, AbortSignal.timeout(2000));
  assert.match(text(result), /large\.txt:3: fixture match/);
  assert.match(text(result), /normal\.txt-1- before\nnormal\.txt:2: fixture match\nnormal\.txt-3- after/);
  assert.doesNotMatch(text(result), /binary\.txt/);
  assert.match(text(result), /were not searched/);
});

test('side request uses only finished recent text and rejects executable values without disabling ordinary resolution', async t => {
  const root = await fixture(t);
  const answer = createSideAnswerHandler(async () => pi);
  const command = '!printf synthetic-command';
  assert.equal(resolveConfigValue(command), 'synthetic-command', 'establish the ordinary (cached) path');
  let captured;
  const msg = (role, value) => ({ type: 'message', message: { role, content: [{type:'text',text:value}], ...(role === 'assistant' && {stopReason:'stop'}) } });
  const branch = [msg('user', 'old '.repeat(40_000)), msg('assistant', 'obsolete answer'), msg('user', 'recent question'), msg('assistant', 'recent answer'), msg('user', 'still running')];
  const ctx = {
    cwd: root, model: {provider:'fixture',api:'openai-completions'}, sessionManager: {getBranch: () => branch},
    modelRegistry: {streamSimple(_, context) {
      assert.equal(globalThis[scope].getStore(), true);
      assert.throws(() => resolveConfigValue(command), /Shell-based model configuration/);
      assert.throws(() => resolveConfigValueUncached(command), /Shell-based model configuration/);
      captured = context;
      return stream({ stopReason: 'stop', content: [{ type:'text', text:'synthetic answer' }] });
    }},
  };
  const result = await answer(ctx, 'side question', new AbortController().signal);
  // Assertions inside the simulated provider surface here as a failed answer.
  assert.deepEqual(result, { answer:'synthetic answer', limited:true });
  const content = text(captured.messages[0]);
  assert.match(content, /recent question[\s\S]*recent answer[\s\S]*side question/);
  assert.doesNotMatch(content, /obsolete answer|still running/);
  assert.ok(Buffer.byteLength(content) < 121_000);
  assert.equal(resolveConfigValueUncached(command), 'synthetic-command');
});

test('a side image read passes the bytes or reports that it could not read them', async t => {
  const cwd = await fixture(t);
  const image = {type:'image',mimeType:'image/png',data:'c3ludGhldGlj'};
  const answer = createSideAnswerHandler(async () => ({ ...pi, createReadToolDefinition: () => ({
    name:'read', description:'Fixture read tool', parameters:{ type:'object' },
    async execute() { return { content:[{type:'text',text:'Read image file'},image] }; },
  }) }));
  for (const input of [['text','image'],['text']]) {
    let followup;
    const ctx = { cwd, model:{provider:'fixture',api:'openai-completions',input}, sessionManager:{getBranch:()=>[]},
      modelRegistry:{streamSimple(_model, context) {
        if (context.messages.length === 1) return stream({role:'assistant',stopReason:'toolUse',content:[{type:'toolCall',id:'file',name:'read',arguments:{path:'fixture.png'}}]});
        followup=context.messages.at(-1);
        return stream({stopReason:'stop',content:[{type:'text',text:'Fictional answer'}]});
      }},
    };
    assert.equal((await answer(ctx,'Fixture image?',new AbortController().signal)).answer,'Fictional answer');
    if (input.includes('image')) {
      assert.deepEqual(followup.content.at(-1),image);
      assert.equal(followup.isError,false);
    } else {
      assert.doesNotMatch(text(followup),/Read image file/);
      assert.equal(followup.isError,true);
    }
  }
});

test('the outgoing multiplayer request has web tools for the ordinary turn only', async t => {
  const root = await fixture(t);
  const path = join(root, 'inference.sock');
  const bodies = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    bodies.push(JSON.parse(Buffer.concat(chunks).toString()));
    res.end('{}');
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(path, resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const source = (await readFile(new URL('../multiplayer_inference.mjs', import.meta.url), 'utf8')).replace("'/run/open-habitat-multiplayer/inference.sock'", JSON.stringify(path));
  const {default: install} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  process.env.OH_MULTIPLAYER_PROVIDER = 'anthropic';
  process.env.OH_MULTIPLAYER_MODEL = 'fixture';
  install({on() {}});
  const send = async marker => {
    const response = await fetch('https://multiplayer.invalid/v1/messages', { method:'POST', body: JSON.stringify({ model:'fixture', messages:[{role:'user',content:marker}], tools:[{ name:'read', input_schema:{type:'object'} }] }) });
    await response.text();
  };
  await Promise.all([globalThis[scope].run(true, () => send('side')), send('ordinary')]);
  assert.equal(bodies.length, 2);
  const toolsFor = tag => bodies.find(b => b.messages[0].content === tag).tools.map(t => t.name);
  assert.deepEqual(toolsFor('side'), ['read']);
  assert.deepEqual(toolsFor('ordinary'), ['read', 'web_search']);
});
