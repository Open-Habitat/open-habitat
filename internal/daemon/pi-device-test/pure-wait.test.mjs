import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, mkdir, writeFile, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, constants as fsConstants, existsSync, openSync, readFileSync } from 'node:fs';
import companion, { liveWaitRuns, uncoveredRuns } from '../process-extension.mjs';

const ownID = '01m531x6y92ggdqcmb1exzmn10';
const own2ID = '01m531x6y92ggdqcmb1exzmn11';
const otherID = '01m531x6y92ggdqcmb1exzmn12';
const sessionID = '11111111-1111-4111-8111-111111111111';
const runs = [
  { run_id: ownID, kind: 'spinoff', status: 'running', title: 'one', created_at: '2026-10-27T10:00:10Z', source_repo: '/w', created_by_session: { harness: 'pi', session_id: sessionID } },
  { run_id: own2ID, kind: 'spinoff', status: 'running', title: 'two', created_at: '2026-10-27T10:00:11Z', source_repo: '/w', created_by_session: { harness: 'pi', session_id: sessionID } },
  { run_id: otherID, kind: 'spinoff', status: 'running', title: 'other', created_at: '2026-10-27T10:00:12Z', source_repo: '/w', created_by_session: { harness: 'pi', session_id: '22222222-2222-4222-8222-222222222222' } },
];

