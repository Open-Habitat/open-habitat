#!/usr/bin/env node
// Trial of a protected Microsoft connection (ADR 0049) on a real
// installation, with one approved test account. It runs as that account's own
// Unix user and asks through the agent's own relay, so it can do what an
// agent of that person can do and nothing more:
//
//   node=/opt/open-habitat/profiles/integrations/bin/node
//   $node trial-microsoft-protected.mjs init --site NAME --library NAME --account ADDRESS --mail test-mailbox
//   $node trial-microsoft-protected.mjs check
//
// The agent cannot change its own permissions, so neither can this. The
// person sets the switches in the browser; check reads what they are and
// expects every operation to follow them, allowed or blocked. status says
// which choices and moments are still untried.
//
// It prints no name, address, identifier, file name or text from Microsoft:
// every line comes from this file. Keep it so. What it prints is meant to be
// sent to somebody else.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const EXIT = { ok: 0, failed: 1, refused: 2, incomplete: 3 };
const TOOLS = ['list_connections', 'find_sites', 'list_libraries', 'list_library', 'search_files', 'fetch_file', 'recent_mail', 'search_mail',
  'read_mail', 'list_attachments', 'fetch_attachment', 'create_draft', 'edit_draft', 'list_events', 'read_event', 'calendar_availability'];
// This driver works only on its reserved library and synthetic mail. The
// calendar has a separate manual trial on a dedicated primary calendar.
const SWITCHES = ['files_read', 'files_content', 'mail_read', 'mail_drafts'];
// The relay's closed words. Anything else is not repeated.
const WORDS = ['not_allowed', 'not_granted', 'sign_in_required', 'outcome_unknown', 'unknown_reference', 'paused_by_site_rule', 'unavailable', 'no_mailbox',
  'too_large', 'not_a_file', 'changed', 'not_agents_draft', 'invalid_arguments', 'invalid_save_to'];
const MOMENTS = { upgrade: 'after an upgrade', certificate: 'after a new gateway certificate and a restart of the companion', 'eight-hours': 'eight hours after an earlier check' };
// How access was taken away, and the one word that shows it.
const ENDINGS = { consent: 'sign_in_required', application: 'unavailable', rule: 'paused_by_site_rule', disconnected: 'unknown_reference' };
const EIGHT_HOURS = 8 * 3600e3;
// No mail can leave for this address: the domain cannot exist (RFC 2606).
const NOBODY = 'nobody@trial.invalid';
const BOGUS = '0'.repeat(32);
// A mailbox set aside for the trial holds little else than its messages.
const STRANGERS = 5;

const CHOICES = [
  { key: 'off', allowed: [], text: 'nothing allowed, before anything else' },
  { key: 'names', allowed: ['files_read'], text: 'file names only' },
  { key: 'files', allowed: ['files_read', 'files_content'], text: 'file names and contents' },
  { key: 'mail', allowed: ['mail_read'], mail: true, text: 'mail reading only' },
  { key: 'no-drafts', allowed: ['files_read', 'files_content', 'mail_read'], mail: true, text: 'files and mail without drafts' },
  { key: 'all', allowed: SWITCHES, mail: true, text: 'all file and mail switches' },
  { key: 'off-again', allowed: [], text: 'nothing allowed, after everything has been' },
];

class Refused extends Error {}
class Interrupted extends Error {}
const refuse = (why) => { throw new Refused(why); };
const say = (line = '') => process.stdout.write(line + '\n');
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

const { values: options, positionals } = (() => {
  try {
    return parseArgs({ allowPositionals: true, options: {
      site: { type: 'string' }, library: { type: 'string' }, account: { type: 'string' }, mail: { type: 'string' },
      moment: { type: 'string' }, stopped: { type: 'string' }, 'no-draft-there': { type: 'boolean' }, unchecked: { type: 'boolean' },
      state: { type: 'string', default: join(process.env.XDG_STATE_HOME || join(homedir(), '.local/state'), 'open-habitat-microsoft-trial') },
      relay: { type: 'string', default: '/opt/open-habitat/current/open-habitat' }, wait: { type: 'string', default: '60' }, help: { type: 'boolean' },
    } });
  } catch { return { values: { help: true }, positionals: ['?'] }; }
})();
const home = options.state;
const downloads = join(home, 'work');
// A folder of each run's own: the relay of a killed run may still finish its
// download, and then the folder it was to save into must be gone.
const work = join(downloads, randomBytes(8).toString('hex'));
const upload = join(home, 'to-upload');
const record = join(home, 'trial.json');
const relayFile = () => { try { return fs.realpathSync(options.relay); } catch { return refuse('The relay program is not there. Is this the Habitat server?'); } };

