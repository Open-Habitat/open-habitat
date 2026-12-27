import {
  ExperimentalFeaturesControl,
  experimentalFeatureCards,
} from "../components/ExperimentalFeatures";
import { useText } from "../i18n";
import { experimentalFeaturesText } from "../text/experimentalFeatures";
import {
  type ExperimentalFeatureId,
  experimentalFeatureIds,
  loadAccountPreferences,
  setExperimentalFeature,
  useAccountPreferences,
} from "./accountPreferences";
import { TaskfleetOwnerTrialStatus } from "./TaskfleetOwnerTrial";

const known = (id: string): id is ExperimentalFeatureId =>
  (experimentalFeatureIds as readonly string[]).includes(id);

export function ExperimentalFeatures({
  identity,
  csrf,
}: {
  identity?: string;
  csrf?: string;
}) {
  const state = useAccountPreferences(identity, csrf);
  useText(experimentalFeaturesText);
  return (
    <ExperimentalFeaturesControl
      features={experimentalFeatureCards()}
      enabled={(id) => !!state.experimental[id]}
      paused={(id) => state.experimentalPaused[id]}
      disabled={!identity || !csrf || !state.loaded || !!state.busy}
      busy={state.busy}
      error={state.error}
      extra={(id) =>
        id === "taskfleet-owner-pi" ? (
          <TaskfleetOwnerTrialStatus key={identity} />
        ) : null
      }
      onChange={(id, on) => {
        if (!identity || !csrf || !known(id)) return;
        void setExperimentalFeature(identity, id, on, csrf);
      }}
      onReload={
        identity && csrf
          ? () => void loadAccountPreferences(identity, csrf)
          : undefined
      }
    />
  );
}
