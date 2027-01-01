// Private, bounded stdin/stdout protocol for the same-user daemon. No secrets
// on argv and no native exceptions on stdout/stderr. `verify` answers a fixed
// state, and with ok the granted scopes, for the stored grant; without arguments a grant is imported
// and the account MSAL recorded for it is answered by its immutable identifiers.
import { MicrosoftImportError, PinCreateCollision, PinThrottled, importGrant, mailDraft, mailRead, pinBrowse, pinCreate, pinDownload, pinInventory, pinLibraries, verifyGrant } from './microsoft-native.mjs';

// Request line, READY, then GO and EOF from the daemon. Only then may the
// child do Graph I/O. DATA precedes exactly the requested number of bytes;
// only OK and clean exit after those bytes attest that the recheck passed.
const create = process.argv[2] === 'pin-create';
const fetchFile = process.argv[2] === 'pin-fetch';
if (process.argv.length === 3 && (create || fetchFile || process.argv[2] === 'pin-download')) {
  const input = process.stdin[Symbol.asyncIterator]();
  const write = bytes => new Promise((resolve, reject) => {
    process.stdout.write(bytes, error => error ? reject(error) : resolve());
  });
  async function read(limit, delimiter) {
    let buffer = Buffer.alloc(0);
    for (;;) {
      const {done, value} = await input.next();
      if (done) {
        if (delimiter) throw Error('invalid_input');
        return buffer.toString('utf8');
      }
      if (buffer.length + value.length > limit) throw Error('invalid_input');
      buffer = Buffer.concat([buffer, value]);
      if (delimiter && buffer.includes(10)) {
        if (buffer.indexOf(10) !== buffer.length - 1) throw Error('invalid_input');
        return new TextDecoder('utf-8', {fatal: true}).decode(buffer.subarray(0, -1));
      }
    }
  }
  try {
    const request = JSON.parse(await read(4096, true));
    const shape = create
      ? 'client_id,digest,drive_id,folder_id,home_account_id,local_account_id,name,parent_id,parent_path,size,tenant_id'
      : fetchFile ? 'client_id,drive_id,home_account_id,item_id,tenant_id'
      : 'client_id,drive_id,etag,home_account_id,item_id,local_account_id,parent_id,size,tenant_id';
    if (!request || Object.keys(request).sort().join(',') !== shape) throw Error('invalid_input');
    const handoff = async () => {
      await write('READY\n');
      if (await read(3, true) !== 'GO') throw Error('invalid_input');
    };
    if (create) {
      const created = await pinCreate(request, {handoff, commit: async () => {
        await write('COMMIT\n');
        if (await read(3, true) !== 'GO') throw Error('invalid_input');
      }, input: async size => {
        const bytes = Buffer.alloc(size);
        let count = 0;
        await write('INPUT\n');
        while (count < size) {
          const {done, value} = await input.next();
          if (done || count + value.length > size) throw Error('invalid_input');
          count += value.copy(bytes, count);
        }
        return bytes;
      }});
      await write(JSON.stringify(created) + '\n');
    } else {
      await pinDownload(request, {handoff, data: () => write('DATA\n'), write,
        fetched: fetchFile ? metadata => write(JSON.stringify(metadata) + '\n') : undefined});
    }
    await write('OK\n');
    process.exit(0);
  } catch (error) {
    if (error instanceof PinThrottled && error.seconds) await write(`RETRY ${error.seconds}\n`);
    if (create && error instanceof PinCreateCollision) await write('COLLISION\n');
    process.exit(1);
  }
}

const verify = process.argv.length === 3 && process.argv[2] === 'verify';
const inventory = process.argv.length === 3 && process.argv[2] === 'pin-inventory';
const browse = process.argv.length === 3 && process.argv[2] === 'pin-browse';
const libraries = process.argv.length === 3 && process.argv[2] === 'pin-libraries';
const draft = process.argv.length === 3 && process.argv[2] === 'mail-draft';
const readMail = process.argv.length === 3 && process.argv[2] === 'mail-read';
let input = '';
process.stdin.setEncoding('utf8');
try {
  for await (const chunk of process.stdin) {
    input += chunk;
    if (Buffer.byteLength(input) > (draft ? 128 << 10 : 64 << 10)) throw Error('invalid_input');
  }
  if (process.argv.length > 2 && !verify && !inventory && !browse && !libraries && !draft && !readMail) throw Error('invalid_input');
  const request = JSON.parse(input);
  if (!request || typeof request !== 'object' || Array.isArray(request)) throw Error('invalid_input');
  if (draft || readMail) {
    const answer = draft ? await mailDraft(request) : await mailRead(request);
    process.stdout.write(JSON.stringify(answer) + '\n', () => process.exit(0));
    await new Promise(() => {});
  }
  const keys = Object.keys(request).filter(key => !(verify && key === 'tool_options')).sort().join(',');
  const shapes = inventory
    ? ['client_id,drive_id,home_account_id,tenant_id', 'client_id,drive_id,home_account_id,local_account_id,tenant_id',
       'client_id,delta_link,drive_id,home_account_id,local_account_id,root_id,tenant_id']
    : libraries ? ['client_id,home_account_id,tenant_id']
    : browse ? ['client_id,drive_id,home_account_id,local_account_id,tenant_id', 'client_id,drive_id,folder_id,home_account_id,local_account_id,tenant_id']
    : verify ? ['address,client_id,tenant_id', 'client_id,home_account_id,tenant_id'] : ['client_id,refresh_token,tenant_id'];
  if (!shapes.includes(keys)) throw Error('invalid_input');
  if (verify && request.tool_options !== undefined) {
    const options = request.tool_options;
    if (!options || typeof options !== 'object' || Object.keys(options).sort().join(',') !== 'allowedScopes,enabledTools,orgMode' ||
        typeof options.orgMode !== 'boolean' || typeof options.enabledTools !== 'string' || typeof options.allowedScopes !== 'string') throw Error('invalid_input');
  }
  if (verify || inventory || browse || libraries) {
    const answer = libraries ? await pinLibraries(request) : browse ? await pinBrowse(request) : inventory ? await pinInventory(request) : await verifyGrant(request);
    // The tool's logger may hold the event loop open; exit once written.
    process.stdout.write(JSON.stringify(answer) + '\n', () => process.exit(0));
    await new Promise(() => {});
  }
  const account = await importGrant(request);
  process.stdout.write(JSON.stringify({success: true, account}) + '\n');
} catch (error) {
  const reason = error instanceof MicrosoftImportError ? error.reason
    : error?.message === 'account_mismatch' ? 'account_mismatch' : 'native_failed';
  const entra_code = error instanceof MicrosoftImportError ? error.entraCode : undefined;
  process.stdout.write(JSON.stringify({success: false, reason, entra_code}) + '\n');
  process.exitCode = 1;
}
