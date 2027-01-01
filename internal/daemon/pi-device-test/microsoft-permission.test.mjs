import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import companion, { permissionPrefix, permissionQuestion, permissionReasons } from '../process-extension.mjs';
import hook, { describe, guardedTools, parseTool, readEntry } from '../microsoft-permission.mjs';

// The account, folder and people are synthetic.
const address = 'aino.virtanen@contoso.test';

function home(t, relayReply) {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'ms-perm-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.pi', 'agent'), { recursive: true });
  const relay = join(dir, 'relay');
  // A stand-in for `open-habitat mcp-relay`: answers initialize and one
  // tools/call with relayReply, and records how it was started.
  writeFileSync(relay, `#!${process.execPath}
const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(join(dir, 'relay-runs'))}, JSON.stringify(process.argv.slice(2)) + '\\n');
let buf = '';
process.stdin.on('data', (c) => {
  buf += c;
  let i;
  while ((i = buf.indexOf('\\n')) >= 0) {
    const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.method === 'initialize') process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: {}, serverInfo: { name: 'x' } } }) + '\\n');
    if (m.method === 'open-habitat/teams/prepare') {
      const args = m.params.arguments;
      args.body.body.content += '<br/><br/>Example signature';
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { ticket: 'ab'.repeat(24), arguments: args } }) + '\\n');
    }
    if (m.method === 'tools/call') {
      fs.appendFileSync(${JSON.stringify(join(dir, 'relay-calls'))}, JSON.stringify(m.params) + '\\n');
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(${JSON.stringify(relayReply ?? null)}) }] } }) + '\\n');
    }
  }
});
`, { mode: 0o700 });
  const entry = (area) => ({ command: relay, args: ['mcp-relay', 'microsoft', '--account', address, '--area', area], env: {}, description: 'x' });
  writeFileSync(join(dir, '.pi', 'agent', 'mcp.json'), JSON.stringify({ mcpServers: { 'ms-admin': entry('admin'), 'ms-mail': entry('mail'), 'ms-files': entry('files'), 'ms-teams': entry('teams'), 'other': { command: '/bin/true' } } }));
  return dir;
}

function loaded() {
  const handlers = {};
  // Loading the companion registers the permission API, as in a browser
  // conversation.
  companion({ on() {}, appendEntry() {}, registerTool() {}, registerCommand() {}, events: { on() {}, emit() {} } });
  hook({ on: (name, fn) => { if (name === 'tool_call') handlers.hook = fn; } });
  return { hook: handlers.hook };
}

const ui = (answer) => {
  const asked = [];
  return { asked, ctx: { hasUI: true, ui: { confirm: async (title) => { asked.push(JSON.parse(title.slice(permissionPrefix.length))); return answer; } } } };
};

test('Pi tool names map to the area entry and the Microsoft tool', () => {
  assert.deepEqual(parseTool('mcp__ms_admin__delete_mail_folder'), { server: 'ms-admin', prefix: 'ms', area: 'admin', tool: 'delete-mail-folder' });
  assert.deepEqual(parseTool('mcp__ms2_calendar__cancel_calendar_event'), { server: 'ms2-calendar', prefix: 'ms2', area: 'calendar', tool: 'cancel-calendar-event' });
  assert.deepEqual(parseTool('mcp__ms_teams__send_chat_message'), { server: 'ms-teams', prefix: 'ms', area: 'teams', tool: 'send-chat-message' });
  for (const other of ['bash', 'mcp__mine__delete_mail_folder', 'mcp__ms_other__x', 'mcp__habitat_microsoft_x__send_mail', undefined]) {
    assert.equal(parseTool(other), null);
  }
  for (const t of guardedTools) assert.match(t, /^(delete-|send-|reply-|forward-|cancel-calendar-event$|create-my-calendar-permission$|update-my-calendar-permission$|share-drive-item$|create-drive-item-share-link$)/);
});

test('the entry is read only when it is a Habitat relay entry', (t) => {
  const dir = home(t);
  assert.deepEqual(readEntry('ms-admin', dir), { command: join(dir, 'relay'), account: address });
  assert.equal(readEntry('other', dir), null);
  assert.equal(readEntry('ms2-files', dir), null);
});

