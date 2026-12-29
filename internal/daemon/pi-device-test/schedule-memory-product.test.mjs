import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { SessionManager, estimateTokens } from '@earendil-works/pi-coding-agent';
import { guardSessionWrites } from '../process-extension.mjs';
import { managedScheduleAutoCompactionEnabled, prepareScheduleMemory, preserveScheduleMemoryOnCompaction, reviseScheduleMemory } from '../schedule-memory.mjs';

const now = Date.UTC(2026, 2, 30, 10); // Helsinki: three completed days straddle the DST change.
const day = d => `2026-03-${d}T09:00:00Z`;
const usage = { input: 4000, output: 250, cacheRead: 0, cacheWrite: 0, totalTokens: 4250,
  cost: { input: 0.008, output: 0.002, cacheRead: 0, cacheWrite: 0, total: 0.01 } };
const txt = text => ({ type: 'text', text });
const user = content => ({ role: 'user', content });
const says = (...content) => ({ role: 'assistant', content: content.map(c => typeof c === 'string' ? txt(c) : c),
  provider: 'fixture', model: 'workshop', api: 'openai-completions', usage, stopReason: 'stop' });
const call = id => ({ type: 'toolCall', id, name: 'mark', arguments: { shape: 'square' } });
const result = (id, ...content) => ({ role: 'toolResult', toolCallId: id, toolName: 'mark', content, isError: false });
const route = (id, contextWindow, reserve) => ({ model: { id, provider: 'fixture', contextWindow }, reserve });
const options = { estimate: estimateTokens };
const base = overrides => ({ continuing: true, occurrence: 'occ-4', routes: [route('primary', 200_000, 16_384)], route: 0,
  now, zone: 'Europe/Helsinki', system: '', tools: [], prompt: user('Make today’s workshop report.'), earlierSpans: [], growthSamples: [],
  questions: [], ...overrides });
const rowsAnswer = rows => ({ content: [txt(JSON.stringify({ rows }))], usage, stopReason: 'stop' });

