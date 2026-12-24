import type { EditorState } from "../app/editor";
import { liveText } from "../i18n";
import { editorSettingsText } from "../text/editorSettings";
import { workspaceEditorText } from "../text/workspaceEditor";
import { ControlButton, Segmented } from "./ControlElements";
import { Surface } from "./Surface";

const txt = liveText(editorSettingsText);
const editor = liveText(workspaceEditorText);

export function EditorSettingsControl({
  choice,
  disabled,
  error,
  server,
  builtinExtensions,
  onChange,
  onReload,
}: {
  choice: "codemirror6" | "vscode";
  disabled: boolean;
  error: boolean;
  server?: EditorState;
  builtinExtensions?: boolean;
  onChange: (choice: "codemirror6" | "vscode") => void;
  onReload?: () => void;
}) {
  const available = server === "running" || server === "stopped";
  const paused = server === "site_off" && choice === "vscode";
  const reason =
    server === "site_off" || server === "rules_unavailable"
      ? editor[server]
      : server === "absent" || server === "unavailable"
        ? txt.notInstalled
        : undefined;
  return (
    <Surface
      pad="none"
      divided
      className="s-card"
      data-testid="editor-settings"
    >
      <div className="s-row" data-settings-row="editor" tabIndex={-1}>
        <div className="s-lbl">
          <strong>{txt.label}</strong>
          <span
            className="s-desc"
            data-testid={paused ? "editor-vscode-paused" : undefined}
          >
            {reason ?? txt.phone}
          </span>
          {available && builtinExtensions && (
            <span className="s-desc" data-testid="editor-builtin-extensions">
              {txt.builtinExtensions}
            </span>
          )}
        </div>
        <div className="s-val">
          <Segmented
            size="row"
            data-testid="editor-choice"
            label={txt.desktop}
            options={[
              { id: "codemirror6", label: "CodeMirror 6" },
              ...(available || paused
                ? [
                    {
                      id: "vscode" as const,
                      label: "VS Code",
                      isDisabled: paused,
                    },
                  ]
                : []),
            ]}
            value={choice}
            isDisabled={disabled}
            onChange={onChange}
          />
        </div>
      </div>
      {error && (
        <div className="s-row">
          <p role="alert" data-testid="editor-preference-error">
            {txt.error}
          </p>
          {onReload && (
            <ControlButton
              data-testid="editor-preference-reload"
              size="row"
              onPress={onReload}
              isDisabled={disabled}
            >
              {txt.reload}
            </ControlButton>
          )}
        </div>
      )}
    </Surface>
  );
}
