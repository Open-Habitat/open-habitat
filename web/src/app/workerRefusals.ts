import type { Spinoffs, WorkerModelRefusal } from "./spinoffs";

export function workerRefusalId(
  run: string,
  launch: WorkerModelRefusal["launch"],
) {
  const occurrence =
    launch.kind === "resume"
      ? launch.round
      : launch.kind === "retry"
        ? launch.attempt
        : 0;
  return `worker-refusal-${run}-${launch.kind}-${occurrence}`;
}

/** A refusal can be both current and in the resident's history. A second
 * refusal for the same round updates that row; its clock time is not its ID. */
export function chatOnlyRefusals(data: Spinoffs | undefined) {
  const rows = new Map<
    string,
    {
      id: string;
      run: string;
      title: string;
      refusal: WorkerModelRefusal;
      current: boolean;
    }
  >();
  for (const run of data?.model_refusals ?? []) {
    const title =
      data?.runs.find((worker) => worker.run_id === run.run_id)?.resident
        ?.name ||
      run.title ||
      run.run_id;
    const add = (refusal: WorkerModelRefusal, current: boolean) => {
      if (refusal.code !== "model_interactive_only") return;
      const id = workerRefusalId(run.run_id, refusal.launch);
      if (!current && rows.get(id)?.current) return;
      rows.set(id, { id, run: run.run_id, title, refusal, current });
    };
    for (const refusal of run.model_refusal_history ?? []) add(refusal, false);
    if (run.model_refusal) add(run.model_refusal, true);
  }
  return [...rows.values()].sort((a, b) =>
    a.refusal.at.localeCompare(b.refusal.at),
  );
}

export function blockedHelperRefusal(
  data: Spinoffs | undefined,
  runId: string,
) {
  const refusal = data?.model_refusals?.find(
    (run) => run.run_id === runId,
  )?.model_refusal;
  return refusal?.code === "model_interactive_only" &&
    refusal.launch.kind === "resume"
    ? workerRefusalId(runId, refusal.launch)
    : undefined;
}