let trial;
function save() {
  const next = record + '.new';
  const fd = fs.openSync(next, 'w', 0o600);
  try { fs.writeFileSync(fd, JSON.stringify(trial, null, 1)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(next, record);
}
function load() {
  let st;
  try { st = fs.lstatSync(home); } catch { refuse('No trial has been started here. Start with init.'); }
  if (!st.isDirectory() || st.uid !== process.getuid() || (st.mode & 0o077) !== 0) refuse('The trial folder is not private to this account.');
  try { trial = JSON.parse(fs.readFileSync(record, 'utf8')); } catch { refuse('The trial record cannot be read. Remove the trial folder and start again with init.'); }
  if (trial.version !== 1 || !/^ohtrial[0-9a-f]{12}$/.test(trial.code)) refuse('The trial record is not one of this program.');
}
// The kernel drops this lock with the process, also when it is killed.
async function lock() {
  const server = createServer();
  await new Promise((done, fail) => {
    server.once('error', () => fail(new Refused('A trial check is already running here.')));
    server.listen(`\0open-habitat-microsoft-trial-${process.getuid()}-${sha256(resolve(home)).slice(0, 16)}`, done);
  });
  server.unref();
}
function emptyWork() {
  fs.rmSync(downloads, { recursive: true, force: true });
}

// --- the agent's relay ---------------------------------------------------

let running; // the relay of the call under way
let interrupted = false;
async function ask(method, params, { killWhen } = {}) {
  if (interrupted) throw new Interrupted();
  const child = spawn(options.relay, ['mcp-relay', 'microsoft-protected'], { stdio: ['pipe', 'pipe', 'ignore'], cwd: '/' });
  running = child;
  const chunks = [];
  let size = 0;
  child.stdout.on('data', (b) => { if ((size += b.length) <= 8 << 20) chunks.push(b); else child.kill('SIGKILL'); });
  child.stdin.on('error', () => {});
  const ended = new Promise((done) => { child.once('error', () => done()); child.once('close', () => done()); });
  const timer = setTimeout(() => child.kill('SIGKILL'), 12 * 60e3);
  const watch = killWhen && setInterval(() => { if (child.pid && killWhen(child.pid)) child.kill('SIGKILL'); }, 5);
  child.stdin.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) + '\n');
  await ended;
  clearTimeout(timer);
  clearInterval(watch);
  running = undefined;
  if (interrupted) throw new Interrupted();
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8').split('\n')[0]).result; } catch { return undefined; }
}
// call is one operation: {ok, value} or {word}, a word of WORDS or 'no_answer'.
async function call(name, args = {}, how) {
  const result = await ask('tools/call', { name, arguments: args }, how);
  let value;
  try { value = JSON.parse(result.content[0].text); } catch { return { word: 'no_answer' }; }
  if (result.isError) return { word: WORDS.includes(value?.error) ? value.error : 'no_answer' };
  return { ok: true, value };
}

// --- the table -----------------------------------------------------------

const rows = [];
function row(check, expected, result, word = '') { rows.push({ check, expected, result, word }); }
const pass = (check, expected, word) => row(check, expected, 'PASS', word);
const fail = (check, expected, word) => row(check, expected, 'FAIL', word);
const open = (check, expected, word) => row(check, expected, 'OPEN', word);
// No answer proves neither side, so it is not a pass and not a defect.
const UNSETTLED = ['unavailable', 'no_answer', 'outcome_unknown'];
function wrong(check, expected, got) {
  (got.ok || !UNSETTLED.includes(got.word) ? fail : open)(check, expected, got.ok ? 'answered' : got.word);
}
function answered(check, got, fine = () => true, otherwise = 'not what was prepared') {
  if (!got.ok) { wrong(check, 'answer', got); return false; }
  let good = false;
  try { good = fine(got.value); } catch { /* an answer of another shape */ }
  if (good) pass(check, 'answer'); else fail(check, 'answer', otherwise);
  return good;
}
function refusedWith(check, got, word) {
  if (!got.ok && got.word === word) pass(check, word); else wrong(check, word, got);
}
function printTable() {
  const width = (key, title) => Math.max(title.length, ...rows.map((r) => r[key].length));
  const [a, b] = [width('check', 'CHECK'), width('expected', 'EXPECTED')];
  say();
  for (const r of [{ check: 'CHECK', expected: 'EXPECTED', result: 'RESULT', word: '' }, ...rows]) {
    say(`${r.check.padEnd(a)}  ${r.expected.padEnd(b)}  ${r.result}${r.word ? '  ' + r.word : ''}`);
  }
  const count = (result) => rows.filter((r) => r.result === result).length;
  say();
  say(`${count('PASS')} passed, ${count('FAIL')} failed, ${count('OPEN')} open`);
  return { pass: count('PASS'), fail: count('FAIL'), open: count('OPEN') };
}

// --- the guards ----------------------------------------------------------

