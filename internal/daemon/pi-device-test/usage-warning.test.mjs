import { test } from 'node:test';
import assert from 'node:assert/strict';
import companion, { recordUsageWarning, silentTurns } from '../process-extension.mjs';

function fixture(now) {
  const branch = [], hooks = new Map();
  const pi = {
    on: (name, handler) => hooks.set(name, handler),
    events: { on() {} },
    appendEntry: (customType, data) => branch.push({ type: 'custom', customType, data, timestamp: new Date(now).toISOString() }),
  };
  const ctx = { model: { provider: 'anthropic' }, sessionManager: { _persist() {}, getBranch: () => branch, getSessionId: () => 's1' } };
  return { branch, hooks, pi, ctx };
}

test('dedupe distinguishes provider windows and re-arms without a reset timestamp', () => {
  const now = Date.parse('2030-01-01T10:00:00Z');
  const { branch, pi, ctx } = fixture(now);
  const warn = (window, at, reset) => recordUsageWarning(pi, ctx, 'claude-bridge', window, 84, reset, at);
  const reset = now / 1000 + 300;
  warn('five_hour', now, reset);
  warn('five_hour', now + 60000, reset);
  warn('seven_day', now, undefined);
  warn('seven_day', now + 60000, undefined);
  assert.deepEqual(branch.map(e => e.data.window), ['five_hour', 'seven_day']);
  warn('five_hour', now + 301000, reset + 3600);
  warn('seven_day', now + 3600001, undefined);
  assert.deepEqual(branch.map(e => e.data.window), ['five_hour', 'seven_day', 'five_hour', 'seven_day']);
});

test('usage bookkeeping on a no-reply turn neither breaks silence nor spends the next visible warning', () => {
  const now = Date.parse('2030-01-01T10:00:00Z');
  const { branch, pi, ctx } = fixture(now);
  const reset = now / 1000 + 300;
  branch.push({ type: 'message', id: 'input', message: { role: 'user' } });
  recordUsageWarning(pi, ctx, 'claude-bridge', 'five_hour', 84, reset, now);
  Object.assign(branch[1], { id: 'warning', parentId: 'input' });
  branch.push(
    { type: 'usage', id: 'warm', parentId: 'warning', kind: 'cache_warm' },
    { type: 'message', id: 'assistant', parentId: 'warm', message: { role: 'assistant', stopReason: 'toolUse', content: [{ type: 'toolCall', id: 'call', name: 'no_reply', arguments: {} }] } },
    { type: 'message', id: 'result', parentId: 'assistant', message: { role: 'toolResult', toolName: 'no_reply', toolCallId: 'call', isError: false } },
    { type: 'custom', id: 'mark', parentId: 'result', customType: 'oh-no-reply', data: { schema_version: 1, input: 'input', assistant: 'assistant', result: 'result', call: 'call' } },
  );
  assert.equal(silentTurns(branch).length, 1);
  recordUsageWarning(pi, ctx, 'claude-bridge', 'five_hour', 84, reset, now);
  recordUsageWarning(pi, ctx, 'claude-bridge', 'five_hour', 84, reset, now);
  assert.equal(branch.filter(e => e.customType === 'oh-provider-usage-warning').length, 2);
});

test('Anthropic requires an explicit warning; the warned window supplies its own utilization and reset', () => {
  const now = Date.now();
  const { branch, hooks, pi, ctx } = fixture(now);
  companion(pi);
  const headers = {
    'anthropic-ratelimit-unified-status': 'allowed',
    'anthropic-ratelimit-unified-representative-claim': 'seven_day',
    'anthropic-ratelimit-unified-5h-utilization': '0.91',
    'anthropic-ratelimit-unified-7d-utilization': '0.98',
    'anthropic-ratelimit-unified-5h-reset': String(Math.floor(now / 1000) + 60),
    'anthropic-ratelimit-unified-reset': String(Math.floor(now / 1000) + 600),
  };
  const emit = status => hooks.get('after_provider_response')({ status, headers }, ctx);
  emit(200);
  assert.equal(branch.length, 0);
  headers['anthropic-ratelimit-unified-5h-status'] = 'allowed_warning';
  emit(429);
  assert.equal(branch.length, 0);
  emit(200);
  emit(200);
  assert.deepEqual(branch.map(e => e.data), [{ provider: 'anthropic', window: 'five_hour', percent: 91, resetsAt: Number(headers['anthropic-ratelimit-unified-5h-reset']) }]);
});
