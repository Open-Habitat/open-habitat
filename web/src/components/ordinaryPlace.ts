// Where the pointer's explanation box stands. Pure geometry: the component
// measures, this decides, and the tests repeat it. One rule places the box:
// it keeps the place it has when that covers no other control, and moves to
// another clear place when it would; a dialog's outside positions come
// first, and when nothing is clear the old place stays but says it is covered.

export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};
export type Size = { width: number; height: number };

export type PlaceInput = {
  control: Box;
  dialog?: Box;
  /** The surface the box must stand above: composer help grows upward off it. */
  above?: Box;
  /** The rail row holding the control: rail help opens beside the whole row. */
  railRow?: Box;
  size: Size;
  bounds: Size;
  told: boolean;
  railOrMenu: boolean;
  old?: Box;
  /** Other controls the box should not cover. */
  avoid: readonly Box[];
};

export type Placement = Box & { covered: boolean };

export const GAP = 8;

const right = (b: Box) => b.left + b.width;
const bottom = (b: Box) => b.top + b.height;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(v, Math.max(lo, hi)));
export const meets = (a: Box, b: Box) =>
  a.left < right(b) &&
  right(a) > b.left &&
  a.top < bottom(b) &&
  bottom(a) > b.top;

/** The first side in `order` whose positions cover no control; when none
 * does, the place the box already had, marked covered. Dialog help stays
 * outside the dialog or is left out when even that is not possible. */
export function placeBox({
  control,
  dialog,
  above,
  railRow,
  size,
  bounds,
  told,
  railOrMenu,
  old,
  avoid,
}: PlaceInput): Placement | undefined {
  const w = size.width;
  const h = size.height;
  const all = [
    ...avoid,
    control,
    ...(railRow && railRow !== control ? [railRow] : []),
    ...(above ? [above] : []),
  ];
  const clear = (box: Box) => !all.some((a) => meets(box, a));

  if (dialog) {
    const maxX = bounds.width - w - GAP;
    const maxY = bounds.height - h - GAP;
    const x = clamp(control.left + (control.width - w) / 2, GAP, maxX);
    const y = clamp(control.top, GAP, maxY);
    const spots = [
      { x, y: bottom(dialog) + GAP },
      { x, y: dialog.top - h - GAP },
      { x: right(dialog) + GAP, y },
      { x: dialog.left - w - GAP, y },
    ];
    const spot = spots.find(
      (p) =>
        p.x >= GAP &&
        p.x <= maxX &&
        p.y >= GAP &&
        p.y <= maxY &&
        clear({ left: p.x, top: p.y, width: w, height: h }),
    );
    if (!spot) return;
    return {
      left: spot.x,
      top: spot.y,
      width: w,
      height: h,
      covered: false,
    };
  }

  if (above) {
    const top = above.top - h - GAP;
    if (top < GAP) return undefined;
    const xs = [
      old?.left,
      control.left + (control.width - (told ? Math.min(w, 120) : w)) / 2,
      control.left + (control.width - w) / 2,
      control.left,
      right(control) - w,
      above.left,
      above.left + (above.width - w) / 2,
      right(above) - w,
    ].filter((v): v is number => v !== undefined);
    const base = {
      left: clamp(xs[0], GAP, bounds.width - w - GAP),
      top,
      width: w,
      height: h,
    };
    for (const x0 of xs) {
      const box = {
        left: clamp(x0, GAP, bounds.width - w - GAP),
        top,
        width: w,
        height: h,
      };
      if (clear(box)) return { ...box, covered: false };
    }
    return { ...base, covered: true };
  }

  let left: number;
  let top: number;
  const anchor = railOrMenu && railRow ? railRow : control;
  if (railOrMenu) {
    left = right(anchor) + GAP;
    top = old?.top ?? control.top + Math.min(0, (control.height - 34) / 2);
    if (left + w > bounds.width - GAP) left = anchor.left - w - GAP;
  } else {
    left =
      old?.left ??
      control.left + (control.width - (told ? Math.min(w, 120) : w)) / 2;
    top = bottom(control) + GAP;
    const above = control.top - h - GAP;
    if (top + h > bounds.height - GAP) top = above;
  }
  left = clamp(left, GAP, bounds.width - w - GAP);
  top = clamp(top, GAP, bounds.height - h - GAP);
  const base = { left, top, width: w, height: h };
  if (clear(base)) return { ...base, covered: false };

  const offer = (x: number, y: number): Placement | undefined => {
    const box = { left: x, top: y, width: w, height: h };
    return clear(box) ? { ...box, covered: false } : undefined;
  };
  const across = [
    anchor.left + (anchor.width - (told ? Math.min(w, 120) : w)) / 2,
    anchor.left + (anchor.width - w) / 2,
    anchor.left,
    right(anchor) - w,
    old?.left,
  ].filter((v): v is number => v !== undefined);
  const desired = clamp(top, GAP, bounds.height - h - GAP);
  const nearEdges = railRow
    ? avoid
        .flatMap((a) => [a.top - h - GAP, bottom(a) + GAP])
        .filter((y) => y >= GAP && y + h <= bounds.height - GAP)
        .sort((a, b) => Math.abs(a - desired) - Math.abs(b - desired))
    : [];
  const down = [
    control.top + Math.min(0, (control.height - 34) / 2),
    control.top,
    control.top + (control.height - h) / 2,
    bottom(control) - h,
    old?.top,
    ...nearEdges,
  ].filter((v): v is number => v !== undefined);
  const sides = railRow
    ? (["right", "left"] as const)
    : railOrMenu
      ? (["right", "left", "below", "above"] as const)
      : (["below", "above", "right", "left"] as const);
  for (const side of sides) {
    if (side === "below" || side === "above") {
      const y = side === "below" ? bottom(anchor) + GAP : anchor.top - h - GAP;
      if (y < GAP || y + h > bounds.height - GAP) continue;
      for (const x0 of across) {
        const found = offer(clamp(x0, GAP, bounds.width - w - GAP), y);
        if (found) return found;
      }
    } else {
      const x = side === "right" ? right(anchor) + GAP : anchor.left - w - GAP;
      if (x < GAP || x + w > bounds.width - GAP) continue;
      for (const y0 of down) {
        const found = offer(x, clamp(y0, GAP, bounds.height - h - GAP));
        if (found) return found;
      }
    }
  }
  return { ...base, covered: true };
}