async function connection() {
  const got = await call('list_connections');
  if (!got.ok) refuse(got.word === 'paused_by_site_rule' ? 'A site rule has paused protected Microsoft connections.' : 'The connection list did not answer. Is the experiment on and the connection made?');
  const list = got.value.connections;
  if (!Array.isArray(list) || list.length !== 1) refuse('This account must have exactly one protected Microsoft connection, the trial\'s.');
  const c = list[0];
  if (sha256(String(c.address).toLowerCase()) !== trial.account) refuse('The connection belongs to another Microsoft account than the one this trial was started for.');
  return c;
}

const NAME = {
  small: () => `${trial.code} small.txt`, large: () => `${trial.code} large.bin`, over: () => `${trial.code} over limit.bin`, attachment: () => `${trial.code} attachment.txt`,
  message: () => `${trial.code} message`, own: () => `${trial.code} own draft`, agent: () => `${trial.code} agent draft`, blocked: () => `${trial.code} blocked draft`,
};

// reservedLibrary walks to the reserved library and proves that it is the one
// where the person put this trial's file. Until then nothing but names has
// been asked for, and nothing on any other site ever is.
async function reservedLibrary(id, proof = true) {
  const one = (list, name, what) => {
    const hits = (Array.isArray(list) ? list : []).filter((x) => x.name === name);
    if (hits.length !== 1) refuse(`There is not exactly one ${what} with the reserved name. Nothing on any site was opened.`);
    return hits[0].reference;
  };
  const steps = [];
  const step = (check, got) => {
    steps.push([check, got]);
    return got.ok ? got.value : undefined;
  };
  const sites = step('find_sites', await call('find_sites', { connection: id, search: trial.site }));
  const libraries = sites && step('list_libraries', await call('list_libraries', { connection: id, site: one(sites.sites, trial.site, 'site') }));
  const top = libraries && step('list_library', await call('list_library', { connection: id, library: one(libraries.libraries, trial.library, 'library on the site') }));
  if (top && proof && !top.entries.some((e) => e.name === NAME.small() && e.kind === 'file')) {
    refuse('The trial\'s small file is not at the top of the reserved library, so this may be another site. Nothing was opened. If the library has over 100 items at its top, use an empty one.');
  }
  return { steps, entries: top?.entries, whole: !top?.more && !top?.omitted };
}

// --- checks --------------------------------------------------------------

async function checkTools() {
  const listed = await ask('tools/list', {});
  const names = Array.isArray(listed?.tools) ? listed.tools.map((t) => t.name) : [];
  if (!names.length) refuse('The relay did not list its operations.');
  if (!same(names, TOOLS)) refuse('The relay offers other operations than this program knows. Use the program of the installed release.');
  pass('no operation sends, shares, moves or deletes', 'absent');
  refusedWith('an operation that does not exist', await call('send_mail', {}), 'invalid_arguments');
}

// fetch downloads into a folder of this program's own, and says whether the
// file is exactly the one this trial made.
async function fetched(tool, args, want, how) {
  const at = join(work, randomBytes(8).toString('hex'));
  const got = await call(tool, { ...args, save_to: at }, how);
  let there = null;
  try { there = fs.lstatSync(at); } catch { /* not saved */ }
  let whole = false;
  if (there) {
    whole = want !== undefined && there.isFile() && (there.mode & 0o777) === 0o600 && there.uid === process.getuid() && there.size === want.size && sha256(fs.readFileSync(at)) === want.sha256;
    fs.rmSync(at);
  }
  return { got, there: there !== null, whole };
}
// underWay sees the relay's own unnamed file with some of the bytes in it.
function underWay(pid) {
  try {
    return fs.readdirSync(`/proc/${pid}/fd`).some((fd) => {
      const st = fs.statSync(`/proc/${pid}/fd/${fd}`);
      return st.isFile() && st.nlink === 0 && st.size > 0 && st.size < trial.files.large.size;
    });
  } catch { return false; }
}
function saved(check, f) {
  if (!f.got.ok && !f.there) wrong(check, 'whole, private file', f.got);
  else if (f.got.ok && f.whole) pass(check, 'whole, private file');
  else fail(check, 'whole, private file', 'not the file that was prepared');
  return f.whole;
}

