import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { handoffOpeningMessage, hasHandoffOffer } from '../process-extension.mjs';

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
