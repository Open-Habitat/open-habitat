import { useState } from "react";
import { useText } from "../i18n";
import { workspaceActionsText } from "../text/workspaceActions";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";

/** The workspace path and its copy control (a workspace's own page). */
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