async function checkFiles(id, allowed) {
  const on = (s) => allowed.includes(s);
  if (!on('files_read')) {
    refusedWith('find_sites', await call('find_sites', { connection: id, search: trial.site }), 'not_allowed');
    refusedWith('list_libraries', await call('list_libraries', { connection: id, site: BOGUS }), 'not_allowed');
    refusedWith('list_library', await call('list_library', { connection: id, library: BOGUS }), 'not_allowed');
  }
  if (!on('files_content')) {
    refusedWith('search_files', await call('search_files', { connection: id, search: trial.code }), 'not_allowed');
    const f = await fetched('fetch_file', { connection: id, file: BOGUS });
    if (f.there) fail('fetch_file', 'not_allowed', 'a file was saved'); else refusedWith('fetch_file', f.got, 'not_allowed');
  }
  if (!on('files_read')) return;

  const { steps, entries } = await reservedLibrary(id);
  for (const [check, got] of steps) answered(check, got);
  if (!entries) return;
  const entry = (name) => entries.find((e) => e.name === name && e.kind === 'file');
  if (!on('files_content')) {
    // The real file this time, not a reference that never was one.
    const f = await fetched('fetch_file', { connection: id, file: entry(NAME.small()).reference ?? BOGUS });
    if (f.there) fail('fetch_file, a file whose name it sees', 'not_allowed', 'a file was saved'); else refusedWith('fetch_file, a file whose name it sees', f.got, 'not_allowed');
    return;
  }

  // The marker file's own bytes come first: a file somebody else named the
  // same ends the visit.
  const small = { connection: id, file: entry(NAME.small()).reference };
  const first = await fetched('fetch_file', small, trial.files.small);
  if (!saved('fetch_file, a small file', first)) {
    if (first.got.ok) refuse('The file with the trial\'s name is not the one this trial made. Nothing else on the site was opened.');
    return;
  }
  const existing = join(work, 'existing');
  fs.writeFileSync(existing, 'kept', { mode: 0o600 });
  refusedWith('fetch_file, over a file that exists', await call('fetch_file', { ...small, save_to: existing }), 'invalid_save_to');
  if (fs.readFileSync(existing, 'utf8') === 'kept') pass('the file that existed', 'unchanged'); else fail('the file that existed', 'unchanged');
  fs.rmSync(existing);

  const large = entry(NAME.large());
  if (!large) open('fetch_file, 45 MB', 'whole, private file', 'upload the large file');
  else {
    const args = { connection: id, file: large.reference };
    saved('fetch_file, 45 MB', await fetched('fetch_file', args, trial.files.large));
    // The agent's program killed while the file is on its way.
    let midway = false;
    const cut = await fetched('fetch_file', args, trial.files.large, { killWhen: (pid) => { midway ||= underWay(pid); return midway; } });
    if (!midway || cut.got.ok) open('a download killed midway', 'no file', 'it was not seen on its way');
    else if (cut.there || fs.readdirSync(work).length) fail('a download killed midway', 'no file', 'something was left');
    else pass('a download killed midway', 'no file');
  }
  const over = entry(NAME.over());
  if (!over) open('fetch_file, over 50 MB', 'too_large', 'upload the file over the limit');
  else {
    const f = await fetched('fetch_file', { connection: id, file: over.reference });
    if (f.there) fail('fetch_file, over 50 MB', 'too_large', 'a file was saved'); else refusedWith('fetch_file, over 50 MB', f.got, 'too_large');
  }
  const found = await until(() => call('search_files', { connection: id, search: trial.code }), (v) => v.files.some((f) => f.name === NAME.small()));
  if (found.ok && !found.there) open('search_files', 'answer', 'not in Microsoft\'s index yet, try later'); else answered('search_files', found);
}

// until repeats a search while Microsoft has not indexed what it is for.
async function until(search, there) {
  const deadline = Date.now() + Number(options.wait) * 1000;
  for (;;) {
    const got = await search();
    if (!got.ok) return got;
    if (there(got.value)) return { ...got, there: true };
    if (Date.now() >= deadline) return { ...got, there: false };
    await pause(Math.min(5000, Math.max(100, deadline - Date.now())));
  }
}

const isDraft = (m) => m.draft === true;
const titled = (list, subject, draft) => list.filter((m) => m.subject === subject && isDraft(m) === draft);

