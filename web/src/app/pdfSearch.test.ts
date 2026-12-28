import { describe, expect, it } from "vitest";
import {
  buildPageText,
  findPageMatches,
  normalizeQuery,
  type PdfTextItem,
  type PdfTextStyles,
  type PdfViewport,
} from "./pdfSearch";

const normalViewport: PdfViewport = {
  width: 612,
  height: 792,
  transform: [1, 0, 0, -1, 0, 792],
};
const rotatedViewport: PdfViewport = {
  width: 792,
  height: 612,
  transform: [0, 1, 1, 0, 0, 0],
};
const styles: PdfTextStyles = {
  f1: { ascent: 0.7, descent: -0.2 },
};

function item(
  str: string,
  x: number,
  y: number,
  overrides: Partial<PdfTextItem> = {},
): PdfTextItem {
  const size = overrides.height ?? 12;
  return {
    str,
    transform: [size, 0, 0, size, x, y],
    width: str.length * size * 0.5,
    height: size,
    hasEOL: false,
    fontName: "f1",
    ...overrides,
  };
}

const quadBounds = (
  quads: { points: readonly (readonly [number, number])[] }[],
) => {
  const points = quads.flatMap((quad) => quad.points);
  return {
    minX: Math.min(...points.map(([x]) => x)),
    maxX: Math.max(...points.map(([x]) => x)),
    minY: Math.min(...points.map(([, y]) => y)),
    maxY: Math.max(...points.map(([, y]) => y)),
  };
};

describe("PDF text matching", () => {
  it("normalizes queries by trimming, collapsing whitespace and folding case", () => {
    expect(normalizeQuery("  TARKISTETTAVA \n  sana ")).toBe(
      "tarkistettava sana",
    );
    expect(normalizeQuery("hy\u00adphen")).toBe("hyphen");
  });

  it("finds text split across the file's text runs and ignores case", () => {
    const page = buildPageText(
      [
        item("tarkis", 72, 720, { width: 36 }),
        item("tettava", 108, 720, { width: 48 }),
      ],
      styles,
    );
    expect(page.text).toBe("tarkistettava");
    expect(page.hasText).toBe(true);
    const matches = findPageMatches(page, "TARKISTETTAVA", normalViewport);
    expect(matches).toHaveLength(1);
    expect(matches[0].quads).toHaveLength(2);
    const bounds = quadBounds(matches[0].quads);
    expect(bounds.minX).toBeCloseTo(72);
    expect(bounds.maxX).toBeCloseTo(156);
  });

  it("joins a word hyphenated at the end of a line", () => {
    const page = buildPageText(
      [
        item("hyfen-", 72, 700, { width: 42, hasEOL: true }),
        item("oitu sana", 72, 676, { width: 60 }),
      ],
      styles,
    );
    expect(page.text).toBe("hyfenoitu sana");
    expect(findPageMatches(page, "hyfenoitu", normalViewport)).toHaveLength(1);
    // A query typed with its hyphen still finds the joined text.
    expect(findPageMatches(page, "hyfen-oitu", normalViewport)).toHaveLength(1);
    // A line break between ordinary words stays a space.
    expect(findPageMatches(page, "oitu SANA", normalViewport)).toHaveLength(1);
  });

  it("keeps a line-end hyphen that does not continue a word", () => {
    const page = buildPageText(
      [
        item("sana-", 72, 700, { width: 30, hasEOL: true }),
        item("(toinen", 72, 676, { width: 42 }),
      ],
      styles,
    );
    expect(page.text).toBe("sana- (toinen");
  });

  it("finds phrases across a line break and collapses repeated spaces", () => {
    const page = buildPageText(
      [
        item("ensimmäinen", 72, 700, { width: 72, hasEOL: true }),
        item("   toinen", 72, 676, { width: 54 }),
      ],
      styles,
    );
    expect(page.text).toBe("ensimmäinen toinen");
    expect(
      findPageMatches(page, "ensimmäinen   TOINEN", normalViewport),
    ).toHaveLength(1);
  });

  it("reports a page without text, such as a scan", () => {
    const page = buildPageText([], styles);
    expect(page.hasText).toBe(false);
    expect(page.text).toBe("");
    expect(findPageMatches(page, "mitään", normalViewport)).toEqual([]);
    const blank = buildPageText([item("   ", 72, 700)], styles);
    expect(blank.hasText).toBe(false);
  });

  it("returns all non-overlapping hits in order", () => {
    const page = buildPageText(
      [item("sana toinen sana kolmas sana", 72, 700, { width: 168 })],
      styles,
    );
    const matches = findPageMatches(page, "sana", normalViewport);
    expect(matches.map((m) => m.start)).toEqual([0, 12, 24]);
    expect(matches.map((m) => m.end)).toEqual([4, 16, 28]);
  });

  it("places the mark on the text in ordinary and rotated page coordinates", () => {
    const page = buildPageText([item("Löydä", 72, 700, { width: 60 })], styles);
    const normal = findPageMatches(page, "löydä", normalViewport);
    expect(normal).toHaveLength(1);
    const normalBounds = quadBounds(normal[0].quads);
    // Baseline is 92pt below the top; ascenders rise and descenders fall
    // within one 12pt font box, left of the item's 60pt width.
    expect(normalBounds.minX).toBeCloseTo(72);
    expect(normalBounds.maxX).toBeCloseTo(132);
    expect(normalBounds.minY).toBeLessThan(92);
    expect(normalBounds.maxY).toBeGreaterThan(92);
    expect(normalBounds.maxY - normalBounds.minY).toBeCloseTo(10.8);

    const rotated = findPageMatches(page, "löydä", rotatedViewport);
    expect(rotated).toHaveLength(1);
    const rotatedBounds = quadBounds(rotated[0].quads);
    // With /Rotate 90 the PDF point (72, 700) maps to (700, 72) on a
    // 792×612 page and the text runs down the page.
    expect(rotatedBounds.minX).toBeCloseTo(700 - 0.2 * 12);
    expect(rotatedBounds.maxX).toBeCloseTo(700 + 0.7 * 12);
    expect(rotatedBounds.minY).toBeCloseTo(72);
    expect(rotatedBounds.maxY).toBeCloseTo(132);
  });

  it("places a word inside a run by measured glyph widths when available", () => {
    const page = buildPageText([item("iiiiw", 72, 700, { width: 50 })], styles);
    const measure = (_item: unknown, _style: unknown, text: string) =>
      [...text].reduce((sum, char) => sum + (char === "w" ? 6 : 1), 0);
    const matches = findPageMatches(
      page,
      "w",
      normalViewport,
      measure as Parameters<typeof findPageMatches>[3],
    );
    expect(matches).toHaveLength(1);
    const bounds = quadBounds(matches[0].quads);
    expect(bounds.minX).toBeCloseTo(72 + 50 * 0.4);
    expect(bounds.maxX).toBeCloseTo(72 + 50);
  });

  it("marks text whose text matrix itself is rotated", () => {
    const page = buildPageText(
      [
        {
          ...item("kierretty", 0, 0),
          transform: [0, 12, -12, 0, 300, 300],
          width: 48,
          height: 12,
        },
      ],
      styles,
    );
    const matches = findPageMatches(page, "kierretty", normalViewport);
    expect(matches).toHaveLength(1);
    const bounds = quadBounds(matches[0].quads);
    // The baseline now runs upward on the PDF page (down on screen).
    expect(bounds.maxX - bounds.minX).toBeCloseTo(10.8);
    expect(bounds.maxY - bounds.minY).toBeCloseTo(48);
  });
});
