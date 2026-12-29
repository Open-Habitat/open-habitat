const contentTags = new Set([
  "a",
  "audio",
  "button",
  "canvas",
  "code",
  "embed",
  "iframe",
  "img",
  "input",
  "kbd",
  "label",
  "object",
  "picture",
  "pre",
  "samp",
  "select",
  "summary",
  "svg",
  "table",
  "textarea",
  "video",
]);

const contentRoles = new Set([
  "button",
  "checkbox",
  "combobox",
  "link",
  "menuitem",
  "option",
  "radio",
  "slider",
  "spinbutton",
  "switch",
  "tab",
  "textbox",
  "treeitem",
]);

function hasVisibleBackground(style: CSSStyleDeclaration): boolean {
  const color = style.backgroundColor;
  if (!color || color === "transparent") return false;
  const slash = color.match(/\/\s*([0-9.]+%?)\s*\)/);
  if (slash) return Number(slash[1].replace("%", "")) > 0;
  const rgb = color.match(/^rgba?\(([^)]+)\)$/);
  if (rgb) {
    const parts = rgb[1].split(/[,\s/]+/).filter(Boolean);
    return parts.length < 4 || Number(parts[3].replace("%", "")) > 0;
  }
  return true;
}

function hasVisibleBorder(style: CSSStyleDeclaration): boolean {
  return (
    [
      [style.borderTopWidth, style.borderTopStyle],
      [style.borderRightWidth, style.borderRightStyle],
      [style.borderBottomWidth, style.borderBottomStyle],
      [style.borderLeftWidth, style.borderLeftStyle],
    ] as const
  ).some(
    ([width, line]) =>
      line !== "none" && line !== "hidden" && Number.parseFloat(width) > 0,
  );
}

/** The surface behind a point is content when it is a control, link, media,
 * code or a card with its own visible surface; otherwise what the pointer
 * crosses is only layout or decoration. */
function isContentElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "a" && !element.hasAttribute("href")) {
    // An anchor without href is plain text or an anchor target.
  } else if (contentTags.has(tag)) return true;
  if (element instanceof HTMLElement) {
    if (element.isContentEditable) return true;
    if (element.hasAttribute("tabindex")) return true;
  }
  const role = element.getAttribute("role");
  if (role && contentRoles.has(role)) return true;
  const style = getComputedStyle(element);
  if (style.cursor === "pointer") return true;
  return (
    style.backgroundImage !== "none" ||
    hasVisibleBackground(style) ||
    hasVisibleBorder(style)
  );
}

function rangeContainsPoint(
  node: Node,
  offset: number,
  x: number,
  y: number,
): boolean {
  if (!(node instanceof Text)) return false;
  const length = node.length;
  if (!length) return false;
  const range = document.createRange();
  const candidates: [number, number][] = [];
  if (offset < length)
    candidates.push([Math.max(0, offset), Math.min(length, offset + 1)]);
  if (offset > 0)
    candidates.push([Math.max(0, offset - 1), Math.min(length, offset)]);
  for (const [start, end] of candidates) {
    if (end <= start) continue;
    range.setStart(node, start);
    range.setEnd(node, end);
    for (const rect of range.getClientRects()) {
      if (
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom
      )
        return true;
    }
  }
  return false;
}

function textUnderPoint(x: number, y: number): boolean {
  const doc = document as Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (doc.caretPositionFromPoint) {
    const position = doc.caretPositionFromPoint(x, y);
    if (
      position &&
      rangeContainsPoint(position.offsetNode, position.offset, x, y)
    )
      return true;
  }
  const range = doc.caretRangeFromPoint?.(x, y);
  return (
    !!range && rangeContainsPoint(range.startContainer, range.startOffset, x, y)
  );
}

/** Whether a point in the transcript has nothing under the pointer to select,
 * press or read. The stream itself is the outer margin and is handled apart. */
export function transcriptPointIsEmpty(
  stream: HTMLElement,
  x: number,
  y: number,
): boolean {
  for (const element of document.elementsFromPoint(x, y)) {
    if (element === stream) break;
    if (!stream.contains(element) || isContentElement(element)) return false;
  }
  return !textUnderPoint(x, y);
}

let cancelPending: (() => void) | null = null;

/** Let the browser's own selection gesture run on a press in an empty part of
 * the transcript, then return to the editor if that press selected nothing.
 * Cancelling the default on pointerdown would kill a selection dragged from
 * the empty place over text. */
export function keepEditorAfterEmptyPress(
  field: HTMLTextAreaElement,
  pointerId: number,
): () => void {
  cancelPending?.();
  const start = field.selectionStart;
  const end = field.selectionEnd;
  const direction = field.selectionDirection ?? undefined;
  const value = field.value;
  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    window.removeEventListener("pointerdown", cleanup, true);
    window.removeEventListener("pointerup", onRelease, true);
    window.removeEventListener("pointercancel", onRelease, true);
    window.removeEventListener("blur", cleanup);
    if (cancelPending === cleanup) cancelPending = null;
  };
  const onRelease = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    cleanup();
    if (
      !field.isConnected ||
      field.disabled ||
      field.readOnly ||
      document.activeElement === field
    )
      return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    field.focus({ preventScroll: true });
    if (field.value === value && field.value.length >= end)
      field.setSelectionRange(start, end, direction);
  };
  cancelPending = cleanup;
  window.addEventListener("pointerdown", cleanup, true);
  window.addEventListener("pointerup", onRelease, true);
  window.addEventListener("pointercancel", onRelease, true);
  window.addEventListener("blur", cleanup);
  return cleanup;
}