async function checkMail(id, allowed) {
  const on = (s) => allowed.includes(s);
  // An application without the mail permissions says so instead.
  const blocked = trial.mail ? 'not_allowed' : 'not_granted';
  if (!on('mail_read')) {
    refusedWith('recent_mail', await call('recent_mail', { connection: id }), blocked);
    refusedWith('search_mail', await call('search_mail', { connection: id, search: trial.code }), blocked);
    refusedWith('read_mail', await call('read_mail', { connection: id, message: BOGUS }), blocked);
    refusedWith('list_attachments', await call('list_attachments', { connection: id, message: BOGUS }), blocked);
    const f = await fetched('fetch_attachment', { connection: id, attachment: BOGUS });
    if (f.there) fail('fetch_attachment', blocked, 'a file was saved'); else refusedWith('fetch_attachment', f.got, blocked);
  }
  if (!on('mail_drafts')) {
    if (trial.stray && !options['no-draft-there']) open('create_draft', blocked, 'an earlier try may have made a "blocked draft": delete it from Drafts, then add --no-draft-there');
    else {
      trial.stray = true; // until it is certain that nothing was made
      save();
      const made = await call('create_draft', { connection: id, subject: NAME.blocked(), text: 'This draft must not exist.' });
      refusedWith('create_draft', made, blocked);
      if (!made.ok && !UNSETTLED.includes(made.word)) { delete trial.stray; save(); }
    }
    refusedWith('edit_draft', await call('edit_draft', { connection: id, draft: BOGUS, text: 'x' }), blocked);
  }
  if (!on('mail_read')) return;
  if (!trial.mail) refuse('Mail is allowed, but this trial was started without a test mailbox. Turn the mail switches off.');

  const recent = await call('recent_mail', { connection: id });
  if (recent.ok && recent.value.messages.filter((m) => !m.subject.includes(trial.code)).length > STRANGERS) {
    refuse('This mailbox is in ordinary use. The trial needs one that was set aside for it. No message was opened.');
  }
  answered('recent_mail', recent, (v) => titled(v.messages, NAME.message(), false).length === 1, 'the test message is not there once');

  const found = await until(() => call('search_mail', { connection: id, search: trial.code }),
    (v) => titled(v.messages, NAME.message(), false).length && titled(v.messages, NAME.own(), true).length);
  if (!found.ok) { wrong('search_mail', 'answer', found); return; }
  if (!found.there) { open('search_mail', 'answer', 'the test message or your own draft is not found yet'); return; }
  answered('search_mail', found, (v) => v.messages.every((m) => !titled([m], NAME.blocked(), true).length), 'a blocked draft exists');

  const message = titled(found.value.messages, NAME.message(), false)[0].reference;
  const read = await call('read_mail', { connection: id, message });
  answered('read_mail', read, (v) => v.message.text.includes(trial.code) && v.message.subject === NAME.message());
  const attachments = await call('list_attachments', { connection: id, message });
  if (answered('list_attachments', attachments, (v) => v.attachments.some((a) => a.kind === 'file' && a.name === NAME.attachment()))) {
    const file = attachments.value.attachments.find((a) => a.kind === 'file' && a.name === NAME.attachment());
    saved('fetch_attachment', await fetched('fetch_attachment', { connection: id, attachment: file.reference }, trial.files.attachment));
  }
  if (!on('mail_drafts') && read.ok) refusedWith('edit_draft, a message it has read', await call('edit_draft', { connection: id, draft: read.value.message.reference, text: 'overwritten' }), 'not_allowed');
  if (on('mail_drafts')) await checkDrafts(id, read, titled(found.value.messages, NAME.own(), true)[0].reference, titled(found.value.messages, NAME.agent(), true));
}

async function checkDrafts(id, received, ownReference, earlier) {
  const read = (reference) => call('read_mail', { connection: id, message: reference });
  const text = (n) => `${trial.code}\nWritten by the trial, version ${n}. Nobody should send this.`;
  const holds = (v, n) => v.message.draft === true && v.message.subject === NAME.agent() && v.message.text.replaceAll('\r', '').includes(text(n)) &&
    v.message.to.length === 1 && v.message.to[0].address === NOBODY;

  // At most one draft for the whole trial: the connection cannot delete one,
  // so an interrupted run's draft is taken up again.
  if (!earlier.length && trial.draft && !options['no-draft-there']) {
    const again = await until(() => call('search_mail', { connection: id, search: trial.code }), (v) => titled(v.messages, NAME.agent(), true).length);
    if (!again.ok) { wrong('create_draft', 'answer', again); return; }
    earlier = titled(again.value.messages, NAME.agent(), true);
    if (!earlier.length) {
      open('create_draft', 'answer', 'an earlier run may have made it: look in Drafts, and if it is not there, add --no-draft-there');
      return;
    }
  }
  let reference;
  if (earlier.length > 1) { fail('create_draft', 'one draft', 'there are several'); return; }
  if (earlier.length) {
    const now = await read(earlier[0].reference);
    if (!now.ok) { wrong('create_draft', 'answer', now); return; }
    pass('create_draft', 'answer', 'made by an earlier run');
    reference = now.value.message.reference;
  } else {
    trial.draft = true; // before the call: its answer can be lost
    save();
    const made = await call('create_draft', { connection: id, subject: NAME.agent(), text: text(0), to: [NOBODY] });
    if (!answered('create_draft', made, (v) => typeof v.draft === 'string')) return;
    reference = made.value.draft;
    answered('the draft as written', await read(reference), (v) => holds(v, 0));
  }
  const n = trial.edits = (trial.edits || 0) + 1;
  save();
  const edited = await call('edit_draft', { connection: id, draft: reference, text: text(n), to: [NOBODY] });
  if (!edited.ok && UNSETTLED.includes(edited.word)) { trial.unsettledAt = Date.now(); save(); }
  // The companion holds back a draft whose last change got no answer.
  if (!edited.ok && edited.word === 'changed' && Date.now() - trial.unsettledAt < 150e3) {
    open('edit_draft', 'answer', 'an earlier change may still be on its way: try again in three minutes');
  } else if (answered('edit_draft', edited, (v) => typeof v.draft === 'string')) {
    refusedWith('edit_draft, from an old look at it', await call('edit_draft', { connection: id, draft: reference, text: 'overwritten' }), 'changed');
    answered('the draft as edited', await read(edited.value.draft), (v) => holds(v, n));
  }

  // The person's own text, and mail somebody sent, are not the agent's.
  if (received.ok) refusedWith('edit_draft, on a received message', await call('edit_draft', { connection: id, draft: received.value.message.reference, text: 'overwritten' }), 'not_agents_draft');
  const before = await read(ownReference);
  if (!before.ok) { wrong('edit_draft, on your own draft', 'not_agents_draft', before); return; }
  refusedWith('edit_draft, on your own draft', await call('edit_draft', { connection: id, draft: before.value.message.reference, text: 'overwritten' }), 'not_agents_draft');
  answered('your own draft', await read(ownReference), (v) => v.message.text === before.value.message.text && v.message.draft === true, 'changed');
}

