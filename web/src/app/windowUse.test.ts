import { expect, it } from "vitest";
import { markArrivalOpen, markWindowUsed, windowUsedWithin } from "./windowUse";

it("input before arrival did not open the conversation, only input after it counts", () => {
  markWindowUsed(1_000);
  expect(windowUsedWithin(60_000, 2_000)).toBe(true);
  markArrivalOpen(1_500);
  expect(windowUsedWithin(60_000, 2_000)).toBe(false);
  markWindowUsed(1_500);
  markArrivalOpen(1_500);
  expect(windowUsedWithin(60_000, 2_000)).toBe(false);
  markWindowUsed(2_500);
  expect(windowUsedWithin(60_000, 3_000)).toBe(true);
  expect(windowUsedWithin(60_000, 70_000)).toBe(false);
});
