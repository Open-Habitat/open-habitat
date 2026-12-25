import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { handoffOpeningMessage, handoffStoppedMessage, hasHandoffOffer } from '../process-extension.mjs';

const run = '01m53wnktnxb4w2xgdd79a66de';
const offer = { handoff_id: '33333333-3333-4333-8333-333333333333', prompt: 'Check the next phase.' };

test('the first model input names inherited workers apart from the prepared prompt', () => {
  const message = handoffOpeningMessage({ ...offer, worker_run_ids: [run] });
  const [preamble, prompt] = message.content.split('\n\n');
  assert.match(preamble, new RegExp(run));
  assert.match(preamble, /Before telling the person.*taskfleet run list --creator-session current --json/);
  assert.match(preamble, /not Habitat takeovers.*--dry-run.*unchanged means already yours/);
  assert.match(preamble, /taken_over with applied: false.*not that it moved.*recheck once/);
  assert.match(preamble, /Start your own waits and handle open questions for workers you own/);
  assert.equal(prompt, offer.prompt);
  assert.doesNotMatch(handoffOpeningMessage({ ...offer, worker_run_ids: [] }).content, /Taskfleet/);
});

test('the opening names moved open questions with their keys and says not to ask again', () => {
  const message = handoffOpeningMessage({ ...offer, worker_run_ids: [], open_questions: [
    { entry_key: 'q1', text: 'Which day?', options: ['Tuesday', 'Wednesday'] },
    { entry_key: 'q2', text: 'What budget?' },
  ] });
  const [preamble, prompt] = message.content.split('\n\n');
  assert.match(preamble, /open questions from the previous conversation move to this one/);
  assert.match(preamble, /Do not ask them again/);
  assert.match(preamble, /"Which day\?" \(options: "Tuesday", "Wednesday"\) — key: q1/);
  assert.match(preamble, /"What budget\?" — key: q2/);
  assert.equal(prompt, offer.prompt);
  assert.doesNotMatch(handoffOpeningMessage({ ...offer, worker_run_ids: [] }).content, /open questions from the previous/);
});

test('the opening names stopped processes with command and directory as information', () => {
  const stopped = [{ name: 'preview', command: 'npm run dev', directory: '/home/example/src/project' }];
  const message = handoffOpeningMessage({ ...offer, worker_run_ids: [], stopped_processes: stopped });
  const [preamble, prompt] = message.content.split('\n\n');
  assert.match(preamble, /preview/);
  assert.match(preamble, /npm run dev/);
  assert.match(preamble, /\/home\/example\/src\/project/);
  assert.match(preamble, /not an instruction to start them again/);
  assert.equal(prompt, offer.prompt);
  assert.doesNotMatch(handoffOpeningMessage({ ...offer, worker_run_ids: [] }).content, /stopped before this conversation/);
  const source = handoffStoppedMessage({ handoff_id: offer.handoff_id, stopped_processes: stopped });
  assert.equal(source.customType, 'oh-handoff-process-stop');
  assert.equal(source.display, false, 'the handoff card speaks to the person; the record is for the agent');
  assert.match(source.content, /preview/);
  assert.match(source.content, /npm run dev/);
  assert.match(source.content, /\/home\/example\/src\/project/);
});

test('only an outstanding offer suppresses the source wait reminder', async t => {
  const home = await mkdtemp(join(tmpdir(), 'oh-handoff-offer-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dir = join(home, '.local', 'state', 'open-habitat');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const save = row => writeFile(join(dir, 'user-state.json'), JSON.stringify({ schema_version: 1, conversations: { 'pi:source': row } }), { mode: 0o600 });
  assert.equal(await hasHandoffOffer('source', home), false);
  const row = { conversation_handoff_offer: { offer } };
  await save(row);
  assert.equal(await hasHandoffOffer('source', home), true);
  assert.equal(await hasHandoffOffer('successor', home), false);
  await save({ ...row, conversation_handoff: { to: 'successor' } });
  assert.equal(await hasHandoffOffer('source', home), false);
  await save({ conversation_handoff_offer: { reason: 'dismissed' } });
  assert.equal(await hasHandoffOffer('source', home), false);
});
