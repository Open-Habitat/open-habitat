import { readEditorFile } from "./editorFiles";
import { type FileChange, lineDiff } from "./turnChanges";

export type ReviewTurn = { key: string; files: FileChange[]; more?: number };

export type ReviewRow = {
  hunk: number;
  kind: " " | "+" | "-";
  line: number;
  text: string;
};
export type ReviewPlace = {
  turn: string;
  path: string;
  oldPath?: string;
  outsideWorkspace?: boolean;
  updated?: boolean;
  side: "before" | "after";
  line: number;
  lines: string[];
  // The margin stays beside the original patch even after a move.
  row: string;
};
export type ReviewEdit = { id: string; place: ReviewPlace; text: string };
export type ReviewDraft = {
  comments: ReviewEdit[];
  editing?: ReviewEdit;
  note: string;
};
export const emptyReview = (): ReviewDraft => ({ comments: [], note: "" });
export const reviewPath = (place: ReviewPlace) =>
  place.side === "before" ? (place.oldPath ?? place.path) : place.path;
export const rowSide = (row: ReviewRow) =>
  row.kind === "-" ? "before" : "after";
export const rowKey = (row: ReviewRow) =>
  `${row.hunk}:${rowSide(row)}:${row.line}`;

// A turn patch has real starting coordinates per hunk, including insertions
// into empty files. The flattened preview drops this information.
export function numberedPatch(diff: string): ReviewRow[] {
  let hunk = 0;
  let old = 0;
  let next = 0;
  let oldLeft = 0;
  let nextLeft = 0;
  const rows: ReviewRow[] = [];
  let files = 0;
  for (const line of diff.split("\n")) {
    // Do not attribute a second patch to the first path when a rename and
    // another change share the response.
    if (line.startsWith("diff --git ") && ++files > 1) return [];
    const raw = line.replace(/\r$/, "");
    const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(raw);
    if (header) {
      old = Number(header[1]);
      oldLeft = Number(header[2] ?? 1);
      next = Number(header[3]);
      nextLeft = Number(header[4] ?? 1);
      hunk++;
      continue;
    }
    const kind = raw[0];
    if (kind === "-" && oldLeft > 0) {
      rows.push({ hunk, kind, line: old++, text: raw.slice(1) });
      oldLeft--;
    } else if (kind === "+" && nextLeft > 0) {
      rows.push({ hunk, kind, line: next++, text: raw.slice(1) });
      nextLeft--;
    } else if (kind === " " && nextLeft > 0 && oldLeft > 0) {
      rows.push({ hunk, kind, line: next++, text: raw.slice(1) });
      nextLeft--;
      oldLeft--;
      old++;
    }
  }
  return rows;
}

export async function reviewRows(file: FileChange, signal: AbortSignal) {
  const rowLimit = 4000;
  if (file.snapshotDiff) {
    const { diff, truncated } = await file.snapshotDiff(
      AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    );
    // The host may cut the patch mid-line; never quote that row as complete.
    const rows = numberedPatch(
      truncated ? diff.slice(0, diff.lastIndexOf("\n") + 1) : diff,
    );
    return {
      rows: rows.slice(0, rowLimit),
      truncated: truncated || rows.length > rowLimit,
    };
  }
  // A snippet from an edit call doesn't establish its file position.
  if (file.before === undefined || file.after === undefined)
    return { rows: [], truncated: false };
  const ops = lineDiff(
    file.before.replace(/\r\n/g, "\n"),
    file.after.replace(/\r\n/g, "\n"),
  );
  const keep = new Set<number>();
  ops.forEach(([kind], i) => {
    if (kind !== " ") for (let j = i - 3; j <= i + 3; j++) keep.add(j);
  });
  let old = 1;
  let next = 1;
  let hunk = 0;
  let shown = false;
  const rows: ReviewRow[] = [];
  for (const [i, [kind, text]] of ops.entries()) {
    const line = kind === "-" ? old : next;
    if (kind !== "-") next++;
    if (kind !== "+") old++;
    if (keep.has(i)) {
      if (!shown) hunk++;
      if (rows.length === rowLimit) return { rows, truncated: true };
      rows.push({ hunk, kind, line, text });
    }
    shown = keep.has(i);
  }
  return { rows, truncated: false };
}

export function selectRange(
  rows: ReviewRow[],
  first: ReviewRow,
  last: ReviewRow,
) {
  if (first.hunk !== last.hunk || rowSide(first) !== rowSide(last)) return;
  const start = Math.min(first.line, last.line);
  const end = Math.max(first.line, last.line);
  const range = rows.filter(
    (row) =>
      row.hunk === first.hunk &&
      rowSide(row) === rowSide(first) &&
      row.line >= start &&
      row.line <= end,
  );
  return range.length === end - start + 1 ? range : undefined;
}

export type ReviewCheck =
  | { kind: "same" | "historical" | "unavailable" }
  | { kind: "moved" | "changed"; line: number; lines: string[] }
  | { kind: "missing" };

export function checkPlace(
  place: ReviewPlace,
  current?: string[],
): ReviewCheck {
  if (place.side === "before") return { kind: "historical" };
  if (!current) return { kind: "unavailable" };
  const matches = (i: number) =>
    i + place.lines.length <= current.length &&
    place.lines.every((line, j) => current[i + j] === line);
  if (matches(place.line - 1)) return { kind: "same" };
  // A unique unchanged quote can be located despite shifted line numbers.
  // Never pick one of several matches and imply it is the original place.
  if (current.length) {
    const text = `\n${current.join("\n")}\n`;
    const quote = `\n${place.lines.join("\n")}\n`;
    const found = text.indexOf(quote);
    if (found >= 0 && text.indexOf(quote, found + 1) < 0)
      return {
        kind: "moved",
        line: text.slice(0, found).split("\n").length,
        lines: place.lines,
      };
  }
  const candidate = current.slice(
    place.line - 1,
    place.line - 1 + place.lines.length,
  );
  return candidate.length
    ? { kind: "changed", line: place.line, lines: candidate }
    : { kind: "missing" };
}

