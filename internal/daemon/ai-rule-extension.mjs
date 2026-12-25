// The site's rule on AI routes at the start of a run Pi begins by itself: a
// process that ended, a wake, a participant's message. The daemon refuses a
// person's own message before it gets here. A run that has started is never
// interrupted: the check is made once, before its first request.
import { execFile } from 'node:child_process';

const host = '/* host binary */';
// "operator" in a multiplayer conversation, which runs on the installation's key.
const key = '/* key owner */';
const language = '/* language */';
const unread = language === 'fi'
  ? 'Habitat ei voinut tarkistaa sivuston sääntöjä, joten tätä vuoroa ei ajettu. Pyydä apua ylläpitäjältä.'
  : 'Habitat could not check this site’s rules, so this turn was not run. Ask your administrator.';

function check(run, args, options) {
  return new Promise(resolve => {
    run(host, args, options, (error, stdout) => {
      if (error) {
        console.error(`open-habitat: site rule check failed (code=${error.code ?? ''} signal=${error.signal ?? ''} killed=${!!error.killed})`);
        return resolve(null);
      }
      try {
        const reply = JSON.parse(stdout);
        resolve(typeof reply?.message === 'string' && reply.message ? reply : undefined);
      } catch {
        console.error('open-habitat: site rule check returned unreadable output');
        resolve(null);
      }
    });
  });
}

export async function routeRule(model, run = execFile) {
  const args = ['pi-turn-rule', key, model.provider, model.id];
  const options = {
    cwd: '/', env: { HOME: process.env.HOME ?? '' }, encoding: 'utf8', timeout: 20000, maxBuffer: 16 * 1024,
  };
  // A loaded machine can fail one spawn or answer; a second attempt needs no
  // model and costs nothing before a person is told their turn did not run.
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await check(run, args, options);
    if (result !== null) return result;
  }
  return { message: unread, refusal: { provider: model.provider, model: model.id, reason: 'unavailable' } };
}

export default function install(pi, rule = routeRule) {
  let running = false;
  pi.on('before_agent_start', async (_event, ctx) => {
    const off = ctx.model && await rule(ctx.model);
    if (!off) { running = true; return; }
    // Pi stops the run before its first request, and keeps the message that
    // started it and this one in the conversation.
    ctx.abort();
    return { message: { customType: 'oh-ai-rule', content: off.message, display: true, details: off.refusal } };
  });
  // A compaction inside an admitted run belongs to it. One outside asks a
  // model on its own.
  pi.on('session_before_compact', async (_event, ctx) => {
    if (running || !ctx.model || !await rule(ctx.model)) return;
    return { cancel: true };
  });
  pi.on('agent_settled', () => { running = false; });
}
