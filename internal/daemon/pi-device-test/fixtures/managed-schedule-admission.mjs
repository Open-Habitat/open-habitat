// Stand-in for slice C's trusted, idle admission. Only the fixture exposes a
// slash command; product code does not make the lease or operation agent input.
import { estimateTokens } from '@earendil-works/pi-coding-agent';
import { prepareScheduleMemory, reviseScheduleMemory } from '../../schedule-memory.mjs';

export default function fixture(pi) {
  pi.registerCommand('fixture-managed-memory', { handler: async (args, ctx) => {
    try {
      const { base, changes, ...input } = JSON.parse(args);
      if (base) {
        ctx.ui.notify(JSON.stringify(reviseScheduleMemory(ctx, base, changes)));
        return;
      }
      const active = new Set(pi.getActiveTools());
      const { model } = ctx;
      const outcome = await prepareScheduleMemory(ctx, {
        ...input, route: 0, routes: [{ model, reserve: 4000 }], system: ctx.getSystemPrompt(),
        tools: pi.getAllTools().filter(tool => active.has(tool.name)),
        prompt: { role: 'user', content: input.prompt, timestamp: input.now },
      }, { estimate: estimateTokens });
      ctx.ui.notify(JSON.stringify(outcome));
    } catch (error) { ctx.ui.notify(JSON.stringify({ error: error.message })); }
  } });
}
