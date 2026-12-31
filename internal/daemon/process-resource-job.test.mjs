import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { bindResourceJob } from './process-extension.mjs';

function launch(script) {
  const child = spawn('/bin/sh', ['-c', script], { detached: true, stdio: ['ignore', 'pipe', 'ignore'] });
  const exit = once(child, 'exit');
  const line = readFileSync(`/proc/${child.pid}/stat`, 'utf8');
  const ticks = Number(line.slice(line.lastIndexOf(')') + 2).split(' ')[19]);
  let signals = 0;
  const stop = bindResourceJob(child, ticks, () => { ++signals; process.kill(-child.pid, 'SIGTERM'); });
  assert.ok(stop?.available());
  return { child, ticks, stop, exit, signals: () => signals };
}

const noNotice = () => assert.fail('an unissued request must not be announced');

// Kernel checks use finite, test-owned children. No cleanup signals to PIDs
// looked up through proc, and no other account or production Pi is involved.
await test('a reused number cannot bind to an older launch', async () => {
  const job = launch('exec /bin/sleep .1');
  assert.equal(bindResourceJob(job.child, job.ticks - 1, () => assert.fail('wrong launch signalled')), undefined);
  await job.exit;
  assert.equal(job.stop.available(), false);
  assert.deepEqual(job.stop.stop(noNotice)(), { result: 'already_ended' });
  assert.equal(job.signals(), 0);
});

await test('a stale confirmation cannot signal a group whose leader was reaped', async () => {
  const job = launch('/bin/sleep .5 & echo "$!"; exit 0');
  const [pid] = await once(job.child.stdout, 'data');
  await job.exit;
  assert.equal(job.stop.available(), false);
  assert.deepEqual(job.stop.stop(noNotice)(), { result: 'refused' });
  assert.equal(job.signals(), 0);
  // The member lives. It may still be the forked shell, about to become sleep.
  assert.match(readFileSync(`/proc/${Number(pid)}/stat`, 'utf8'), /\((sleep|sh)\) [SRD]/);
});

await test('an ignoring member is named after the leader exits; no repeat reaches another job', async () => {
  // The other job is longer-lived than the Stop observation window and exits
  // naturally if the test fails. The ignoring shell execs, retaining SIG_IGN.
  const other = launch('exec /bin/sleep 13');
  const job = launch(`trap 'exit 0' TERM
(trap '' TERM; echo ready; exec /bin/sleep 12) &
wait`);
  await once(job.child.stdout, 'data');
  const seen = [];
  const receipt = job.stop.stop(result => seen.push(result));
  const duplicate = job.stop.stop(() => assert.fail('duplicate notice'));
  assert.deepEqual(receipt(), { result: 'pending' });
  await job.exit;
  assert.notEqual(receipt().result, 'stopped'); // Leader exit isn't success.
  const deadline = performance.now() + 12000;
  while (receipt().result === 'pending' && performance.now() < deadline) await delay(50);
  assert.deepEqual(receipt(), { result: 'remaining', programs: ['sleep'] });
  assert.deepEqual(duplicate(), receipt());
  assert.deepEqual(seen, [receipt()]);
  assert.equal(job.signals(), 1);
  assert.equal(other.child.exitCode, null);
  assert.equal(other.child.signalCode, null);
  assert.equal(other.signals(), 0);
  // Stop the other finite fixture through its own binding so the runner can
  // finish without waiting for its natural timeout.
  const otherReceipt = other.stop.stop(() => {});
  await other.exit;
  while (otherReceipt().result === 'pending' && performance.now() < deadline) await delay(50);
  assert.deepEqual(otherReceipt(), { result: 'stopped' });
});
