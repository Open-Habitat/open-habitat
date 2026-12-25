import { useText } from "../i18n";
import { browserEditorText } from "../text/browserEditor";
import { ControlButton, controlStyles } from "./ControlElements";
import type { FileView } from "./editorPreview";
import { Icon } from "./Icon";

const apple = () => /Mac|iPhone|iPad/.test(navigator.platform);
// Cmd on Apple keyboards, where Ctrl+E is CodeMirror's end of line.
const mod = (e: KeyboardEvent) => (apple() ? e.metaKey : e.ctrlKey);
// Matched by `code`, so a layout or Option never changes the key. Ctrl/⌘+Alt+P
// rather than Ctrl/⌘+E, which browsers keep for themselves (a sidebar, the
// address bar's search) before the page sees it; Shift+V is VS Code's. AltGr
// arrives as Ctrl+Alt on Windows and is left alone.
export const previewKey = (e: KeyboardEvent) =>
  mod(e) &&
  (e.altKey
    ? !e.shiftKey && e.code === "KeyP" && !e.getModifierState("AltGraph")
    : e.shiftKey && e.code === "KeyV");

/** The text/preview pair shared by the editor toolbar and the read-only
 * viewer, with the same buttons, wording, shortcut and starting state. */
export function EditorViewToggle({
  view,
  shown,
  onShow,
}: {
  view: FileView;
  shown: boolean;
  onShow: (preview: boolean) => void;
}) {
  const t = useText(browserEditorText);
  return (
    // One choice of two: the text or the file's own preview.
    <fieldset
      aria-label={t.view}
      className={`${controlStyles.segmented} ah-browser-views`}
      data-testid="editor-view"
    >
      <ControlButton
        data-testid="editor-text-toggle"
        size="row"
        variant="quiet"
        presentation="segment"
        aria-label={t.text}
        aria-pressed={!shown}
        aria-keyshortcuts={shown ? "Escape" : undefined}
        title={shown ? t.backToText : t.text}
        onPress={() => onShow(false)}
      >
        <Icon name="pencil" />
      </ControlButton>
      <ControlButton
        data-testid="editor-preview-toggle"
        size="row"
        variant="quiet"
        presentation="segment"
        aria-label={t.views[view.kind]}
        aria-pressed={shown}
        aria-keyshortcuts="Control+Alt+P Meta+Alt+P Control+Shift+V Meta+Shift+V"
        title={`${t.views[view.kind]} · ${apple() ? "⌥⌘P" : "Ctrl+Alt+P"}`}
        onPress={() => onShow(true)}
      >
        <Icon name={view.icon} />
      </ControlButton>
    </fieldset>
  );
}
