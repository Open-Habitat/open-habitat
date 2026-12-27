import { describe, expect, it } from "vitest";
import { type Box, meets, placeBox } from "./ordinaryPlace";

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