async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'oh-pure-wait-'));
  const bin = join(dir, 'taskfleet');
  const source = join(dir, 'taskfleet.c');
  await writeFile(source, '#include <unistd.h>\nint main(void){ sleep(60); return 0; }\n');
  execFileSync('cc', [source, '-o', bin]);
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}` };
  return { dir, bin, env };
}
async function startWait(env, dir, command) {
  const child = spawn('/bin/bash', ['-c', command], { cwd: dir, env, detached: true, stdio: 'ignore' });
  const record = (pid = child.pid) => ({ id: 'proc_aaaa', name: 'wait', command, startTime: Date.now(), status: 'running', pid, cwd: dir });
  // Wait for the process fixture to reach the wait, not merely the shell.
  for (let n = 0; n < 100; n++) {
    if ((await liveWaitRuns(child.pid))?.length) return { child, record };
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  await stop(child);
  assert.fail('native wait did not start');
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  process.kill(-child.pid, 'SIGKILL');
  await once(child, 'exit');
}

function request(path, q) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(path);
    socket.setTimeout(10000, () => socket.destroy(new Error('timeout')));
    let input = '';
    socket.on('connect', () => socket.write(JSON.stringify(q) + '\n'));
    socket.on('error', reject);
    socket.on('data', b => { input += b; const n = input.indexOf('\n'); if (n >= 0) { resolve(JSON.parse(input.slice(0, n))); socket.destroy(); } });
  });
}

test('a live wait tree stops without agreement, and live argv still covers its runs', async () => {
  const { dir, env } = await fixture();
  const home = join(dir, 'home'); await mkdir(home);
  const router = join(dir, 'router');
  const list = { schema_version: 1, data: { runs } };
  await writeFile(router, `#!/bin/sh\nif [ "$2" = show ] && [ "$3" = helper ]; then\n  printf '%s\\n' '${JSON.stringify({ schema_version: 1, data: runs[0] })}'\nelse\n  printf '%s\\n' '${JSON.stringify(list)}'\nfi\n`);
  await chmod(router, 0o700);
  const path = join(dir, 'p.sock');
  const previous = Object.fromEntries(['OH_PROCESS_SOCKET', 'OH_TASKFLEET_ROUTER', 'HOME', 'PATH'].map(k => [k, process.env[k]]));
  process.env.OH_PROCESS_SOCKET = path;
  process.env.OH_TASKFLEET_ROUTER = router;
  process.env.HOME = home;
  process.env.PATH = env.PATH;
  const hooks = new Map(), bus = new Map();
  const api = { on: (k, f) => hooks.set(k, f), appendEntry() {}, events: {
    on(k, f) { bus.set(k, [...(bus.get(k) ?? []), f]); },
    emit(k, q) { for (const f of bus.get(k) ?? []) f(q); },
  } };
  companion(api);
  let records = [], kills = [];
  api.events.on('processes:request:list', q => q.reply(records));
  api.events.on('processes:command:kill', q => {
    kills.push(q);
    const found = records.find(p => p.id === q.id);
    if (found) found.status = 'killed';
    q.reply({ ok: true });
  });
  try {
    await hooks.get('session_start')({}, { cwd: dir, sessionManager: { _persist() {}, getBranch: () => [], getSessionId: () => sessionID } });
    const wait = `taskfleet run wait ${ownID} --ignore-context-notices --output json`;
    const script = join(dir, 'wait.sh');
    await writeFile(script, `#!/bin/sh\n${wait}\nprintf done\\n`);
    await chmod(script, 0o700);
    const capture = join(dir, 'capture.sh');
    await writeFile(capture, `#!/bin/sh\nresult=$(${wait})\nprintf '%s\\n' "$result" | tr -d ' ' \n`);
    await chmod(capture, 0o700);
    for (const [command, observed, automatic] of [
      [wait, ownID, true],
      ['taskfleet run wait helper --ignore-context-notices', ownID, true],
      [`while true; do ${wait}; sleep 1; done`, ownID, true],
      [script, ownID, true],
      [capture, ownID, false],
      [`${wait} && printf done`, ownID, true],
      [`taskfleet run wait ${otherID} --ignore-context-notices`, otherID, true],
    ]) {
      const started = await startWait(env, dir, command);
      try {
        records = [started.record()];
        kills = [];
        let entry;
        for (let n = 0; n < 200; n++) {
          entry = (await request(path, { op: 'list', for_archive: true })).data.records[0];
          if (entry.auto_wait === automatic && entry.run_ids.length === 1) break;
          await new Promise(resolve => setTimeout(resolve, 10));
        }
        assert.equal(entry.auto_wait, automatic, command);
        assert.deepEqual(entry.run_ids, [observed], command);
        const uncovered = await uncoveredRuns({ sessionId: sessionID, cwd: dir, waits: records, read: async () => ({ runs }) });
        assert.deepEqual(uncovered.map(r => r.run_id), observed === ownID ? [own2ID] : [ownID, own2ID], command);
        const denied = await request(path, { op: 'archive_stop', processes: [] });
        if (automatic) {
          assert.equal(denied.data.result, 'stopped', command);
          assert.equal(denied.data.stopped[0].auto_wait, true);
          assert.deepEqual(kills.map(k => k.signal), ['SIGKILL']);
        } else {
          assert.equal(denied.data.result, 'refused');
          assert.deepEqual(kills, []);
          const agreed = await request(path, { op: 'archive_stop', processes: [{ id: 'proc_aaaa', token: `pt_${records[0].startTime}` }] });
          assert.equal(agreed.data.result, 'stopped');
          assert.equal(agreed.data.stopped[0].auto_wait, false);
          assert.deepEqual(kills.map(k => k.signal), ['SIGTERM']);
        }
        await request(path, { op: 'archive_release' });
      } finally { await stop(started.child); }
    }

    const started = await startWait(env, dir, wait);
    try {
      records = [started.record()];
      kills = [];
      const config = join(home, '.config', 'open-habitat');
      await mkdir(config, { recursive: true });
      const owners = join(config, 'run-owners.json');
      await writeFile(router, '#!/bin/sh\nexit 1\n');
      for (const ownerRecord of [
        JSON.stringify({ schema_version: 1, runs: { [ownID]: { conversation: 'pi:22222222-2222-4222-8222-222222222222' } } }),
        '{ unreadable',
        null,
      ]) {
        if (ownerRecord === null) await rm(owners);
        else await writeFile(owners, ownerRecord);
        records = [started.record()];
        assert.equal((await request(path, { op: 'list', for_archive: true })).data.records[0].auto_wait, true);
        assert.equal((await request(path, { op: 'archive_stop', processes: [] })).data.result, 'stopped');
        await request(path, { op: 'archive_release' });
      }
      assert.deepEqual(kills.map(k => k.signal), ['SIGKILL', 'SIGKILL', 'SIGKILL']);
    } finally { await stop(started.child); }

    // A PATH shim can hide the wait argv entirely. The launched command
    // still proves a plain wait for stopping, not which run is being watched.
    const shimDir = join(dir, 'shim');
    await mkdir(shimDir);
    const shim = join(shimDir, 'taskfleet');
    await writeFile(shim, '#!/bin/sh\nprintf "ready\\n"\nread -r unused\n', { mode: 0o700 });
    const child = spawn('taskfleet', wait.split(' ').slice(1), {
      cwd: dir, env: { ...env, PATH: `${shimDir}:${env.PATH}` }, detached: true,
    });
    try {
      await once(child.stdout, 'data');
      assert.deepEqual(await liveWaitRuns(child.pid), []);
      for (const pid of [child.pid, undefined]) {
        records = [{ id: 'proc_aaaa', command: wait, pid, cwd: dir, status: 'running', startTime: Date.now() }];
        kills = [];
        const [entry] = (await request(path, { op: 'list', for_archive: true })).data.records;
        assert.equal(entry.auto_wait, true);
        assert.deepEqual(entry.run_ids, []);
        assert.equal(entry.run_ids_known, pid !== undefined);
        const stopped = await request(path, { op: 'archive_stop', processes: [] });
        assert.equal(stopped.data.result, 'stopped');
        assert.equal(stopped.data.stopped[0].auto_wait, true);
        assert.deepEqual(kills.map(k => k.signal), ['SIGKILL']);
        await request(path, { op: 'archive_release' });
      }
    } finally { await stop(child); }
  } finally {
    hooks.get('session_shutdown')?.();
    for (const [k, v] of Object.entries(previous)) v === undefined ? delete process.env[k] : process.env[k] = v;
    await rm(dir, { recursive: true, force: true });
  }
});

