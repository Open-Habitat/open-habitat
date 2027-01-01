import assert from 'node:assert/strict';
import { test } from 'node:test';
import load, { openOwnerQuestions } from '../process-extension.mjs';

const stamp = '2026-12-17T10:00:00Z';
const type = 'oh-open-question';

test('owner tool records one question per ask and closes it by native key', async () => {
  const branch = [];
  const tools = new Map();
  const env = process.env.OPEN_HABITAT_CONVERSATION_ID;
  process.env.OPEN_HABITAT_CONVERSATION_ID = 'pi:fixture';
  try {
    load({
      on() {},
      events: { on() {}, emit() {} },
      registerTool: tool => tools.set(tool.name, tool),
      appendEntry: (customType, data) => branch.push({ type: 'custom', customType, data, id: `entry-${branch.length}`, timestamp: stamp }),
    });
    const ctx = { sessionManager: { getBranch: () => branch, getLeafId: () => branch.at(-1)?.id, getSessionId: () => 'fixture' } };
    const run = async args => (await tools.get('open_questions').execute('call', args, undefined, undefined, ctx)).content[0].text;
    const args = { action: 'open', text: 'Which day?', options: ['Tuesday', 'Wednesday'] };
    assert.ok(tools.get('open_questions').parameters.properties.details);
    const opened = JSON.parse(await run(args));
    assert.equal(opened.entry_key, 'entry-0');
    assert.deepEqual(JSON.parse(await run(args)), opened);
    assert.equal(branch.length, 1);
    assert.deepEqual(JSON.parse(await run({ action: 'list' })), [opened]);
    assert.deepEqual(JSON.parse(await run(args)), opened);
    await run({ action: 'close', entry_key: opened.entry_key, details: 'Answered in text.', text: 'ignored', options: ['ignored'] });
    assert.deepEqual(JSON.parse(await run({ action: 'list' })), []);
    process.env.OPEN_HABITAT_CONVERSATION_ID = 'pi:other';
    assert.match(await run(args), /belong to the owner/);
    assert.equal(branch.length, 2);
  } finally {
    if (env === undefined) delete process.env.OPEN_HABITAT_CONVERSATION_ID;
    else process.env.OPEN_HABITAT_CONVERSATION_ID = env;
  }
});

