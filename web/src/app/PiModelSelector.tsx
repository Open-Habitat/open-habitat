import { useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { ConversationModelDetails } from "../components/ConversationModelDetails";
import { Icon } from "../components/Icon";
import {
  canApplyListPick,
  findListModel,
  type ListPick,
  ModelListPicker,
} from "../components/ModelListPicker";
import {
  backgroundExcluded,
  type PiProvider,
  providerPrefix,
  refused,
} from "../components/ModelPicker";
import { modelDisplayName } from "../components/modelPresentation";
import { routeOf } from "../components/modelRoutes";
import { QuickModelPanel } from "../components/QuickModelPicker";
import { liveText } from "../i18n";
import { modelsText } from "../text/models";
import { quickModelChoiceText } from "../text/quickModelChoice";
import { useExperimentalFeature } from "./accountPreferences";
import { DefaultModelImpact } from "./DefaultModelImpact";
import {
  ModelCatalogFailure,
  ModelPickerSettingsError,
  modelPickerEmptyReason,
  pickerRoutes,
  useModelPickerServer,
} from "./modelPickerRoutes";
import { usePiModels } from "./PiModels";
import { useQuickModelList } from "./quickModelList";
import { settingsHref } from "./settingsRoute";
import { useClaudeReady } from "./useClaudeReady";

const txt = liveText(modelsText);
const quickTxt = liveText(quickModelChoiceText);

export { loadPiModels, type Models } from "./PiModels";
export type Choice = {
  provider?: PiProvider;
  model: string;
  thinking?: string;
};
type Selection = ListPick & { thinking?: string };

/** Each surface keeps its existing apply boundary: radio changes save the
 * default, set the new-session intent, or stage a choice for restoration. */
export function PiModelSelector({
  csrf,
  scope = "default",
  open = true,
  onImpactDone,
  showDefaultRefusal = true,
  current,
  currentThinking,
  onChoice,
  onAutomatic,
  onBlocked,
}: {
  csrf?: string;
  scope?: "default" | "new" | "recovery" | "conversation" | "background";
  open?: boolean;
  onImpactDone?: () => void;
  showDefaultRefusal?: boolean;
  current?: string;
  currentThinking?: string;
  onChoice?: (choice: Choice) => void | Promise<void>;
  onAutomatic?: () => void | Promise<void>;
  onBlocked?: (blocked: boolean) => void;
}) {
  const {
    data,
    error: loadError,
    refresh,
    chooseDefault,
    defaultSlow,
    defaultRefusal,
  } = usePiModels();
  const { server, retry } = useModelPickerServer();
  const claudeReady = useClaudeReady(data);
  const quickEnabled = useExperimentalFeature("quick-model-choice");
  const quick = useQuickModelList();
  const [draft, setDraft] = useState<Selection>();
  if (!open && draft && scope === "default") setDraft(undefined);
  const [start, setStart] = useState({ current, currentThinking });
  if (
    scope === "new" &&
    (start.current !== current || start.currentThinking !== currentThinking)
  ) {
    // The parent owns the actual startup intent and can replace or reset it.
    setStart({ current, currentThinking });
    setDraft(undefined);
  }
  const [confirmed, setConfirmed] = useState(false);
  const writing = useRef(false);
  const [also, setAlso] = useState(true);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const background = scope === "background";
  const staged = scope === "recovery" || scope === "conversation";
  const appliedProvider =
    providerPrefix.exec(current ?? "")?.[1] ??
    routeOf(data?.default_provider ?? undefined);
  const appliedModel =
    current?.replace(providerPrefix, "") ??
    (background ? undefined : data?.default_model);
  const baseline = appliedModel
    ? {
        provider: appliedProvider,
        model: appliedModel,
        thinking: currentThinking ?? data?.default_thinking ?? "off",
      }
    : undefined;
  const selected = draft ?? baseline;
  const appliedBlocked =
    !!data && refused(findListModel(data.models, baseline));
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    if (data && !background) onBlocked?.(appliedBlocked);
  }, [data, background, appliedBlocked, onBlocked]);

  const routes = server ? pickerRoutes(server, background) : [];
  const ready = (provider: PiProvider) =>
    provider !== "claude-bridge" || claudeReady === true;
  const unavailable = data?.catalog_status === "unavailable";
  const canChoose = (pick: ListPick) => {
    const route = routes.find((r) => r.provider === pick.provider);
    const model = data && findListModel(data.models, pick);
    return (
      !!csrf &&
      !busy &&
      !unavailable &&
      route &&
      !route.unavailable &&
      model &&
      canApplyListPick(model, ready) &&
      !(background && backgroundExcluded(model))
    );
  };
  const differentDefault = (pick: ListPick) =>
    pick.provider !== appliedProvider || pick.model !== appliedModel;
  const chatOnly = (pick: ListPick | undefined) =>
    !!pick &&
    routes.some(
      (r) => r.provider === pick.provider && r.registered?.interactive_only,
    );
  const needsPreview = (pick: ListPick) =>
    differentDefault(pick) && chatOnly(pick);
  const recoveryChatOnly = scope === "recovery" && chatOnly(selected);
  const preview =
    scope === "default" && open && draft && needsPreview(draft)
      ? draft
      : undefined;
  const writeDefault = (choice: Selection) => {
    setDraft(undefined);
    void saveDefault(choice).then(
      (outcome) => {
        if (outcome === "confirmed") void onChoice?.(choice);
      },
      () => {},
    );
  };
  const saveDefault = async (choice: Selection) => {
    if (!csrf) throw Error("unavailable");
    const outcome = await chooseDefault(choice, csrf);
    if (outcome === "refused") throw Error("refused");
    return outcome;
  };
  const commit = async (choice: Selection | "automatic") => {
    if (
      writing.current ||
      !csrf ||
      (choice !== "automatic" && !canChoose(choice))
    )
      return;
    writing.current = true;
    setBusy(true);
    setConfirmed(false);
    setError(false);
    try {
      if (choice === "automatic") await onAutomatic?.();
      else {
        if (scope === "recovery" && also && !chatOnly(choice))
          await saveDefault(choice);
        await onChoice?.(choice);
        onBlocked?.(false);
      }
      if (scope === "new" && choice !== "automatic") setDraft(choice);
      if (choice === "automatic") setDraft(undefined);
      setConfirmed(true);
    } catch {
      setError(true);
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const choose = (pick: ListPick, level = selected?.thinking) => {
    if (!canChoose(pick) || !data) return;
    const supported = findListModel(data.models, pick)?.thinking_levels;
    const choice = {
      ...pick,
      thinking: background
        ? undefined
        : supported?.includes(level ?? "")
          ? level
          : supported?.[0],
    };
    if (staged) setDraft(choice);
    else if (scope === "default") {
      if (needsPreview(choice)) setDraft(choice);
      else writeDefault(choice);
    } else void commit(choice);
  };
  const automatic = data?.background_models?.[appliedProvider];
  const quickChoice = selected
    ? {
        provider: selected.provider,
        model: selected.model,
        thinking: selected.thinking,
      }
    : undefined;
  const quickBefore =
    scope === "recovery" ? (
      <>
        <label className="md-also">
          <input
            type="checkbox"
            checked={also && !recoveryChatOnly}
            disabled={recoveryChatOnly}
            onChange={(e) => setAlso(e.target.checked)}
          />
          {txt.alsoDefault}
        </label>
        {recoveryChatOnly && (
          <p className="md-note">
            {txt.chatOnlyDefault(
              <a href={settingsHref("tekoaly", "default-model")}>
                {txt.aiSettings}
              </a>,
            )}
          </p>
        )}
        <p className="md-note">{txt.notChanged}</p>
      </>
    ) : scope === "conversation" ? (
      <p className="md-note">{txt.notChanged}</p>
    ) : undefined;
  const quickAuto =
    background && data ? (
      <button
        type="button"
        className="qm-row"
        data-testid="model-automatic"
        aria-pressed={!current}
        disabled={busy || !csrf || unavailable || writing.current}
        onClick={() => void commit("automatic")}
      >
        <span className="qm-name">
          <span>{txt.automatic}</span>
          <span className="qm-sub">
            {automatic
              ? txt.now(
                  modelDisplayName(
                    `${appliedProvider}/${automatic}`,
                    data.models,
                  ),
                )
              : txt.conversationOwn}
          </span>
        </span>
        {!current ? <Icon name="check" /> : null}
      </button>
    ) : undefined;
  const quickAfter = staged ? (
    <ControlButton
      variant="primary"
      size="page"
      className="md-commit"
      data-testid="model-commit"
      isDisabled={
        busy || !csrf || unavailable || !selected || !canChoose(selected)
      }
      onPress={() => {
        if (selected) void commit(selected);
      }}
    >
      {txt.startWith(selected?.model ?? "…")}
    </ControlButton>
  ) : undefined;
  const quickUnavailable = background
    ? (provider: string, model: string) => {
        const route = routes.find((r) => r.provider === provider);
        if (!route || route.unavailable || route.registered?.interactive_only)
          return txt.notForBackground;
        const info = data?.models.find(
          (m) => routeOf(m.provider) === provider && m.id === model,
        );
        return info && backgroundExcluded(info)
          ? txt.notForBackground
          : undefined;
      }
    : undefined;
  return (
    <div
      className="ah-pi-model-selector"
      data-testid="model-list-picker"
      aria-busy={busy}
    >
      {data && server ? (
        <>
          {unavailable && <ModelCatalogFailure familiarModels />}
          {data.paused_default && (
            <p className="md-note">{txt.savedDefault(data.paused_default)}</p>
          )}
          {data.default_model &&
            !findListModel(data.models, {
              provider: routeOf(data.default_provider ?? undefined),
              model: data.default_model,
            }) && (
              <p className="md-note">
                {txt.currentDefault(
                  `${data.default_provider}/${data.default_model}`,
                )}
              </p>
            )}
          {preview ? (
            <DefaultModelImpact
              pair={`${preview.provider}/${preview.model}`}
              busy={!canChoose(preview)}
              onConfirm={() => {
                if (!canChoose(preview)) return;
                writeDefault(preview);
                onImpactDone?.();
              }}
              onCancel={() => {
                setDraft(undefined);
                onImpactDone?.();
              }}
            />
          ) : quickEnabled ? (
            <QuickModelPanel
              quick={quick}
              value={quickChoice}
              onPick={(choice) =>
                choose(
                  { provider: choice.provider, model: choice.model },
                  choice.thinking,
                )
              }
              routes={routes}
              unavailable={quickUnavailable}
              auto={quickAuto}
              showEnd
              showLevel={!background}
              levelNote={
                scope === "new" || scope === "conversation"
                  ? quickTxt.onlyHere
                  : ""
              }
              before={quickBefore}
              after={quickAfter}
              closeOnPick={false}
            />
          ) : (
            <ModelListPicker
              models={data.models}
              routes={routes}
              emptyReason={modelPickerEmptyReason(server, background)}
              ready={ready}
              selected={selected}
              thinking={selected?.thinking}
              busy={busy || !csrf || unavailable}
              onSelect={choose}
              onThinking={
                background
                  ? undefined
                  : (level) => {
                      if (selected) choose(selected, level);
                    }
              }
              showLinks={scope === "new"}
              onCommit={
                staged
                  ? () => {
                      if (selected) void commit(selected);
                    }
                  : undefined
              }
              commitLabel={
                staged ? txt.startWith(selected?.model ?? "…") : undefined
              }
              beforeActions={
                scope === "recovery" ? (
                  <>
                    <label className="md-also">
                      <input
                        type="checkbox"
                        checked={also && !recoveryChatOnly}
                        disabled={recoveryChatOnly}
                        onChange={(e) => setAlso(e.target.checked)}
                      />
                      {txt.alsoDefault}
                    </label>
                    {recoveryChatOnly && (
                      <p className="md-note">
                        {txt.chatOnlyDefault(
                          <a href={settingsHref("tekoaly", "default-model")}>
                            {txt.aiSettings}
                          </a>,
                        )}
                      </p>
                    )}
                    <p className="md-note">{txt.notChanged}</p>
                  </>
                ) : scope === "conversation" ? (
                  <p className="md-note">{txt.notChanged}</p>
                ) : undefined
              }
              unavailable={
                background
                  ? (m) =>
                      backgroundExcluded(m) ? txt.notForBackground : undefined
                  : undefined
              }
              auto={
                background
                  ? {
                      detail: automatic
                        ? txt.now(
                            modelDisplayName(
                              `${appliedProvider}/${automatic}`,
                              data.models,
                            ),
                          )
                        : txt.conversationOwn,
                      selected: !current,
                      onSelect: () => void commit("automatic"),
                    }
                  : undefined
              }
            />
          )}
          {scope === "default" && !preview && (
            <p className="md-note">{txt.savedToPi}</p>
          )}
        </>
      ) : server === null ? (
        <ModelPickerSettingsError retry={retry} />
      ) : error || loadError ? (
        <ModelCatalogFailure />
      ) : (
        <p className="md-note">{txt.loadingModels}</p>
      )}
      <p
        role="status"
        className="md-note"
        data-testid="model-save-state"
        data-pending={scope === "default" && defaultSlow}
      >
        {busy
          ? txt.saving
          : scope === "default" && defaultSlow
            ? txt.confirming
            : confirmed
              ? txt.confirmed
              : ""}
      </p>
      {scope === "default" && showDefaultRefusal && defaultRefusal && (
        <p role="alert" data-testid="model-save-refused">
          {txt.defaultRefused(defaultRefusal)}
        </p>
      )}
      {error && data && <p role="alert">{txt.saveUncertain}</p>}
    </div>
  );
}

/** Native conversation state, not a form for starting another conversation. */
export function ConversationModelInfo({
  model,
  thinking,
}: {
  model?: string;
  thinking?: string;
}) {
  const { data, refresh } = usePiModels();
  useEffect(() => {
    refresh();
  }, [refresh]);
  return (
    <ConversationModelDetails
      model={model}
      thinking={thinking}
      models={data?.models}
    />
  );
}
