export type Point = { x: number; y: number };
export function center(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}
export function where(el: Element) {
  const { x, y } = center(el);
  const clip = el.closest(".log")?.getBoundingClientRect();
  if (
    !el.isConnected ||
    !el.getClientRects().length ||
    y < (clip?.top ?? 0) ||
    y > (clip?.bottom ?? innerHeight)
  )
    return "ei näy nyt.";
  if (el.closest(".ah-composer")) return "on viestikentän vieressä.";
  if (el.closest(".ah-offer")) return "on tiedoston tarjoilu.csv lukon kohdalla.";
  const side = x < innerWidth * 0.33 ? "vasemmalla" : x > innerWidth * 0.67 ? "oikealla" : "keskellä";
  return `on ${y < innerHeight / 3 ? "ylhäällä" : y > (innerHeight * 2) / 3 ? "alhaalla" : "keskirivillä"} ${side}.`;
}
const media = matchMedia("(prefers-reduced-motion: reduce)");
export function lead(
  v: number,
  start: Point,
  el: HTMLElement,
  slow: boolean,
  still: boolean,
  pause: boolean,
) {
  const pin = document.querySelector<HTMLElement>(".ah-pin")!;
  const box = pin.querySelector<HTMLElement>(".ah-pin-box")!;
  const svg = pin.querySelector("svg")!;
  for (const a of pin.getAnimations()) a.cancel(); // replace the hover entrance only
  const stage = document.createElement("div");
  stage.className = "flight";
  stage.ariaHidden = "true";
  document.body.append(stage);
  const t = el.getBoundingClientRect(),
    to = center(el);
  const dx = to.x - start.x,
    dy = to.y - start.y,
    d = Math.hypot(dx, dy);
  const near = d < 300;
  const ms = Math.round(Math.min(1000, near ? 230 : 340 + d * 0.44));
  const animations: Animation[] = [];
  const ease = "cubic-bezier(.28,.34,.45,1)";
  const add = (klass: string, styles: Partial<CSSStyleDeclaration>) => {
    const div = document.createElement("div");
    div.className = klass;
    Object.assign(div.style, styles);
    stage.append(div);
    return div;
  };
  function run(node: Element, frames: Keyframe[], duration = ms, delay = 0, easing = ease) {
    const a = node.animate(frames, { duration, delay, easing, fill: "both" });
    a.playbackRate = slow ? 0.5 : 1;
    animations.push(a);
  }
  function finish() {
    for (const a of animations) a.cancel();
    stage.remove();
    delete pin.dataset.moving;
    media.removeEventListener("change", finish);
    window.removeEventListener("pointermove", arrived);
  }
  function arrived(e: PointerEvent) {
    if (
      Math.hypot(e.clientX - to.x, e.clientY - to.y) < Math.max(t.width / 2, 36) + 12 ||
      box.contains(e.target as Node)
    )
      finish();
  }
  if (still || media.matches || d < 20) {
    finish();
    return finish;
  }
  media.addEventListener("change", finish);
  if (v === 1) {
    const b = center(box);
    pin.dataset.moving = "travel";
    run(box, [
      { transform: `translate(${start.x - b.x}px,${start.y - b.y}px) scale(.48)` },
      { transform: "none" },
    ]);
    run(svg, [{ opacity: 0 }, { opacity: 1 }], ms * 0.22, ms * 0.78);
  } else if (v === 2) {
    // Only the four hairlines move. Moving translucent curtains over the whole
    // page cost several frames in software rendering on a wide screen.
    const length = near ? 260 : 690;
    const pad = 7;
    const w = t.width + 2 * pad,
      h = t.height + 2 * pad;
    const x = t.left - pad,
      y = t.top - pad;
    const radius = near ? 55 : Infinity;
    const l = Math.max(6, x - radius),
      r = Math.min(innerWidth - 6, x + w + radius);
    const top = Math.max(6, y - radius),
      bottom = Math.min(innerHeight - 6, y + h + radius);
    add("shade", {
      opacity: near ? ".22" : ".62",
      clipPath: `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${x}px ${y}px,${x + w}px ${y}px,${x + w}px ${y + h}px,${x}px ${y + h}px,${x}px ${y}px)`,
    });
    for (const far of [false, true]) {
      const horizontal = add("strip", {
        left: `${l}px`,
        top: `${far ? bottom : top}px`,
        width: `${r - l}px`,
        height: "3px",
      });
      const vertical = add("strip", {
        left: `${far ? r : l}px`,
        top: `${top}px`,
        height: `${bottom - top}px`,
        width: "3px",
      });
      run(
        horizontal,
        [
          { transform: "none" },
          {
            transform: `translate(${x - l}px,${far ? y + h - bottom : y - top}px) scaleX(${w / (r - l)})`,
          },
        ],
        length,
      );
      run(
        vertical,
        [
          { transform: "none" },
          {
            transform: `translate(${far ? x + w - r : x - l}px,${y - top}px) scaleY(${h / (bottom - top)})`,
          },
        ],
        length,
      );
    }
  } else {
    window.addEventListener("pointermove", arrived);
    // Stop at the near edge of the button; its label must remain legible through the hole.
    const reach = Math.max(
      0,
      d - Math.min(((t.width / 2 + 8) * d) / Math.abs(dx), ((t.height / 2 + 8) * d) / Math.abs(dy)),
    );
    const line = add("trace", {
      left: `${start.x}px`,
      top: `${start.y}px`,
      width: `${reach}px`,
      rotate: `${Math.atan2(dy, dx)}rad`,
    });
    run(line, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }]);
    run(line, [{ opacity: 1 }, { opacity: 0 }], 200, ms);
    const bead = add("bead", { left: `${start.x}px`, top: `${start.y}px` });
    run(bead, [
      { transform: "none" },
      { transform: `translate(${(dx * reach) / d}px,${(dy * reach) / d}px)` },
    ]);
    run(bead, [{ opacity: 1 }, { opacity: 0 }], 100, ms - 100);
    const ring = add("ring", {
      left: `${t.left - 6}px`,
      top: `${t.top - 6}px`,
      width: `${t.width + 12}px`,
      height: `${t.height + 12}px`,
    });
    for (let i = 0; i < (near ? 1 : 3); i++) {
      const wave = ring.cloneNode() as HTMLElement;
      stage.append(wave);
      run(
        wave,
        [
          { opacity: 0, transform: "scale(1)" },
          { opacity: 0.7, offset: 0.15 },
          { opacity: 0, transform: "scale(1.38)" },
        ],
        850,
        ms + i * 1100,
        "ease-out",
      );
    }
    ring.remove();
  }
  if (pause)
    for (const a of animations) {
      a.pause();
      a.currentTime = (v === 2 ? (near ? 260 : 690) : ms) / 2;
    }
  else Promise.all(animations.map((a) => a.finished)).then(finish, () => {});
  return finish;
}
