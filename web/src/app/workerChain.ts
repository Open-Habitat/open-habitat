import type { Spinoff } from "./spinoffs";

/** One continuation chain, oldest worker first. Active is the last worker
 * known to the inventory: its state, question, waits, attention and time
 * stand for the row. */
export type WorkerChain = {
  key: string;
  members: Spinoff[];
  active: Spinoff;
  /** 1-based position of the active worker in the chain. */
  index: number;
};

/** Group workers by Taskfleet's optional predecessor/successor links. A run
 * without a known link is a chain of one, so an older Taskfleet looks exactly
 * as it did. */
export function workerChains(runs: Spinoff[]): WorkerChain[] {
  const byId = new Map<string, Spinoff>();
  let duplicate = false;
  for (const run of runs) {
    if (run.run_id && byId.has(run.run_id)) duplicate = true;
    if (run.run_id && !byId.has(run.run_id)) byId.set(run.run_id, run);
  }
  if (duplicate) {
    const seen = new Set<string>();
    return runs.map((run, n) => {
      const key = seen.has(run.run_id) ? `${run.run_id}#${n}` : run.run_id;
      seen.add(run.run_id);
      return { key, members: [run], active: run, index: 1 };
    });
  }
  const adj = new Map<string, Set<string>>();
  const next = new Map<string, string>();
  const prev = new Map<string, string>();
  const connect = (a: string, b: string) => {
    if (!a || !b || a === b || !byId.has(a) || !byId.has(b)) return;
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)?.add(b);
    adj.get(b)?.add(a);
  };
  // Taskfleet writes predecessor_run_id when a continuation create starts,
  // including a refused attempt that never became a worker, while the
  // predecessor's successor_run_id is linked only to the real successor.
  // Accept a link only when both runs name each other.
  for (const run of runs) {
    if (!byId.has(run.run_id)) continue;
    const pred = run.predecessor_run_id;
    if (!pred || pred === run.run_id) continue;
    const predecessor = byId.get(pred);
    if (!predecessor || predecessor.successor_run_id !== run.run_id) continue;
    connect(pred, run.run_id);
    if (!next.has(pred)) next.set(pred, run.run_id);
    if (!prev.has(run.run_id)) prev.set(run.run_id, pred);
  }
  const seen = new Set<string>();
  const chains: WorkerChain[] = [];
  const byCreated = (a: Spinoff, b: Spinoff) =>
    a.created_at === b.created_at
      ? a.run_id.localeCompare(b.run_id)
      : a.created_at.localeCompare(b.created_at);
  for (const run of runs) {
    if (!byId.has(run.run_id) || seen.has(run.run_id)) continue;
    const component: string[] = [];
    const stack = [run.run_id];
    seen.add(run.run_id);
    while (stack.length) {
      const id = stack.pop() as string;
      component.push(id);
      for (const n of [...(adj.get(id) ?? [])].sort())
        if (!seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
    }
    const inComp = new Set(component);
    const roots = component
      .filter((id) => {
        const p = prev.get(id);
        return !p || !inComp.has(p);
      })
      .sort((a, b) =>
        byCreated(byId.get(a) as Spinoff, byId.get(b) as Spinoff),
      );
    const visited = new Set<string>();
    const members: Spinoff[] = [];
    const walk = (root: string) => {
      for (
        let id: string | undefined = root;
        id && inComp.has(id) && !visited.has(id);
        id = next.get(id)
      ) {
        visited.add(id);
        members.push(byId.get(id) as Spinoff);
      }
    };
    for (const root of roots) walk(root);
    if (members.length < component.length) {
      const rest = component
        .filter((id) => !visited.has(id))
        .sort((a, b) =>
          byCreated(byId.get(a) as Spinoff, byId.get(b) as Spinoff),
        );
      for (const id of rest) {
        walk(id);
        if (!visited.has(id)) {
          visited.add(id);
          members.push(byId.get(id) as Spinoff);
        }
      }
    }
    if (!members.length) continue;
    const active = members[members.length - 1];
    chains.push({
      key: members[0].run_id,
      members,
      active,
      index: members.length,
    });
  }
  chains.sort((a, b) => byCreated(a.active, b.active));
  return chains;
}

/** The chain containing a run id, if the inventory names it. */
export function chainForRun(
  runs: Spinoff[],
  id: string,
): WorkerChain | undefined {
  return workerChains(runs).find((chain) =>
    chain.members.some((member) => member.run_id === id),
  );
}

/** The active worker of each chain, in chain order. */
export function activeWorkers(runs: Spinoff[]): Spinoff[] {
  return workerChains(runs).map((chain) => chain.active);
}

/** The message a worker left for its successor, else its own summary. */
export function workerMessage(run: Spinoff): string {
  const handoff = run.handoff_message?.trim();
  if (handoff) return run.handoff_message as string;
  return run.summary?.trim() ?? "";
}
