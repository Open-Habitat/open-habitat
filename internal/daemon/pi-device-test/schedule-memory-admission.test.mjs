import test from 'node:test';
import assert from 'node:assert/strict';
import { earlierScheduleMemory, firstScheduleRequestOverflow } from '../schedule-memory-admission.mjs';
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

test('the provider overflow exception is for the first physical request of this attempt only', () => {
  const a = admission(2), start = user('native-start', a), first = assistant('overflow', 0, 'error');
  const overflow = m => m === first.message;
  assert.equal(firstScheduleRequestOverflow([assistant('old', 0, 'error'), start, first], a, overflow), true);
  assert.equal(firstScheduleRequestOverflow([start, assistant('answer', 80), first], a, overflow), false);
  assert.equal(firstScheduleRequestOverflow([start, first], admission(2, 2), overflow), false);
});