async function history(t, entries = []) {
  const dir = await mkdtemp(join(tmpdir(), 'oh-managed-memory-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'history.jsonl');
  let parentId = null;
  const records = entries.map(([id, timestamp, message]) => {
    const entry = message ? { type: 'message', id, parentId, timestamp, message: { ...message, timestamp: Date.parse(timestamp) } }
      : { type: 'custom', id, parentId, timestamp, customType: 'fixture-attempt-settled', data: {} };
    parentId = id;
    return entry;
  });
  await writeFile(path, [{ type: 'session', version: 3, id: '1483a616-ae53-4a2d-b6f8-3174a6ce8156', timestamp: day(25), cwd: dir },
    ...records].map(e => JSON.stringify(e) + '\n').join(''));
  const open = () => SessionManager.open(path);
  const ctx = (complete, sm = open()) => {
    guardSessionWrites(sm, () => { assert.fail('an ordinary test append fenced the writer'); });
    return { sessionManager: sm, isIdle: () => true, hasPendingMessages: () => false, modelRegistry: { complete } };
  };
  return { ctx, open, path };
}
const lastCheckpoint = sm => sm.getBranch().findLast(e => e.type === 'compaction');
const mustNotCall = () => assert.fail('unexpected note call');

// Fail on *any* interaction with Pi (even getBranch/isIdle) for an ordinary
// conversation. Managed automatic compaction cannot be enabled by settings.
test('ordinary conversations do not enter managed preparation', async () => {
  const untouched = new Proxy({}, { get: (_target, name) => assert.fail(`ordinary preparation accessed ${String(name)}`) });
  for (const event of [undefined, {}, { continuing: false }, { continuing: 'true' }]) {
    assert.deepEqual(await prepareScheduleMemory(untouched, event, options), { state: 'not_managed' });
  }
  assert.equal(managedScheduleAutoCompactionEnabled, false);
});

test('cleanup precedes measurement, is branch local and leaves other results and original history intact', async t => {
  const f = await history(t, [
    ['start', day(29), user('scheduled report')], ['calls', day(29), says('exact speech', call('old'))],
    ['result', day(29), result('old', txt('secret-size '.repeat(39_000)), { type: 'image', data: 'eA==', mimeType: 'image/png' })], ['end', day(29)],
    ['person', day(30), user('personal request')], ['person-call', day(30), says(call('own'))], ['person-result', day(30), result('own', txt('personal result'))],
    ['current', day(30), user('current attempt outside earlier spans')], ['current-call', day(30), says(call('current'))],
    ['current-result', day(30), result('current', txt('current result'))],
  ]);
  const ctx = f.ctx(mustNotCall);
  const input = base({ earlierSpans: [{ start: 'start', end: 'end' }] });
  const outcome = await prepareScheduleMemory(ctx, input, options);
  assert.equal(outcome.state, 'unchanged');
  assert.equal(outcome.cleaned, 1);
  assert.ok(outcome.before < 500);
  assert.equal((await prepareScheduleMemory(ctx, input, options)).cleaned, 0);
  const sm = f.open();
  assert.equal(sm.getEntry('result').message.content[0].text, 'secret-size '.repeat(39_000));
  const edited = sm.buildSessionProjection().messages.filter(m => m.role === 'toolResult');
  assert.deepEqual(edited.map(m => m.toolCallId), ['old', 'own', 'current']);
  assert.match(edited[0].content[0].text, /history entry: result/);
  assert.deepEqual(edited.slice(1).map(m => m.content[0].text), ['personal result', 'current result']);
  sm.branch('current-result');
  assert.match(sm.buildSessionProjection().messages.find(m => m.role === 'toolResult').content[0].text, /secret-size/);
});

test('inclusive 100k boundary includes the pending loadout; three-day tail stays exact across midnight and DST', async t => {
  const f = await history(t, [
    ['old', day(25), user('x'.repeat(140_000))], ['old-reply', day(25), says('The brass valve is packed.')],
    ['cross', '2026-03-26T21:30:00Z', user('Leave the wheel on the stand.')],
    ['cross-reply', '2026-03-26T22:05:00Z', says('Done.', { type: 'thinking', thinking: 'Check the stand.' }, call('sibling'))],
    ['batch-result', '2026-03-26T22:06:00Z', result('sibling', txt('wheel supported'))],
    ['today', day(30), user('Today’s exact wording')], ['today-reply', day(30), says('Recorded.')],
  ]);
  let requested = 0;
  const ctx = f.ctx(async (model, request, config) => {
    requested++;
    assert.equal(model.id, 'primary');
    assert.equal(request.tools, undefined);
    assert.equal(config.maxTokens, 2048);
    assert.equal(config.cacheRetention, 'none');
    const payload = JSON.parse(request.messages[0].content[0].text);
    assert.deepEqual(payload.evidence.map(e => e.key), ['old', 'old-reply']);
    return rowsAnswer([{ text: 'The brass valve is packed.', refs: ['old-reply'] }]);
  });
  const sm = ctx.sessionManager;
  const tail = sm.buildSessionProjection().messages.slice(2);
  const input = base({ tools: [{ name: 'shape', description: 'forms shapes' }], questions: [{ key: 'q-1', text: 'Which shape?', sources: ['cross'] }] });
  const known = sm.buildSessionProjection().messages.reduce((n, m) => n + estimateTokens(m), 0) + estimateTokens(input.prompt) +
    Math.ceil(Buffer.byteLength(JSON.stringify(input.tools)) / 4);
  input.system = 's'.repeat(4 * (99_999 - known));
  assert.equal((await prepareScheduleMemory(ctx, input, options)).before, 99_999);
  assert.equal(requested, 0);
  input.system += 'ssss';
  const outcome = await prepareScheduleMemory(ctx, input, options);
  assert.equal(outcome.state, 'condensed');
  assert.equal(outcome.before, 100_000);
  assert.equal(outcome.limit.kind, 'cost');
  assert.equal(outcome.shortTail, false);
  assert.equal(outcome.growth, null);
  assert.equal(requested, 1);
  const reopened = f.open();
  const note = lastCheckpoint(reopened);
  assert.equal(note.firstKeptEntryId, 'cross');
  assert.deepEqual(note.details.rows[0].sources, ['old-reply']);
  assert.deepEqual(note.details.questions, input.questions);
  assert.equal(note.details.writer, 'fixture/primary');
  assert.deepEqual(note.usage, usage);
  assert.deepEqual(reopened.buildSessionProjection().messages.slice(1), tail);
  assert.match(note.summary, /Old approvals are evidence, not authorization/);
});

test('smaller usable fallback, median growth, and a single shrink across complete tool batches', async t => {
  const f = await history(t, [
    ['a', day(27), user('first recent turn')], ['a-reply', day(27), says('a'.repeat(20_000))],
    ['b', day(28), user('next turn')], ['b-reply', day(28), says('b'.repeat(28_000), call('batch'), call('sibling'))],
    ['steer', day(28), user('steer before tool batch finishes')], ['batch-result', day(28), result('batch', txt('batch result'))],
    ['sibling-result', day(28), result('sibling', txt('sibling result'))], ['b-done', day(28), says('all done')],
    ['c', day(29), user('another turn')], ['c-done', day(29), says('c'.repeat(32_000))],
    ['d', day(30), user('newest turn')], ['d-done', day(30), says('d'.repeat(12_000))],
  ]);
  let requested = 0;
  const ctx = f.ctx(async (model, request) => {
    requested++;
    assert.equal(model.id, 'fallback');
    const payload = JSON.parse(request.messages[0].content[0].text);
    assert.ok(payload.evidence.some(e => e.key === 'steer'));
    assert.doesNotMatch(JSON.stringify(payload), /sibling result|batch result/);
    return rowsAnswer([{ text: 'The first job is done.', refs: ['a'] }]);
  });
  const input = base({ routes: [route('primary', 45_000, 5_000), route('fallback', 50_000, 22_000)], route: 1,
    system: 's'.repeat(16_000), growthSamples: [99_999, 3000, 4000, null, 5000, 6000, 40_000] });
  const out = await prepareScheduleMemory(ctx, input, options);
  assert.equal(out.state, 'condensed');
  assert.equal(out.reason, 'kept_less_than_three_days');
  assert.deepEqual(out.limit, { kind: 'run_forecast', route: 'fixture/fallback' });
  assert.equal(out.growth, 5000);
  assert.equal(out.workingLimit, 23_000);
  assert.ok(out.after <= 13_000);
  assert.equal(lastCheckpoint(f.open()).firstKeptEntryId, 'd');
  await prepareScheduleMemory(ctx, input, options);
  assert.equal(requested, 1);
});

test('calendar cut cannot separate calls from results across a steering input', async t => {
  const f = await history(t, [
    ['older', day(25), user('Old workshop plan. '.repeat(1500))],
    ['keep', day(26), user('Check the wheel')], ['calls', day(26), says('Checking.', call('batch'), call('sibling'))],
    ['steer', day(27), user('Also check the axle')],
    ['result', day(27), result('batch', txt('wheel supported'))],
    ['sibling-result', day(27), result('sibling', txt('axle supported'))],
  ]);
  const ctx = f.ctx(async (_model, request) => {
    assert.deepEqual(JSON.parse(request.messages[0].content[0].text).evidence.map(e => e.key), ['older']);
    return rowsAnswer([{ text: 'The old workshop plan is filed.', refs: ['older'] }]);
  });
  const out = await prepareScheduleMemory(ctx, base({ routes: [route('primary', 20_000, 10_000)], system: 's'.repeat(16_000) }), options);
  assert.equal(out.state, 'condensed');
  assert.equal(out.shortTail, false);
  const sm = f.open();
  assert.equal(lastCheckpoint(sm).firstKeptEntryId, 'keep');
  assert.deepEqual(sm.buildSessionProjection().messages.filter(m => m.role === 'toolResult').map(m => m.toolCallId), ['batch', 'sibling']);
});

test('floor is stated with one cut, or without any cut when there is no history', async t => {
  const f = await history(t, [['old', day(25), user('old speech'.repeat(100))], ['reply', day(25), says('old report')]]);
  const input = base({ routes: [route('primary', 12_000, 5000)], system: 's'.repeat(31_000), growthSamples: [2500] });
  const ctx = f.ctx(async () => rowsAnswer([{ text: 'Old report filed.', refs: ['reply'] }]));
  const out = await prepareScheduleMemory(ctx, input, options);
  assert.equal(out.reason, 'cannot_make_room_for_ordinary_run');
  assert.equal(out.mayStart, true, 'first request fits although forecast does not');
  assert.equal((await prepareScheduleMemory(ctx, input, options)).checkpoint, out.checkpoint);
  assert.equal(f.open().getBranch().filter(e => e.type === 'compaction').length, 1);
  const empty = await history(t);
  const no = await prepareScheduleMemory(empty.ctx(mustNotCall), input, options);
  assert.equal(no.state, 'unchanged');
  assert.equal(no.reason, 'no_more_history');
  assert.equal(no.mayStart, true);
  const oversized = await prepareScheduleMemory(empty.ctx(mustNotCall), { ...input, system: 's'.repeat(50_000) }, options);
  assert.equal(oversized.reason, 'loadout_alone_exceeds_window');
  assert.equal(oversized.mayStart, false);
  assert.equal(oversized.remedy, 'smaller_loadout_or_larger_window');
});

test('provider failure keeps the checkpoint and passes only private fallback evidence; unsafe first request is refused', async t => {
  const f = await history(t, [['old', day(25), user('old speech'.repeat(2200))], ['reply', day(25), says('old report')]]);
  let failedCalls = 0;
  const ctx = f.ctx(async () => {
    failedCalls++;
    return { stopReason: 'error', errorMessage: 'fixture route quota exhausted', usage };
  });
  const input = base({ routes: [route('primary', 12_000, 6000)], system: 's'.repeat(25_000) });
  const prior = ctx.sessionManager.appendCompaction('Prior note about the cabinet.', 'old', 0);
  const before = await readFile(f.path);
  const failed = await prepareScheduleMemory(ctx, input, options);
  assert.equal(failed.state, 'note_failed');
  assert.equal(failed.providerError, 'fixture route quota exhausted');
  assert.equal(failed.mayStart, true);
  assert.equal(failedCalls, 1);
  assert.deepEqual(await readFile(f.path), before);
  const blocked = await prepareScheduleMemory(ctx, { ...input, system: 's'.repeat(29_000) }, options);
  assert.equal(blocked.state, 'note_failed');
  assert.equal(blocked.mayStart, false);
  assert.equal(failedCalls, 2);
  assert.deepEqual(await readFile(f.path), before);
  assert.equal(lastCheckpoint(f.open()).id, prior);
});

test('owner correction and removal survive same-cut revision, reopen, ordinary Pi compaction and later condensation', async t => {
  const f = await history(t, [
    ['old', day(25), user('Key is in blue drawer.'.repeat(520))], ['reply', day(25), says('Spare lamp is broken.')],
    ['keep', day(29), user('Check the bronze valve.')], ['keep-reply', day(29), says('The valve is open.'.repeat(100))],
  ]);
  const first = f.ctx(async () => rowsAnswer([{ text: 'Blue drawer holds key.', refs: ['old'] }, { text: 'Broken lamp.', refs: ['reply'] }]));
  const input = base({ routes: [route('primary', 12_000, 6000)], system: 's'.repeat(13_000) });
  const original = await prepareScheduleMemory(first, input, options);
  const prior = lastCheckpoint(f.open());
  const [corrected, dropped] = prior.details.rows;
  const originalTail = f.open().buildSessionProjection().messages.slice(1);
  const revised = reviseScheduleMemory(first, original.checkpoint, [{ id: corrected.id, text: 'Key is in the green cabinet.' }, { id: dropped.id, text: null }]);
  assert.equal(revised.state, 'revised');
  assert.equal(reviseScheduleMemory(first, original.checkpoint, [{ id: corrected.id, text: null }]).state, 'stale_checkpoint');
  const reopened = f.open();
  const current = lastCheckpoint(reopened);
  assert.equal(current.firstKeptEntryId, prior.firstKeptEntryId);
  assert.deepEqual(reopened.buildSessionProjection().messages.slice(1), originalTail);
  assert.doesNotMatch(current.summary, /broken lamp|blue drawer/i);
  assert.equal(current.usage, undefined, 'a correction is not a second paid call');
  const { sessionManager: sm } = first;
  assert.equal(preserveScheduleMemoryOnCompaction(sm), true);
  assert.equal(preserveScheduleMemoryOnCompaction(sm), true);
  const ordinarySummary = 'The owner installed a new pump label.';
  const ordinary = sm.appendCompaction(ordinarySummary, 'keep', 3000, { readFiles: ['pump.txt'] }, false, usage);
  const ordinaryCut = lastCheckpoint(f.open());
  assert.equal(ordinaryCut.id, ordinary);
  assert.equal(ordinaryCut.fromHook, false);
  assert.deepEqual(ordinaryCut.details.readFiles, ['pump.txt']);
  assert.deepEqual(ordinaryCut.details.rows, current.details.rows);
  assert.deepEqual(ordinaryCut.details.removed, [dropped.id]);
  assert.equal(ordinaryCut.summary.slice(0, ordinarySummary.length), ordinarySummary);
  assert.equal(ordinaryCut.summary.match(/green cabinet/g).length, 1);
  const updated = reviseScheduleMemory(first, ordinary, [{ id: corrected.id, text: 'Key is now on the high shelf.' }]);
  assert.equal(updated.state, 'revised');
  const saved = lastCheckpoint(f.open());
  assert.equal(saved.fromHook, false);
  assert.equal(saved.usage, undefined);
  assert.ok(saved.summary.startsWith(ordinarySummary));
  assert.doesNotMatch(saved.summary, /green cabinet/);
  const next = f.ctx(async (_model, request) => {
    const raw = JSON.stringify(request);
    assert.match(raw, /high shelf/);
    assert.match(raw, /new pump label/);
    assert.doesNotMatch(raw, /broken lamp|blue drawer/i);
    return rowsAnswer([{ text: 'Valve is open.', refs: ['keep-reply'] }]);
  });
  const outcome = await prepareScheduleMemory(next, { ...input, occurrence: 'occ-5', system: 's'.repeat(24_000), now: Date.UTC(2026, 3, 5) }, options);
  assert.equal(outcome.state, 'condensed');
  const newer = lastCheckpoint(f.open());
  assert.deepEqual(newer.details.rows.find(r => r.origin === 'owner'), { ...corrected, origin: 'owner', text: 'Key is now on the high shelf.' });
  assert.deepEqual(newer.details.removed, [dropped.id]);
  assert.match(newer.summary, /high shelf/);
  assert.doesNotMatch(newer.summary, /broken lamp|blue drawer/i);
});

test('stale branch after generation does not publish; unguarded writers cannot enter', async t => {
  const f = await history(t, [['old', day(25), user('A fact.')]]);
  const input = base({ routes: [route('primary', 10_000, 6000)], system: 's'.repeat(21_000) });
  const ctx = f.ctx(async () => {
    ctx.sessionManager.appendCustomEntry('fixture-intervening-write', {});
    return rowsAnswer([{ text: 'A fact.', refs: ['old'] }]);
  });
  assert.equal((await prepareScheduleMemory({ ...ctx, sessionManager: f.open() }, input, options)).state, 'writer_unavailable');
  const out = await prepareScheduleMemory(ctx, input, options);
  assert.equal(out.state, 'superseded');
  assert.equal(out.mayStart, false);
  assert.equal(lastCheckpoint(f.open()), undefined);
});
