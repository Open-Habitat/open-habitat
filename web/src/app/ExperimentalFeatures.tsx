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

const known = (id: string): id is ExperimentalFeatureId =>
  (experimentalFeatureIds as readonly string[]).includes(id);

export function ExperimentalFeatures({
  identity,
  csrf,
  administrator = false,
}: {
  identity?: string;
  csrf?: string;
  administrator?: boolean;
}) {
  const state = useAccountPreferences(identity, csrf);
  useText(experimentalFeaturesText);
  const features = experimentalFeatureCards().filter(
    ({ id }) => administrator || id !== "server-update-bell",
  );
  return (
    <ExperimentalFeaturesControl
      features={features}
      enabled={(id) => !!state.experimental[id]}
      disabled={!identity || !csrf || !state.loaded || !!state.busy}
      busy={state.busy}
      error={state.error}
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