test('question pages preserve legacy question keys while recording bounded optional facts', async () => {
  const key = Symbol.for('open-habitat:companion-launch-facts');
  const previous = globalThis[key];
  const savedID = process.env.OPEN_HABITAT_CONVERSATION_ID;
  delete globalThis[key];
  process.env.OPEN_HABITAT_CONVERSATION_ID = 'pi:fixture';
  try {
    const branch = [];
    let questions;
    load({
      on() {}, events: { on() {}, emit() {} },
      registerTool: tool => { if (tool.name === 'open_questions') questions = tool; },
      appendEntry: (customType, data) => branch.push({ type: 'custom', customType, data, id: `entry-${branch.length}`, timestamp: stamp }),
    });
    const ctx = { sessionManager: { getBranch: () => branch, getLeafId: () => branch.at(-1)?.id, getSessionId: () => 'fixture' } };
    const execute = args => questions.execute('call', args, undefined, undefined, ctx);
    const run = async args => (await execute(args)).content[0].text;
    const prepared = { question: 'What is inside?', answer: 'Two sample archives.' };
    const view = `v${'a'.repeat(26)}`;
    const args = { action: 'open', text: 'Delete the old backups?', details: 'The archives take **4 GB**.',
      options: ['Keep', { label: 'Delete', effect: 'Free up 4 GB.' }], recommended: 0, ready: [prepared], offers: [view] };
    for (const invalid of [{ details: '界'.repeat(1334) }, { recommended: 2 }, { ready: Array(4).fill(prepared) },
      { options: [{ label: 'Delete', effect: 'one\ntwo' }] }, { offers: [view, view] }, { offers: ['../other-file'] }]) {
      assert.doesNotMatch(await run({ ...args, ...invalid }), /^\{/);
    }
    assert.equal(branch.length, 0);
    const refused = await execute({ action: 'open', text: ' ' });
    assert.equal(refused.isError, true);
    assert.match(refused.content[0].text, /text.*\{"action":"open","text":/);
    assert.notEqual(questions.parameters.additionalProperties, false);
    const opened = JSON.parse(await run({ ...args, entry_key: 'model-invented', extra: 'ignored' }));
    assert.deepEqual(opened, { entry_key: 'entry-0', text: args.text, options: ['Keep', 'Delete'], effects: ['', 'Free up 4 GB.'],
      details: args.details, recommended: 0, ready: [prepared], offers: [view] });
    assert.deepEqual(JSON.parse(await run({ action: 'list' })), [opened]);
    assert.deepEqual(JSON.parse(await run({ action: 'open', text: 'A legacy question', options: ['Now'] })),
      { entry_key: 'entry-1', text: 'A legacy question', options: ['Now'] });
    const request = n => `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${n}`;
    const ask = (n, entry = opened.entry_key) => branch.push({ type: 'message', message: { role: 'user',
      content: `<question-clarification question="${entry}" request="${request(n)}">\n${args.text}\n</question-clarification>\n\nWhat is inside?` } });
    const clarify = (n, extra = {}) => run({ action: 'clarify', entry_key: opened.entry_key,
      clarification_id: request(n), reply: 'Two sample archives.', ...extra });
    ask(1);
    const stale = await execute({ action: 'clarify', entry_key: opened.entry_key, clarification_id: request(1), reply: 'Use the other option.' });
    assert.equal(stale.isError, true);
    assert.match(stale.content[0].text, /recommended.*null/);
    const exampleIn = text => JSON.parse(text.slice(text.indexOf('Example: ') + 'Example: '.length));
    // Agents copy the example, so it must not change what they did not mention.
    assert.equal(exampleIn(stale.content[0].text).recommended, 0);
    assert.equal(exampleIn(await clarify(1, { recommended: 2 })).recommended, 0);
    assert.equal(openOwnerQuestions(branch)[0].recommended, 0);
    assert.match(await clarify(2), /No unanswered clarification/);
    assert.match(await clarify(1, { entry_key: 'entry-1' }), /No unanswered clarification/);
    assert.match(await clarify(1, { recommended: 2 }), /existing option/);
    assert.match(await clarify(1, { recommended: 1, withdrawal: 'No longer needed.' }), /withdrawal/);
    assert.match(await clarify(1, { recommended: 1, extra: true }), /already visible.*Do not repeat/);
    assert.equal(openOwnerQuestions(branch)[0].recommended, 1);
    assert.match(await clarify(1), /No unanswered clarification/);
    ask(4);
    assert.match(await clarify(4, { recommended: null }), /question page/);
    assert.equal(branch.at(-1).data.recommended, null);
    assert.equal(openOwnerQuestions(branch)[0].recommended, undefined);
    ask(2);
    assert.equal(exampleIn(await clarify(2)).recommended, null);
    const reason = 'They are already backed up elsewhere.';
    assert.match(await clarify(2, { reply: undefined, withdrawal: reason }), /question page/);
    assert.equal(branch.at(-1).data.reply, reason);
    assert.equal(branch.at(-1).data.withdrawal, reason);
    assert.equal(openOwnerQuestions(branch).some(q => q.entry_key === opened.entry_key), false);
    ask(3);
    assert.match(await clarify(3, { recommended: 0 }), /conversation only.*Do not repeat/);
    assert.equal(branch.at(-1).data.recommended, undefined);
    const extra = JSON.parse(await run({ action: 'open', text: 'Close with open-only fields?' }));
    assert.match(await run({ action: 'close', entry_key: extra.entry_key, details: 'Answered.', recommended: 0,
      ready: [prepared], offers: [view], text: 'ignored', options: ['ignored'] }), /no longer open/);
    assert.equal(openOwnerQuestions(branch).some(q => q.entry_key === extra.entry_key), false);
  } finally {
    if (previous === undefined) delete globalThis[key]; else globalThis[key] = previous;
    if (savedID === undefined) delete process.env.OPEN_HABITAT_CONVERSATION_ID; else process.env.OPEN_HABITAT_CONVERSATION_ID = savedID;
  }
});

test('only an actual quoted reply clears its question without an explicit close', () => {
  const open = id => ({ type: 'custom', customType: type, id, timestamp: stamp, data: { schema_version: 1, action: 'open', text: 'Which day?' } });
  const user = content => ({ type: 'message', message: { role: 'user', content } });
  const branch = [open('day'), open('time'), user('Can you keep working?'), user('<reply-to entry="time">\nWhen?\n</reply-to>\n\n')];
  assert.deepEqual(openOwnerQuestions(branch).map(q => q.entry_key), ['day', 'time']);
  branch.push(user([{ type: 'text', text: '<reply-to entry="day">\nWhich day?\n</reply-to>\n\nTuesday.' }]));
  assert.deepEqual(openOwnerQuestions(branch).map(q => q.entry_key), ['time']);
});

test('an answer cut before any output leaves its question open', () => {
  const question = { type: 'custom', customType: type, id: 'day', timestamp: stamp, data: { schema_version: 1, action: 'open', text: 'Which day?', options: ['Tuesday', 'Wednesday'] } };
  const answer = { type: 'message', message: { role: 'user', content: '<reply-to entry="day">\nWhich day?\n</reply-to>\n\nTuesday.' } };
  const assistant = (stopReason, content) => ({ type: 'message', message: { role: 'assistant', stopReason, content } });
  const cut = assistant('aborted', []);
  assert.deepEqual(openOwnerQuestions([question, answer, cut]).map(q => q.entry_key), ['day']);
  assert.deepEqual(openOwnerQuestions([question, answer, assistant('aborted', [{ type: 'thinking', thinking: 'Started.' }])]), []);
  assert.deepEqual(openOwnerQuestions([question, answer, assistant('stop', []), cut]), []);
});

test('an open question with recommended null records no recommendation', async () => {
  const key = Symbol.for('open-habitat:companion-launch-facts');
  const previous = globalThis[key];
  delete globalThis[key];
  const branch = [];
  const tools = new Map();
  const env = process.env.OPEN_HABITAT_CONVERSATION_ID;
  process.env.OPEN_HABITAT_CONVERSATION_ID = 'pi:fixture';
  try {
    load({
      on() {}, events: { on() {}, emit() {} },
      registerTool: tool => tools.set(tool.name, tool),
      appendEntry: (customType, data) => branch.push({ type: 'custom', customType, data, id: `entry-${branch.length}`, timestamp: stamp }),
    });
    const ctx = { sessionManager: { getBranch: () => branch, getLeafId: () => branch.at(-1)?.id, getSessionId: () => 'fixture' } };
    const result = await tools.get('open_questions').execute('call', {
      action: 'open', text: 'Delete the old backups?', options: ['Keep', 'Delete'], recommended: null,
    }, undefined, undefined, ctx);
    assert.equal(result.isError, undefined);
    assert.equal(Object.hasOwn(JSON.parse(result.content[0].text), 'recommended'), false);
    assert.equal(Object.hasOwn(branch[0].data, 'recommended'), false);
  } finally {
    if (previous === undefined) delete globalThis[key]; else globalThis[key] = previous;
    if (env === undefined) delete process.env.OPEN_HABITAT_CONVERSATION_ID;
    else process.env.OPEN_HABITAT_CONVERSATION_ID = env;
  }
});
