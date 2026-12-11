import { type ReactNode, type RefObject, useState } from "react";
import type { Workspace } from "../app/snapshot";
import { useText } from "../i18n";
import { workspaceActionsText } from "../text/workspaceActions";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { modelSummary } from "./ModelChip";
import { ModelGlyph } from "./ModelGlyph";
import type { ModelChoice } from "./ModelPicker";

export function WorkspacePathCopy({
  path,
  inline = false,
}: {
  path?: string;
  inline?: boolean;
}) {
  const t = useText(workspaceActionsText);
  const [copyState, setCopyState] = useState<"" | "copied" | "failed">("");
  const note =
    copyState === "copied"
      ? t.pathCopied
      : copyState === "failed"
        ? t.pathNotCopied
        : "";
  return (
    <>
      <ControlButton
        data-testid="copy-path"
        size={inline ? "inline" : "row"}
        variant="quiet"
        presentation="icon"
        aria-label={t.copyPath}
        title={note || t.copyPath}
        isDisabled={!path || !navigator.clipboard}
        onPress={() => {
          if (path)
            void navigator.clipboard.writeText(path).then(
              () => setCopyState("copied"),
              () => setCopyState("failed"),
            );
        }}
      >
        <Icon name={copyState === "copied" ? "check" : "copy"} />
      </ControlButton>
      {note ? (
        <span className="ah-visually-hidden" role="status">
          {note}
        </span>
      ) : null}
    </>
  );
}

/** The rail and home lead to the workspace; its own actions live in its head. */
export function WorkspaceActions({
  workspace,
  onNew,
  newReason,
  rail = false,
  onHide,
  hidePending = false,
  settingsAvailable = false,
  deleteRef,
  onDelete,
  onNewWorktree,
  page = false,
  startModel,
  multiplayer,
}: {
  workspace: Workspace;
  onNew?: (id: string) => void;
  /** Opens an empty worktree agent (ADR 0025) for a Git main checkout. */
  onNewWorktree?: (id: string) => void;
  newReason?: string;
  rail?: boolean;
  onHide?: () => void;
  hidePending?: boolean;
  settingsAvailable?: boolean;
  deleteRef?: RefObject<HTMLButtonElement | null>;
  onDelete?: () => void;
  page?: boolean;
  /** The page's New conversation button names and draws the model it starts
   * with (qualified `provider/id`). */
  startModel?: { model?: string; thinking?: string; models?: ModelChoice[] };
  /** The Moninpeli button, in the column under New conversation. */
  multiplayer?: ReactNode;
}) {
  const t = useText(workspaceActionsText);
  const startSummary =
    page && startModel?.model
      ? modelSummary(
          startModel.model,
          startModel.thinking ?? "off",
          startModel.models,
        )
      : undefined;
  const hidden = workspace.visibility === "hidden";
  const github = workspace.git_summary?.github_repo;
  const start = (
    <ControlButton
      data-workspace-name={workspace.display_name ?? workspace.name}
      variant={page ? "primary" : "quiet"}
      size={page ? "row" : "inline"}
      presentation={page ? undefined : "icon"}
      className={
        page ? "ah-c2a-primary" : rail ? "ah-workspace-more" : "ah-home-more"
      }
      data-testid={
        page ? "conversation-start" : `workspace-start-${workspace.name}`
      }
      aria-label={
        page
          ? startSummary
            ? t.startConversationWith(startSummary)
            : t.startConversation
          : t.newConversationIn(workspace.display_name ?? workspace.name)
      }
      isDisabled={!onNew || !!newReason}
      title={
        newReason ||
        (startSummary ? t.newConversationWith(startSummary) : t.newConversation)
      }
      tooltip={
        page
          ? newReason ||
            (startSummary
              ? t.newConversationWith(startSummary)
              : t.newConversation)
          : undefined
      }
      onPress={() => onNew?.(workspace.workspace_id)}
    >
      <Icon name="plus" />
      {page ? <span>{t.newConversation}</span> : null}
      {page && startModel?.model ? (
        <ModelGlyph
          className="ah-c2a-start-glyph"
          model={startModel.model}
          models={startModel.models}
          thinking={startModel.thinking ?? "off"}
          size={16}
          mono
        />
      ) : null}
    </ControlButton>
  );
  const worktree =
    workspace.kind === "git_main_worktree" ? (
      <ControlButton
        data-testid="new-worktree"
        size="row"
        variant="secondary"
        className="ah-c2a-worktree"
        aria-label={t.newWorktreeIn(workspace.display_name ?? workspace.name)}
        title={newReason || t.newWorktreeHint}
        tooltip={newReason || t.newWorktreeHint}
        isDisabled={!onNewWorktree || !!newReason}
        onPress={() => onNewWorktree?.(workspace.workspace_id)}
      >
        <Icon name="worktreeNew" />
        <span>{t.newWorktree}</span>
      </ControlButton>
    ) : null;
  const other = (
    <>
      <ControlButton
        data-testid="open-github"
        size="row"
        variant="secondary"
        presentation="icon"
        aria-label={t.openGitHub}
        title={github ? t.openGitHubRepo(github) : t.noOrigin}
        isDisabled={!github}
        onPress={() => {
          if (github)
            window.open(
              `https://github.com/${github}`,
              "_blank",
              "noopener,noreferrer",
            );
        }}
      >
        <Icon name="github" />
      </ControlButton>
      <ControlButton
        size="row"
        variant="secondary"
        presentation="icon"
        data-testid={hidden ? "workspace-restore" : "workspace-archive"}
        aria-label={hidden ? t.restore : t.hide}
        title={
          !settingsAvailable || !onHide || hidePending
            ? t.changesUnavailable
            : hidden
              ? t.restoreHint
              : t.hideHint
        }
        isDisabled={!settingsAvailable || !onHide || hidePending}
        onPress={onHide}
      >
        <Icon name={hidden ? "eye" : "eyeOff"} />
      </ControlButton>
      <span className="ah-c2a-delete-gap" aria-hidden="true" />
      <ControlButton
        data-testid="delete-workspace"
        size="row"
        ref={deleteRef}
        variant="secondary"
        className="ah-c2a-delete"
        presentation="icon"
        aria-label={t.delete}
        title={onDelete && settingsAvailable ? t.delete : t.deleteUnavailable}
        isDisabled={!settingsAvailable || !onDelete}
        onPress={onDelete}
      >
        <Icon name="trash" />
      </ControlButton>
    </>
  );
  return (
    // biome-ignore lint/a11y/useSemanticElements: action group is not a form fieldset.
    <div
      data-testid={page ? "workspace-actions" : undefined}
      className={
        page
          ? "ah-c2a-actions"
          : rail
            ? "ah-rail-workspace-actions"
            : "ah-home-actions"
      }
      role="group"
      aria-label={page ? t.group : undefined}
    >
      {page ? (
        <>
          <div className="ah-c2a-stack">
            {start}
            {multiplayer}
            {worktree}
          </div>
          <div className="ah-c2a-icons">{other}</div>
        </>
      ) : (
        start
      )}
    </div>
  );
}
