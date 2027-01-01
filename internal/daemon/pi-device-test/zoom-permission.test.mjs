import { test } from 'node:test';
import assert from 'node:assert/strict';
import companion, { permissionPrefix, permissionReasons } from '../process-extension.mjs';
import install from '../microsoft-permission.mjs';

test('Zoom deletion needs an affirmative answer to the existing permission question', async () => {
  companion({ on() {}, appendEntry() {}, registerTool() {}, registerCommand() {}, events: { on() {}, emit() {} } });
  let hook;
  install({ on: (_name, fn) => { hook = fn; } });
  const event = { toolName: 'mcp__open_habitat_zoom__delete_meeting', input: { meeting_id: '98765432101' } };
  const asked = [];
  const ctx = (allow) => ({ hasUI: true, ui: { confirm: async (title) => {
    asked.push(JSON.parse(title.slice(permissionPrefix.length)));
    return allow;
  } } });
  assert.deepEqual(await hook(event, { hasUI: false }), { block: true, reason: permissionReasons.noBrowser });
  assert.deepEqual(await hook(event, ctx(false)), { block: true, reason: permissionReasons.denied });
  assert.equal(await hook(event, ctx(true)), undefined);
  assert.equal(asked.length, 2);
  assert.deepEqual(asked[0].call, { area: 'open_habitat_zoom', tool: 'delete-meeting', arguments: '{"meeting_id":"98765432101"}' });
  assert.match(asked[0].action, /98765432101/);
  assert.equal(await hook({ ...event, toolName: 'mcp__open_habitat_zoom__show_meeting' }, ctx(false)), undefined);
  assert.equal(asked.length, 2);
});
