import type { ScheduleImpact } from "../components/DefaultModelConsequences";
import { modelDisplayName } from "../components/modelPresentation";
import type { WorkspaceModel } from "./accountPreferences";
import type { Models } from "./PiModels";
import type { Schedule } from "./schedules";
import { fullTime } from "./scheduleWords";

/** A schedule's explicit model wins over the workspace choice. With neither,
 * Pi still resolves project settings at launch, so a forecast is conditional. */
export function defaultModelImpact(
  schedules: Schedule[],
  workspaceModels: Readonly<Partial<Record<string, WorkspaceModel>>>,
  models: Models["models"],
): ScheduleImpact[] {
  return schedules.map((s) => {
    const row = { id: s.id, name: s.name };
    if (s.model)
      return { ...row, kind: "own", model: modelDisplayName(s.model, models) };
    const workspace = workspaceModels[s.workspace_id];
    if (workspace)
      return {
        ...row,
        kind: "workspace",
        model: modelDisplayName(
          `${workspace.provider}/${workspace.model}`,
          models,
        ),
      };
    if (s.paused_by === "model") return { ...row, kind: "blocked" };
    if (s.state !== "active") return { ...row, kind: "paused" };
    return {
      ...row,
      kind: "inherits",
      next: s.next_run_at ? fullTime(s.next_run_at) : undefined,
    };
  });
}