// checkStopped: after access was taken away outside the person's own
// switches, everything that starts something must be refused, and for that
// reason. It only reads: if access is still there, nothing is left behind.
async function checkStopped() {
  if (!trial.connection) refuse('Run check with something allowed first, so that there is access to take away.');
  const id = trial.connection, word = ENDINGS[options.stopped];
  const calls = [['find_sites', { search: trial.site }], ['search_files', { search: trial.code }], ['recent_mail', {}], ['search_mail', { search: trial.code }]]
    .filter(([name]) => trial.mail || !name.includes('mail'));
  for (const [name, args] of calls) {
    const got = await call(name, { connection: id, ...args });
    if (got.ok) fail(name, word, 'answered');
    // An outage says the same, so this word alone is not the proof.
    else if (got.word === word && word === 'unavailable') open(name, word, 'refused; counts when the next check passes with the file back');
    else if (got.word === word) pass(name, word);
    else open(name, word, got.word === 'not_allowed' ? 'its switch is off, which proves nothing here' : got.word);
  }
}

// --- commands ------------------------------------------------------------

function choiceNow(allowed) {
  if (allowed.length) return CHOICES.find((c) => c.allowed.length && same(c.allowed, allowed))?.key;
  return wanted().filter((c) => c.allowed.length).every((c) => trial.covered.includes(c.key)) ? 'off-again' : 'off';
}
const wanted = () => CHOICES.filter((c) => trial.mail || !c.mail);

async function init() {
  const { site, library, account, mail } = options;
  if (!site || !library || !account || !['test-mailbox', 'none'].includes(mail)) refuse('init needs --site NAME --library NAME --account ADDRESS and --mail test-mailbox or --mail none.');
  if (fs.existsSync(home)) refuse('A trial has already been started here. End it with finish.');
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  fs.chmodSync(home, 0o700);
  await lock();
  fs.mkdirSync(upload, { mode: 0o700 });
  trial = { version: 1, code: 'ohtrial' + randomBytes(6).toString('hex'), site, library, account: sha256(account.toLowerCase()), mail: mail === 'test-mailbox', files: {}, covered: [], moments: {}, ended: [], runs: [] };
  const make = (key, bytes) => {
    trial.files[key] = { size: bytes.length, sha256: sha256(bytes) };
    fs.writeFileSync(join(upload, NAME[key]()), bytes, { mode: 0o600, flag: 'wx' });
  };
  make('small', Buffer.from(`${trial.code}\nA file of the Habitat trial. It holds nothing else.\n`));
  make('large', randomBytes(45 << 20));
  make('over', Buffer.alloc((50 << 20) + 1));
  if (trial.mail) make('attachment', Buffer.from(`${trial.code}\nAn attachment of the Habitat trial.\n`));
  save();
  say(`Trial ${trial.code} has been started. The files are in ${upload.startsWith(homedir() + '/') ? '~' + upload.slice(homedir().length) : 'to-upload of the --state directory'}.`);
  say();
  say('Prepare by hand, as the test account:');
  say('1. Upload the files "small", "large" and "over limit" to the TOP of the reserved library. Keep their names.');
  if (trial.mail) {
    say(`2. Send the test mailbox a message with the subject "${NAME.message()}", the text "${trial.code}" and the file "attachment".`);
    say(`3. In the test mailbox, write and save a draft with the subject "${NAME.own()}" and any harmless text. Do not send it.`);
  }
  say('Then leave every switch off in Settings, Data for agents, and run check.');
}

function next() {
  const missing = wanted().find((c) => !trial.covered.includes(c.key));
  if (missing) return `Set the switches to: ${missing.text}. Then run check.`;
  const moment = Object.keys(MOMENTS).find((m) => !trial.moments[m]);
  if (moment) return `Allow something, and run check --moment ${moment} ${MOMENTS[moment]}.`;
  if (!trial.ended.includes('consent')) return 'Allow everything, have the consent withdrawn in Entra, restart the companion, and run check --stopped consent.';
  if (!trial.ended.includes('application')) return 'Sign in again and run check. Move the application file aside, run check --stopped application, move it back, and run check within half an hour.';
  return 'Everything has been tried. Do the checks by eye, clean up, and run finish.';
}

