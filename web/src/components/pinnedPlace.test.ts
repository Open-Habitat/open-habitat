import { describe, expect, it } from "vitest";
import {
  arrowBetween,
  type Box,
  besideRegion,
  grow,
  MARGIN,
  placeWord,
  RAISED_PAD,
  settle,
  sidesFor,
  surface,
  visibleBox,
} from "./pinnedPlace";

const bounds = { w: 800, h: 600 };
const box = (x: number, y: number, w: number, h: number): Box => ({
  x,
  y,
  w,
  h,
});

describe("visibleBox", () => {
  it("keeps the whole control when nothing covers it and cuts nothing", () => {
    const t = box(100, 100, 120, 40);
    expect(visibleBox(t, [], bounds)).toEqual({
      t,
      cut: {},
    });
  });

  it("clips to a scrolling ancestor and marks that side cut", () => {
    const t = box(100, 60, 120, 40);
    const seen = visibleBox(t, [box(80, 80, 200, 100)], bounds);
    expect(seen?.t).toEqual(box(100, 80, 120, 20));
    expect(seen?.cut).toEqual({ top: true });
  });

  it("treats the fixed quick buttons as a clip over the row", () => {
    const t = box(100, 540, 120, 40);
    const aboveQuickButtons = box(80, 0, 220, 560);
    const seen = visibleBox(t, [aboveQuickButtons], bounds);
    expect(seen?.t).toEqual(box(100, 540, 120, 20));
    expect(seen?.cut).toEqual({ bottom: true });
  });

  it("lets go when less than half the control is in sight", () => {
    expect(visibleBox(box(100, 585, 120, 40), [], bounds)).toBeUndefined();
    expect(
      visibleBox(box(100, 100, 120, 40), [box(0, 0, 150, 600)], bounds),
    ).toBeUndefined();
  });
});

describe("sidesFor", () => {
  it("tries the side that leaves neighbours and the field free", () => {
    expect(sidesFor({})).toEqual(["below", "above", "right", "left"]);
    expect(sidesFor({ inComposer: true })).toEqual([
      "above",
      "right",
      "left",
      "below",
    ]);
    expect(sidesFor({ inList: true })).toEqual([
      "right",
      "left",
      "below",
      "above",
    ]);
    expect(sidesFor({ tall: true })).toEqual([
      "left",
      "right",
      "below",
      "above",
    ]);
  });
});

describe("besideRegion", () => {
  const size = { w: 290, h: 110 };
  it("puts the note beside the menu at the control's height", () => {
    const nearRight = box(430, 130, 350, 360);
    expect(
      besideRegion(box(445, 200, 320, 40), size, bounds, nearRight),
    ).toEqual({
      side: "left",
      x: nearRight.x - size.w - RAISED_PAD,
      y: 165,
      covers: 0,
    });
    const nearLeft = box(20, 130, 350, 360);
    expect(besideRegion(box(35, 200, 320, 40), size, bounds, nearLeft)).toEqual(
      {
        side: "right",
        x: nearLeft.x + nearLeft.w + RAISED_PAD,
        y: 165,
        covers: 0,
      },
    );
  });
  it("leaves a full-width sheet to the fallback", () => {
    expect(
      besideRegion(
        box(16, 300, 358, 40),
        size,
        { w: 390, h: 600 },
        box(0, 250, 390, 350),
      ),
    ).toBeUndefined();
  });
});

