# app/EditorPath.tsx

Generated from web/src/app/EditorPath.tsx; do not edit.

```tsx
import {
  type FormEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Dialog, Popover } from "react-aria-components";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { isImeKey } from "../components/ime";
import { useText } from "../i18n";
import { editorPathText } from "../text/editorPath";
import {
  createEditorFile,
  type EditorListing,
  listEditorFiles,
  validPath,
} from "./editorFiles";
import "./EditorPath.css";

const parent = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

export function EditorPath({
  workspace,
  csrf,
  path,
  active = true,
  lastOpened = false,
  reveal,
  onOpen,
}: {
  workspace: string;
  csrf: string;
  path?: string;
  active?: boolean;
  lastOpened?: boolean;
  reveal?: { path: string };
  onOpen: (path: string) => void;
}) {
  const t = useText(editorPathText);
  const anchor = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<HTMLButtonElement | null>(null);
  const root = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [visit, setVisit] = useState<{ folder: string; trigger: string }>();
  const [listing, setListing] = useState<{
    visit: typeof visit;
    result?: EditorListing;
  }>();
  const [name, setName] = useState<string>();
  const [problem, setProblem] = useState<
    "invalid" | "cannotCreate" | "unknown" | "nameInUse"
  >();
  const [creating, setCreating] = useState(false);
  const operation = useRef<object | undefined>(undefined);
  const seenReveal = useRef<typeof reveal>(undefined);
  // With no open file, keep the linked folder in Polku after dismissal.
  // If a file is open, its path still identifies the buffer underneath.
  const location = path ?? reveal?.path;
  const close = useCallback((restore = true) => {
    setVisit(undefined);
    setName(undefined);
    setProblem(undefined);
    operation.current = undefined;
    setCreating(false);
    if (restore)
      (returnTo.current?.isConnected
        ? returnTo.current
        : root.current
      )?.focus();
  }, []);
  useLayoutEffect(() => {
    if (!active) close(false);
    return () => {
      operation.current = undefined;
    };
  }, [active, close]);
  useLayoutEffect(() => {
    if (active && reveal && reveal !== seenReveal.current) {
      operation.current = undefined;
      setCreating(false);
      seenReveal.current = reveal;
      const trigger = path ? "" : reveal.path;
      returnTo.current =
        Array.from(anchor.current?.querySelectorAll("button") ?? []).find(
          (button) => button.dataset.path === trigger,
        ) ?? root.current;
      setVisit({ folder: reveal.path, trigger });
      setName(undefined);
      setProblem(undefined);
    }
  }, [active, path, reveal]);
  useEffect(() => {
    if (!active || !visit) return;
    const abort = new AbortController();
    void listEditorFiles(workspace, visit.folder, abort.signal).then(
      (result) => {
        if (!abort.signal.aborted) setListing({ visit, result });
      },
      () => {
        if (!abort.signal.aborted) setListing({ visit });
      },
    );
    return () => abort.abort();
  }, [active, workspace, visit]);
  useLayoutEffect(() => {
    if (visit) heading.current?.focus();
  }, [visit]);
  const browse = (
    folder: string,
    trigger: string,
    button?: HTMLButtonElement,
  ) => {
    if (operation.current) return;
    if (button) returnTo.current = button;
    setVisit({ folder, trigger });
    setName(undefined);
    setProblem(undefined);
  };
  const select = (next: string) => {
    close();
    onOpen(next);
  };
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (
      operation.current ||
      !visit ||
      name === undefined ||
      problem === "unknown"
    )
      return;
    const target = visit.folder ? `${visit.folder}/${name}` : name;
    if (
      !name ||
      name !== name.trim() ||
      name.includes("/") ||
      !validPath(target)
    ) {
      setProblem("invalid");
      return;
    }
    const token = {};
    operation.current = token;
    setCreating(true);
    setProblem(undefined);
    const outcome = await createEditorFile(workspace, target, csrf);
    if (operation.current !== token) return;
    operation.current = undefined;
    setCreating(false);
    if (outcome.kind === "ok") select(target);
    else if (outcome.kind === "refused" && outcome.code === "file_exists") {
      if (
        result?.entries.some(
          (entry) => entry.name === name && entry.kind === "file",
        )
      )
        select(target);
      else setProblem("nameInUse");
    } else
      setProblem(outcome.kind === "uncertain" ? "unknown" : "cannotCreate");
  };
  const parts = location ? location.split("/") : [];
  const segments = [
    { label: t.root, key: "", folder: "" },
    ...parts.map((label, index) => ({
      label,
      key: parts.slice(0, index + 1).join("/"),
      folder: parts
        .slice(0, index + (path && index === parts.length - 1 ? 0 : 1))
        .join("/"),
    })),
  ];
  const result = listing?.visit === visit ? listing?.result : undefined;
  const folder = visit?.folder ?? "";
  const folderLabel = folder || t.root;
  return (
    <div className="ah-editor-path" ref={anchor} data-testid="editor-path">
      <nav
        aria-label={lastOpened && path ? t.lastOpened : t.path}
        title={lastOpened && path ? t.lastOpenedHint(path) : location}
      >
        {segments.map(({ label, key, folder }, index) => (
          <button
            type="button"
            key={key}
            ref={index === 0 ? root : undefined}
            data-testid={index === 0 ? "editor-picker" : "editor-path-segment"}
            data-path={key}
            data-editor-file={index > 0 && key === path ? "true" : undefined}
            aria-label={index === 0 ? t.root : t.browse(key)}
            aria-haspopup="dialog"
            aria-expanded={visit?.trigger === key}
            aria-controls={visit?.trigger === key ? id : undefined}
            title={key || label}
            onClick={(event) => {
              if (visit?.trigger === key && !operation.current) close();
              else browse(folder, key, event.currentTarget);
            }}
          >
            {index !== 0 ? (
              label
            ) : parts.length > 0 ? (
              <Icon name="folder" />
            ) : (
              <>
                {label}
                <Icon name="down" />
              </>
            )}
          </button>
        ))}
      </nav>
      <Popover
        triggerRef={anchor}
        isOpen={active && !!visit}
        onOpenChange={(open) => {
          if (!open && !operation.current) close(false);
        }}
        isKeyboardDismissDisabled={creating}
        shouldCloseOnInteractOutside={(element) =>
          !operation.current && !anchor.current?.contains(element)
        }
        isNonModal
        placement="bottom start"
        offset={4}
        className="ah-popover ah-editor-path-popup"
      >
        <Dialog
          id={id}
          aria-label={folder ? t.browse(folder) : t.root}
          data-testid="editor-file-picker"
        >
          <h2 tabIndex={-1} ref={heading}>
            {folderLabel}
          </h2>
          {folder && (
            <button
              type="button"
              data-testid="editor-path-up"
              onClick={() => browse(parent(folder), visit?.trigger ?? "")}
            >
              {t.up}
            </button>
          )}
          {listing?.visit !== visit ? (
            <p role="status">{t.loading}</p>
          ) : !result ? (
            <>
              <p role="status">{t.failed}</p>
              <button
                type="button"
                data-testid="editor-directory-retry"
                onClick={() => browse(folder, visit?.trigger ?? "")}
              >
                {t.retry}
              </button>
            </>
          ) : (
            <>
              {result.entries.map((entry) => {
                const target = folder ? `${folder}/${entry.name}` : entry.name;
                return (
                  <button
                    type="button"
                    key={entry.name}
                    data-testid="editor-file-entry"
                    data-path={target}
                    data-kind={entry.kind}
                    aria-current={path === target ? "page" : undefined}
                    disabled={creating || entry.kind === "unsupported"}
                    title={
                      entry.kind === "unsupported"
                        ? t.unavailable
                        : entry.symlink_target
                    }
                    onClick={() =>
                      entry.kind === "directory"
                        ? browse(target, visit?.trigger ?? "")
                        : select(target)
                    }
                  >
                    {entry.kind === "directory" && <Icon name="folder" />}
                    <span>
                      <code>{entry.name}</code>
                      {entry.symlink_target && (
                        <small data-testid="editor-symlink">
                          ↗ {entry.symlink_target}
                        </small>
                      )}
                      {entry.unavailable_reason && (
                        <small>
                          {t.linkUnavailable[entry.unavailable_reason]}
                        </small>
                      )}
                    </span>
                  </button>
                );
              })}
              {result.truncated && <p role="status">{t.truncated}</p>}
              {name === undefined ? (
                <button
                  type="button"
                  data-testid="editor-path-new"
                  onClick={() => setName("")}
                >
                  {t.newFile}
                </button>
              ) : (
                <form onSubmit={create}>
                  <label>
                    {t.filename}
                    <input
                      data-testid="editor-path-name"
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        setProblem(undefined);
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          isImeKey(event.nativeEvent)
                        )
                          event.preventDefault();
                      }}
                      readOnly={creating || problem === "unknown"}
                      autoFocus
                    />
                  </label>
                  {problem && <p role="status">{t[problem]}</p>}
                  <ControlButton
                    type="submit"
                    size="row"
                    data-testid="editor-path-create"
                    isDisabled={creating || problem === "unknown"}
                  >
                    {t.create}
                  </ControlButton>
                  <ControlButton
                    size="row"
                    data-testid="editor-path-cancel"
                    isDisabled={creating}
                    onPress={() => {
                      if (problem === "unknown")
                        browse(folder, visit?.trigger ?? "");
                      else {
                        setName(undefined);
                        setProblem(undefined);
                        heading.current?.focus();
                      }
                    }}
                  >
                    {t.cancel}
                  </ControlButton>
                </form>
              )}
            </>
          )}
        </Dialog>
      </Popover>
    </div>
  );
}

```
