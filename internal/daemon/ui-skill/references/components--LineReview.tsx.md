# components/LineReview.tsx

Generated from web/src/components/LineReview.tsx; do not edit.

```tsx
import {
  Fragment,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { messageByteLimit } from "../app/conversations";
import {
  checkReview,
  emptyReview,
  formatReviewMessage,
  type ReviewCheck,
  type ReviewDraft,
  type ReviewEdit,
  type ReviewRow,
  type ReviewTurn,
  readReviewDraft,
  reviewPath,
  reviewRange,
  reviewRows,
  rowKey,
  rowSide,
  selectRange,
} from "../app/lineReview";
import { useNear } from "../app/TurnChangesSource";
import type { FileChange } from "../app/turnChanges";
import { formatNumber, useText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { lineReviewText } from "../text/lineReview";
import { ControlButton, IconButton } from "./ControlElements";
import { Icon } from "./Icon";
import { isImeKey } from "./ime";
import { Surface } from "./Surface";
import "./LineReview.css";

function useCompact(container: RefObject<HTMLElement | null>) {
  const [compact, setCompact] = useState(
    () => (container.current?.clientWidth || window.innerWidth) < 800,
  );
  useLayoutEffect(() => {
    const place = container.current;
    if (!place) return;
    // The editor and other panes can narrow a conversation without resizing
    // the browser. Review needs room for both chat and its diff/comment columns.
    const measure = () => setCompact(place.clientWidth < 800);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(place);
    return () => observer.disconnect();
  }, [container]);
  return compact;
}

type Card = { item: ReviewEdit; node: ReactNode };

function ReviewFile({
  file,
  cards,
  disabled,
  openMode,
  select,
  index,
  range,
}: {
  file: FileChange;
  cards: Card[];
  disabled: boolean;
  openMode: string | undefined;
  select: (rows: ReviewRow[], row: ReviewRow, extend: boolean) => void;
  index: (row: ReviewRow) => number;
  range: (row: ReviewRow) => boolean;
}) {
  const t = useText(lineReviewText);
  const [near, see] = useNear("80px 0px");
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<
    Awaited<ReturnType<typeof reviewRows>> | "failed"
  >();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry reads the same file again.
  useEffect(() => {
    if (!near) return;
    const controller = new AbortController();
    void reviewRows(file, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult(data);
      },
      () => {
        if (!controller.signal.aborted) setResult("failed");
      },
    );
    return () => controller.abort();
  }, [file, near, attempt]);
  const body = useRef<HTMLDivElement>(null);
  // The margin must not change patch row positions. Only cards that collide
  // move down, and the margin contributes its final height to this file.
  useLayoutEffect(() => {
    const host = body.current;
    if (!host) return;
    const positions = new Map(
      Array.from(host.querySelectorAll<HTMLElement>("[data-review-row]")).map(
        (row, i) => [row.dataset.reviewRow, { row, i }],
      ),
    );
    const anchored = Array.from(
      host.querySelectorAll<HTMLElement>("[data-review-at]"),
    )
      .flatMap((card) => {
        const at = positions.get(card.dataset.reviewAt);
        return at ? [{ card, ...at }] : [];
      })
      .sort((a, b) => a.i - b.i);
    const place = () => {
      let bottom = 0;
      for (const { card, row } of anchored) {
        const top = Math.max(row.offsetTop, bottom);
        card.style.top = `${top}px`;
        bottom = top + card.offsetHeight + 8;
      }
      host.style.minHeight = bottom ? `${bottom}px` : "";
    };
    place();
    const observer = new ResizeObserver(place);
    for (const el of host.querySelectorAll(
      ".ah-review-lines, [data-review-at]",
    ))
      observer.observe(el);
    return () => observer.disconnect();
  });
  const rows = result && result !== "failed" ? result.rows : [];
  const keys = new Set(rows.map(rowKey));
  return (
    <section className="ah-review-file" data-path={file.path}>
      <h3>
        <span ref={see}>{file.path}</span>
      </h3>
      {!result ? (
        <p>{t.loading}</p>
      ) : result === "failed" ? (
        <p>
          {t.unavailable}
          {gapAfter(t.unavailable)}
          <ControlButton
            data-testid="review-retry"
            size="inline"
            onPress={() => {
              setResult(undefined);
              retry(attempt + 1);
            }}
          >
            {t.retry}
          </ControlButton>
        </p>
      ) : !rows.length ? (
        <p>{t.unavailable}</p>
      ) : null}
      {result && result !== "failed" && result.truncated ? (
        <p>{t.truncated}</p>
      ) : null}
      <div className="ah-review-margin" ref={body}>
        <div className="ah-review-lines">
          {rows.map((row, i) => {
            const key = rowKey(row);
            const n = index(row);
            const line = formatNumber(row.line);
            return (
              <Fragment key={key}>
                {i > 0 && rows[i - 1].hunk !== row.hunk ? (
                  <div className="ah-review-gap" aria-hidden="true">
                    ⋯
                  </div>
                ) : null}
                <button
                  type="button"
                  className={`ah-review-line ah-diff-${row.kind === "+" ? "add" : row.kind === "-" ? "remove" : "context"}`}
                  data-review-row={key}
                  data-selected={range(row) || undefined}
                  data-commented={n > 0 || undefined}
                  disabled={disabled}
                  aria-label={
                    row.kind === "-" ? t.removedLine(line) : t.commentLine(line)
                  }
                  aria-description={row.text}
                  aria-pressed={openMode === key}
                  onClick={(event) => {
                    const selection = window.getSelection();
                    if (
                      selection?.toString() &&
                      selection.containsNode(event.currentTarget, true)
                    )
                      return;
                    select(rows, row, event.shiftKey);
                  }}
                >
                  <span>{line}</span>
                  <span aria-hidden="true">
                    {row.kind === "-" ? "−" : row.kind}
                  </span>
                  <span className="ah-review-mark">
                    {n > 0 ? formatNumber(n) : null}
                  </span>
                  <code>{row.text || " "}</code>
                </button>
              </Fragment>
            );
          })}
        </div>
        {cards.length > 0 ? (
          <div className="ah-review-cards">
            {cards
              .filter(({ item }) => keys.has(item.place.row))
              .map(({ item, node }) => (
                <div data-review-at={item.place.row} key={item.id}>
                  {node}
                </div>
              ))}
          </div>
        ) : null}
      </div>
      {cards
        .filter(({ item }) => !keys.has(item.place.row))
        .map(({ item, node }) => (
          <div key={item.id}>{node}</div>
        ))}
    </section>
  );
}

function ReviewEditor({
  item,
  saved,
  narrow,
  picking,
  onPick,
  onChange,
  onSave,
  onCancel,
}: {
  item: ReviewEdit;
  saved: boolean;
  narrow: boolean;
  picking: boolean;
  onPick?: () => void;
  onChange: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const t = useText(lineReviewText);
  const field = useRef<HTMLTextAreaElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: focus only on entering an editor or picking a new range end.
  useLayoutEffect(() => {
    if (!picking) field.current?.focus({ preventScroll: true });
  }, [item.place.row, item.place.lines.length, picking]);
  return (
    <Surface className="ah-review-comment" pad="row" size="small">
      <strong>
        {t.place(
          reviewPath(item.place),
          reviewRange(item.place.line, item.place.lines.length),
        )}
      </strong>
      <textarea
        ref={field}
        rows={2}
        aria-label={t.comment}
        data-testid="review-comment-input"
        data-review-enter-save={!narrow || undefined}
        placeholder={t.placeholder}
        value={item.text}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (isImeKey(event)) return;
          if (event.key === "Escape") {
            event.stopPropagation();
            onCancel();
          }
          if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !narrow &&
            item.text.trim()
          ) {
            event.preventDefault();
            onSave();
          }
        }}
      />
      {picking ? <p role="status">{t.chooseEnd}</p> : null}
      <div className="ah-review-actions">
        {onPick ? (
          <ControlButton
            data-testid="review-range"
            size="inline"
            variant="quiet"
            aria-pressed={picking}
            onPress={onPick}
          >
            {t.range}
          </ControlButton>
        ) : null}
        <ControlButton
          data-testid="review-cancel"
          size="inline"
          variant="quiet"
          onPress={onCancel}
        >
          {t.cancel}
        </ControlButton>
        <ControlButton
          data-testid="review-save"
          size="inline"
          variant="primary"
          isDisabled={!item.text.trim()}
          onPress={onSave}
        >
          {saved ? t.save : t.add}
        </ControlButton>
      </div>
    </Surface>
  );
}

export function LineReview({
  turn,
  container,
  draftKey,
  workspace,
  revision,
  blocked,
  onClose,
  onSend,
}: {
  turn: ReviewTurn;
  container: RefObject<HTMLElement | null>;
  draftKey: string;
  workspace: string;
  revision?: string;
  blocked: boolean;
  onClose: () => void;
  onSend: (text: string, handoff: () => void) => void;
}) {
  const t = useText(lineReviewText);
  const narrow = useCompact(container);
  const [draft, setDraft] = useState(() => readReviewDraft(draftKey));
  const draftRef = useRef(draft);
  const [storageFailed, setStorageFailed] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [removed, setRemoved] = useState<{ index: number; item: ReviewEdit }>();
  const [checks, setChecks] = useState(new Map<string, ReviewCheck>());
  const [checking, setChecking] = useState(false);
  const [focusVisit, checkAgain] = useState(0);
  const close = useRef<HTMLButtonElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const sendRead = useRef<AbortController>(null);
  const lastSend = useRef(onSend);
  lastSend.current = onSend;
  const update = (next: ReviewDraft) => {
    draftRef.current = next;
    setTooLong(false);
    try {
      if (!next.comments.length && !next.editing && !next.note)
        sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, JSON.stringify(next));
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
    setDraft(next);
  };
  useLayoutEffect(() => () => sendRead.current?.abort(), []);
  useEffect(() => {
    const focus = () => checkAgain((value) => value + 1);
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: also recheck the same draft after a new revision or focus visit.
  useEffect(() => {
    if (!draft.comments.length || checking) return;
    const controller = new AbortController();
    let timer: number;
    const read = async () => {
      if (document.visibilityState === "visible") {
        const value = await checkReview(
          workspace,
          draft.comments,
          controller.signal,
        );
        if (!controller.signal.aborted) setChecks(value);
      }
      if (!controller.signal.aborted) timer = window.setTimeout(read, 10_000);
    };
    void read();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [workspace, draft.comments, revision, focusVisit, checking]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: point focus at the pane on opening a different turn, unless restoring an editor.
  useLayoutEffect(() => {
    if (!draftRef.current.editing)
      close.current?.focus({ preventScroll: true });
  }, [turn.key, narrow]);
  const { editing, comments } = draft;
  const editingSaved = comments.some(({ id }) => id === editing?.id);
  const active = Math.max(
    0,
    comments.findIndex(({ id }) => id === (editing?.id ?? selected)),
  );
  const byFile = new Map<string, ReviewEdit[]>();
  for (const item of comments) {
    if (item.place.turn !== turn.key) continue;
    const list = byFile.get(item.place.path) ?? [];
    list.push(item);
    byFile.set(item.place.path, list);
  }
  const focusRow = (item: ReviewEdit, focus = false) => {
    if (item.place.turn !== turn.key) return;
    const file = Array.from(
      scroll.current?.querySelectorAll<HTMLElement>("[data-path]") ?? [],
    ).find((el) => el.dataset.path === item.place.path);
    const row = Array.from(
      file?.querySelectorAll<HTMLButtonElement>("[data-review-row]") ?? [],
    ).find((el) => el.dataset.reviewRow === item.place.row);
    if (focus) row?.focus({ preventScroll: true });
    else (row ?? file)?.scrollIntoView({ block: "nearest" });
  };
  const edit = (item: ReviewEdit | undefined) => {
    setPicking(false);
    if (item) setSelected(item.id);
    update({ ...draftRef.current, editing: item });
  };
  const select = (
    file: FileChange,
    rows: ReviewRow[],
    row: ReviewRow,
    extend: boolean,
  ) => {
    const { path } = file;
    const current = draftRef.current;
    const prev = current.editing;
    const key = rowKey(row);
    if ((picking || extend) && prev && !editingSaved) {
      const first =
        prev.place.path === path && prev.place.turn === turn.key
          ? rows.find((r) => rowKey(r) === prev.place.row)
          : undefined;
      const range = first && selectRange(rows, first, row);
      if (!range?.length) {
        setPicking(true);
        return;
      }
      edit({
        ...prev,
        place: {
          ...prev.place,
          line: range[0].line,
          lines: range.map((r) => r.text),
          row: rowKey(range[0]),
        },
      });
      return;
    }
    const existing = byFile.get(path)?.find(({ place }) => place.row === key);
    if (existing && !prev) {
      if (narrow) setSelected(existing.id);
      else edit(existing);
    }
    if (existing || editingSaved) return;
    edit({
      id: prev?.id ?? crypto.randomUUID(),
      text: prev?.text ?? "",
      place: {
        turn: turn.key,
        path,
        oldPath: file.oldPath,
        outsideWorkspace: !file.inWorkspace || undefined,
        side: rowSide(row),
        line: row.line,
        lines: [row.text],
        row: key,
      },
    });
  };
  const save = () => {
    if (!editing?.text.trim()) return;
    const next = editingSaved
      ? comments.map((item) => (item.id === editing.id ? editing : item))
      : [...comments, editing];
    setPicking(false);
    setSelected(editing.id);
    focusRow(editing, true);
    update({ ...draft, comments: next, editing: undefined });
  };
  const send = async () => {
    const submitted = draftRef.current;
    if (
      sendRead.current ||
      blocked ||
      submitted.editing ||
      !submitted.comments.length
    )
      return;
    const controller = new AbortController();
    sendRead.current = controller;
    setChecking(true);
    try {
      const fresh = await checkReview(
        workspace,
        submitted.comments,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setChecks(fresh);
      const text = formatReviewMessage(submitted, fresh, t.message);
      if (new TextEncoder().encode(text).length > messageByteLimit) {
        setTooLong(true);
        return;
      }
      lastSend.current(text, () => {
        // From here the ordinary send path owns delivery and recovers the
        // same text to the composer if the host refuses or the outcome is lost.
        update(emptyReview());
        setRemoved(undefined);
        onClose();
      });
    } finally {
      sendRead.current = null;
      if (!controller.signal.aborted) setChecking(false);
    }
  };
  const card = (item: ReviewEdit): ReactNode => {
    if (editing?.id === item.id)
      return (
        <ReviewEditor
          key={item.id}
          item={editing}
          saved={editingSaved}
          narrow={narrow}
          picking={picking}
          onPick={
            editingSaved
              ? undefined
              : () => {
                  setPicking(!picking);
                  if (!picking) focusRow(editing, true);
                }
          }
          onChange={(text) =>
            update({ ...draft, editing: { ...editing, text } })
          }
          onSave={save}
          onCancel={() => {
            focusRow(editing, true);
            edit(undefined);
          }}
        />
      );
    const now = checks.get(item.id);
    const state = now?.kind;
    const moved =
      now?.kind === "moved" || now?.kind === "changed" ? now : undefined;
    const number = comments.indexOf(item) + 1;
    return (
      <Surface
        className="ah-review-comment"
        pad="row"
        size="small"
        data-testid="review-comment"
        data-state={state}
      >
        <div className="ah-review-comment-head">
          <strong>
            <span className="ah-review-badge">{formatNumber(number)}</span>
            {t.place(
              reviewPath(item.place),
              reviewRange(item.place.line, item.place.lines.length),
            )}
          </strong>
          <IconButton
            data-testid="review-edit"
            size="inline"
            aria-label={t.edit}
            isDisabled={checking || !!editing}
            onPress={() => edit(item)}
          >
            <Icon name="pencil" />
          </IconButton>
          <IconButton
            data-testid="review-remove"
            size="inline"
            aria-label={t.remove}
            isDisabled={checking || !!editing}
            onPress={() => {
              focusRow(item, true);
              setRemoved({ index: number - 1, item });
              update({
                ...draft,
                comments: comments.filter(({ id }) => id !== item.id),
              });
            }}
          >
            <Icon name="trash" />
          </IconButton>
        </div>
        <p className="ah-review-comment-text">{item.text}</p>
        {item.place.updated && state === "same" ? (
          <div className="ah-review-quote">
            <span>{t.updatedLocation}</span>
            <pre>{item.place.lines.join("\n")}</pre>
          </div>
        ) : null}
        {now?.kind === "changed" || state === "missing" ? (
          <div data-testid="review-stale" className="ah-review-stale">
            <strong>{now?.kind === "missing" ? t.missing : t.changed}</strong>
            <span>{t.original}</span>
            <pre>{item.place.lines.join("\n")}</pre>
            {now?.kind === "changed" ? (
              <>
                <span>{t.current}</span>
                <pre>{now.lines.join("\n")}</pre>
              </>
            ) : null}
          </div>
        ) : now?.kind === "moved" ? (
          <p>{t.moved(reviewRange(now.line, now.lines.length))}</p>
        ) : state === "unavailable" ? (
          <p>{t.unchecked}</p>
        ) : null}
        {moved ? (
          <ControlButton
            data-testid="review-move"
            size="inline"
            isDisabled={checking || !!editing}
            onPress={() => {
              const place = {
                ...item.place,
                updated: true,
                line: moved.line,
                lines: moved.lines,
              };
              setChecks(new Map(checks).set(item.id, { kind: "same" }));
              update({
                ...draft,
                comments: comments.map((comment) =>
                  comment.id === item.id ? { ...comment, place } : comment,
                ),
              });
            }}
          >
            {t.move}
          </ControlButton>
        ) : null}
      </Surface>
    );
  };
  const cardsByFile = new Map(byFile);
  if (editing && !editingSaved && editing.place.turn === turn.key) {
    const path = editing.place.path;
    cardsByFile.set(path, [...(cardsByFile.get(path) ?? []), editing]);
  }
  const files = new Set(turn.files.map((file) => file.path));
  const here = (item: ReviewEdit) =>
    item.place.turn === turn.key && files.has(item.place.path);
  const elsewhere = comments.filter((item) => !here(item));
  if (editing && !editingSaved && !here(editing)) elsewhere.push(editing);
  const tray = editing ?? comments[active];
  const content = (
    <>
      <header className="ah-review-head">
        <h2>{t.title}</h2>
        <IconButton
          ref={close}
          data-testid="review-close"
          size="row"
          aria-label={t.close}
          onPress={onClose}
        >
          <Icon name="cross" />
        </IconButton>
      </header>
      <div className="ah-review-scroll" ref={scroll}>
        {turn.files.map((file) => {
          const currentEditor =
            editing && here(editing) && editing.place.path === file.path
              ? editing.place
              : undefined;
          return (
            <ReviewFile
              key={`${turn.key}:${file.path}`}
              file={file}
              disabled={checking}
              openMode={currentEditor?.row}
              select={(rows, row, extend) => select(file, rows, row, extend)}
              index={(row) =>
                comments.findIndex(
                  ({ place }) =>
                    place.turn === turn.key &&
                    place.path === file.path &&
                    place.row === rowKey(row),
                ) + 1
              }
              range={(row) =>
                !!currentEditor &&
                currentEditor.side === rowSide(row) &&
                row.line >= currentEditor.line &&
                row.line < currentEditor.line + currentEditor.lines.length
              }
              cards={
                narrow
                  ? []
                  : (cardsByFile.get(file.path) ?? []).map((item) => ({
                      item,
                      node: card(item),
                    }))
              }
            />
          );
        })}
        {turn.more ? <p>{t.moreFiles(turn.more)}</p> : null}
        {!narrow && elsewhere.length ? (
          <section className="ah-review-elsewhere">
            <h3>{t.detached}</h3>
            {elsewhere.map((item) => (
              <Fragment key={item.id}>{card(item)}</Fragment>
            ))}
          </section>
        ) : null}
      </div>
      <footer className="ah-review-foot">
        {narrow && tray ? (
          <div className="ah-review-tray">
            {!editing && comments.length > 1 ? (
              <div className="ah-review-comment-head">
                <span>{t.position(active + 1, comments.length)}</span>
                {([-1, 1] as const).map((step) => (
                  <IconButton
                    key={step}
                    size="inline"
                    tooltip=""
                    data-testid={step === 1 ? "review-next" : "review-prev"}
                    aria-label={step === 1 ? t.next : t.previous}
                    isDisabled={!comments[active + step]}
                    onPress={() => {
                      const item = comments[active + step];
                      setSelected(item.id);
                      focusRow(item);
                    }}
                  >
                    <Icon name={step === 1 ? "forward" : "back"} />
                  </IconButton>
                ))}
              </div>
            ) : null}
            {card(tray)}
          </div>
        ) : null}
        {storageFailed ? <p role="alert">{t.storageFailed}</p> : null}
        {tooLong ? <p role="alert">{t.tooLong}</p> : null}
        {removed && !checking ? (
          <ControlButton
            data-testid="review-undo"
            size="inline"
            variant="quiet"
            onPress={() => {
              const next = [...draft.comments];
              next.splice(removed.index, 0, removed.item);
              setSelected(removed.item.id);
              update({ ...draft, comments: next });
              setRemoved(undefined);
            }}
          >
            {t.undo}
          </ControlButton>
        ) : null}
        {comments.length > 0 && !(narrow && editing) ? (
          <>
            <div className="ah-review-send-row">
              <span>{t.comments(comments.length)}</span>
              <input
                aria-label={t.note}
                placeholder={t.note}
                data-testid="review-note"
                value={draft.note}
                disabled={checking}
                onChange={(event) =>
                  update({ ...draft, note: event.target.value })
                }
              />
              <ControlButton
                data-testid="review-send"
                size="row"
                variant="primary"
                isDisabled={blocked || checking || !!editing}
                onPress={() => void send()}
              >
                <Icon name="arrowUp" />
                {t.send}
              </ControlButton>
            </div>
            {checking || blocked ? (
              <p role="status">{checking ? t.checking : t.wait}</p>
            ) : null}
          </>
        ) : null}
      </footer>
    </>
  );
  return narrow ? (
    <ModalOverlay
      className="ah-review-overlay"
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="ah-review-modal">
        <Dialog
          className="ah-review-panel"
          data-testid="line-review"
          aria-label={t.title}
        >
          {content}
        </Dialog>
      </Modal>
    </ModalOverlay>
  ) : (
    <section
      className="ah-review-panel"
      data-testid="line-review"
      aria-label={t.title}
    >
      {content}
    </section>
  );
}

```
