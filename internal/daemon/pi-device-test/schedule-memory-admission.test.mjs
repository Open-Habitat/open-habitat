import test from 'node:test';
import assert from 'node:assert/strict';
import { earlierScheduleMemory, scheduleRequestFits, terminalScheduleRequestOverflow } from '../schedule-memory-admission.mjs';
import { measuredScheduleRun } from '../process-extension.mjs';

const admission = (run, attempt = 1) => ({ schema_version: 1, schedule_id: 'sch_0000000000000001', admission_id: `occ-${run}`, run, attempt });
const user = (id, a) => ({ id, type: 'message', message: { role: 'user', content: 'seed', oh_schedule_admission: a } });
const assistant = (id, input, stopReason = 'stop') => ({ id, type: 'message', message: { role: 'assistant', stopReason,
  usage: { input, output: 4, cacheRead: 10, cacheWrite: 5 } } });
const settle = (id, start, a) => ({ id, type: 'custom', customType: 'oh-schedule-settled', data: { ...a, start_entry: start, aborted: false } });

test('cleanup only covers prior native attempt spans on the selected branch', () => {
  const a = admission(1), b = admission(2), upcoming = admission(3);
  const branch = [user('leaf'), user('one', a), assistant('a1', 70), settle('end1', 'one', a),
    user('two', b), user('later-person'), settle('end2', 'two', b), user('current', upcoming), settle('end3', 'current', upcoming)];
  assert.deepEqual(earlierScheduleMemory(branch, upcoming), [{ start: 'one', end: 'end1' }]);
  assert.deepEqual(earlierScheduleMemory(branch.slice(0, 3), upcoming), []);
});

test('provider input measures loadout and growth, without guessing across a native cut', () => {
  const start = user('one', admission(1));
  const branch = [user('leaf'), start, assistant('a1', 70), assistant('a2', 75)];
  const preparation = { result: { leaf: 'leaf', history: 30 }, promptTokens: 1 };
  assert.deepEqual(measuredScheduleRun(branch, start, preparation), { growth: 9, loadout: 54 });
  assert.deepEqual(measuredScheduleRun(branch, start), { growth: 9 });
  branch.splice(2, 0, { id: 'native-cut', type: 'compaction' });
  assert.deepEqual(measuredScheduleRun(branch, start, preparation), { growth: 9 });
  assert.deepEqual(measuredScheduleRun([branch[0], start, assistant('error', 5, 'error')], start), null);
});

test('classify a terminal overflow only on the matching attempt, before or after a tool call', () => {
  const a = admission(2), start = user('native-start', a), refused = assistant('overflow', 0, 'error');
  const overflow = m => m === refused.message;
  assert.equal(terminalScheduleRequestOverflow([start, refused], a, overflow), true);
  assert.equal(terminalScheduleRequestOverflow([start, assistant('call', 80, 'toolUse'), refused], a, overflow), true);
  assert.equal(terminalScheduleRequestOverflow([refused, start], a, overflow), false);
  assert.equal(terminalScheduleRequestOverflow([start, refused, assistant('answer', 80)], a, overflow), false);
  assert.equal(terminalScheduleRequestOverflow([start, refused], admission(2, 2), overflow), false);
});

test('fit includes the actual loadout and complete live result plus headroom', () => {
  const tokenCount = m => m.tokens;
  const loadout = { role: 'system', tokens: 2000 }, batch = { role: 'toolResult', tokens: 6999 };
  assert.equal(scheduleRequestFits([loadout, batch], 10_000, tokenCount), true);
  assert.equal(scheduleRequestFits([loadout, batch, { role: 'assistant', tokens: 1 }], 10_000, tokenCount), false);
  assert.equal(scheduleRequestFits([loadout, { ...batch, tokens: 8000 }], 10_000, tokenCount), false);
});
