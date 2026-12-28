// Pi restores the last physical reply's model unless a later native model
// entry overrides it. Save the owner's effective choice *before* borrowing a
// model, and reassert it after the run. The temporary choice must never become
// a model/thinking selection on a branch (even one reached later by rewind).
import { AsyncLocalStorage } from 'node:async_hooks';

const scopes = new WeakMap();
const wrapped = new WeakSet();
const temporary = new AsyncLocalStorage();
const levels = new Set(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
const ownerType = 'oh-schedule-model-owner';
const restoredType = 'oh-schedule-model-restored';
const admissionId = id => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id ?? '');

function guardSelectionWrites(manager) {
  if (wrapped.has(manager)) return;
  for (const name of ['appendModelChange', 'appendThinkingLevelChange']) {
    const append = manager[name];
    if (typeof append !== 'function') throw new Error('schedule_model_unavailable');
    manager[name] = function (...args) {
      const call = temporary.getStore();
      if (!call?.active || call.manager !== this) return append.apply(this, args);
    };
  }
  wrapped.add(manager);
}

// _startRun records live thinking between preparing and prompting, not only
// inside the setter. Scope that pinned writer call as well. A native test
// inspects model/thinking entries and restarts the pinned Pi on the same file.
export function withScheduleSelection(ctx, admission, send) {
  const scope = scopes.get(ctx.sessionManager);
  if (scope?.id !== admission || scope.busy || !scope.call.active ||
      ctx.model?.provider !== scope.borrowed?.provider || ctx.model?.id !== scope.borrowed?.model ||
      scope.borrowed?.thinking !== scope.readThinking()) return false;
  temporary.run(scope.call, send);
  return true;
}

function pendingOwner(ctx) {
  const last = ctx.sessionManager.getBranch().findLast(e => e.customType === ownerType || e.customType === restoredType);
  return last?.customType === ownerType ? last.data : null;
}

async function select(pi, ctx, model, thinking, call, restore) {
  return temporary.run(call, async () => {
    if (!restore || ctx.model?.provider !== model.provider || ctx.model?.id !== model.id) {
      if (!await pi.setModel(model)) return false;
    }
    if (thinking) pi.setThinkingLevel(thinking);
    return ctx.model?.provider === model.provider && ctx.model?.id === model.id && (!thinking || pi.getThinkingLevel() === thinking);
  });
}

function recordRestoration(pi, ctx, scope) {
  const { model, id, replacementThinking } = scope;
  // Reassert the owner selection for Pi's native resume. An ordinary
  // restoration preserves inheritance; an explicit replacement saves both
  // choices even when no prompt will follow this startup.
  const manager = ctx.sessionManager;
  const previous = manager.getBranch().findLast(e => e.type === 'model_change' || e.message?.role === 'assistant');
  if ((previous?.provider ?? previous?.message?.provider) !== model.provider ||
      (previous?.modelId ?? previous?.message?.model) !== model.id) {
    manager.appendModelChange(model.provider, model.id);
  }
  if (replacementThinking) manager.appendThinkingLevelChange(replacementThinking);
  pi.appendEntry(restoredType, { admission_id: id });
}

export async function recoverScheduleSelection(pi, ctx, owner, explicitReplacement = false) {
  if (!owner || !admissionId(owner.admission_id) || !levels.has(owner.thinking)) return false;
  const manager = ctx.sessionManager;
  const model = ctx.modelRegistry.find(owner.provider, owner.model);
  if (!model) return false;
  try {
    guardSelectionWrites(manager);
    const call = { manager, active: true };
    try {
      if (!await select(pi, ctx, model, owner.thinking, call, true)) return false;
    } finally {
      call.active = false;
    }
    recordRestoration(pi, ctx, { id: owner.admission_id, model, replacementThinking: explicitReplacement ? owner.thinking : undefined });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleModelScope(pi, ctx, q, nativeSettle = false) {
  const manager = ctx.sessionManager;
  const restore = q.op === 'schedule_model_restore';
  if (!admissionId(q.admission_id)) return { applied: false };
  let scope = scopes.get(manager);
  if (!scope && restore) return { applied: pendingOwner(ctx)?.admission_id !== q.admission_id };
  // The trusted native settlement hook runs before Pi becomes idle and
  // before deferred extension actions can start a different turn.
  if (!(nativeSettle && restore) && !ctx.isIdle() || !restore && ctx.hasPendingMessages()) return { applied: false };
  if (!scope) {
    if (!ctx.model || !levels.has(pi.getThinkingLevel())) return { applied: false };
    try {
      guardSelectionWrites(manager);
      scope = { id: q.admission_id, model: ctx.model, thinking: pi.getThinkingLevel(), call: { manager, active: true } };
      // An old branch can lack the entry Pi otherwise fills on startup.
      // Anchor that unchanged owner value before a scoped reply exists.
      if (!manager.getBranch().some(e => e.type === 'thinking_level_change')) manager.appendThinkingLevelChange(scope.thinking);
      pi.appendEntry(ownerType, { admission_id: scope.id, provider: scope.model.provider, model: scope.model.id, thinking: scope.thinking });
      scopes.set(manager, scope);
    } catch {
      return { applied: false };
    }
  }
  if (scope.id !== q.admission_id || scope.busy) return { applied: false };
  scope.busy = true;
  try {
    const model = restore ? scope.model : ctx.modelRegistry.find(q.provider, q.model);
    const thinking = restore ? scope.thinking : q.thinking;
    if (!model || (thinking !== '' && !levels.has(thinking)) || !await select(pi, ctx, model, thinking, scope.call, restore)) return { applied: false };
    const selection = { provider: model.provider, model: model.id, thinking: pi.getThinkingLevel() };
    if (restore) {
      scope.call.active = false;
      recordRestoration(pi, ctx, scope);
      scopes.delete(manager);
    } else {
      scope.borrowed = selection;
      scope.readThinking = () => pi.getThinkingLevel();
    }
    return { applied: true, model: selection };
  } catch {
    return { applied: false };
  } finally {
    scope.busy = false;
  }
}
