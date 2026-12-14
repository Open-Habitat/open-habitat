import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Editor.css";
import { AgentHeader } from "../../../../web/src/components/Navigation";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { BrowserEditor } from "../../../../web/src/components/BrowserEditor";
import { EditorHeaderActions } from "../../../../web/src/components/EditorHeader";
import { EditorPath } from "../../../../web/src/app/EditorPath";
import { editorPathText } from "../../../../web/src/text/editorPath";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { child, entries, failed, failOnce, files, workspace } from "./files";
import "./round.css";

export const title = "Tyhjä editori · Mistä tiedosto löytyy?";
export const check = {
  ready: "#launch",
  clicks: [
    [
      "#launch",
      '[data-path="ohjelma"]',
      '[data-path="ohjelma/lauantai.txt"]',
      '[data-testid="close-editor"]',
      "#launch",
    ],
    [
      "#launch",
      '[data-path="ohjelma"]',
      '[data-path="ohjelma/lauantai.txt"]',
      '[data-testid="close-editor"]',
      "#launch",
    ],
    [
      "#launch",
      '[data-path="ohjelma"]',
      '[data-path="ohjelma/lauantai.txt"]',
      '[data-testid="close-editor"]',
      "#launch",
    ],
  ],
};
const names = ["Polku", "Kansiot", "Haku"];
setPersonalLanguage("fi");
Object.assign(editorPathText.fi, { root: "Tiedostot" });
document.documentElement.dataset.theme = initialTheme();

type Choice = { select: (path: string) => void; dismiss: () => void };
function Listing({ search, select, dismiss }: Choice & { search: boolean }) {
  const [folder, setFolder] = useState("");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [error, setError] = useState(failed);
  const [expanded, setExpanded] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const matches = entries(folder).filter((e) =>
    e.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  useLayoutEffect(() => {
    (
      input.current ?? panel.current?.querySelector("button[data-path],#retry")
    )?.focus();
  }, [folder, error]);
  function choose(path: string, dir: boolean) {
    if (!dir) return select(path);
    if (!search)
      return setExpanded(
        expanded.includes(path)
          ? expanded.filter((p) => p !== path)
          : [...expanded, path],
      );
    setIndex(0);
    setQuery("");
    setFolder(path);
  }
  function row(
    parent: string,
    entry: ReturnType<typeof entries>[number],
    i: number,
  ) {
    const path = child(parent, entry.name);
    const dir = entry.kind === "directory";
    const show = expanded.includes(path);
    return (
      <div key={path}>
        <button
          className="file-row"
          data-path={path}
          aria-expanded={dir && !search ? show : undefined}
          data-current={(search && i === index) || undefined}
          onClick={() => choose(path, dir)}
        >
          <Icon name={dir ? "folder" : "file"} />
          <code>{entry.name}</code>
          {dir && <Icon name={show ? "down" : "forward"} />}
        </button>
        {show && (
          <div className="nested">
            {entries(path).map((e, j) => row(path, e, j))}
          </div>
        )}
      </div>
    );
  }
  return (
    <section
      ref={panel}
      className={search ? "choice quick" : "choice"}
      aria-label="Tiedostot"
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss();
      }}
    >
      <header>
        <strong>{search ? "Avaa tiedosto" : "Työtilan tiedostot"}</strong>
        <ControlButton
          size="row"
          variant="quiet"
          aria-label="Sulje tiedostovalinta"
          onPress={dismiss}
        >
          <Icon name="cross" />
        </ControlButton>
      </header>
      {error ? (
        <>
          <p role="alert">Kansion sisältöä ei voitu lukea.</p>
          <button id="retry" onClick={() => setError(false)}>
            Yritä uudelleen
          </button>
        </>
      ) : (
        <>
          {search && (
            <>
              <div className="scope">
                {folder ? (
                  <button onClick={() => choose("", true)}>← Työtila</button>
                ) : (
                  "Työtila"
                )}{" "}
                {folder && <code>/ {folder}</code>}
              </div>
              <label>
                <Icon name="search" />
                <input
                  ref={input}
                  placeholder="Hae tästä kansiosta"
                  aria-label="Hae tästä kansiosta"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing || !matches.length) return;
                    if (e.key === "Enter") {
                      const m = matches[index];
                      choose(child(folder, m.name), m.kind === "directory");
                    }
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const next =
                        (index +
                          (e.key === "ArrowDown" ? 1 : -1) +
                          matches.length) %
                        matches.length;
                      setIndex(next);
                      panel.current
                        ?.querySelectorAll(".file-row")
                        [next]?.scrollIntoView({ block: "nearest" });
                    }
                  }}
                />
              </label>
              <small aria-live="polite">
                {matches.length
                  ? `${matches.length} osumaa · ${matches[index].name} · Enter avaa`
                  : "Ei osumia tässä kansiossa."}
              </small>
            </>
          )}
          {matches.map((e, i) => row(folder, e, i))}
        </>
      )}
    </section>
  );
}