test('a real process tree decides which wrappers stop without agreement', async () => {
  const { dir, env } = await fixture();
  const releaseBin = join(dir, 'release-bin');
  await mkdir(releaseBin);
  const releaseC = join(dir, 'release.c');
  await writeFile(releaseC, '#include <stdlib.h>\n#include <sys/stat.h>\n#include <unistd.h>\nint main(void) { const char *p = getenv("OH_WAIT_RELEASE"); for (int i = 0; i < 1200; i++) { struct stat st; if (p && stat(p, &st) == 0) return 0; usleep(50000); } sleep(60); return 0; }\n');
  execFileSync('cc', [releaseC, '-o', join(releaseBin, 'taskfleet')]);
  const releaseEnv = { ...env, PATH: `${releaseBin}:${env.PATH}`, OH_WAIT_RELEASE: join(dir, 'release') };
  const home = join(dir, 'home');
  await mkdir(home);
  const path = join(dir, 'p.sock');
  const previous = Object.fromEntries(['OH_PROCESS_SOCKET', 'OH_TASKFLEET_ROUTER', 'HOME', 'PATH'].map(k => [k, process.env[k]]));
  process.env.OH_PROCESS_SOCKET = path;
  process.env.HOME = home;
  process.env.PATH = env.PATH;
  const hooks = new Map(), bus = new Map();
  const api = {
    on: (k, f) => hooks.set(k, f),
    appendEntry() {},
    events: {
      on(k, f) { bus.set(k, [...(bus.get(k) ?? []), f]); },
      emit(k, q) { for (const f of bus.get(k) ?? []) f(q); },
    },
  };
  companion(api);
  let records = [], kills = [];
  const groupAlive = pid => {
    try { process.kill(-pid, 0); return true; } catch (e) { return e?.code === 'EPERM'; }
  };
  const groupGone = async pid => {
    for (let n = 0; n < 200; n++) {
      if (!groupAlive(pid)) return true;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return !groupAlive(pid);
  };
  api.events.on('processes:request:list', q => q.reply(records));
  api.events.on('processes:command:kill', q => {
    kills.push(q);
    const rec = records.find(p => p.id === q.id);
    if (!rec) { q.reply({ ok: false, reason: 'not_found' }); return; }
    if (groupAlive(rec.pid)) {
      try { process.kill(-rec.pid, q.signal); } catch { /* raced with exit */ }
    }
    const deadline = Date.now() + (q.timeoutMs ?? 3000);
    const check = () => {
      if (!groupAlive(rec.pid)) {
        rec.status = 'killed';
        q.reply({ ok: true });
      } else if (Date.now() >= deadline) {
        q.reply({ ok: false, reason: 'timeout' });
      } else setTimeout(check, 20);
    };
    check();
  });
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const treeHas = (pid, needle) => {
    const queue = [pid], seen = new Set();
    while (queue.length) {
      const current = queue.shift();
      if (seen.has(current)) continue;
      seen.add(current);
      try {
        if (readFileSync(`/proc/${current}/cmdline`, 'utf8').includes(needle)) return true;
        const children = readFileSync(`/proc/${current}/task/${current}/children`, 'utf8').trim().split(/\s+/).filter(Boolean);
        for (const child of children) queue.push(Number(child));
      } catch { /* exited */ }
    }
    return false;
  };
  const settleList = async (record, wanted, message) => {
    let entry;
    for (let n = 0; n < 200; n++) {
      const listed = await request(path, { op: 'list', for_archive: true });
      entry = listed.data.records.find(r => r.id === record.id);
      if (entry && entry.auto_wait === wanted) return entry;
      await sleep(10);
    }
    assert.fail(`${message}: ${JSON.stringify(entry)}`);
  };
  const writeScript = async (name, body) => {
    const file = join(dir, name);
    await writeFile(file, `#!/bin/sh\n${body}\n`);
    await chmod(file, 0o700);
    return file;
  };
  await writeScript('wait-then-build.sh', `taskfleet run wait ${ownID} --ignore-context-notices --output json\necho done > "${join(dir, 'after-wait-marker')}"\nsleep 60\n`);
  await writeScript('wait-and-build.sh', `taskfleet run wait ${ownID} --ignore-context-notices --output json &\npython3 -c 'import time,pathlib; pathlib.Path("${join(dir, 'build-ready')}").write_text("ready"); time.sleep(60)'\n`);
  await writeScript('wait-then-work.sh', `taskfleet run wait ${ownID} --ignore-context-notices --output json\npython3 -c 'import time; time.sleep(60)'\n`);
  await writeScript('wait-then-change.sh', `taskfleet run wait ${ownID} --ignore-context-notices --output json\necho built > "${join(dir, 'race-marker')}"\npython3 -c 'import time; time.sleep(60)'\n`);
  const stopGroup = async child => {
    if (child?.exitCode !== null && child?.signalCode !== null) return;
    if (child && groupAlive(child.pid)) { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } }
    if (child) await Promise.race([once(child, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]);
  };
  const start = async (command, commandEnv = env) => {
    const child = spawn('/bin/bash', ['-c', command], { cwd: dir, env: commandEnv, detached: true, stdio: 'ignore' });
    for (let n = 0; n < 200; n++) {
      const observed = await liveWaitRuns(child.pid);
      if (observed?.length) break;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    const record = {
      id: 'proc_aaaa', name: 'wait', command, startTime: Date.now(), status: 'running',
      pid: child.pid, cwd: dir, wakes: true,
    };
    records = [record];
    kills = [];
    return { child, record };
  };
  try {
    await hooks.get('session_start')({}, { cwd: dir, sessionManager: { _persist() {}, getBranch: () => [], getSessionId: () => sessionID } });

    const automatic = [
      ['plain wait', `taskfleet run wait ${ownID} --ignore-context-notices --output json`],
      ['behind sleep', `sleep 0.05; exec taskfleet run wait ${ownID} --ignore-context-notices --output json`],
      ['script with work after wait', './wait-then-build.sh'],
      ['pipe to jq', `taskfleet run wait ${ownID} --ignore-context-notices --output json | jq .`],
      ['pipe to jq field', `taskfleet run wait ${ownID} --ignore-context-notices --output json | jq -r '.data.run_id'`],
      ['pipe to jq index', `taskfleet run wait ${ownID} --ignore-context-notices --output json | jq '.data[0]'`],
    ];
    for (const [name, command] of automatic) {
      const started = await start(command);
      try {
        await settleList(started.record, true, `${name} was not read as only waiting`);
        const stopped = await request(path, { op: 'archive_stop', processes: [] });
        assert.equal(stopped.data.result, 'stopped', name);
        assert.equal(stopped.data.stopped[0].auto_wait, true, name);
        assert.deepEqual(kills.map(k => k.signal), ['SIGKILL'], name);
        assert.equal(await groupGone(started.child.pid), true, `${name} left a process behind`);
        if (name === 'script with work after wait') {
          assert.equal(existsSync(join(dir, 'after-wait-marker')), false, 'shell continued after its wait');
        }
        await request(path, { op: 'archive_release' });
      } finally { await stopGroup(started.child); }
    }

    // A wait beside a running build is not a tree that only waits.
    const build = await start('./wait-and-build.sh');
    try {
      for (let n = 0; n < 200 && !existsSync(join(dir, 'build-ready')); n++) await sleep(10);
      await settleList(build.record, false, 'running build was read as only waiting');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(refused.data.processes.map(p => p.id), ['proc_aaaa']);
      assert.deepEqual(kills, []);
      assert.equal(groupAlive(build.child.pid), true, 'refused stop killed the tree');
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: build.record.id, token: `pt_${build.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(agreed.data.stopped[0].auto_wait, false);
      assert.deepEqual(kills.map(k => k.signal), ['SIGTERM']);
      assert.equal(await groupGone(build.child.pid), true, 'agreed stop left the build tree behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(build.child); }

    // A shell around a wait that can print progress before exiting is not
    // treated as a harmless reader, because it may already have processed
    // progress lines with shell builtins.
    const progress = await start(`taskfleet run wait ${ownID} --progress --ignore-context-notices | (IFS= read -r line; sleep 60)`);
    try {
      await settleList(progress.record, false, 'shell around a progress wait was read as only waiting');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(kills, []);
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: progress.record.id, token: `pt_${progress.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(await groupGone(progress.child.pid), true, 'progress wrapper tree was left behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(progress.child); }

    // The tree changes between the dialog reading and the stop: the stop
    // reads it again and asks instead of killing the new work.
    const changing = await start('./wait-then-work.sh', releaseEnv);
    try {
      await settleList(changing.record, true, 'wait before release was not read as waiting');
      await writeFile(join(dir, 'release'), 'go');
      let changed = false;
      for (let n = 0; n < 200; n++) {
        const observed = await liveWaitRuns(changing.child.pid);
        if (Array.isArray(observed) && observed.length === 0) { changed = true; break; }
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.equal(changed, true, 'script did not move on to its work');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(refused.data.processes.map(p => p.id), ['proc_aaaa']);
      assert.deepEqual(kills, []);
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: changing.record.id, token: `pt_${changing.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(agreed.data.stopped[0].auto_wait, false);
      assert.deepEqual(kills.map(k => k.signal), ['SIGTERM']);
      assert.equal(await groupGone(changing.child.pid), true, 'changed tree left a process behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(changing.child); }

    // A shell doing builtin work beside a background wait is still work.
    const builtin = await start(`taskfleet run wait ${ownID} --ignore-context-notices & i=0; while true; do i=$((i+1)); done`);
    try {
      await sleep(20);
      await settleList(builtin.record, false, 'shell builtin work was read as only waiting');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(kills, []);
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: builtin.record.id, token: `pt_${builtin.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(await groupGone(builtin.child.pid), true, 'builtin work tree was left behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(builtin.child); }

    // An orphaned same-group job is inside what the managed group kill ends.
    const hidden = await start(`(python3 -c 'import time,pathlib; pathlib.Path("${join(dir, 'hidden-ready')}").write_text("ready"); time.sleep(60)' >/dev/null 2>&1 &) ; taskfleet run wait ${ownID} --ignore-context-notices --output json`, env);
    try {
      for (let n = 0; n < 200 && !existsSync(join(dir, 'hidden-ready')); n++) await sleep(10);
      await settleList(hidden.record, false, 'hidden group member was read as only waiting');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(kills, []);
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: hidden.record.id, token: `pt_${hidden.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(await groupGone(hidden.child.pid), true, 'hidden group member was left behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(hidden.child); }

    // A jq reading an independent file is not a reader of the wait's output,
    // even when it keeps the wait pipe open on another descriptor.
    const fifo = join(dir, 'jq-input.fifo');
    execFileSync('mkfifo', [fifo]);
    const fifoHolder = openSync(fifo, fsConstants.O_RDWR | fsConstants.O_NONBLOCK);
    const jqWork = await start(`taskfleet run wait ${ownID} --ignore-context-notices --output json | jq -s 'sort_by(.id)' "${fifo}" 3<&0 > "${join(dir, 'jq-out')}"`);
    try {
      for (let n = 0; n < 200 && !treeHas(jqWork.child.pid, 'jq'); n++) await sleep(10);
      await settleList(jqWork.record, false, 'jq reading an independent file was read as only waiting');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(kills, []);
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: jqWork.record.id, token: `pt_${jqWork.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(await groupGone(jqWork.child.pid), true, 'jq work tree was left behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(jqWork.child); closeSync(fifoHolder); }

    // A jq program that computes is work even when its input comes from the
    // wait's pipe, and interpolation inside a quoted key is computation too.
    for (const [input, filter] of [
      ['0', 'reduce range(0;1000000000) as $i (.; . + $i)'],
      ['{}', '.["\\(reduce range(0;1000000000) as $i (0; . + $i))"]'],
    ]) {
      const jqCompute = await start(`(printf '${input}\\n'; exec taskfleet run wait ${ownID} --ignore-context-notices --output json) | jq '${filter}'`);
      try {
        for (let n = 0; n < 200 && !treeHas(jqCompute.child.pid, 'jq'); n++) await sleep(10);
        await settleList(jqCompute.record, false, 'jq computation was read as only waiting');
        const refused = await request(path, { op: 'archive_stop', processes: [] });
        assert.equal(refused.data.result, 'refused');
        assert.deepEqual(kills, []);
        const agreed = await request(path, { op: 'archive_stop', processes: [{ id: jqCompute.record.id, token: `pt_${jqCompute.record.startTime}` }] });
        assert.equal(agreed.data.result, 'stopped');
        assert.equal(await groupGone(jqCompute.child.pid), true, 'jq computation tree was left behind');
        await request(path, { op: 'archive_release' });
      } finally { await stopGroup(jqCompute.child); }
    }

    // A shell reading an unrelated FIFO is work even when it kept the wait
    // pipe open on another descriptor.
    const shellFifo = join(dir, 'shell-input.fifo');
    execFileSync('mkfifo', [shellFifo]);
    const shellFifoHolder = openSync(shellFifo, fsConstants.O_RDWR | fsConstants.O_NONBLOCK);
    const shellRead = await start(`taskfleet run wait ${ownID} --ignore-context-notices --output json | (exec 3<&0; IFS= read -r line < "${shellFifo}"; printf '%s' "$line" > "${join(dir, 'shell-read-out')}")`);
    try {
      await settleList(shellRead.record, false, 'shell reading an unrelated FIFO was read as only waiting');
      const refused = await request(path, { op: 'archive_stop', processes: [] });
      assert.equal(refused.data.result, 'refused');
      assert.deepEqual(kills, []);
      const agreed = await request(path, { op: 'archive_stop', processes: [{ id: shellRead.record.id, token: `pt_${shellRead.record.startTime}` }] });
      assert.equal(agreed.data.result, 'stopped');
      assert.equal(await groupGone(shellRead.child.pid), true, 'shell read work tree was left behind');
      await request(path, { op: 'archive_release' });
    } finally { await stopGroup(shellRead.child); closeSync(shellFifoHolder); }

    // The first wait is released while a second process is still being
    // classified. It stays stopped until the stop decision is complete, so
    // its following command never starts.
    const router = join(dir, 'slow-router');
    await writeFile(router, `#!/bin/sh\nsleep 0.08\nprintf '%s\\n' '{"schema_version":1,"data":{"run_id":"${ownID}"}}'\n`);
    await chmod(router, 0o700);
    const raceEnv = { ...releaseEnv, OH_WAIT_RELEASE: join(dir, 'release-race') };
    const first = await start('./wait-then-change.sh', raceEnv);
    const secondCommand = 'exec taskfleet run wait helper --ignore-context-notices';
    const secondChild = spawn('/bin/bash', ['-c', secondCommand], { cwd: dir, env, detached: true, stdio: 'ignore' });
    const secondRecord = { id: 'proc_bbbb', name: 'wait', command: secondCommand, startTime: Date.now() + 1, status: 'running', pid: secondChild.pid, cwd: dir, wakes: true };
    try {
      for (let n = 0; n < 200 && !treeHas(secondChild.pid, '\0run\0wait\0'); n++) await sleep(10);
      records = [first.record, secondRecord];
      kills = [];
      process.env.OH_TASKFLEET_ROUTER = router;
      const pending = request(path, { op: 'archive_stop', processes: [] });
      const releaseLater = sleep(20).then(() => writeFile(join(dir, 'release-race'), 'go'));
      const stopped = await pending;
      await releaseLater;
      assert.equal(stopped.data.result, 'stopped');
      assert.deepEqual(stopped.data.stopped.map(p => p.id).sort(), [first.record.id, secondRecord.id].sort());
      assert.deepEqual(kills.map(k => k.signal), ['SIGKILL', 'SIGKILL']);
      assert.equal(existsSync(join(dir, 'race-marker')), false, 'a wait changed into work while another tree was classified');
      assert.equal(await groupGone(first.child.pid), true);
      assert.equal(await groupGone(secondChild.pid), true);
      await request(path, { op: 'archive_release' });
    } finally {
      delete process.env.OH_TASKFLEET_ROUTER;
      await stopGroup(first.child);
      await stopGroup(secondChild);
    }

  } finally {
    hooks.get('session_shutdown')?.();
    for (const [k, v] of Object.entries(previous)) v === undefined ? delete process.env[k] : process.env[k] = v;
    await rm(dir, { recursive: true, force: true });
  }
});
