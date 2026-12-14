// The current name, its author, and each successful agent intent all live in
// Pi. Compare and write in one synchronous native command, including while a
// tool is running; nothing between the check and the write can rename it.
const sourceType = 'habitat-title-source';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default function installTitle(pi) {
  const command = titleCommand; // bound by the daemon in the launch artifact
  const declined = new Map(); // a refusal must not add anything to history
  let legacyNameId;
  pi.registerCommand(command, {
    description: 'Internal Habitat native title writer',
    handler(args, ctx) {
      let request;
      try { request = JSON.parse(args); } catch { return; }
      if (!request || !uuid.test(request.nonce) || !(Date.now() < request.deadline)) return;
      const answer = (result) => ctx.ui.notify(`oh-title:${JSON.stringify({ nonce: request.nonce, ...result })}`, 'info');
      try {
        const manager = ctx.sessionManager;
        if (manager.getSessionId() !== request.session) return answer({ outcome: 'unavailable' });
        const entries = manager.getEntries();
        const name = entries.findLast(entry => entry.type === 'session_info');
        const isSource = entry => entry.type === 'custom' && entry.customType === sourceType;
        const source = entries.findLast(isSource);
        const matches = (entry, named) => named?.type === 'session_info' &&
          entry.parentId === named.id && entry.data?.nameId === named.id;
        const key = request.key;
        if (request.mode === 'observe') return answer({ outcome: 'observed', name_id: name?.id ?? '' });
        if (request.mode === 'agent') {
          if (!uuid.test(key)) return answer({ outcome: 'unavailable' });
          const prior = entries.findLast(entry => isSource(entry) && entry.data?.by === 'agent' &&
            entry.data.key === key && matches(entry, manager.getEntry(entry.parentId)));
          const receipt = prior ? { title: manager.getEntry(prior.parentId).name, outcome: 'set' } : declined.get(key);
          if (receipt) {
            const intended = prior ? receipt.title : receipt.intended;
            return answer(intended === request.title ? receipt : { outcome: 'idempotency_conflict' });
          }
          if (name && !(source && matches(source, name) && source.data.by === 'agent' && uuid.test(source.data.key))) {
            const outcome = { outcome: 'title_given', title: manager.getSessionName() ?? '' };
            declined.set(key, { ...outcome, intended: request.title });
            return answer(outcome);
          }
        } else if (request.mode === 'legacy' || request.mode === 'legacy_explicit') {
          if ((name?.id ?? '') !== request.expected || request.mode === 'legacy' && name && name.id !== legacyNameId) {
            return answer({ outcome: 'superseded' });
          }
        } else if (request.mode !== 'person') return answer({ outcome: 'unavailable' });
        pi.setSessionName(request.title);
        const named = manager.getLeafEntry();
        if (named?.type !== 'session_info' || named.name !== request.title) return answer({ outcome: 'unavailable' });
        if (request.mode === 'legacy') legacyNameId = named.id;
        else pi.appendEntry(sourceType, { by: request.mode === 'agent' ? 'agent' : 'person', nameId: named.id, ...(key ? { key } : {}) });
        return answer({ outcome: 'set', title: named.name });
      } catch {
        return answer({ outcome: 'unavailable' });
      }
    },
  });
}
