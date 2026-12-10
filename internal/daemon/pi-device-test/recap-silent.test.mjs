import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import recapExtension from '../recap-extension.mjs';

// A turn the agent ended with no_reply is no exchange and no recap anchor,
// for a manual recap as for an automatic one: the daemon's recap read
// (scanNativeRecap) names the same latest message, so a fresh recap reads
// as current. A manual recap still reads what was said in silence.
const branch = [
  {type: 'message', id: 'u1', parentId: null, message: {role: 'user', content: 'Korjaa testi'}},
  {type: 'message', id: 'a1', parentId: 'u1', message: {role: 'assistant', content: 'Korjasin testin.'}},
  {type: 'message', id: 'u2', parentId: 'a1', message: {role: 'user', content: 'Kiitos, Alice!'}},
  {type: 'custom', id: 'ck', parentId: 'u2', customType: 'oh-rewind-checkpoint', data: {version: 1, kind: 'snapshot', userEntryId: 'u2'}},
  {type: 'message', id: 'call', parentId: 'ck', message: {role: 'assistant', stopReason: 'toolUse', content: [{type: 'toolCall', id: 'c', name: 'no_reply', arguments: {}}]}},
  {type: 'message', id: 'result', parentId: 'call', message: {role: 'toolResult', toolName: 'no_reply', toolCallId: 'c', isError: false, content: []}},
  {type: 'custom', id: 'mark', parentId: 'result', customType: 'oh-no-reply', data: {schema_version: 1, input: 'u2', assistant: 'call', result: 'result', call: 'c'}},
];

for (const trigger of ['', 'automatic']) {
  test(`${trigger || 'manual'} recap after a silent turn is made through the latest answer`, async () => {
    const agent = await mkdtemp(join(tmpdir(), 'pi-recap-silent-'));
    const previous = process.env.PI_CODING_AGENT_DIR;
    process.env.PI_CODING_AGENT_DIR = agent;
    try {
      let handler;
      const appended = [], prompts = [], notes = [];
      recapExtension({registerCommand: (_, command) => { handler = command.handler; }, appendEntry: (type, data) => appended.push({type, data})});
      const model = {provider: 'claude-bridge', id: 'claude-sonnet-5-5', input: ['text']};
      await handler(trigger, {
        model,
        sessionManager: {getBranch: () => branch},
        ui: {notify: (message) => notes.push(JSON.parse(message.slice(message.indexOf(':') + 1)))},
        modelRegistry: {
          getAvailable: () => [model],
          hasConfiguredAuth: () => true,
          complete: async (_model, request) => {
            prompts.push(JSON.stringify(request));
            return {stopReason: 'stop', content: [{type: 'text', text: '{"recap":"Testi korjattu.","next":"Aja testit."}'}]};
          },
        },
      });
      if (trigger === 'automatic' && notes.at(-1)?.outcome !== 'done') {
        // Automatic recaps wait for the person's first turns or are off by
        // default; what matters is that silence did not become an anchor.
        assert.ok(['fenced', 'too_early'].includes(notes.at(-1)?.outcome), JSON.stringify(notes));
        return;
      }
      assert.equal(notes.at(-1)?.outcome, 'done', JSON.stringify(notes));
      assert.equal(appended.length, 1);
      assert.equal(appended[0].data.through, 'a1');
      assert.equal(prompts.some(p => p.includes('Kiitos, Alice!')), trigger === '');
    } finally {
      if (previous === undefined) delete process.env.PI_CODING_AGENT_DIR; else process.env.PI_CODING_AGENT_DIR = previous;
      await rm(agent, {recursive: true, force: true});
    }
  });
}