describe("settle", () => {
  const target = box(300, 200, 100, 36);
  const size = { w: 290, h: 110 };

  it("puts the box below the control and stays inside the margins", () => {
    const spot = settle({
      target,
      size,
      bounds,
      order: sidesFor({}),
      avoid: [],
    });
    expect(spot?.side).toBe("below");
    expect(spot?.x ?? 0).toBeGreaterThanOrEqual(MARGIN);
    expect((spot?.x ?? 0) + size.w).toBeLessThanOrEqual(bounds.w - MARGIN);
    expect(spot?.y).toBe(target.y + target.h + RAISED_PAD);
    expect(spot?.covers).toBe(0);
  });

  it("prefers a side that covers no neighbours over the first side", () => {
    const neighbour = { ...box(155, 242, 290, 110), weight: 1 };
    const spot = settle({
      target,
      size,
      bounds,
      order: sidesFor({}),
      avoid: [neighbour],
    });
    expect(spot?.side).not.toBe("below");
    expect(spot?.covers).toBe(0);
  });

  it("weighs the primary button and the field above ordinary controls", () => {
    const target = box(255, 180, 100, 36);
    const below = box(155, 222, 290, 110);
    const above = box(155, 64, 290, 110);
    const weakBelow = settle({
      target,
      size,
      bounds,
      order: ["below", "above"],
      avoid: [
        { ...below, weight: 1 },
        { ...above, weight: 3 },
      ],
    });
    expect(weakBelow?.side).toBe("below");
    expect(weakBelow?.covers).toBe(1);
    const strongBelow = settle({
      target,
      size,
      bounds,
      order: ["below", "above"],
      avoid: [
        { ...below, weight: 3 },
        { ...above, weight: 1 },
      ],
    });
    expect(strongBelow?.side).toBe("above");
    expect(strongBelow?.covers).toBe(1);
  });

  it("opens above in the composer and flips away from a screen edge", () => {
    const composer = settle({
      target: box(300, 520, 100, 36),
      size,
      bounds,
      order: sidesFor({ inComposer: true }),
      avoid: [],
    });
    expect(composer?.side).toBe("above");
    expect((composer?.y ?? Infinity) + size.h).toBeLessThanOrEqual(bounds.h);

    const bottom = settle({
      target: box(300, 560, 100, 30),
      size,
      bounds,
      order: ["below", "above", "right", "left"],
      avoid: [],
    });
    expect(bottom?.side).toBe("above");
  });

  it("tries the side that keeps a tall control's top and bottom free", () => {
    const tall = box(300, 80, 140, 400);
    const spot = settle({
      target: tall,
      size,
      bounds,
      order: sidesFor({ tall: true }),
      avoid: [],
    });
    expect(["left", "right"]).toContain(spot?.side);
    expect(spot?.covers).toBe(0);
  });

  it("stands inside a thing that fills the screen", () => {
    const huge = box(20, 20, 760, 560);
    const spot = settle({
      target: huge,
      size,
      bounds,
      order: sidesFor({}),
      avoid: [],
    });
    expect(spot?.side).toBe("inside");
  });

  it("returns nothing when the box fits nowhere, so the caller lowers it", () => {
    const spot = settle({
      target: box(300, 300, 100, 40),
      size: { w: 290, h: 595 },
      bounds: { w: 800, h: 600 },
      order: ["below", "above", "right", "left"],
      avoid: [],
    });
    expect(spot).toBeUndefined();
  });
});

describe("raised surface", () => {
  it("grows around an uncut side and leaves a cut side open", () => {
    const t = box(100, 100, 80, 30);
    expect(grow(t, RAISED_PAD)).toEqual(box(94, 94, 92, 42));
    expect(grow(t, RAISED_PAD, { bottom: true })).toEqual(box(94, 94, 92, 36));
  });

  it("draws the band and box as one shape with a hole around the control", () => {
    const t = box(200, 200, 100, 36);
    const b = box(150, 242, 290, 110);
    const shape = surface("below", t, b, {}, bounds);
    expect(shape.d).toMatch(/^M/);
    expect(shape.d.match(/M/g)?.length).toBe(2);
    expect(shape.d).toContain("Q");
    expect(shape.extra).toBe("");
  });

  it("draws an inside box as its own filled shape", () => {
    const t = box(20, 20, 760, 560);
    const b = box(60, 120, 290, 110);
    const shape = surface("inside", t, b, {}, bounds);
    expect(shape.d.match(/M/g)?.length).toBe(2);
    expect(shape.extra).toMatch(/^M/);
  });
});

describe("where the control is", () => {
  it("names the third of the view a control sits in", () => {
    expect(placeWord(box(10, 10, 40, 20), bounds)).toBe("upperLeft");
    expect(placeWord(box(370, 10, 40, 20), bounds)).toBe("upperCenter");
    expect(placeWord(box(730, 10, 40, 20), bounds)).toBe("upperRight");
    expect(placeWord(box(10, 280, 40, 20), bounds)).toBe("middleLeft");
    expect(placeWord(box(380, 280, 40, 20), bounds)).toBe("middleCenter");
    expect(placeWord(box(730, 570, 40, 20), bounds)).toBe("lowerRight");
  });

  it("points an arrow from where the person looked to the control", () => {
    expect(arrowBetween({ x: 0, y: 0 }, { x: 100, y: 0 })).toBe("→");
    expect(arrowBetween({ x: 0, y: 0 }, { x: 100, y: 100 })).toBe("↘");
    expect(arrowBetween({ x: 0, y: 100 }, { x: 100, y: 0 })).toBe("↗");
    expect(arrowBetween({ x: 0, y: 50 }, { x: 0, y: 50 })).toBe("");
  });
});
