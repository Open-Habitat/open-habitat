// Text search and text geometry over pdf.js's per-page text content. Kept
// free of pdf.js types so matching and geometry can be tested as plain data.

/** The part of a pdf.js text style the mark uses. */
export type PdfTextStyle = {
  ascent?: number;
  descent?: number;
  vertical?: boolean;
  fontFamily?: string;
  fontWeight?: number | string;
  fontStyle?: string;
};

/** The part of a pdf.js TextItem the search reads. */
export type PdfTextItem = {
  str: string;
  transform: readonly number[];
  width: number;
  height: number;
  hasEOL?: boolean;
  fontName?: string;
  dir?: string;
};

export type PdfTextStyles = Readonly<Record<string, PdfTextStyle | undefined>>;

/** A scale-one page viewport: its displayed size and page-to-viewport matrix. */
export type PdfViewport = {
  width: number;
  height: number;
  transform: readonly number[];
};

/** A quadrilateral in viewport coordinates, one per source text run. */
export type SearchQuad = {
  points: readonly (readonly [number, number])[];
};

export type PageMatch = {
  /** Offsets in the page's folded search text. */
  start: number;
  end: number;
  quads: SearchQuad[];
};

/** One folded character's source in a text item (UTF-16 offsets in str). */
type SourceChar = {
  item: number;
  start: number;
  end: number;
};

export type PageText = {
  items: readonly PdfTextItem[];
  styles: PdfTextStyles;
  text: string;
  map: readonly (SourceChar | null)[];
  hasText: boolean;
};

const softHyphen = "\u00ad";
const lineHyphens = new Set(["-", "\u2010"]);
const whitespace = /\s/u;
const wordChar = /[\p{L}\p{N}]/u;

function isHyphen(char: string | undefined) {
  return char !== undefined && lineHyphens.has(char);
}

/** Whether two consecutive items start on different baselines, in case a
 * PDF stream did not mark the first one with hasEOL. */
function lineChanged(previous: PdfTextItem | undefined, next: PdfTextItem) {
  if (!previous) return false;
  const p = previous.transform;
  const n = next.transform;
  const pLen = Math.hypot(p[0] ?? 0, p[1] ?? 0) || 1;
  const nLen = Math.hypot(n[0] ?? 0, n[1] ?? 0) || 1;
  const dot =
    ((p[0] ?? 0) * (n[0] ?? 0) + (p[1] ?? 0) * (n[1] ?? 0)) / (pLen * nLen);
  if (dot < 0.5) return true;
  const ux = (p[0] ?? 0) / pLen;
  const uy = (p[1] ?? 0) / pLen;
  const dx = (n[4] ?? 0) - (p[4] ?? 0);
  const dy = (n[5] ?? 0) - (p[5] ?? 0);
  const normal = Math.abs(-uy * dx + ux * dy);
  const height =
    Math.hypot(p[2] ?? 0, p[3] ?? 0) || previous.height || next.height || pLen;
  return normal > height * 0.5;
}

/**
 * Builds the folded, searchable text of one page from pdf.js text items.
 * Whitespace is one space, a line's trailing hyphen is joined to the next
 * word when that word continues it, and every folded character remembers
 * the text item it came from so a hit can be placed on the page.
 */
export function buildPageText(
  inputItems: readonly PdfTextItem[],
  styles: PdfTextStyles = {},
): PageText {
  const items = inputItems.filter(
    (item) => typeof item.str === "string" && Array.isArray(item.transform),
  );
  const chars: string[] = [];
  const map: (SourceChar | null)[] = [];
  let hasText = false;
  let pendingBreak = false;
  let pendingSpace = false;

  const pushSpace = () => {
    if (chars.length > 0 && chars[chars.length - 1] !== " ") {
      chars.push(" ");
      map.push(null);
    }
  };

  const resolveGap = (nextChar: string) => {
    if (pendingBreak) {
      pendingBreak = false;
      pendingSpace = false;
      const last = chars[chars.length - 1];
      const before = chars[chars.length - 2];
      if (isHyphen(last) && !isHyphen(before) && wordChar.test(nextChar)) {
        chars.pop();
        map.pop();
      } else {
        pushSpace();
      }
      return;
    }
    if (pendingSpace) {
      pendingSpace = false;
      pushSpace();
    }
  };

  let previous: PdfTextItem | undefined;
  for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
    const item = items[itemIndex];
    if (lineChanged(previous, item)) pendingBreak = true;
    const str = item.str;
    for (let offset = 0; offset < str.length; ) {
      const code = str.codePointAt(offset) ?? 0;
      const char = String.fromCodePoint(code);
      const length = char.length;
      if (char === softHyphen) {
        offset += length;
        continue;
      }
      if (whitespace.test(char)) {
        if (!pendingBreak) pendingSpace = true;
        offset += length;
        continue;
      }
      resolveGap(char);
      const folded = char.toLowerCase();
      for (let i = 0; i < folded.length; i++) {
        chars.push(folded[i]);
        map.push({
          item: itemIndex,
          start: offset,
          end: offset + length,
        });
      }
      hasText = true;
      offset += length;
    }
    if (item.hasEOL) pendingBreak = true;
    previous = item;
  }

  return { items, styles, text: chars.join(""), map, hasText };
}

