import { fileOfferIdPattern } from "./fileOffers";
import { viewIdPattern } from "./views";

// Only the selection and layout are remembered, never offer contents, a
// one-time frame URL, or control of a live browser. Use the same tab and
// identity namespace as reading places and drafts.
export type PanelSelection =
  | { kind: "view"; id: string; conversation?: string }
  | { kind: "file"; id: string; path?: string }
  | { kind: "guide"; title: string }
  | { kind: "editor" }
  | { kind: "browser" }
  | { kind: "questions" };

type Memory = {
  selection?: PanelSelection;
  width?: number;
  editorWidth?: number;
  guideWidth?: number;
  concealed?: boolean;
};

export function panelKey(identity?: string, scope?: string) {
  return identity && scope ? `nah:${identity}:panel:${scope}` : undefined;
}

export function readPanel(key: string | undefined): Memory {
  if (!key) return {};
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    const item = value?.selection;
    let selection: PanelSelection | undefined;
    if (
      item?.kind === "editor" ||
      item?.kind === "browser" ||
      item?.kind === "questions"
    )
      selection = { kind: item.kind };
    else if (item?.kind === "guide" && typeof item.title === "string")
      selection = { kind: "guide", title: item.title };
    else if (typeof item?.id === "string") {
      if (item.kind === "view" && viewIdPattern.test(item.id))
        selection = {
          kind: "view",
          id: item.id,
          conversation:
            typeof item.conversation === "string"
              ? item.conversation
              : undefined,
        };
      if (item.kind === "file" && fileOfferIdPattern.test(item.id))
        selection = {
          kind: "file",
          id: item.id,
          path: typeof item.path === "string" ? item.path : undefined,
        };
    }
    return {
      selection,
      width: Number.isFinite(value?.width) ? value.width : undefined,
      editorWidth: Number.isFinite(value?.editorWidth)
        ? value.editorWidth
        : undefined,
      guideWidth: Number.isFinite(value?.guideWidth)
        ? value.guideWidth
        : undefined,
      concealed: !!selection && value?.concealed === true,
    };
  } catch {
    return {};
  }
}

export function patchPanel(key: string | undefined, patch: Memory) {
  if (!key) return;
  try {
    const next = { ...readPanel(key), ...patch };
    if (
      !next.selection &&
      next.width === undefined &&
      next.editorWidth === undefined &&
      next.guideWidth === undefined
    )
      sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(next));
  } catch {
    // A denied or full store doesn't prevent using the open panel.
  }
}
