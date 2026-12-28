import { useLayoutEffect, useState } from "react";
import { PinnedNote } from "../../../../web/src/components/PinnedNote";
import { meets, settle, surface, grow, type Box } from "../../../../web/src/components/pinnedPlace";

export const target = (key: string) =>
  document.querySelector<HTMLElement>(`[data-go="${key}"], [data-testid="${key}"]`);
const rect = (el: Element): Box => {
  const { x, y, width: w, height: h } = el.getBoundingClientRect();
  return { x, y, w, h };
};

// A guide stays up during typing. Reserve people's words as well as controls;
// don't let the raised surface land on the harness either.
function protect(el: HTMLElement, b: Box) {
  const avoid = [
    ...document.querySelectorAll(
      ".own, textarea, .ah-offer-title, .ah-share-chip-field, .ah-share-people label, .ah-share-step-head, .ah-share-step-footer, .proto-picker, .tools, .bar, .steps, .ah-share-step-footer span, .walk, [data-go], .ah-composer button",
    ),
  ]
    .filter((node) => node !== el && !el.contains(node) && !node.contains(el))
    .map((node) => ({
      ...rect(node),
      weight:
        node.matches("[data-go], button") && !node.closest(".ah-share-level-dialog")
          ? 1
          : node.matches(".steps, .walk")
            ? 10
            : 100,
    }))
    .filter((a) => a.h && a.w);
  const field = el.closest(".ah-composer-stack");
  const unsafe = (box: Box) => avoid.some((a) => a.weight === 100 && meets(a, box));
  if (!field && !unsafe(b)) return;
  const bounds = { w: innerWidth, h: innerHeight },
    t = rect(el);
  const spot = settle({
    target: t,
    bounds,
    size: { w: b.w, h: b.h },
    order: ["above", "right", "left", "below"],
    avoid,
  });
  if (!spot) return;
  let at = { ...b, x: spot.x, y: spot.y },
    side = spot.side;
  // When neither side of a row is free, separate the ring from the words,
  // as Nosto already does for a place filling the viewport.
  if (unsafe(at) || (field && !el.matches("textarea"))) {
    const near = field ? rect(field).y - b.h - 3 : t.y - b.h - 8;
    const candidates = [near, t.y + t.h + 8, ...avoid.flatMap((a) => [a.y - b.h - 6, a.y + a.h + 6])]
      .map((y) => ({ ...b, x: Math.max(8, Math.min(innerWidth - b.w - 8, t.x + t.w / 2 - b.w / 2)), y }))
      .filter((q) => q.y >= 8 && q.y + b.h <= innerHeight - 8 && !meets(q, t, 6) && !unsafe(q));
    const cost = (q: Box) =>
      Math.abs(q.y - near) + avoid.reduce((sum, a) => sum + (meets(q, a) ? a.weight * 12 : 0), 0);
    const best = candidates.sort((a, b) => cost(a) - cost(b))[0];
    if (best) {
      at = best;
      side = "inside";
    }
  }
  const layer = document.querySelector<HTMLElement>(".ah-pin")!;
  const box = layer.querySelector<HTMLElement>(".ah-pin-box")!;
  box.style.left = `${at.x}px`;
  box.style.top = `${at.y}px`;
  const shape = surface(side, side === "inside" ? grow(t, 5) : t, at, {}, bounds);
  layer.dataset.side = side;
  layer.querySelector(".ah-pin-mark")!.setAttribute("d", shape.d);
  layer.querySelector(".ah-pin-extra")!.setAttribute("d", shape.extra);
}

export function Guide({
  to,
  name,
  detail,
  count,
  stop,
  lost,
}: {
  to: string;
  name: string;
  detail: string;
  count?: string;
  stop: () => void;
  lost: () => void;
}) {
  const [el, set] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const node = target(to);
    if (!node) {
      lost();
      return;
    }
    set(node);
  }, [to]);
  if (!el) return null;
  return (
    <PinnedNote
      el={el}
      name={name}
      count={count}
      touch={!!count && matchMedia("(pointer:coarse)").matches}
      onClose={stop}
      onLost={lost}
      onPlaced={({ box }) => protect(el, box)}
    >
      {detail}
    </PinnedNote>
  );
}
