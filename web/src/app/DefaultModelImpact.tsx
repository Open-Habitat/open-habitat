import { useNavigate } from "react-router";
import { DefaultModelConsequences } from "../components/DefaultModelConsequences";
import { modelDisplayName } from "../components/modelPresentation";
import { useSessionPreferences } from "./accountPreferences";
import { usePiModels } from "./PiModels";
import { defaultModelImpact } from "./scheduleDefaultImpact";
import { useSchedules } from "./schedules";

export function DefaultModelImpact({
  pair,
  summary,
  busy,
  onConfirm,
  onCancel,
}: {
  pair: string;
  summary?: boolean;
  busy?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}) {
  const { data } = usePiModels();
  const state = useSchedules(true);
  const preferences = useSessionPreferences();
  const navigate = useNavigate();
  const schedules =
    state.kind === "failed" || preferences.error === "read"
      ? "unavailable"
      : state.kind !== "ready" || !preferences.loaded
        ? "loading"
        : defaultModelImpact(
            state.list.schedules,
            preferences.workspaceModels,
            data?.models ?? [],
          );
  return (
    <DefaultModelConsequences
      model={modelDisplayName(pair, data?.models)}
      schedules={schedules}
      summary={summary}
      busy={busy}
      onOpen={(id) =>
        void navigate(`/schedules?schedule=${encodeURIComponent(id)}`)
      }
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
