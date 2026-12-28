// Load before Pi. Fail just the selected native append, without substituting
// a session manager or relying on file permissions (which also affect reload).
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const append = fs.appendFileSync;
let hit = false;
fs.appendFileSync = (path, data, ...args) => {
  if (hit || path !== process.env.MEMORY_SESSION_FILE || typeof data !== 'string') return append(path, data, ...args);
  const marker = process.env.MEMORY_FAULT_TEXT ?? 'FAULT: workshop note';
  if (!data.includes(marker)) return append(path, data, ...args);
  const entry = JSON.parse(data);
  if ((entry.message?.role ?? entry.type) !== (process.env.MEMORY_FAULT_ROLE ?? 'compaction')) return append(path, data, ...args);
  // A turn may try threshold compaction again at settlement. Keep failing
  // the rejected note, but fail ordinary messages only once.
  hit = entry.type !== 'compaction';
  if (process.env.OH_TEST_SESSION_TMPFS && hit) {
    // Leave one block for the native append to write before the kernel fails
    // it. Release that space before the next append, not before this failure.
    const volume = process.env.OH_TEST_SESSION_TMPFS;
    const { type, blocks, bsize, bavail } = fs.statfsSync(volume);
    if (type !== 0x01021994 || blocks * bsize !== 1024 * 1024) throw new Error('test needs a private 1 MiB tmpfs');
    const filler = `${path}.filler`;
    const before = fs.statSync(path).size;
    fs.writeFileSync(filler, Buffer.alloc((bavail - 1) * bsize), { flag: 'wx' });
    try { return append(path, data, ...args); }
    catch (e) {
      console.error(`native append: ${e.code}, ${fs.statSync(path).size - before} partial bytes`);
      throw e;
    } finally {
      // Let the synchronous guard run while the volume is still full.
      queueMicrotask(() => fs.unlinkSync(filler));
    }
  }
  if (process.env.MEMORY_FAULT === 'torn') append(path, data.slice(0, data.indexOf(marker) + 6), ...args);
  throw Object.assign(new Error('synthetic native append failure'), { code: 'EIO' });
};
syncBuiltinESMExports();
