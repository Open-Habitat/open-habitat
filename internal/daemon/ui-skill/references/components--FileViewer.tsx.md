# components/FileViewer.tsx

Generated from web/src/components/FileViewer.tsx; do not edit.

```tsx
// A linked file or folder outside the person's workspaces, shown read-only.
// Workspace links keep opening in the editor.

import {
  type ComponentProps,
  memo,
  type ReactNode,
  type RefObject,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isRasterImage } from "../app/editorFiles";
import {
  FileViewError,
  type FileViewListing,
  type FileViewProblem,
  listFileView,
  readFileView,
  readFileViewImage,
} from "../app/fileView";
import { useText } from "../i18n";
import { browserEditorText } from "../text/browserEditor";
import { fileViewerText } from "../text/fileViewer";
import { ControlButton } from "./ControlElements";
import { EditorContentPreview } from "./EditorContentPreview";
import { EditorHeader } from "./EditorHeader";
import { EditorViewToggle, previewKey } from "./EditorViewToggle";
import { fileView, initialPreview } from "./editorPreview";
import { FileDocumentContext, type FileRef } from "./fileRefs";
import { Icon } from "./Icon";
import { BlobImageViewer } from "./ImageViewer";
import { isImeKey } from "./ime";
import "./BrowserEditor.css";
import "./FileViewer.css";

type Loaded =
  | { kind: "text"; lines: string[]; content: string }
  | { kind: "image"; blob: Blob }
  | { kind: "folder"; listing: FileViewListing }
  | { kind: "problem"; problem: FileViewProblem };

/** Above this many logical lines the plain two-column source view avoids a
 * large DOM; the editor's wrapping remains for ordinary files. */
const plainSourceLimit = 20_000;

const SourceView = memo(function SourceView({
  lines,
  from,
  to,
  sourceRef,
  firstLine,
}: {
  lines: string[];
  from?: number;
  to?: number;
  sourceRef: RefObject<HTMLDivElement | null>;
  firstLine: RefObject<HTMLElement | null>;
}) {
  if (lines.length > plainSourceLimit) {
    const numbers = lines.map((_, i) => i + 1).join("\n");
    return (
      <div
        ref={sourceRef}
        className="ah-file-viewer-text ah-file-viewer-text-plain"
        data-testid="file-viewer-text"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the region scrolls.
        tabIndex={0}
      >
        <pre aria-hidden="true">{numbers}</pre>
        {from && to ? (
          <pre>
            {lines
              .slice(0, from - 1)
              .map((line) => `${line}\n`)
              .join("")}
            <mark ref={firstLine} data-marked data-line={from}>
              {lines.slice(from - 1, to).join("\n")}
            </mark>
            {to < lines.length ? `\n${lines.slice(to).join("\n")}` : ""}
          </pre>
        ) : (
          <pre>{lines.join("\n")}</pre>
        )}
      </div>
    );
  }
  return (
    <div
      ref={sourceRef}
      className="ah-file-viewer-text"
      data-testid="file-viewer-text"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the region scrolls.
      tabIndex={0}
    >
      {lines.map((line, i) => {
        const n = i + 1;
        const marked = !!from && !!to && n >= from && n <= to;
        // Keeping the newline in the line's own text preserves blank lines
        // when the person selects and copies across rows.
        const body = i < lines.length - 1 ? `${line}\n` : line;
        return (
          <div key={n} className="ah-file-viewer-line">
            <span className="ah-file-viewer-line-number" aria-hidden="true">
              {n}
            </span>
            {marked ? (
              <mark
                ref={n === from ? firstLine : undefined}
                data-marked
                data-line={n}
              >
                {body}
              </mark>
            ) : (
              <span className="ah-file-viewer-line-text">{body}</span>
            )}
          </div>
        );
      })}
    </div>
  );
});

export function FileViewer({
  fileRef,
  headerActions,
  onBack,
}: {
  fileRef: FileRef;
  headerActions: Omit<
    ComponentProps<typeof EditorHeader>,
    "title" | "children"
  >;
  onBack?: () => void;
}) {
  const t = useText(fileViewerText);
  const editorT = useText(browserEditorText);
  const [loaded, setLoaded] = useState<{ path: string; value: Loaded }>();
  const path = fileRef.path;
  const folder = path.endsWith("/");
  useEffect(() => {
    const abort = new AbortController();
    (folder
      ? listFileView(path.slice(0, -1), abort.signal).then(
          (listing): Loaded => ({ kind: "folder", listing }),
        )
      : isRasterImage(path)
        ? readFileViewImage(path, abort.signal).then(
            (blob): Loaded => ({ kind: "image", blob }),
          )
        : readFileView(path, abort.signal).then((view): Loaded => {
            const content = view.content;
            return { kind: "text", lines: content.split("\n"), content };
          })
    )
      .catch(
        (error): Loaded => ({
          kind: "problem",
          problem:
            error instanceof FileViewError ? error.problem : "unavailable",
        }),
      )
      .then((value) => {
        if (!abort.signal.aborted) setLoaded({ path, value });
      });
    return () => abort.abort();
  }, [path, folder]);
  const value = loaded?.path === path ? loaded.value : undefined;
  const view = value?.kind === "text" ? fileView(path) : undefined;
  // Same initial view as the editor: a line-addressed link opens as source
  // with the marked lines; an ordinary link opens the preview when there is
  // one. A new file or line chooses afresh; an explicit choice survives.
  const initial = initialPreview(path, fileRef.line);
  const [viewChoice, setViewChoice] = useState({
    path,
    ref: fileRef,
    preview: initial,
  });
  if (viewChoice.path !== path || (fileRef.line && viewChoice.ref !== fileRef))
    setViewChoice({ path, ref: fileRef, preview: initial });
  const shown =
    !!view && (viewChoice.path === path ? viewChoice.preview : initial);
  const rootRef = useRef<HTMLElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const arrival = useRef<"preview" | "source">(undefined);
  const show = (preview: boolean) => {
    if (!view || preview === shown) return;
    const fromSource = !!sourceRef.current?.contains(document.activeElement);
    const fromPreview = !!previewRef.current?.contains(document.activeElement);
    if (preview && (fromSource || fromPreview)) arrival.current = "preview";
    else if (!preview && fromPreview) arrival.current = "source";
    setViewChoice({ path, ref: fileRef, preview });
  };
  const showRef = useRef({ show, shown });
  showRef.current = { show, shown };
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !view) return;
    const onKey = (e: KeyboardEvent) => {
      const current = showRef.current;
      if (previewKey(e)) {
        e.preventDefault();
        e.stopPropagation();
        current.show(!current.shown);
      } else if (
        e.key === "Escape" &&
        !isImeKey(e) &&
        current.shown &&
        !e.defaultPrevented
      ) {
        e.preventDefault();
        e.stopPropagation();
        current.show(false);
      }
    };
    el.addEventListener("keydown", onKey, true);
    return () => el.removeEventListener("keydown", onKey, true);
  }, [view]);
  useEffect(() => {
    if (!view) return;
    const to = arrival.current;
    arrival.current = undefined;
    if (to === "preview" && shown)
      previewRef.current?.focus({ preventScroll: true });
    else if (to === "source" && !shown)
      sourceRef.current?.focus({ preventScroll: true });
  }, [shown, view]);
  const first = fileRef.line;
  const last = fileRef.end ?? fileRef.line;
  const firstLine = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (fileRef.line && value?.kind === "text" && !shown)
      firstLine.current?.scrollIntoView({ block: "center" });
  }, [value, fileRef, shown]);
  const fileDocument = useMemo(
    () => ({
      path,
      image: (imagePath: string) => readFileViewImage(imagePath),
    }),
    [path],
  );
  const where = first
    ? fileRef.end
      ? t.lines(first, fileRef.end)
      : t.line(first)
    : undefined;
  const problems: Record<FileViewProblem, string> = {
    not_readable: folder ? t.folderNotReadable : t.notReadable,
    missing: folder ? t.folderMissing : t.missing,
    too_large: folder ? t.folderUnavailable : t.tooLarge,
    unsupported: folder ? t.folderUnsupported : t.unsupported,
    unavailable: folder ? t.folderUnavailable : t.unavailable,
  };
  let body: ReactNode;
  if (!value)
    body = (
      <p className="ah-attachment-preview-note" role="status">
        {t.loading}
      </p>
    );
  else if (value.kind === "problem")
    body = (
      <p
        className="ah-attachment-preview-note"
        role="status"
        data-testid="file-viewer-problem"
        data-problem={value.problem}
      >
        {problems[value.problem]}
      </p>
    );
  else if (value.kind === "folder") {
    const { entries, truncated } = value.listing;
    body = (
      <div className="ah-file-viewer-folder" data-testid="file-viewer-folder">
        {entries.length ? (
          <ul>
            {entries.map((name) => (
              <li key={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        ) : !truncated ? (
          <p>{t.folderEmpty}</p>
        ) : null}
        {truncated && <p role="status">{t.folderIncomplete}</p>}
      </div>
    );
  } else if (value.kind === "image")
    body = <BlobImageViewer blob={value.blob} name={path} />;
  else if (shown && view)
    body = (
      <FileDocumentContext.Provider value={fileDocument}>
        <section
          ref={previewRef}
          className="ah-browser-preview"
          data-testid="file-viewer-preview"
          data-kind={view.kind}
          aria-label={editorT.views[view.kind]}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the region scrolls.
          tabIndex={0}
        >
          <Suspense fallback={<p role="status">{editorT.loadingPreview}</p>}>
            <EditorContentPreview
              kind={view.kind}
              text={value.content}
              path={path}
            />
          </Suspense>
        </section>
      </FileDocumentContext.Provider>
    );
  else {
    const lines = value.lines;
    const from = first && first <= lines.length ? first : undefined;
    const to = from ? Math.min(last ?? from, lines.length) : undefined;
    body = (
      <SourceView
        lines={lines}
        from={from}
        to={to}
        sourceRef={sourceRef}
        firstLine={firstLine}
      />
    );
  }
  return (
    <section
      ref={rootRef}
      className="ah-file-viewer"
      data-testid="file-viewer"
      data-path={path}
      aria-label={path}
    >
      <EditorHeader title={path} {...headerActions}>
        {view && <EditorViewToggle view={view} shown={shown} onShow={show} />}
        {onBack && (
          <ControlButton
            data-testid="file-viewer-back"
            size="row"
            variant="quiet"
            aria-label={t.back}
            title={t.back}
            onPress={onBack}
          >
            <Icon name="back" />
          </ControlButton>
        )}
      </EditorHeader>
      <div className="ah-file-viewer-body">
        <div className="ah-file-viewer-meta">
          <span data-testid="file-viewer-read-only">{t.readOnly}</span>
          {where && <span data-testid="file-viewer-lines">{where}</span>}
        </div>
        {body}
      </div>
    </section>
  );
}

```
