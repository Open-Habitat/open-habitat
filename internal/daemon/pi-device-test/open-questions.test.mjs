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
    const opened = JSON.parse(await run(args));
    assert.equal(opened.entry_key, 'entry-0');
    assert.deepEqual(JSON.parse(await run(args)), opened);
    assert.equal(branch.length, 1);
    assert.deepEqual(JSON.parse(await run({ action: 'list' })), [opened]);
    await run({ action: 'close', entry_key: opened.entry_key });
    assert.deepEqual(JSON.parse(await run({ action: 'list' })), []);
    process.env.OPEN_HABITAT_CONVERSATION_ID = 'pi:other';
    assert.match(await run(args), /belong to the owner/);
    assert.equal(branch.length, 2);
  } finally {
    if (env === undefined) delete process.env.OPEN_HABITAT_CONVERSATION_ID;
    else process.env.OPEN_HABITAT_CONVERSATION_ID = env;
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