function Trial({ v }: { v: number }) {
  const [visible, setVisible] = useState(false);
  const [full, setFull] = useState(false);
  const [details, setDetails] = useState(false);
  const [reveal, setReveal] = useState<{ path: string }>();
  const [doc, setDoc] = useState<{
    path: string;
    content: string;
    revision: number;
  }>();
  const [dirty, setDirty] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [simulate, setSimulate] = useState(false);
  const launch = useRef<HTMLButtonElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const label = visible ? "Sulje editori" : "Avaa editori";
  function browse() {
    failOnce(simulate);
    setSimulate(false);
    setReveal({ path: "" });
  }
  function hide() {
    setVisible(false);
    setFull(false);
    setReveal(undefined);
    requestAnimationFrame(() => launch.current?.focus());
  }
  function open() {
    setVisible(true);
    if (!doc) browse();
    else
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(".cm-content")?.focus(),
      );
  }
  function select(path: string) {
    setReveal(undefined);
    if (dirty) {
      setBlocked(path !== doc?.path);
      return;
    }
    setBlocked(false);
    setDoc({
      path,
      content: files.get(path)!,
      revision: (doc?.revision ?? 0) + 1,
    });
    setVisible(true);
  }
  function dismiss() {
    setReveal(undefined);
    toggle.current?.focus();
  }
  const actions = (
    <EditorHeaderActions
      collapsed={full}
      onToggleCollapsed={() => setFull(!full)}
      onClose={hide}
    />
  );
  const path = (
    <EditorPath
      workspace={workspace}
      csrf="demo"
      active={visible}
      path={doc?.path}
      reveal={v === 0 ? reveal : undefined}
      onOpen={select}
    />
  );
  return (
    <main className="trial">
      <aside>
        <b>Kokeile</b>
        <span>
          Avaa editori otsikkorivin <Icon name="editor" /> -painikkeesta. Etsi{" "}
          <code>ohjelma/lauantai.txt</code>.
        </span>
        {!doc && !visible && (
          <label>
            <input
              type="checkbox"
              checked={simulate}
              onChange={(e) => setSimulate(e.target.checked)}
            />{" "}
            Lukuhäiriö
          </label>
        )}
        <button
          onClick={() => {
            const el = document.documentElement;
            el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
          }}
        >
          Vaihda teemaa
        </button>
      </aside>
      <div className="split" data-open={visible} data-full={full}>
        <section className="chat">
          <AgentHeader
            title="Saaristoretken ohjelma"
            activityLabel=""
            controlLabel=""
            workspaceLabel="kesäretki"
            workspaceHref="/workspaces/kesaretki"
            detailsExpanded={details}
            onToggleDetails={() => setDetails(!details)}
            settings={{ model: "GPT-6.3 Astra" }}
            editorControl={
              <span className="ah-editor-controls">
                <ControlButton
                  ref={launch}
                  id="launch"
                  size="row"
                  variant="quiet"
                  className={`ah-editor-toggle${visible ? " ah-editor-toggle-on" : ""}`}
                  aria-label={label}
                  title={label}
                  aria-pressed={visible}
                  onPress={visible ? hide : open}
                >
                  <Icon name="editor" />
                </ControlButton>
              </span>
            }
          />
          <article>
            <div>
              <small>SINÄ　9.12</small>Missä lauantain aikataulu on?
            </div>
            <div>
              <small>Vastaus valmis　9.13</small>Lauantain aikataulu on{" "}
              <code>ohjelma</code>-kansiossa. Lähtö on kello 10 ja paluu kello
              15.
            </div>
            <div>
              <small>SINÄ　9.15</small>Lisään itse lähtöpaikan ennen kuin
              lähetän kutsut.
            </div>
          </article>
        </section>
        <section className="pane" hidden={!visible}>
          {doc ? (
            <BrowserEditor
              document={doc}
              navigation={path}
              dirty={dirty}
              loading={false}
              saving={false}
              toolbarActions={actions}
              problem={
                blocked
                  ? "Tallenna muutokset ennen tiedoston vaihtoa."
                  : undefined
              }
              onChange={(content) => {
                setDoc({ ...doc, content });
                setDirty(content !== files.get(doc.path));
                setBlocked(false);
              }}
              onSave={() => {
                files.set(doc.path, doc.content);
                setDirty(false);
                setBlocked(false);
              }}
              onReload={() => select(doc.path)}
              onImportNow={() => {}}
              onUndoImport={() => {}}
              onReimport={() => {}}
            />
          ) : (
            <div className="ah-browser-editor">
              <header className="ah-browser-toolbar">
                {v === 0 ? (
                  <div className="polku">{path}</div>
                ) : (
                  <button
                    className="toggle"
                    ref={toggle}
                    aria-expanded={!!reveal}
                    onClick={reveal ? dismiss : browse}
                  >
                    <Icon name="folder" /> Tiedostot <Icon name="down" />
                  </button>
                )}
                {actions}
              </header>
              <div className="empty">
                {v !== 0 && reveal ? (
                  <Listing search={v === 2} select={select} dismiss={dismiss} />
                ) : (
                  <button className="again" onClick={browse}>
                    <Icon name="folder" /> Valitse tiedosto
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
let revision = 0;
const variants = names.map((_, v) => () => (
  <MemoryRouter key={++revision}>
    <Trial v={v} />
  </MemoryRouter>
));
const stage = {
  set innerHTML(view: ReactNode) {
    if (view !== "") flushSync(() => root.render(view));
  },
};
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names
    .map((name) => `<button class="proto-picker-item">${name}</button>`)
    .join("");
document.body.append(picker);
// An opaque Habitat frame cannot rewrite the containing view's URL.
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try {
      history.replaceState(...args);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "SecurityError")) throw e;
    }
  },
});
