// Load before Pi. Fail just the selected native append, without substituting
// a session manager or relying on file permissions (which also affect reload).
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const append = fs.appendFileSync;
fs.appendFileSync = (path, data, ...args) => {
  if (typeof data === 'string' && data.startsWith('{"type":"compaction",') && data.includes('FAULT: workshop note')) {
    if (process.env.MEMORY_FAULT === 'torn') {
      append(path, data.slice(0, data.indexOf('FAULT:') + 6), ...args);
    }
    throw Object.assign(new Error('synthetic native append failure'), { code: 'EIO' });
  }
  return append(path, data, ...args);
};
syncBuiltinESMExports();