/** The query in the same form as buildPageText's text. */
export function normalizeQuery(query: string): string {
  return query
    .replaceAll(softHyphen, "")
    .replace(/\s+/gu, " ")
    .trim()
    .toLowerCase();
}

function applyTransform(
  point: readonly [number, number],
  transform: readonly number[],
): [number, number] {
  const [x, y] = point;
  return [
    x * (transform[0] ?? 1) + y * (transform[2] ?? 0) + (transform[4] ?? 0),
    x * (transform[1] ?? 0) + y * (transform[3] ?? 1) + (transform[5] ?? 0),
  ];
}

type SourceRun = { item: number; start: number; end: number };

/** Measures a substring of a text item's own font, when the environment has
 * one. Without it characters are taken as equally wide. */
export type PdfMeasureText = (
  item: PdfTextItem,
  style: PdfTextStyle | undefined,
  text: string,
) => number;

function quadForRun(
  page: PageText,
  run: SourceRun,
  viewport: PdfViewport,
  measure?: PdfMeasureText,
): SearchQuad | null {
  const item = page.items[run.item];
  if (!item) return null;
  const length = item.str.length;
  if (!length) return null;
  const style = item.fontName ? page.styles[item.fontName] : undefined;
  let startFraction = Math.max(0, Math.min(1, run.start / length));
  let endFraction = Math.max(0, Math.min(1, run.end / length));
  if (measure) {
    const full = measure(item, style, item.str);
    if (full > 0) {
      const start =
        run.start <= 0
          ? 0
          : measure(item, style, item.str.slice(0, run.start)) / full;
      const end =
        run.end >= length
          ? 1
          : measure(item, style, item.str.slice(0, run.end)) / full;
      startFraction = Math.max(0, Math.min(1, start));
      endFraction = Math.max(0, Math.min(1, end));
    }
  }
  if (endFraction <= startFraction) return null;

  const [a, b, c, d, e, f] = item.transform;
  const xRaw = Math.hypot(a ?? 0, b ?? 0);
  const xLength = xRaw || 1;
  let ux = xRaw ? (a ?? 0) / xRaw : 1;
  let uy = xRaw ? (b ?? 0) / xRaw : 0;
  const yLength = Math.hypot(c ?? 0, d ?? 0) || item.height || xLength;
  let vx = (c ?? 0) / yLength;
  let vy = (d ?? 0) / yLength;
  if (!vx && !vy) {
    vx = -uy;
    vy = ux;
  }
  if (!ux && !uy) {
    ux = 1;
    uy = 0;
  }
  const ascent = style?.ascent ?? 0.8;
  const descent = style?.descent ?? -0.2;
  const width = item.width;

  const startX = (e ?? 0) + ux * width * startFraction;
  const startY = (f ?? 0) + uy * width * startFraction;
  const endX = (e ?? 0) + ux * width * endFraction;
  const endY = (f ?? 0) + uy * width * endFraction;
  const upX = vx * yLength * ascent;
  const upY = vy * yLength * ascent;
  const downX = vx * yLength * descent;
  const downY = vy * yLength * descent;

  const corners: [number, number][] = [
    applyTransform([startX + downX, startY + downY], viewport.transform),
    applyTransform([endX + downX, endY + downY], viewport.transform),
    applyTransform([endX + upX, endY + upY], viewport.transform),
    applyTransform([startX + upX, startY + upY], viewport.transform),
  ];
  return { points: corners };
}

function quadsForRange(
  page: PageText,
  start: number,
  end: number,
  viewport: PdfViewport,
  measure?: PdfMeasureText,
): SearchQuad[] {
  const quads: SearchQuad[] = [];
  let run: SourceRun | null = null;
  const flush = () => {
    if (!run) return;
    const quad = quadForRun(page, run, viewport, measure);
    if (quad) quads.push(quad);
    run = null;
  };
  for (let i = start; i < end; i++) {
    const source = page.map[i];
    if (!source) {
      flush();
      continue;
    }
    if (run && run.item === source.item && source.start <= run.end) {
      run.end = Math.max(run.end, source.end);
    } else {
      flush();
      run = {
        item: source.item,
        start: source.start,
        end: source.end,
      };
    }
  }
  flush();
  return quads;
}

/** Finds every non-overlapping occurrence of query on a page. Case is
 * ignored; an end-of-line hyphen is joined, so a hyphenated word is found
 * without its hyphen too. */
export function findPageMatches(
  page: PageText,
  query: string,
  viewport: PdfViewport,
  measure?: PdfMeasureText,
): PageMatch[] {
  const needle = normalizeQuery(query);
  if (!needle || !page.text) return [];
  const needles = [needle];
  if (needle.includes("-")) {
    const unhyphenated = needle.replaceAll("-", "");
    if (unhyphenated && unhyphenated !== needle) needles.push(unhyphenated);
  }
  const found = new Map<string, PageMatch>();
  for (const candidate of needles) {
    let from = 0;
    while (from <= page.text.length - candidate.length) {
      const at = page.text.indexOf(candidate, from);
      if (at < 0) break;
      const end = at + candidate.length;
      const quads = quadsForRange(page, at, end, viewport, measure);
      if (quads.length) found.set(`${at}:${end}`, { start: at, end, quads });
      from = at + Math.max(1, candidate.length);
    }
  }
  return [...found.values()].sort(
    (left, right) => left.start - right.start || left.end - right.end,
  );
}
