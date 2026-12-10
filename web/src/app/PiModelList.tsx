import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type ListPick, ModelListPicker } from "../components/ModelListPicker";
import {
  type PiProvider,
  providerPrefix,
  refused,
} from "../components/ModelPicker";
import { routeOf } from "../components/modelRoutes";
import { liveText } from "../i18n";
import { modelsText } from "../text/models";
import type { Choice } from "./PiModelSelector";
import { usePiModels } from "./PiModels";
import { settingsHref } from "./settingsRoute";
import { useClaudeReady } from "./useClaudeReady";

const txt = liveText(modelsText);

/** The composer's first-model choice only records the intent for the new
 * conversation; Pi's default is untouched,
 * and Valitse hands the choice to the composer. */
export function PiModelList({
  csrf,
  current,
  currentThinking,
  sourceLabel,
  onChoice,
  onBlocked,
}: {
  csrf?: string;
  /** The intended model as `provider/model`, if one was chosen. */
  current?: string;
  currentThinking?: string;
  sourceLabel?: string;
  onChoice: (choice: Choice) => void;
  onBlocked?: (blocked: boolean) => void;
}) {
  const { data, error, refresh } = usePiModels();
  const [selected, setSelected] = useState<ListPick>();
  const [thinking, setThinking] = useState<string>();
  const edited = useRef(false);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const claudeReady = useClaudeReady(data);
  // Initialize before the preloaded rows become interactive; a catalog
  // refresh must not discard a choice not yet confirmed with Valitse.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only defaults initialize selection, not observations.
  useLayoutEffect(() => {
    if (!data || edited.current) return;
    const provider =
      (providerPrefix.exec(current ?? "")?.[1] as PiProvider | undefined) ??
      data.default_provider ??
      "openai-codex";
    const model = current?.replace(providerPrefix, "") ?? data.default_model;
    setSelected(model ? { provider, model } : undefined);
    setThinking(currentThinking ?? data.default_thinking ?? "off");
  }, [
    current,
    currentThinking,
    data?.default_provider,
    data?.default_model,
    data?.default_thinking,
  ]);
  useEffect(() => {
    if (!data) return;
    const provider =
      current?.split("/")[0] ?? data.default_provider ?? "openai-codex";
    const model = current?.replace(providerPrefix, "") ?? data.default_model;
    onBlocked?.(
      refused(
        data.models.find(
          (m) => routeOf(m.provider) === provider && m.id === model,
        ),
      ),
    );
  }, [data, current, onBlocked]);
  // A chosen Claude model waits for its sign-in, rather than flashing as
  // unconfirmed while the sign-in is still being read.
  const chosenProvider =
    selected?.provider ?? routeOf(data?.default_provider ?? undefined);
  if (
    !data ||
    (claudeReady === undefined && chosenProvider === "claude-bridge")
  )
    return (
      <p className="md-note">{error ? txt.noModels : txt.loadingModels}</p>
    );
  const unavailable = data.catalog_status === "unavailable";
  const ready = (provider: PiProvider) =>
    provider !== "claude-bridge" || claudeReady === true;
  const levelsOf = (pick: ListPick) =>
    data.models.find(
      (m) => routeOf(m.provider) === pick.provider && m.id === pick.model,
    )?.thinking_levels;
  return (
    <div className="ah-pi-model-selector" data-testid="model-list-picker">
      {sourceLabel && (
        <p data-testid="startup-model-source" className="md-note">
          {sourceLabel}
        </p>
      )}
      {unavailable ? (
        <p role="alert" data-testid="model-catalog-unavailable">
          {txt.catalogUnavailable(
            <a href={settingsHref("tekoaly")}>{txt.ai}</a>,
          )}
        </p>
      ) : null}
      {data.default_model &&
      !data.models.some(
        (m) =>
          m.id === data.default_model &&
          routeOf(m.provider) === data.default_provider,
      ) ? (
        <p className="md-note">
          {txt.currentDefault(`${data.default_provider}/${data.default_model}`)}
        </p>
      ) : null}
      <ModelListPicker
        models={data.models}
        ready={ready}
        selected={selected}
        thinking={thinking}
        busy={!csrf || unavailable}
        canCommit={!!csrf && !unavailable}
        onSelect={(pick) => {
          edited.current = true;
          const supported = levelsOf(pick);
          setSelected(pick);
          setThinking((level) =>
            supported?.includes(level ?? "") ? level : supported?.[0],
          );
        }}
        onThinking={(level) => {
          edited.current = true;
          setThinking(level);
        }}
        onCommit={() => {
          if (selected)
            onChoice({
              provider: selected.provider,
              model: selected.model,
              thinking,
            });
        }}
      />
    </div>
  );
}