test('a deletion asks with the looked-up name and count, and no is a block', async (t) => {
  const dir = home(t, { value: [{ id: 'AAMkOther', displayName: 'Muut' }, { id: 'AAMkExample', displayName: 'Laskut 2024', totalItemCount: 37, childFolderCount: 0 }] });
  const saved = process.env.HOME;
  process.env.HOME = dir;
  t.after(() => { process.env.HOME = saved; });
  const { hook } = loaded();
  const no = ui(false);
  const result = await hook({ toolName: 'mcp__ms_admin__delete_mail_folder', input: { mailFolderId: 'AAMkExample' } }, no.ctx);
  assert.deepEqual(result, { block: true, reason: permissionReasons.denied });
  assert.equal(no.asked.length, 1);
  assert.deepEqual(no.asked[0], {
    action: 'Poista postikansio ’Laskut 2024’',
    consequence: 'Kansio, sen 37 viestiä poistetaan postilaatikosta.',
    account: { provider: 'Microsoft', address },
    call: { area: 'ms-admin', tool: 'delete-mail-folder', arguments: '{"mailFolderId":"AAMkExample"}' },
  });
  // The lookup was one read through the account's admin area.
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'relay-runs'), 'utf8').trim()), ['mcp-relay', 'microsoft', '--account', address, '--area', 'admin']);
  assert.equal(JSON.parse(readFileSync(join(dir, 'relay-calls'), 'utf8').trim()).name, 'list-mail-folders');
  const yes = ui(true);
  assert.equal(await hook({ toolName: 'mcp__ms_admin__delete_mail_folder', input: { mailFolderId: 'AAMkExample' } }, yes.ctx), undefined);
});

test('a failed lookup names the item by its ID', async (t) => {
  const dir = home(t, null);
  const saved = process.env.HOME;
  process.env.HOME = dir;
  t.after(() => { process.env.HOME = saved; });
  const { hook } = loaded();
  const no = ui(false);
  await hook({ toolName: 'mcp__ms_mail__delete_mail_message', input: { messageId: 'AAMkMsg' } }, no.ctx);
  assert.equal(no.asked[0].action, 'Poista viesti (tunniste AAMkMsg)');
  assert.equal(no.asked[0].account.address, address);
});

test('without a browser the call is blocked and nothing is looked up', async (t) => {
  const dir = home(t, { value: [] });
  const saved = process.env.HOME;
  process.env.HOME = dir;
  t.after(() => { process.env.HOME = saved; });
  const { hook } = loaded();
  const result = await hook({ toolName: 'mcp__ms_admin__delete_calendar', input: { calendarId: 'c1' } }, { hasUI: false });
  assert.deepEqual(result, { block: true, reason: permissionReasons.noBrowser });
  assert.equal(existsSync(join(dir, 'relay-runs')), false);
});

