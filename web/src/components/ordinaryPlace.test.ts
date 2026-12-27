import { describe, expect, it } from "vitest";
import { type Box, GAP, meets, placeBox } from "./ordinaryPlace";

const bounds = { width: 1280, height: 900 };
const control: Box = { left: 1180, top: 20, width: 32, height: 32 };
const size = { width: 290, height: 116 };
const other: Box = { left: 1180, top: 60, width: 100, height: 32 };

const place = (extra: Partial<Parameters<typeof placeBox>[0]> = {}) =>
  placeBox({
    control,
    size,
    bounds,
    told: true,
    railOrMenu: false,
    avoid: [],
    ...extra,
  });

describe("placeBox", () => {
  it("keeps the existing place when nothing else is covered", () => {
    const spot = place();
    expect(spot).toEqual({
      left: 982,
      top: 60,
      width: 290,
      height: 116,
      covered: false,
    });
  });

  it("keeps the near corner when the box grows and there is room", () => {
    const old = { left: 910, top: 100, width: 120, height: 40 };
    const spot = place({
      control: { left: 910, top: 20, width: 140, height: 32 },
      old,
    });
    expect(spot?.left).toBe(910);
    expect(spot?.covered).toBe(false);
  });

  it("moves beside a control the default place would cover", () => {
    // The default below the trigger covers the second header row; above
    // there is no room, left is clear.
    const spot = place({ avoid: [other] });
    expect(spot).toBeTruthy();
    expect(spot?.covered).toBe(false);
    expect(meets(spot as Box, other)).toBe(false);
    expect(meets(spot as Box, control)).toBe(false);
  });

  it("keeps the old place and reports coverage when no side is clear", () => {
    const walls = [
      { left: 0, top: 0, width: 1280, height: 60 },
      { left: 0, top: 60, width: 1280, height: 300 },
      { left: 0, top: 360, width: 1280, height: 540 },
    ];
    const spot = place({ avoid: walls });
    expect(spot).toBeTruthy();
    expect(spot?.covered).toBe(true);
    expect(spot?.left).toBe(982);
    expect(spot?.top).toBe(60);
  });

  it("puts dialog help outside the dialog and refuses to cover another control", () => {
    const dialog: Box = { left: 16, top: 300, width: 358, height: 100 };
    const cancel: Box = { left: 24, top: 308, width: 342, height: 40 };
    const confirm: Box = { left: 24, top: 352, width: 342, height: 40 };
    const spot = placeBox({
      control: confirm,
      dialog,
      size: { width: 290, height: 116 },
      bounds: { width: 390, height: 844 },
      told: true,
      railOrMenu: false,
      avoid: [cancel],
    });
    expect(spot).toBeTruthy();
    expect(spot?.covered).toBe(false);
    expect(meets(spot as Box, cancel)).toBe(false);
    expect(meets(spot as Box, confirm)).toBe(false);
    expect(meets(spot as Box, dialog)).toBe(false);
  });

  it("leaves dialog help out when the dialog fills the viewport", () => {
    const dialog = { left: 0, top: 0, width: 390, height: 844 };
    const spot = placeBox({
      control: { left: 20, top: 20, width: 80, height: 40 },
      dialog,
      size: { width: 290, height: 116 },
      bounds: { width: 390, height: 844 },
      told: true,
      railOrMenu: false,
      avoid: [],
    });
    expect(spot).toBeUndefined();
  });

  it("opens beside the whole rail row, not inside it, for a button within the row", () => {
    const row = { left: 16, top: 120, width: 280, height: 32 };
    const button = { left: 250, top: 123, width: 28, height: 28 };
    const clear = placeBox({
      control: button,
      railRow: row,
      size: { width: 64, height: 28 },
      bounds: { width: 390, height: 844 },
      told: false,
      railOrMenu: true,
      avoid: [],
    });
    expect(clear?.left).toBe(row.left + row.width + GAP);
    expect(clear?.covered).toBe(false);
    expect(meets(clear as Box, row)).toBe(false);
    const aside = { left: 304, top: 120, width: 80, height: 65 };
    const moved = placeBox({
      control: button,
      railRow: row,
      size: { width: 64, height: 28 },
      bounds: { width: 390, height: 844 },
      told: false,
      railOrMenu: true,
      avoid: [aside],
    });
    expect(moved?.left).toBe(row.left + row.width + GAP);
    expect(moved?.top).toBe(aside.top - 28 - GAP);
    expect(moved?.covered).toBe(false);
    expect(meets(moved as Box, row)).toBe(false);
    expect(meets(moved as Box, aside)).toBe(false);
    const blocked = placeBox({
      control: button,
      railRow: row,
      size: { width: 64, height: 28 },
      bounds: { width: 390, height: 844 },
      told: false,
      railOrMenu: true,
      avoid: [{ left: 304, top: 0, width: 80, height: 844 }],
    });
    expect(blocked?.left).toBe(row.left + row.width + GAP);
    expect(blocked?.covered).toBe(true);
    expect(meets(blocked as Box, row)).toBe(false);
  });

  it("stands composer help above the composer surface and grows upward", () => {
    const field = { left: 50, top: 250, width: 400, height: 44 };
    const composer = { left: 50, top: 250, width: 400, height: 80 };
    const button = { left: 70, top: 300, width: 60, height: 28 };
    const name = placeBox({
      control: button,
      above: composer,
      size: { width: 64, height: 32 },
      bounds: { width: 500, height: 600 },
      told: false,
      railOrMenu: false,
      avoid: [field],
    });
    expect(name?.left).toBe(68);
    expect(name?.top).toBe(composer.top - 32 - GAP);
    expect(name?.covered).toBe(false);
    expect(meets(name as Box, field)).toBe(false);
    expect(meets(name as Box, composer)).toBe(false);
    const note = placeBox({
      control: button,
      above: composer,
      old: name,
      size: { width: 290, height: 116 },
      bounds: { width: 500, height: 600 },
      told: true,
      railOrMenu: false,
      avoid: [field],
    });
    expect(note?.left).toBe(68);
    expect(note?.top).toBe(composer.top - 116 - GAP);
    expect((note?.top ?? 0) + (note?.height ?? 0)).toBe(
      (name?.top ?? 0) + (name?.height ?? 0),
    );
    expect(meets(note as Box, field)).toBe(false);
    expect(meets(note as Box, composer)).toBe(false);
  });

  it("keeps composer help above attachments and inside the phone width", () => {
    const field = { left: 15, top: 280, width: 360, height: 44 };
    const composer = { left: 15, top: 220, width: 360, height: 120 };
    const button = { left: 300, top: 340, width: 50, height: 28 };
    const note = placeBox({
      control: button,
      above: composer,
      size: { width: 290, height: 116 },
      bounds: { width: 390, height: 600 },
      told: true,
      railOrMenu: false,
      avoid: [field],
    });
    expect(note?.left).toBe(390 - 290 - GAP);
    expect(note?.top).toBe(composer.top - 116 - GAP);
    expect((note?.top ?? 0) + (note?.height ?? 0)).toBeLessThan(field.top);
    expect(meets(note as Box, field)).toBe(false);
    expect(meets(note as Box, composer)).toBe(false);
  });

  it("leaves composer help out when the composer has no room above it", () => {
    const composer = { left: 15, top: 80, width: 360, height: 120 };
    const control = { left: 300, top: 200, width: 50, height: 28 };
    const spot = placeBox({
      control,
      above: composer,
      size: { width: 290, height: 116 },
      bounds: { width: 390, height: 600 },
      told: true,
      railOrMenu: false,
      avoid: [],
    });
    expect(spot).toBeUndefined();
  });

  it("prefers the side beside a rail row and moves when a neighbour is there", () => {
    const row = { left: 16, top: 120, width: 280, height: 32 };
    const beside = { left: 330, top: 130, width: 120, height: 40 };
    const clear = placeBox({
      control: row,
      size,
      bounds,
      told: true,
      railOrMenu: true,
      avoid: [],
    });
    expect(clear?.left).toBe(304);
    expect(clear?.covered).toBe(false);
    const moved = placeBox({
      control: row,
      size,
      bounds,
      told: true,
      railOrMenu: true,
      avoid: [beside],
    });
    expect(moved?.covered).toBe(false);
    expect(meets(moved as Box, beside)).toBe(false);
  });
});
