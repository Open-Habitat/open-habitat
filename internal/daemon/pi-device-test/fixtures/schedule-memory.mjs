// Proof extension only. Never loaded by Habitat. The smoke recipe also uses
// the harmless mark tool and the same persistent result replacement.
export const omitted = '[Earlier tool output omitted; original remains in history.]';
export const note = 'Workshop memory: the spare key is in the blue drawer.';
export const correction = 'Owner correction: the spare key is in the green cabinet.';

export function replaceResults(sm) {
  const branch = sm.getBranch();
  const edits = new Map(branch.filter(e => e.type === 'context_edit').map(e => [e.targetId, e.replacement]));
  for (const e of branch) {
    if (e.type === 'message' && e.message.role === 'toolResult' && !edits.has(e.id)) {
      sm.appendContextEdit(e.id, { content: [{ type: 'text', text: omitted }] });
    }
  }
}

export default function proof(pi) {
  pi.registerTool({
    name: 'mark', label: 'Mark', description: 'Return synthetic workshop data without changing anything.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    execute: async id => ({ content: [{ type: 'text', text: id === 'call_sibling'
      ? 'Sibling tool result: a brass valve.' : process.env.MEMORY_TOOL_TEXT ?? 'OLD_SPOKE_DATA: red rim' }], details: {} }),
  });
  pi.on('session_start', (_event, { sessionManager }) => {
    if (process.env.MEMORY_CLEAN) replaceResults(sessionManager);
  });
  if (process.env.MEMORY_CHECKPOINT_PROOF) {
    pi.registerCommand('proof-checkpoint', { handler(args, ctx) {
      const sm = ctx.sessionManager;
      try {
        if (!ctx.isIdle()) throw new Error('proof requires an idle session');
        const { base, cut, summary, revision } = JSON.parse(args);
        const branch = sm.getBranch();
        const previous = branch.findLast(e => e.type === 'compaction');
        if ((previous?.id ?? null) !== base) throw new Error('stale base checkpoint');
        if (previous && cut !== previous.firstKeptEntryId) throw new Error('revision changed the cut');
        if (!branch.some(e => e.id === cut && e.message?.role === 'user')) throw new Error('unknown fixture cut');
        const id = sm.appendCompaction(summary, cut, 0, { proof: 'exact', revision }, true);
        ctx.ui.notify(JSON.stringify({ id }));
      } catch (error) {
        ctx.ui.notify(JSON.stringify({ error: error.message, leaf: sm.getLeafId() }));
      }
    } });
  }
  if (process.env.MEMORY_AUTO) {
    pi.on('session_before_compact', (event, { sessionManager: sm }) => {
      const prior = sm.getBranch().findLast(e => e.type === 'compaction');
      if (process.env.MEMORY_AUTO_CANCEL || event.reason !== 'threshold' || prior?.summary !== correction ||
          prior.details?.revision !== 2 || !event.preparation.previousSummary?.includes(correction)) {
        return { cancel: true };
      }
      // The exact cut is a fixture, not a production policy. Retain the active
      // scheduled turn, including its whole tool batch and its live result.
      const start = sm.getBranch().find(e => e.type === 'message' && e.message.role === 'user' &&
        (e.message.content === 'Day 4 scheduled prompt' || e.message.content?.some?.(b => b.text === 'Day 4 scheduled prompt')));
      if (!start) return { cancel: true };
      return { compaction: {
        summary: process.env.MEMORY_FAULT ? 'FAULT: workshop note' : `${event.preparation.previousSummary}\nCondensed the older reports under window pressure.`,
        firstKeptEntryId: start.id, tokensBefore: event.preparation.tokensBefore,
        details: { ...prior.details, proof: 'automatic' },
      } };
    });
  }
}