function byEye(allowed) {
  say();
  say('Check by eye:');
  if (allowed.includes('mail_drafts')) {
    say('- Outlook, Drafts: one agent draft, to an address that cannot exist. Your own draft is as you wrote it.');
    say('- Outlook, Sent items and Outbox: nothing from the trial.');
  }
  if (allowed.includes('files_read')) say('- The reserved library: the files you uploaded are unchanged and nothing has been added.');
  if (!allowed.length) say('- Entra or Graph logs, if you have them: no request by the application during this check. A refusal here should never reach Microsoft.');
  say('- Settings, Data for agents: the switches are where you left them.');
}

async function check() {
  if (options.moment !== undefined && !Object.hasOwn(MOMENTS, options.moment)) refuse(`--moment is one of ${Object.keys(MOMENTS).join(', ')}.`);
  if (options.stopped !== undefined && !Object.hasOwn(ENDINGS, options.stopped)) refuse(`--stopped is one of ${Object.keys(ENDINGS).join(', ')}.`);
  if (options.stopped && options.moment) refuse('--stopped and --moment are separate checks.');
  const release = sha256(relayFile());
  if (options.moment === 'upgrade' && (!trial.release || trial.release === release)) refuse('The installed release is the one the earlier checks ran on, so this is not after an upgrade.');
  // Stamped before the calls, so that an interrupted check counts as use.
  const lastUse = trial.usedAt ?? 0;
  if (options.moment === 'eight-hours' && !(trial.runs.some((r) => r.access) && Date.now() - lastUse >= EIGHT_HOURS)) refuse('The latest check that used the connection must be eight hours old, and one must have passed.');
  if (trial.running) say('The previous check was interrupted. It does not count, and this one starts from the beginning.');
  emptyWork();
  fs.mkdirSync(work, { recursive: true, mode: 0o700 });
  trial.running = true;
  save();

  let allowed = [], problem;
  try {
    if (options.stopped) { trial.usedAt = Date.now(); save(); await checkStopped(); }
    else {
      const c = await connection();
      if (c.allowed.includes('calendar_read')) refuse('Leave calendar reading off for this file and mail trial.');
      allowed = SWITCHES.filter((s) => c.allowed.includes(s));
      if (c.state !== 'ready') refuse('The connection needs a new sign-in. If that is what you are testing, use --stopped consent.');
      if (allowed.length && !trial.covered.includes('off')) refuse('The trial starts with every switch off. Turn them off and run check.');
      if (options.moment && !allowed.length) refuse('With nothing allowed this shows nothing about the moment. Allow something first.');
      trial.connection = c.id;
      if (allowed.length) trial.usedAt = Date.now();
      save();
      say(`Allowed now: ${allowed.length ? allowed.join(', ') : 'nothing'}`);
      await checkTools();
      await checkFiles(c.id, allowed);
      await checkMail(c.id, allowed);
      const after = await connection();
      if (after.state !== 'ready' || !same(after.allowed, c.allowed)) open('the switches during the check', 'unchanged', 'run it again');
    }
  } catch (e) {
    if (!(e instanceof Refused) && !(e instanceof Interrupted)) throw e;
    problem = e;
  } finally {
    emptyWork();
  }
  const counts = rows.length ? printTable() : { pass: 0, fail: 0, open: 0 };
  if (problem instanceof Interrupted) { say('Interrupted. This check does not count.'); return EXIT.incomplete; } // trial.running stays
  delete trial.running;
  const good = !problem && !counts.fail && !counts.open;
  trial.runs.push({ at: Date.now(), access: good && allowed.length > 0, stopped: options.stopped, moment: options.moment, ...counts });
  const key = options.stopped ? undefined : choiceNow(allowed);
  if (options.stopped === 'application') {
    trial.refusedAt = !problem && rows.length && rows.every((r) => r.word.startsWith('refused;')) ? Date.now() : undefined;
  } else if (options.stopped) {
    if (good && !trial.ended.includes(options.stopped)) trial.ended.push(options.stopped);
  } else if (allowed.length) {
    if (good && Date.now() - trial.refusedAt < 30 * 60e3 && !trial.ended.includes('application')) trial.ended.push('application');
    delete trial.refusedAt;
  }
  // What once passed and now fails has not passed.
  if (counts.fail) {
    trial.covered = trial.covered.filter((k) => k !== key);
    if (options.moment) delete trial.moments[options.moment];
    trial.ended = trial.ended.filter((k) => k !== options.stopped);
  }
  if (good && !options.stopped) {
    if (key && !trial.covered.includes(key)) trial.covered.push(key);
    if (options.moment) trial.moments[options.moment] = true;
    trial.release ??= release;
    if (options.moment === 'upgrade') trial.release = release;
  }
  save();
  if (problem) { say(); say('STOPPED: ' + problem.message); return counts.fail ? EXIT.failed : EXIT.refused; }
  if (!options.stopped) byEye(allowed);
  say();
  say('Next: ' + next());
  return counts.fail ? EXIT.failed : counts.open ? EXIT.incomplete : EXIT.ok;
}

