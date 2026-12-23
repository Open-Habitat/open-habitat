// One JSON request on stdin, one JSON answer on stdout, then exit. Nothing on
// argv, in the environment or on stderr: the only other end of these pipes is
// the secrets companion that started this process.
import { ProtectedError, redeem } from './microsoft-protected.mjs';

// systemd signals the whole control group when the companion stops. Finishing
// the one bounded request lets the companion persist a rotation it paid for;
// the companion's own death still kills this process.
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(signal, () => {});

let answer;
try {
  if (process.argv.length !== 2) throw new ProtectedError('invalid');
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 2 << 20) throw new ProtectedError('invalid');
    chunks.push(chunk);
  }
  let request;
  try { request = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new ProtectedError('invalid'); }
  answer = { result: await redeem(request) };
} catch (error) {
  // An unclassified failure may have come after the request was sent.
  answer = { reason: error instanceof ProtectedError ? error.reason : 'uncertain' };
}
process.stdout.write(JSON.stringify(answer) + '\n', () => process.exit(0));
