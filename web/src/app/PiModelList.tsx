import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import {
  canApplyListPick,
  findListModel,
  type ListPick,
  ModelListPicker,
} from "../components/ModelListPicker";
import {
  type PiProvider,
  providerPrefix,
  refused,
} from "../components/ModelPicker";
import { modelDisplayName } from "../components/modelPresentation";
import { routeOf } from "../components/modelRoutes";
import { liveText } from "../i18n";
import { chatOnlyText } from "../text/chatOnly";
import { modelsText } from "../text/models";
import {
  ModelCatalogFailure,
  ModelPickerSettingsError,
  modelPickerEmptyReason,
  pickerRoutes,
  useModelPickerServer,
} from "./modelPickerRoutes";
import type { Choice } from "./PiModelSelector";
import { usePiModels } from "./PiModels";
import { useClaudeReady } from "./useClaudeReady";

const txt = liveText(modelsText);
const chat = liveText(chatOnlyText);

/** Keep edits local until the host dismisses the picker. */
export function PiModelList({
  csrf,
  conversation = false,
  current,
  currentThinking,
  sourceLabel,
  onChoice,
  onBlocked,
  onClose,
  commitOnClose,
}: {
  csrf?: string;
  conversation?: boolean;
  /** The intended model as `provider/model`, if one was chosen. */
  current?: string;
  currentThinking?: string;
  sourceLabel?: string;
  onChoice: (choice: Choice) => void;
  onBlocked?: (blocked: boolean) => void;
  onClose: () => void;
  commitOnClose: RefObject<(() => void) | null>;
}) {
  const { data, error, refresh } = usePiModels();
  const { server, retry } = useModelPickerServer();
  const routes = server ? pickerRoutes(server) : [];
  const [draft, setDraft] = useState<ListPick & { thinking?: string }>();
  useEffect(() => {
    refresh();
  }, [refresh]);
  const claudeReady = useClaudeReady(data);
  const provider =
    (providerPrefix.exec(current ?? "")?.[1] as PiProvider | undefined) ??
    routeOf(data?.default_provider ?? undefined);
  const model = current?.replace(providerPrefix, "") ?? data?.default_model;
  const baselineThinking = currentThinking ?? data?.default_thinking ?? "off";
  const selected = draft ?? (model ? { provider, model } : undefined);
  const thinking = draft ? draft.thinking : baselineThinking;
  const unavailable = data?.catalog_status === "unavailable";
  const ready = (provider: PiProvider) =>
    provider !== "claude-bridge" || claudeReady === true;
  const chosen = data && findListModel(data.models, selected);
  const route = routes.find((r) => r.provider === selected?.provider);
  const canApply =
    !!csrf &&
    !unavailable &&
    !!route &&
    !route.unavailable &&
    canApplyListPick(chosen, ready);
  // The host calls this at dismissal, not on unmount (which may be navigation
  // or a session change). A refused or otherwise blocked draft is discarded.
  useLayoutEffect(() => {
    commitOnClose.current = () => {
      setDraft(undefined);
      if (
        canApply &&
        draft &&
        (draft.provider !== provider ||
          draft.model !== model ||
          (draft.thinking ?? "off") !== baselineThinking)
      )
        onChoice(draft);
    };
    return () => {
      commitOnClose.current = null;
    };
  }, [
    commitOnClose,
    canApply,
    draft,
    provider,
    model,
    baselineThinking,
    onChoice,
  ]);
  useEffect(() => {
    if (!data) return;
    onBlocked?.(
      refused(
        findListModel(data.models, model ? { provider, model } : undefined),
      ),
    );
  }, [data, provider, model, onBlocked]);
  if (server === null) return <ModelPickerSettingsError retry={retry} />;
  // A chosen Claude model waits for its sign-in, rather than flashing as
  // unconfirmed while the sign-in is still being read.
  const chosenProvider =
    selected?.provider ?? routeOf(data?.default_provider ?? undefined);
  if (
    !data ||
    !server ||
    (claudeReady === undefined && chosenProvider === "claude-bridge")
  )
    return error ? (
      <ModelCatalogFailure />
    ) : (
      <p className="md-note">{txt.loadingModels}</p>
    );
  return (
    <div className="ah-pi-model-selector" data-testid="model-list-picker">
      {sourceLabel && (
        <p data-testid="startup-model-source" className="md-note">
          {sourceLabel}
        </p>
      )}
      {unavailable && <ModelCatalogFailure familiarModels />}
      {data.paused_default && (
        <p className="md-note">{txt.savedDefault(data.paused_default)}</p>
      )}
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
        routes={routes}
        emptyReason={modelPickerEmptyReason(server)}
        ready={ready}
        selected={selected}
        thinking={thinking}
        busy={!csrf || unavailable}
        canCommit={!!csrf && !unavailable}
        onSelect={(pick) => {
          const supported = findListModel(data.models, pick)?.thinking_levels;
          setDraft({
            ...pick,
            thinking: supported?.includes(thinking ?? "")
              ? thinking
              : supported?.[0],
          });
        }}
        onThinking={(level) => {
          if (selected) setDraft({ ...selected, thinking: level });
        }}
        onCommit={onClose}
        beforeActions={
          conversation &&
          selected &&
          route?.registered?.interactive_only &&
          canApply ? (
            <p className="md-note" data-testid="chat-only-conversation-choice">
              {chat.next(
                modelDisplayName(
                  `${selected.provider}/${selected.model}`,
                  data.models,
                ),
              )}
            </p>
          ) : undefined
        }
      />
    </div>
  );
}
