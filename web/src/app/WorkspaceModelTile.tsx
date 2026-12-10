import { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { useText } from "../i18n";
import { workspaceModelText } from "../text/workspaceModel";
import {
  chooseWorkspaceModel,
  useSessionPreferences,
} from "./accountPreferences";
import { PiModelList } from "./PiModelList";
import { shortModel, usePiModels } from "./PiModels";

export function WorkspaceModelTile({
  workspace,
  identity,
  csrf,
}: {
  workspace: string;
  identity?: string;
  csrf?: string;
}) {
  const t = useText(workspaceModelText);
  const prefs = useSessionPreferences();
  const choice = prefs.workspaceModels[workspace];
  const { data, refresh } = usePiModels();
  useEffect(() => {
    if (!data && identity) refresh();
  }, [data, identity, refresh]);
  const model = shortModel(choice?.model ?? data?.default_model ?? undefined);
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
        isDisabled={!identity || !csrf || !prefs.loaded}
      >
        <span className="ws-label">{t.model}</span>
        <span className="ws-box">
          <Icon name="agent" />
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
