import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { constants, closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
const base = process.argv[2];
assert(base.startsWith('/var/tmp/agent-scratch/'));
const stat = path => {
  try {
    const line = readFileSync(path, 'utf8');
    const last = line.lastIndexOf(')');
    const [state, parent, group, session, ...rest] = line.slice(last + 2).split(' ');
    return { pid: Number(line.split(' ', 1)[0]), state, parent: Number(parent), group: Number(group), session: Number(session), ticks: Number(rest[15]) };
  } catch (e) {
    if (['ENOENT', 'ESRCH'].includes(e.code)) return undefined;
    throw e;
  }
};
const living = pid => {
  const s = stat(`/proc/${pid}/stat`);
  return s && s.state !== 'Z' && s.state !== 'X';
};
const wait = async (check) => {
  for (let i=0;i<200;i++) {
    const v = check();
    if (v) return v;
    await delay(20);
  }
  assert.fail('test-owned child did not reach expected state');
};
function start(name, script) {
  const dir = `${base}/${name}`;
  mkdirSync(dir);
  const child = spawn('/bin/sh', ['-c', script], { cwd: dir, detached: true, stdio: 'ignore' });
  const reaped = once(child, 'exit');
  const fd = openSync(`/proc/${child.pid}`, constants.O_DIRECTORY | constants.O_NOFOLLOW);
  const initial = stat(`/proc/self/fd/${fd}/stat`);
  assert(initial && initial.parent === process.pid && initial.ticks > 0);
  return { child, fd, initial, dir, reaped };
}
function proofAndStop(job) {
  const root = `/proc/self/fd/${job.fd}`;
  const s = stat(`${root}/stat`);
  if (!s) return false;
  const uids = readFileSync(`${root}/status`, 'utf8').match(/^Uid:\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/m)?.slice(1);
  assert(uids?.every(uid => Number(uid) === process.getuid()));
  assert(s.pid === job.initial.pid && s.ticks === job.initial.ticks && s.parent === process.pid && s.group === s.pid && s.session === s.pid);
  // The actual spawner does both steps synchronously. A subprocess must not
  // issue this numeric group signal, since the spawner could die meanwhile.
  process.kill(-s.pid, 'SIGTERM');
  return true;
}
const frozen = start('zombie', '/bin/sleep 3 & echo "$!" > child; exit 0');
assert.equal(spawnSync('/bin/sh', ['-c', `for n in 1 2 3 4 5 6 7 8 9 10; do state=$(awk '{ print $3 }' /proc/$1/stat); [ "$state" = Z ] && exit 0; /bin/sleep .02; done; exit 1`, 'sh', String(frozen.child.pid)]).status, 0);
assert.equal(stat(`/proc/self/fd/${frozen.fd}/stat`)?.state,'Z');
const frozenChild = Number(readFileSync(`${frozen.dir}/child`, 'utf8'));
assert(living(frozenChild));
assert(proofAndStop(frozen));
await frozen.reaped;
await wait(() => !living(frozenChild));
closeSync(frozen.fd);
console.log('zombie leader remains pinned across spawnSync; parent-context group TERM stopped its child');

const tree = start('tree', '(/bin/sleep 3 & echo "$!" > grandchild; wait) & echo "$!" > child; wait');
const ids = await wait(() => {
  try {
    const ids = ['child','grandchild'].map(kind => Number(readFileSync(`${tree.dir}/${kind}`, 'utf8')));
    return ids.every(pid => pid > 1 && stat(`/proc/${pid}/stat`)?.group === tree.child.pid) && ids;
  } catch { return undefined; }
});
assert(proofAndStop(tree));
await tree.reaped;
await wait(() => ids.every(pid => !living(pid)));
closeSync(tree.fd);
console.log('group TERM stopped the shell, child and grandchild');

const tolerant = start('ignore', '(trap "" TERM; echo ready > ready; exec /bin/sleep 3) & echo "$!" > child; wait');
const ignored = await wait(() => {
  try { return readFileSync(`${tolerant.dir}/ready`, 'utf8') && Number(readFileSync(`${tolerant.dir}/child`, 'utf8')); } catch { return 0; }
});
assert(proofAndStop(tolerant));
await tolerant.reaped;
assert(living(ignored));
await wait(() => !living(ignored));
closeSync(tolerant.fd);
console.log('an ignoring member survived one group TERM and exited naturally');

const reaped = start('reaped', '/bin/sleep 2 & echo "$!" > child; exit 0');
await reaped.reaped;
const survivor = Number(readFileSync(`${reaped.dir}/child`, 'utf8'));
assert(living(survivor));
assert.equal(proofAndStop(reaped), false);
assert(living(survivor));
await wait(() => !living(survivor));
closeSync(reaped.fd);
console.log('a reaped leader made the surviving group read-only');