test('file deletion and sharing require approval for the same account and exact call', async (t) => {
  const dir = home(t, { name: 'Budget', folder: { childCount: 3 } });
  const saved = process.env.HOME;
  process.env.HOME = dir;
  t.after(() => { process.env.HOME = saved; });
  const { hook } = loaded();
  for (const tool of ['delete-onedrive-file', 'share-drive-item', 'create-drive-item-share-link']) {
    const input = { driveId: 'drive-A', driveItemId: 'item-B', body: { scope: 'anonymous', type: 'edit', recipients: [{ email: 'person@example.test' }], roles: ['write'], sendInvitation: true } };
    const event = { toolName: `mcp__ms_files__${tool.replaceAll('-', '_')}`, input };
    const denied = ui(false);
    assert.deepEqual(await hook(event, denied.ctx), { block: true, reason: permissionReasons.denied });
    assert.equal(denied.asked.length, 1);
    assert.equal(denied.asked[0].account.address, address);
    assert.deepEqual(denied.asked[0].call, { area: 'ms-files', tool, arguments: JSON.stringify(input) });
    assert.ok(denied.asked[0].action.includes('Budget'));
    assert.equal(await hook(event, ui(true).ctx), undefined);
    assert.deepEqual(await hook(event, { hasUI: false }), { block: true, reason: permissionReasons.noBrowser });
  }
  const calls = readFileSync(join(dir, 'relay-calls'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(calls.length, 6); // no lookup when no browser can answer
  for (const call of calls) assert.deepEqual(call, { name: 'get-drive-item', arguments: { driveId: 'drive-A', driveItemId: 'item-B', select: 'name,folder' } });
});

test('every Teams send asks with the chat or channel and the text, and is blocked without a browser', async (t) => {
  const dir = home(t, { topic: 'Tarjous Q1', displayName: 'Myynti', members: [{ displayName: 'Maija Meikäläinen' }, { displayName: 'Matti Malli' }], from: { user: { displayName: 'Maija Meikäläinen' } } });
  const saved = process.env.HOME;
  process.env.HOME = dir;
  t.after(() => { process.env.HOME = saved; });
  const { hook } = loaded();
  const body = { body: { contentType: 'html', content: '<p>Hei <at id="0">Maija</at>, tarjous on liitteenä.</p>' } };
  for (const [tool, input] of [
    ['send-chat-message', { chatId: '19:chat', body }],
    ['send-channel-message', { teamId: 'team-A', channelId: '19:channel', body }],
    ['reply-to-channel-message', { teamId: 'team-A', channelId: '19:channel', chatMessageId: 'msg-1', body }],
  ]) {
    const event = { toolName: `mcp__ms_teams__${tool.replaceAll('-', '_')}`, input };
    const denied = ui(false);
    assert.deepEqual(await hook(event, denied.ctx), { block: true, reason: permissionReasons.denied });
    assert.equal(denied.asked.length, 1);
    assert.equal(denied.asked[0].account.address, address);
    const preparedText = body.body.content + '<br/><br/>Example signature';
    const preparedArgs = { ...input, body: { body: { ...body.body, content: preparedText } } };
    assert.deepEqual(denied.asked[0].call, { area: 'ms-teams', tool, arguments: JSON.stringify(preparedArgs) });
    assert.deepEqual(denied.asked[0].preview, { text: preparedText, warnings: ['mentions', 'format'] });
    assert.equal(denied.asked[0].teams_ticket, 'ab'.repeat(24));
    assert.equal(input.body, body);
    assert.equal(await hook(event, ui(true).ctx), undefined);
    assert.equal(input.body, 'oh-teams:' + 'ab'.repeat(24));
    assert.deepEqual(await hook(event, { hasUI: false }), { block: true, reason: permissionReasons.noBrowser });
  }
  // Each lookup went through the same account's teams relay.
  const runs = readFileSync(join(dir, 'relay-runs'), 'utf8').trim().split('\n').map(JSON.parse);
  for (const run of runs) assert.deepEqual(run, ['mcp-relay', 'microsoft', '--account', address, '--area', 'teams']);
});

test('Teams previews preserve short and multi-paragraph text on all three send paths', async () => {
  const texts = ['Hello!', '  Opening.\n\n' + 'Long unbroken line: ' + 'x'.repeat(260) + '\n\nCancel the event.  ',
    'Start\n\n' + 'Another paragraph.\n\n'.repeat(80) + 'End.', 'مرحبًا بالعالم\n\nLast paragraph with literal <b>text</b> &amp;'];
  for (const tool of ['send-chat-message', 'send-channel-message', 'reply-to-channel-message']) {
    for (const text of texts) {
      const input = { body: { body: { contentType: 'text', content: text } } };
      const description = await describe(tool, input, async () => null);
      const q = permissionQuestion({ ...description, call: { area: 'ms-teams', tool, arguments: input } });
      assert.deepEqual(q.preview, { text, warnings: [] });
      assert.equal(input.body.body.content, text);
    }
  }
});

test('Teams explicitly warns about omitted or transformed parts', async () => {
  const tool = 'send-chat-message';
  const ask = async input => permissionQuestion({ ...await describe(tool, input, async () => null), call: { area: 'ms-teams', tool, arguments: input } }).preview;
  const text = '<p>Hi <at user-id="example">the team</at></p>\r\n\r\nمرحبا\u202eabc\u200b';
  const result = await ask({ body: { body: { contentType: 'html', content: text }, attachments: [{}], hostedContents: [{}], subject: 'An additional title' } });
  assert.deepEqual(result, { text: text.replace(/\r\n/g, '\n').replace('\u202e', '⟦U+202E⟧').replace('\u200b', '⟦U+200B⟧'), warnings: ['mentions', 'attachments', 'omitted', 'format', 'characters'] });
  const full = '😀'.repeat(4000);
  assert.deepEqual(await ask({ body: { body: { contentType: 'text', content: full } } }), { text: full, warnings: [] });
  assert.deepEqual(await ask({ body: { body: { contentType: 'text', content: full + 'End.' } } }), { text: full, warnings: ['shorter'] });
  assert.deepEqual(await ask({}), { text: '', warnings: ['omitted'] });
  assert.deepEqual(await ask({ body: { body: { contentType: 'text', content: 'Hello' } }, attachments: [{}] }), { text: 'Hello', warnings: ['omitted'] });
});

test('mail, invitations, sharing and deletion surface substantial details', async () => {
  const mailText = { contentType: 'text', content: 'First.\n\nLast.' };
  const to = Array.from({ length: 7 }, (_, i) => ({ emailAddress: { address: `user${i}@example.test` } }));
  const message = { body: mailText, toRecipients: to, bccRecipients: [{ emailAddress: { name: 'Example', address: 'hidden@example.test' } }], attachments: [{}] };
  const read = async (_area, tool) => tool === 'get-mail-message' ? { ...message, subject: 'Draft title' } : null;
  const send = await describe('send-mail', { body: { message } }, read);
  assert.deepEqual(send.preview, { text: mailText.content, warnings: ['attachments'] });
  assert.match(send.consequence, /user6@example\.test.*Piilokopio: Example <hidden@example\.test>/);
  const draft = await describe('send-draft-message', { messageId: 'draft' }, read);
  assert.deepEqual(draft.preview, { text: mailText.content, warnings: ['draft', 'attachments'] });
  assert.deepEqual((await describe('send-draft-message', { messageId: 'draft' }, async () => null)).preview, { text: '', warnings: ['draft', 'omitted'] });
  for (const tool of ['reply-mail-message', 'reply-all-mail-message', 'forward-mail-message', 'forward-calendar-event', 'cancel-calendar-event']) {
    const d = await describe(tool, { body: { comment: mailText.content } }, read);
    assert.deepEqual(d.preview, { text: mailText.content, warnings: tool.startsWith('cancel') ? [] : ['original'] });
  }
  const share = await describe('share-drive-item', { body: { recipients: to.map(r => ({ email: r.emailAddress.address })), message: mailText.content, sendInvitation: true, retainInheritedPermissions: false } }, read);
  assert.deepEqual(share.preview, { text: mailText.content, warnings: [] });
  assert.match(share.consequence, /user6@example\.test.*perityt oikeudet/);
  const deletion = await describe('delete-mail-attachment', { messageId: 'mail', attachmentId: 'file' }, read);
  assert.match(deletion.consequence, /Draft title/);
  const q = permissionQuestion({ ...deletion, action: 'x'.repeat(400), call: { area: 'ms-mail', tool: 'delete-mail-attachment' } });
  assert.deepEqual(q.preview, { text: '', warnings: ['summary'] });
});

test('the card calls out mail with no Sent copy and review gaps in flattened calendar shares', async () => {
  const read = async () => null;
  const send = 'send-mail';
  const input = { body: { Message: { Body: { ContentType: 'Text', Content: 'x'.repeat(2500) } }, SaveToSentItems: false } };
  const mail = permissionQuestion({ ...await describe(send, input, read), call: { area: 'ms-mail', tool: send, arguments: input } });
  assert.match(mail.consequence, /Kopiota ei tallenneta Lähetetyt-kansioon/);
  assert.ok(mail.call.arguments.endsWith('…') && !mail.call.arguments.includes('SaveToSentItems'));
  assert.deepEqual(mail.preview, { text: input.body.Message.Body.Content, warnings: [] });

  const role = 'delegateWithPrivateEventAccess';
  for (const [tool, args] of [
    ['create-my-calendar-permission', { emailAddress: { address: 'colleague@example.test' }, role }],
    ['update-my-calendar-permission', { calendarPermissionId: 'item', role }],
  ]) {
    assert.deepEqual((await describe(tool, args, read)).preview, { text: '', warnings: ['omitted'] });
  }
  const canonical = await describe('update-my-calendar-permission', { 'calendarPermission-id': 'permission-1', body: { role } }, read);
  assert.match(canonical.action, /permission-1/);
  assert.match(canonical.consequence, /myös yksityisissä tapahtumissa/);
  assert.deepEqual(canonical.preview.warnings, []);
});

test('Teams reads pass untouched', async () => {
  const { hook } = loaded();
  const asking = ui(false);
  for (const name of ['mcp__ms_teams__list_chats', 'mcp__ms_teams__list_chat_messages', 'mcp__ms_teams__list_channel_messages', 'mcp__ms_teams__search_query', 'mcp__ms_teams__download_bytes_to_file']) {
    assert.equal(await hook({ toolName: name, input: {} }, asking.ctx), undefined);
  }
  assert.equal(asking.asked.length, 0);
});

test('other calls pass untouched', async () => {
  const { hook } = loaded();
  const asking = ui(false);
  for (const name of ['mcp__ms_files__search_query', 'mcp__ms_files__upload_file_content', 'mcp__ms_files__create_upload_session', 'mcp__ms_files__create_onedrive_folder', 'mcp__ms_files__move_rename_onedrive_item', 'mcp__ms_files__copy_drive_item', 'mcp__ms_mail__create_draft_email', 'mcp__ms_admin__list_mail_folders', 'bash']) {
    assert.equal(await hook({ toolName: name, input: {} }, asking.ctx), undefined);
  }
  assert.equal(asking.asked.length, 0);
});

test('every guarded call reads as plain words, with lookups or without', async () => {
  const reads = {
    'get-drive-item': { name: 'Budget', folder: { childCount: 3 } },
    'get-mail-message': { subject: 'Tarjous', from: { emailAddress: { name: 'Ville' } }, toRecipients: [{ emailAddress: { name: 'Ville' } }], ccRecipients: [{ emailAddress: { address: 'liisa@contoso.test' } }] },
    'get-calendar-event': { subject: 'Palaveri', start: { dateTime: '2026-11-24T10:00:00' }, attendees: [{}, {}, {}], isOrganizer: true },
    'get-specific-calendar-event': { subject: 'Palaveri', start: { dateTime: '2026-11-24T10:00:00' }, attendees: [], isOrganizer: false },
    'get-outlook-contact': { displayName: 'Ville Virtanen' },
    'list-mail-attachments': { value: [{ id: 'a1', name: 'lasku.pdf' }] },
    'list-contact-folders': { value: [{ id: 'f1', displayName: 'Asiakkaat' }] },
    'list-calendars': { value: [{ id: 'c1', name: 'Perhe' }] },
    'list-focused-inbox-overrides': { value: [{ id: 'o1', senderEmailAddress: { address: 'uutiset@example.test' } }] },
    'list-my-calendar-permissions': { value: [{ id: 'p1', emailAddress: { name: 'Ville' } }] },
    'list-mail-folders': { value: [{ id: 'm1', displayName: 'Laskut', totalItemCount: 2, childFolderCount: 1 }] },
    'get-chat': { topic: null, members: [{ displayName: 'Maija' }, { email: 'matti@contoso.test' }] },
    'get-team': { displayName: 'Myynti' }, 'get-team-channel': { displayName: 'Yleinen' },
    'get-channel-message': { from: { user: { displayName: 'Maija' } } },
  };
  const inputs = {
    'delete-onedrive-file': { driveId: 'd', driveItemId: 'f' },
    'share-drive-item': { driveId: 'd', driveItemId: 'f', body: { recipients: [{ email: 'person@example.test' }], roles: ['write'], sendInvitation: true } },
    'create-drive-item-share-link': { driveId: 'd', driveItemId: 'f', body: { type: 'edit', scope: 'anonymous' } },
    'delete-mail-message': { messageId: 'x' }, 'delete-mail-attachment': { messageId: 'x', attachmentId: 'a1' },
    'send-mail': { body: { Message: { subject: 'Hei', toRecipients: [{ emailAddress: { address: 'ville@contoso.test' } }] } } },
    'send-draft-message': { messageId: 'x' }, 'reply-mail-message': { messageId: 'x', body: {} }, 'reply-all-mail-message': { messageId: 'x', body: {} },
    'forward-mail-message': { messageId: 'x', body: { ToRecipients: [{ emailAddress: { address: 'a@b.test' } }, { emailAddress: { name: 'Bea' } }] } },
    'delete-calendar-event': { eventId: 'e' }, 'delete-specific-calendar-event': { calendarId: 'c', eventId: 'e' }, 'cancel-calendar-event': { eventId: 'e', body: {} },
    'forward-calendar-event': { eventId: 'e', body: { ToRecipients: [{ emailAddress: { address: 'a@b.test' } }] } },
    'delete-outlook-contact': { contactId: 'k' }, 'delete-mail-folder': { mailFolderId: 'm1' }, 'delete-focused-inbox-override': { inferenceClassificationOverrideId: 'o1' },
    'delete-calendar': { calendarId: 'c1' }, 'create-my-calendar-permission': { body: { emailAddress: { name: 'Ville', address: 'ville@contoso.test' }, role: 'read' } },
    'update-my-calendar-permission': { calendarPermissionId: 'p1', body: { role: 'write' } }, 'delete-my-calendar-permission': { calendarPermissionId: 'p1' },
    'delete-contact-folder': { contactFolderId: 'f1' },
    'send-chat-message': { chatId: 'c', body: { body: { contentType: 'html', content: '<b>Hei</b> &amp; kiitos' } } },
    'send-channel-message': { teamId: 't', channelId: 'ch', body: { body: { content: '' } } },
    'reply-to-channel-message': { 'team-id': 't', 'channel-id': 'ch', 'chatMessage-id': 'm', body: {} },
  };
  assert.deepEqual(new Set(Object.keys(inputs)), guardedTools);
  for (const tool of guardedTools) {
    const looked = await describe(tool, inputs[tool], async (_area, name) => reads[name] ?? null);
    const blind = await describe(tool, inputs[tool], async () => null);
    for (const d of [looked, blind]) {
      assert.ok(d.action && d.consequence && !d.action.startsWith('Microsoft-kutsu'), `${tool}: ${JSON.stringify(d)}`);
      assert.ok(!/undefined|null|\[object/.test(d.action + d.consequence), `${tool}: ${JSON.stringify(d)}`);
    }
  }
  const chat = await describe('send-chat-message', inputs['send-chat-message'], async (_a, n) => reads[n]);
  assert.match(chat.consequence, /Maija, matti@contoso\.test/);
  assert.deepEqual(chat.preview, { text: '<b>Hei</b> &amp; kiitos', warnings: ['format'] });
  assert.equal((await describe('reply-to-channel-message', inputs['reply-to-channel-message'], async (_a, n) => reads[n])).action, 'Vastaa viestiketjuun Teams-kanavalla ’Myynti › Yleinen’');
  assert.equal((await describe('cancel-calendar-event', inputs['cancel-calendar-event'], async (_a, n) => reads[n])).consequence, 'Peruutus lähtee heti 3 osallistujalle, ja tapahtuma poistuu kalenterista.');
  assert.equal((await describe('create-my-calendar-permission', inputs['create-my-calendar-permission'], async () => null)).action, 'Jaa kalenterisi henkilölle Ville <ville@contoso.test>');
  assert.equal((await describe('forward-mail-message', inputs['forward-mail-message'], async (_a, n) => reads[n])).consequence, 'Viesti lähtee heti 2 vastaanottajalle: a@b.test, Bea.');
  // The pinned server moves a deleted message to Deleted Items, even one already there.
  assert.equal((await describe('delete-mail-message', inputs['delete-mail-message'], async (_a, n) => reads[n])).consequence, 'Viesti lähettäjältä Ville siirtyy Poistetut-kansioon, josta sen voi palauttaa.');
});
