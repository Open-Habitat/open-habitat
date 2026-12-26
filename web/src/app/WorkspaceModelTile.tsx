import { useRef, useState } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { ControlButton } from "../components/ControlElements";
import { modelSummary } from "../components/ModelChip";
import { ModelGlyph } from "../components/ModelGlyph";
import { modelDisplayName } from "../components/modelPresentation";
import { QuickModelPanel } from "../components/QuickModelPicker";
import { useText } from "../i18n";
import { workspaceModelText } from "../text/workspaceModel";
import {
  chooseWorkspaceModel,
  useExperimentalFeature,
} from "./accountPreferences";
import { PiModelList } from "./PiModelList";
import { useQuickModelList } from "./quickModelList";
import type { useWorkspaceModel } from "./useWorkspaceModel";

export function WorkspaceModelTile({
  workspace,
  identity,
  csrf,
  selection,
  onEdit,
}: {
  workspace: string;
  identity?: string;
  csrf?: string;
  onEdit?: () => void;
  /** What the workspace starts with, read once by the page for the tile and
   * the New conversation button. */
  selection: ReturnType<typeof useWorkspaceModel>;
}) {
  const t = useText(workspaceModelText);
  const quick = useQuickModelList();
  const quickEnabled = useExperimentalFeature("quick-model-choice");
  const { prefs, choice, model: qualified, thinking, models } = selection;
  const model = qualified && modelDisplayName(qualified, models);
  const summary =
    qualified && modelSummary(qualified, thinking ?? "off", models);
  const key = `workspace_model:${workspace}`;
  const save =
    identity && csrf && !prefs.busy
      ? (value: Parameters<typeof chooseWorkspaceModel>[2]) =>
          void chooseWorkspaceModel(identity, workspace, value, csrf)
      : undefined;
  const [open, setOpen] = useState(false);
  const commitOnClose = useRef<(() => void) | null>(null);
  const changeOpen = (next: boolean) => {
    if (!next && open) commitOnClose.current?.();
    setOpen(next);
  };
  const saveError = prefs.error === key && (
    <p role="alert" data-testid="workspace-model-save-error">
      {t.saveFailed}
    </p>
  );
  return (
    <DialogTrigger isOpen={open} onOpenChange={changeOpen}>
      <Button
        className="ws-item ws-square ws-model-square"
        data-testid="strip-model"
        data-own={choice ? "" : undefined}
        aria-label={summary ? t.tile(summary, !choice) : undefined}
        isDisabled={!identity || !csrf || !prefs.loaded}
      >
        <span className="ws-label">{t.model}</span>
        <span className="ws-box">
          <ModelGlyph
            model={qualified}
            models={models}
            thinking={thinking ?? "off"}
            size={48}
          />
        </span>
        <span className="ws-value">
          {model && <span className="ws-value-name">{model}</span>}
          {!choice && <span className="ws-value-suffix">{t.personal}</span>}
        </span>
      </Button>
      <Popover
        placement="bottom end"
        offset={6}
        className="ah-popover ws-model-popover"
      >
        <Dialog
          className="ws-dialog"
          aria-label={t.title}
          data-testid="workspace-model-dialog"
        >
          {open && saveError}
          {quickEnabled ? (
            <QuickModelPanel
              quick={quick}
              value={
                qualified
                  ? {
                      provider: choice?.provider ?? qualified.split("/")[0],
                      model:
                        choice?.model ??
                        qualified.split("/").slice(1).join("/"),
                      thinking: thinking ?? "off",
                    }
                  : undefined
              }
              onEdit={onEdit}
              onClose={() => setOpen(false)}
              onPick={(value) =>
                save?.({
                  provider: value.provider,
                  model: value.model,
                  thinking: value.thinking ?? "off",
                })
              }
              auto={
                choice ? null : (
                  <p className="qm-note" data-testid="workspace-model-personal">
                    {t.personal}
                  </p>
                )
              }
              showEnd={false}
              levelNote=""
            />
          ) : (
            <PiModelList
              csrf={save ? csrf : undefined}
              current={choice && `${choice.provider}/${choice.model}`}
              currentThinking={choice?.thinking}
              commitOnClose={commitOnClose}
              onClose={() => changeOpen(false)}
              onChoice={(value) =>
                save?.({
                  provider: value.provider ?? "openai-codex",
                  model: value.model,
                  thinking: value.thinking ?? "off",
                })
              }
            />
          )}
          {choice && (
            <ControlButton
              variant="quiet"
              size="row"
              data-testid="workspace-model-clear"
              isDisabled={!save}
              onPress={() => save?.(null)}
            >
              {t.clear}
            </ControlButton>
          )}
        </Dialog>
      </Popover>
      {!open && saveError}
    </DialogTrigger>
  );
}