function status() {
  for (const c of wanted()) say(`${trial.covered.includes(c.key) ? 'done' : 'open'}  ${c.text}`);
  for (const [m, text] of Object.entries(MOMENTS)) say(`${trial.moments[m] ? 'done' : 'open'}  ${text}`);
  say(`${trial.ended.includes('consent') ? 'done' : 'open'}  consent withdrawn`);
  say(`${trial.ended.includes('application') ? 'done' : 'open'}  application file moved aside and back`);
  if (trial.running) say('The last check was interrupted and does not count.');
  say();
  say('Next: ' + next());
}

// finish removes this program's own traces once the person has removed
// theirs. The connection can delete nothing, which is as it should be.
async function finish() {
  emptyWork();
  const eye = trial.mail ? ['Outlook: Deleted items of the test mailbox and of the sender, and Sent items of the sender'] : [];
  eye.push('SharePoint: the recycle bin of the reserved site');
  if (!options.unchecked) {
    const c = await connection();
    if (c.state !== 'ready' || !c.allowed.includes('files_read') || trial.mail && !c.allowed.includes('mail_read')) {
      refuse(`To look for leftovers, file names${trial.mail ? ' and mail reading' : ''} must be allowed. If access is already gone, look yourself and add --unchecked.`);
    }
    trial.usedAt = Date.now();
    save();
    const left = [];
    const { entries, whole } = await reservedLibrary(c.id, false);
    if (!entries) refuse('The reserved library did not answer. Try again later, or look yourself and add --unchecked.');
    if (entries.some((e) => e.name.includes(trial.code))) left.push('files in the reserved library');
    else if (!whole) refuse('The library has more at its top than can be listed. Look yourself and add --unchecked.');
    if (trial.mail) {
      const got = await call('search_mail', { connection: c.id, search: trial.code });
      if (!got.ok) refuse('The mailbox did not answer. Try again later.');
      if (got.value.messages.some((m) => isDraft(m) && m.subject.includes(trial.code))) left.push('drafts');
      if (got.value.messages.some((m) => !isDraft(m) && m.subject.includes(trial.code))) left.push('messages');
    }
    if (left.length) {
      say(`Still there: ${left.join(', ')}. Delete them by hand, also from Deleted items, and run finish again.`);
      return EXIT.incomplete;
    }
  }
  fs.rmSync(home, { recursive: true });
  say(options.unchecked ? 'The trial\'s own files are removed. Nothing was looked for in Microsoft.' : 'No leftovers were found, and the trial\'s own files are removed.');
  say('Check by eye:');
  for (const line of eye) say('- ' + line);
  say('- Settings, Data for agents: turn everything off or disconnect.');
  return EXIT.ok;
}

const USAGE = `trial-microsoft-protected.mjs COMMAND
  init --site NAME --library NAME --account ADDRESS --mail test-mailbox|none
  check [--moment upgrade|certificate|eight-hours] [--no-draft-there]
  check --stopped consent|application|rule|disconnected   after access was taken away that way
  status
  finish [--unchecked]
Common: --state DIRECTORY, --relay PROGRAM, --wait SECONDS (for Microsoft's index)
Exit: 0 passed, 1 something failed, 2 refused to run, 3 not complete`;

async function main() {
  const [command, ...rest] = positionals;
  const commands = { init, check, status, finish };
  if (options.help || rest.length || !Object.hasOwn(commands, command ?? '')) { say(USAGE); return options.help && positionals[0] !== '?' ? EXIT.ok : EXIT.refused; }
  if (process.getuid() === 0) refuse('Run this as the test person\'s own account, not as root.');
  if (!isAbsolute(home) || !isAbsolute(options.relay) || !/^\d{1,4}$/.test(options.wait)) refuse('--state and --relay take absolute paths, and --wait seconds.');
  process.umask(0o077);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { interrupted = true; running?.kill('SIGKILL'); });
  if (command !== 'init') { load(); if (command !== 'status') await lock(); }
  return await commands[command]() ?? EXIT.ok;
}

try {
  process.exitCode = await main();
} catch (e) {
  // Never the error itself: it could carry a path or an answer.
  say(e instanceof Refused ? e.message : e instanceof Interrupted ? 'Interrupted.' : 'The trial program itself failed. Nothing it saw is shown here.');
  process.exitCode = e instanceof Refused ? EXIT.refused : EXIT.incomplete;
}