export async function checkReview(
  workspace: string,
  comments: ReviewEdit[],
  signal: AbortSignal,
) {
  const checks = new Map<string, ReviewCheck>();
  const files = new Map<string, ReviewEdit[]>();
  for (const item of comments) {
    const { id, place } = item;
    checks.set(id, checkPlace(place));
    if (place.side !== "after" || place.outsideWorkspace) continue;
    const list = files.get(place.path) ?? [];
    list.push(item);
    files.set(place.path, list);
  }
  const paths = [...files];
  // Keep reads bounded even for a draft accumulated over many turns.
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(6_000)]);
  for (let i = 0; i < paths.length && !deadline.aborted; i += 4) {
    await Promise.all(
      paths.slice(i, i + 4).map(async ([path, items]) => {
        let current: string[] | undefined;
        try {
          const { content } = await readEditorFile(workspace, path, deadline);
          current = content ? content.replace(/\n$/, "").split("\n") : [];
        } catch {
          /* An unreadable path is not proof that the file was removed. */
        }
        for (const { id, place } of items)
          checks.set(id, checkPlace(place, current));
      }),
    );
  }
  return checks;
}

export const reviewRange = (line: number, length: number) =>
  length > 1 ? `${line}–${line + length - 1}` : String(line);

function quote(lines: string[]) {
  let longest = 2;
  for (const line of lines)
    for (const run of line.matchAll(/`+/g))
      longest = Math.max(longest, run[0].length);
  const fence = "`".repeat(longest + 1);
  return `${fence}\n${lines.join("\n")}\n${fence}`;
}

/** A place's label gets its line numbers and how many lines they name. */
export type ReviewMessageLabels = {
  heading: string;
  original: (range: string, count: number) => string;
  historical: (range: string, count: number) => string;
  updated: (range: string, count: number) => string;
  current: (range: string, count: number) => string;
  moved: (range: string, count: number) => string;
  missing: string;
  unavailable: string;
  literalAttachment: string;
};
export function formatReviewMessage(
  draft: ReviewDraft,
  checks: Map<string, ReviewCheck>,
  labels: ReviewMessageLabels,
) {
  if (!draft.comments.length) return "";
  const files = new Map<string, ReviewEdit[]>();
  for (const comment of draft.comments) {
    const path = reviewPath(comment.place);
    const list = files.get(path) ?? [];
    list.push(comment);
    files.set(path, list);
  }
  let escapedAttachment = false;
  // The ordinary send path resolves attachment addresses even inside code
  // fences. Text copied from a file must never add an attachment on its own.
  const literal = (text: string) =>
    text.replace(/\/api\/v1\/attachments\/(?=[0-9a-f-]{36})/g, () => {
      escapedAttachment = true;
      return "/api/v1/attachments\\u002f";
    });
  const sections = [labels.heading];
  for (const [path, comments] of files) {
    sections.push(`### ${literal(JSON.stringify(path))}`);
    for (const { id, place, text } of comments) {
      const range = reviewRange(place.line, place.lines.length);
      const where =
        place.side === "before"
          ? labels.historical
          : place.updated
            ? labels.updated
            : labels.original;
      sections.push(
        `${where(range, place.lines.length)}\n\n${literal(quote(place.lines))}`,
      );
      const now = checks.get(id);
      if (now?.kind === "changed")
        sections.push(
          `${labels.current(reviewRange(now.line, now.lines.length), now.lines.length)}\n\n${literal(quote(now.lines))}`,
        );
      else if (now?.kind === "moved")
        sections.push(
          labels.moved(
            reviewRange(now.line, now.lines.length),
            now.lines.length,
          ),
        );
      else if (now?.kind === "missing") sections.push(labels.missing);
      else if (now?.kind === "unavailable") sections.push(labels.unavailable);
      sections.push(text.trim());
    }
  }
  if (escapedAttachment) sections.push(labels.literalAttachment);
  if (draft.note.trim()) sections.push(draft.note.trim());
  return sections.join("\n\n");
}

function isEdit(value: unknown): value is ReviewEdit {
  if (!value || typeof value !== "object") return false;
  const { id, text, place } = value as ReviewEdit;
  return (
    typeof id === "string" &&
    typeof text === "string" &&
    !!place &&
    typeof place.turn === "string" &&
    typeof place.path === "string" &&
    (place.oldPath === undefined || typeof place.oldPath === "string") &&
    (place.outsideWorkspace === undefined ||
      typeof place.outsideWorkspace === "boolean") &&
    (place.updated === undefined || typeof place.updated === "boolean") &&
    typeof place.row === "string" &&
    (place.side === "before" || place.side === "after") &&
    Number.isSafeInteger(place.line) &&
    place.line > 0 &&
    Array.isArray(place.lines) &&
    place.lines.length > 0 &&
    place.lines.every((line) => typeof line === "string")
  );
}
export function readReviewDraft(key: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      saved &&
      typeof saved.note === "string" &&
      Array.isArray(saved.comments)
    )
      return {
        note: saved.note as string,
        comments: saved.comments.filter(isEdit) as ReviewEdit[],
        editing: isEdit(saved.editing) ? saved.editing : undefined,
      };
  } catch {
    /* An unreadable draft must not stop opening the conversation. */
  }
  return emptyReview();
}
