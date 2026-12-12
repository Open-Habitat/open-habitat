// A linked file or folder outside the person's workspaces, shown read-only.
// Workspace links keep opening in the editor.

import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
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
import { fileViewerText } from "../text/fileViewer";
import { ControlButton } from "./ControlElements";
import type { FileRef } from "./fileRefs";
import { Icon } from "./Icon";
import { BlobImageViewer } from "./ImageViewer";
import "./FileViewer.css";

type Loaded =
  | { kind: "text"; lines: string[] }
  | { kind: "image"; blob: Blob }
  | { kind: "folder"; listing: FileViewListing }
  | { kind: "problem"; problem: FileViewProblem };

export function FileViewer({
  fileRef,
  onClose,
}: {
  fileRef: FileRef;
  onClose: () => void;
}) {
  const t = useText(fileViewerText);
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
        : readFileView(path, abort.signal).then(
            (view): Loaded => ({
              kind: "text",
              lines: view.content.split("\n"),
            }),
          )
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
  const first = fileRef.line;
  const last = fileRef.end ?? fileRef.line;
  const firstLine = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (value?.kind === "text")
      firstLine.current?.scrollIntoView({ block: "center" });
  }, [value]);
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
  else {
    // A few text nodes, not elements per line: a 1 MiB file of short lines
    // would otherwise be hundreds of thousands of rows. Lines do not wrap,
    // so the numbers stay beside their lines.
    const lines = value.lines;
    const from = first && first <= lines.length ? first : undefined;
    const to = from ? Math.min(last ?? from, lines.length) : undefined;
    const numbers = lines.map((_, i) => i + 1).join("\n");
    body = (
      <div className="ah-file-viewer-text" data-testid="file-viewer-text">
        <pre aria-hidden="true">{numbers}</pre>
        {from && to ? (
          <pre>
            {lines
              .slice(0, from - 1)
              .map((l) => `${l}\n`)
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
    <ModalOverlay
      className="ah-overlay"
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="ah-modal ah-attachment-preview ah-file-viewer">
        <AriaDialog
          data-testid="file-viewer"
          data-path={path}
          className="ah-dialog"
          aria-label={path}
        >
          <div className="ah-attachment-preview-head">
            <Heading slot="title" className="ah-attachment-preview-title">
              {path}
            </Heading>
            {where ? (
              <span
                className="ah-file-viewer-where"
                data-testid="file-viewer-lines"
              >
                {where}
              </span>
            ) : null}
            <span
              className="ah-file-viewer-where"
              data-testid="file-viewer-read-only"
            >
              {t.readOnly}
            </span>
            <ControlButton
              data-testid="file-viewer-close"
              size="inline"
              variant="quiet"
              presentation="icon"
              slot="close"
              aria-label={t.close}
            >
              <Icon name="cross" />
            </ControlButton>
          </div>
          {body}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
