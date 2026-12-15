import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import "../../../styles.css";
import "../../../../web/src/app.css";
import { AccountSettings } from "../../../../web/src/components/Account";
import { ControlButton, IconButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Surface } from "../../../../web/src/components/Surface";
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { settingsSection } from "../../../../web/src/app/settingsRoute";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { installHost, LIST } from "./host";
import {
  FOLDERS,
  PLACE,
  cloudPath,
  cost,
  files,
  folder,
  localPath,
  size,
  usePins,
  type Folder,
  type Model,
} from "./model";
import {
  Cost,
  FolderChoice,
  Heading,
  Live,
  Meter,
  Modalish,
  Simulate,
  Status,
  Stop,
} from "./pieces";
import { Slot, after, append, before } from "./slot";
import "./round.css";

export const title = "Microsoft-kansiot palvelimella · Tiedot agenteille";
export const check = {
  ready: "[data-prototype-slot]",
  clicks: [
    [
      "[data-act=add]",
      ".ka-dialog label:has(input[value=arkisto])",
      ".ka-dialog label:has(input[value=syksy])",
      "[data-edited] label:has(input[value=use])",
      "[data-act=confirm-pin]",
      "[data-act=sim-edit]",
      "[data-unpin=syksy]",
      "[data-act=confirm-stop]",
    ],
    [
      "[data-act=add]",
      ".ka-inline label:has(input[value=arkisto])",
      "[data-child=arkisto-2]",
      ".ka-inline label:has(input[value=syksy])",
      "[data-act=confirm-pin]",
      "[data-act=sim-edit]",
      "[data-unpin=syksy]",
      "[data-stop] label:has(input[value=keep])",
      "[data-act=confirm-stop]",
    ],
    [
      "[data-act=manage]",
      "[data-pin=arkisto]",
      "[data-pin=syksy]",
      "[data-edited] label:has(input[value=use])",
      "[data-act=confirm-pin]",
      "[data-act=close-panel]",
      "[data-act=sim-edit]",
      "[data-act=manage]",
      "[data-unpin=syksy]",
      "[data-act=confirm-stop]",
    ],
  ],
};
// The page is reviewed in Finnish whatever the reviewer's browser says.
setPersonalLanguage("fi");
installHost();
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);

const ACCOUNT = LIST.accounts[0].address;
const LIBRARY = PLACE.join(" › ");

const DIRECTIONS: [string, string][] = [
  [
    "Kortissa",
    "kansiot ovat Microsoft-tilin kortissa SharePoint-rivin alla; lisäys ja lopetus avautuvat ikkunaan.",
  ],
  [
    "Osiona",
    "kansiot ovat omana osionaan yhdistettyjen tilien alla; lisäys ja lopetus avautuvat sivulle paikalleen, ilman ikkunaa.",
  ],
  [
    "Paneelissa",
    "SharePoint-rivillä on vain yhteenveto; paneeli näyttää kirjaston kansiot riveinä ja tilan koko ajan, ja kansio otetaan tai lopetetaan omalta riviltään.",
  ],
];

/* ---------- where each direction attaches to the production page ---------- */

const msCard = () => document.querySelector('[data-testid="integration-account-microsoft"]');
const sharepointRow = () =>
  msCard()?.querySelector('[data-testid="integration-service-sharepoint"]') ?? null;
const sharepointBody = () => sharepointRow()?.querySelector(":scope > div:nth-child(2)") ?? null;
/** The Lisää tili heading: the new section closes the connected accounts. */
const addHeading = () =>
  [...document.querySelectorAll(".ig-main > .ig-h3")].find((h) =>
    /lisää tili/i.test(h.textContent ?? ""),
  ) ?? null;

/** Lands the page on the Microsoft account once its slot is in place. */
function Land({ at = 'section.ig-provider[data-settings-row="microsoft"]' }: { at?: string }) {
  useLayoutEffect(() => {
    document.querySelector(at)?.scrollIntoView({ block: "start" });
  }, [at]);
  return null;
}

const Account = () => (
  <>
    Microsoft 365 · <span className="kk-mono">{ACCOUNT}</span>
  </>
);

function PinRow({
  m,
  id,
  action,
  owner,
  children,
}: {
  m: Model;
  id: string;
  action: ReactNode;
  /** Outside the account's card the row names the account. */
  owner?: boolean;
  children?: ReactNode;
}) {
  const p = m.pinOf(id)!;
  const f = folder(id);
  return (
    <li className="ka-pin" data-pinned={id}>
      <Icon name="folder" />
      <div className="ka-pin-body">
        <strong>{f.name}</strong>
        <span className="ig-meta">
          {cloudPath(f)} · {size(cost(f, p.useEdit))}
        </span>
        <Status p={p} />
        <span className="kk-mono kk-path">{localPath(f)}</span>
        {owner && (
          <span className="ig-meta">
            <Account />
          </span>
        )}
      </div>
      {action}
      {children}
    </li>
  );
}

function DetachedRow({ id }: { id: string }) {
  const f = folder(id);
  return (
    <li className="ka-pin" data-detached={id}>
      <Icon name="folder" />
      <div className="ka-pin-body">
        <strong>{f.name}</strong>
        <span className="ig-meta">
          Irrotettu kopio · ei päivity · {size(f.mb)}. Poista se
          Tiedostoista, kun et enää tarvitse sitä.
        </span>
        <span className="kk-mono kk-path">{localPath(f)}</span>
      </div>
    </li>
  );
}

const childButton = (pick: (id: string) => void) => (c: Folder) => (
  <ControlButton
    size="inline"
    variant="quiet"
    data-child={c.id}
    onPress={() => pick(c.id)}
  >
    Valitse {c.name} · {size(c.mb)}
  </ControlButton>
);

/** The pin form's body, shared by the dialog (1) and the inline panel (2). */
function PinForm({
  m,
  pick,
  setPick,
  useEdit,
  setUseEdit,
}: {
  m: Model;
  pick: string;
  setPick: (id: string) => void;
  useEdit: boolean;
  setUseEdit: (v: boolean) => void;
}) {
  const f = pick ? folder(pick) : undefined;
  return (
    <>
      <p className="ig-meta ka-crumb">
        <Icon name="folder" /> <Account /> › {LIBRARY}
      </p>
      <FolderChoice m={m} value={pick} onChange={setPick} />
      {f ? (
        <Cost f={f} m={m} useEdit={useEdit} setUseEdit={setUseEdit} children={childButton(setPick)} />
      ) : (
        <p className="ig-meta">
          Valitse kansio, niin näet ennen kopiointia, paljonko se vie tilaa.
        </p>
      )}
    </>
  );
}

/* ---------- 1 Kortissa: a block of the account card, dialogs ---------- */

function CardDirection({ m }: { m: Model }) {
  const [adding, setAdding] = useState(false);
  const [stopping, setStopping] = useState("");
  const count = m.pins.length + m.detached.length;
  return (
    <>
      <Slot find={sharepointRow} place={after} className="ig-svc ka-d1">
        <Land />
        <span className="ig-ic sm">
          <Icon name="folder" />
        </span>
        <div>
          <span className="ig-rn">Palvelimella pidettävät kansiot</span>
          <span className="ig-meta">
            Kokonainen kopio kotihakemistossa, jota agentit käyttävät
            tavallisilla tiedostotyökaluilla. Päivittyy molempiin suuntiin.
          </span>
          {count > 0 && (
            <ul className="ka-pins">
              {m.pins.map((p) => (
                <PinRow
                  key={p.id}
                  m={m}
                  id={p.id}
                  action={
                    <ControlButton
                      size="row"
                      variant="secondary"
                      data-unpin={p.id}
                      isDisabled={p.status === "finishing"}
                      onPress={() => setStopping(p.id)}
                    >
                      Lopeta…
                    </ControlButton>
                  }
                />
              ))}
              {m.detached.map((d) => (
                <DetachedRow key={d.id} id={d.id} />
              ))}
            </ul>
          )}
          <div className="ka-foot">
            <Meter free={m.free} compact />
            <ControlButton size="row" variant="secondary" data-act="add" onPress={() => setAdding(true)}>
              <Icon name="plus" /> Lisää kansio…
            </ControlButton>
          </div>
        </div>
        <div className="ig-sv">
          <span className="ig-meta">{count ? `${count} kansio${count > 1 ? "ta" : ""}` : "Ei kansioita"}</span>
        </div>
      </Slot>
      {adding && <AddDialog m={m} onClose={() => setAdding(false)} />}
      {stopping && <StopDialog m={m} id={stopping} onClose={() => setStopping("")} />}
    </>
  );
}

function AddDialog({ m, onClose }: { m: Model; onClose: () => void }) {
  const [pick, setPick] = useState("");
  const [useEdit, setUseEdit] = useState(false);
  const f = pick ? folder(pick) : undefined;
  return (
    <Modalish label="Pidä kansio palvelimella" onClose={onClose}>
      <Heading slot="title">Pidä kansio palvelimella</Heading>
      <PinForm m={m} pick={pick} setPick={setPick} useEdit={useEdit} setUseEdit={setUseEdit} />
      <div className="ah-dialog-actions">
        <ControlButton size="page" variant="secondary" onPress={onClose}>
          Peruuta
        </ControlButton>
        <ControlButton
          size="page"
          variant="primary"
          data-act="confirm-pin"
          isDisabled={!f || !!m.blocked(f)}
          onPress={() => {
            m.pin(f!.id, useEdit);
            onClose();
          }}
        >
          Pidä palvelimella
        </ControlButton>
      </div>
    </Modalish>
  );
}

function StopDialog({ m, id, onClose }: { m: Model; id: string; onClose: () => void }) {
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  const p = m.pinOf(id);
  if (!p) return null;
  return (
    <Modalish label={`Lopeta kansion ${folder(id).name} pitäminen palvelimella`} onClose={onClose}>
      <Heading slot="title">Lopetetaanko kansion {folder(id).name} pitäminen palvelimella?</Heading>
      <Stop p={p} mode={mode} setMode={setMode} m={m} />
      <div className="ah-dialog-actions">
        <ControlButton size="page" variant="secondary" onPress={onClose}>
          Peruuta
        </ControlButton>
        <ControlButton
          size="page"
          variant="primary"
          data-act="confirm-stop"
          onPress={() => {
            m.unpin(id, mode);
            onClose();
          }}
        >
          Lopeta
        </ControlButton>
      </div>
    </Modalish>
  );
}

/* ---------- 2 Omana osiona: a page section, inline panels ---------- */

/** An inline panel: focus moves to its heading on open, Esc closes it and
 * returns focus to the button that opened it. */
function Inline({
  title,
  onClose,
  opener,
  children,
}: {
  title: string;
  onClose: () => void;
  opener: HTMLElement | null;
  children: ReactNode;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    head.current?.focus();
  }, []);
  const close = () => {
    onClose();
    opener?.focus();
  };
  return (
    <div
      className="ka-inline"
      role="group"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <h4 ref={head} tabIndex={-1} className="ka-inline-h">
        {title}
      </h4>
      {children}
    </div>
  );
}

function SectionDirection({ m }: { m: Model }) {
  const [open, setOpen] = useState<"" | "add" | `stop:${string}`>("");
  const [pick, setPick] = useState("");
  const [useEdit, setUseEdit] = useState(false);
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  const opener = useRef<HTMLElement | null>(null);
  const toggle = (next: typeof open) => {
    opener.current = document.activeElement as HTMLElement;
    setOpen(open === next ? "" : next);
    setPick("");
    setUseEdit(false);
    setMode("remove");
  };
  const close = () => setOpen("");
  const f = pick ? folder(pick) : undefined;
  return (
    <Slot find={addHeading} place={before} className="ka-d2">
      <Land at=".ka-d2" />
      <h3 className="ig-h3">Palvelimella pidettävät kansiot</h3>
      <p className="ig-meta ka-lead">
        Kansio, jota agentit käyttävät jatkuvasti tai tavallisilla
        tiedostotyökaluilla, voi pysyä palvelimella kokonaisena kopiona. Se
        päivittyy molempiin suuntiin ja vie tilaa kotihakemistostasi.
      </p>
      <Surface as="section" pad="none" className="ig-card ka-card" aria-label="Palvelimella pidettävät kansiot">
        <ul className="ka-pins">
          {m.pins.map((p) => (
            <PinRow
              key={p.id}
              m={m}
              id={p.id}
              owner
              action={
                <ControlButton
                  size="row"
                  variant="secondary"
                  data-unpin={p.id}
                  aria-expanded={open === `stop:${p.id}`}
                  isDisabled={p.status === "finishing"}
                  onPress={() => toggle(`stop:${p.id}`)}
                >
                  Lopeta…
                </ControlButton>
              }
            >
              {open === `stop:${p.id}` && (
                <Inline
                  title={`Lopetetaanko kansion ${folder(p.id).name} pitäminen palvelimella?`}
                  onClose={close}
                  opener={opener.current}
                >
                  <Stop p={p} mode={mode} setMode={setMode} m={m} />
                  <div className="ka-actions">
                    <ControlButton size="row" variant="secondary" onPress={() => { close(); opener.current?.focus(); }}>
                      Peruuta
                    </ControlButton>
                    <ControlButton
                      size="row"
                      variant="primary"
                      data-act="confirm-stop"
                      onPress={() => {
                        m.unpin(p.id, mode);
                        close();
                      }}
                    >
                      Lopeta
                    </ControlButton>
                  </div>
                </Inline>
              )}
            </PinRow>
          ))}
          {m.detached.map((d) => (
            <DetachedRow key={d.id} id={d.id} />
          ))}
          {m.pins.length + m.detached.length === 0 && (
            <li className="ka-empty ig-meta">
              Ei kansioita. Agentit noutavat tiedostot tarvittaessa.
            </li>
          )}
        </ul>
        <div className="ka-addrow">
          <Meter free={m.free} compact />
          <ControlButton
            size="row"
            variant="secondary"
            data-act="add"
            aria-expanded={open === "add"}
            onPress={() => toggle("add")}
          >
            <Icon name="plus" /> Lisää kansio
          </ControlButton>
        </div>
        {open === "add" && (
          <Inline title="Pidä kansio palvelimella" onClose={close} opener={opener.current}>
            <PinForm m={m} pick={pick} setPick={setPick} useEdit={useEdit} setUseEdit={setUseEdit} />
            <div className="ka-actions">
              <ControlButton size="row" variant="secondary" onPress={() => { close(); opener.current?.focus(); }}>
                Peruuta
              </ControlButton>
              <ControlButton
                size="row"
                variant="primary"
                data-act="confirm-pin"
                isDisabled={!f || !!m.blocked(f)}
                onPress={() => {
                  m.pin(f!.id, useEdit);
                  close();
                  opener.current?.focus();
                }}
              >
                Pidä palvelimella
              </ControlButton>
            </div>
          </Inline>
        )}
      </Surface>
    </Slot>
  );
}

/* ---------- 3 Paneelissa: summary on the row, a side panel ---------- */

function PanelDirection({ m }: { m: Model }) {
  const [panel, setPanel] = useState(false);
  const pins = m.pins;
  return (
    <>
      <Slot find={sharepointBody} place={append} className="ka-d3">
        <Land />
        <div className="ka-summary">
          <span className="ka-summary-text">
            <Icon name="folder" />
            {pins.length === 0 && m.detached.length === 0 ? (
              <span>Ei kansioita palvelimella. Agentit noutavat tiedostot tarvittaessa.</span>
            ) : (
              <span>
                Palvelimella:{" "}
                {pins.map((p, i) => (
                  <span key={p.id}>
                    {i ? ", " : ""}
                    <strong>{folder(p.id).name}</strong>
                  </span>
                ))}
                {pins.length === 1 && <> · <Status p={pins[0]} /></>}
                {m.detached.length > 0 && <> · {m.detached.length} irrotettu kopio</>}
              </span>
            )}
          </span>
          <ControlButton size="row" variant="secondary" data-act="manage" onPress={() => setPanel(true)}>
            Kansiot palvelimella…
          </ControlButton>
        </div>
      </Slot>
      {panel && <Panel m={m} onClose={() => setPanel(false)} />}
    </>
  );
}

function Panel({ m, onClose }: { m: Model; onClose: () => void }) {
  const [open, setOpen] = useState<"" | `pin:${string}` | `stop:${string}`>("");
  const [useEdit, setUseEdit] = useState(false);
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  const toggle = (next: typeof open) => {
    setOpen(open === next ? "" : next);
    setUseEdit(false);
    setMode("remove");
  };
  const target = open ? folder(open.split(":")[1]) : undefined;
  const preview =
    open.startsWith("pin:") && target && !m.blocked(target)
      ? cost(target, useEdit)
      : open.startsWith("stop:") && target && mode === "remove" && m.pinOf(target.id)
        ? -cost(target, m.pinOf(target.id)!.useEdit)
        : 0;
  const row = (f: Folder, child = false) => {
    const p = m.pinOf(f.id);
    const detached = m.isDetached(f.id);
    const expanded = open === `pin:${f.id}` || open === `stop:${f.id}`;
    return (
      <li key={f.id} className={`ka-frow${child ? " child" : ""}${expanded ? " open" : ""}`}>
        <div className="ka-frow-head">
          <Icon name="folder" />
          <div className="ka-pin-body">
            <strong>{f.name}</strong>
            {p ? (
              <Status p={p} />
            ) : (
              <span className="ig-meta">
                {detached ? "Irrotettu kopio · ei päivity" : `${size(f.mb)} · ${files(f.files)}`}
              </span>
            )}
          </div>
          {p ? (
            <ControlButton
              size="row"
              variant="secondary"
              data-unpin={f.id}
              aria-expanded={open === `stop:${f.id}`}
              isDisabled={p.status === "finishing"}
              onPress={() => toggle(`stop:${f.id}`)}
            >
              Lopeta…
            </ControlButton>
          ) : detached ? null : (
            <ControlButton
              size="row"
              variant={expanded ? "secondary" : "quiet"}
              data-pin={f.id}
              aria-expanded={expanded}
              onPress={() => toggle(`pin:${f.id}`)}
            >
              Pidä palvelimella…
            </ControlButton>
          )}
        </div>
        {open === `pin:${f.id}` && (
          <div className="ka-frow-detail">
            <Cost
              f={f}
              m={m}
              useEdit={useEdit}
              setUseEdit={setUseEdit}
              children={(c) => (
                <ControlButton size="inline" variant="quiet" data-child={c.id} onPress={() => toggle(`pin:${c.id}`)}>
                  Avaa {c.name} · {size(c.mb)}
                </ControlButton>
              )}
            />
            <div className="ka-actions">
              <ControlButton size="row" variant="secondary" onPress={() => setOpen("")}>
                Peruuta
              </ControlButton>
              <ControlButton
                size="row"
                variant="primary"
                data-act="confirm-pin"
                isDisabled={!!m.blocked(f)}
                onPress={() => {
                  m.pin(f.id, useEdit);
                  setOpen("");
                }}
              >
                Pidä palvelimella
              </ControlButton>
            </div>
          </div>
        )}
        {open === `stop:${f.id}` && p && (
          <div className="ka-frow-detail">
            <Stop p={p} mode={mode} setMode={setMode} m={m} />
            <div className="ka-actions">
              <ControlButton size="row" variant="secondary" onPress={() => setOpen("")}>
                Peruuta
              </ControlButton>
              <ControlButton
                size="row"
                variant="primary"
                data-act="confirm-stop"
                onPress={() => {
                  m.unpin(f.id, mode);
                  setOpen("");
                }}
              >
                Lopeta
              </ControlButton>
            </div>
          </div>
        )}
      </li>
    );
  };
  return (
    <Modalish
      label="Palvelimella pidettävät kansiot"
      className="ka-panel"
      overlay="ka-panel-overlay"
      onClose={onClose}
    >
      <header className="ka-panel-head">
        <div>
          <Heading slot="title">Palvelimella pidettävät kansiot</Heading>
          <p className="ig-meta">
            <Account /> · {LIBRARY}
          </p>
        </div>
        <IconButton aria-label="Sulje" data-act="close-panel" onPress={onClose}>
          <Icon name="cross" />
        </IconButton>
      </header>
      <div className="ka-panel-meter">
        <Meter free={m.free} change={preview} />
      </div>
      <ul className="ka-frows">
        {FOLDERS.map((f) => [row(f), ...(f.children ?? []).map((c) => row(c, true))])}
      </ul>
      <p className="kk-safe ka-panel-foot">
        <Icon name="shield" /> Kopio päivittyy molempiin suuntiin. Lopetus ei
        poista mitään OneDrivesta eikä SharePointista.
      </p>
    </Modalish>
  );
}

/* ---------- the page ---------- */

function Band({ direction, m }: { direction: number; m: Model }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const set = () =>
      document.documentElement.style.setProperty("--ka-band", `${el.getBoundingClientRect().height}px`);
    set();
    const o = new ResizeObserver(set);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <header className="ka-band" ref={ref}>
      <ol className="ka-dirs" aria-label="Suunnat">
        {DIRECTIONS.map(([name, line], i) => (
          <li key={name} aria-current={i === direction ? "true" : undefined}>
            <strong>
              {i + 1} {name}
            </strong>{" "}
            {line}
          </li>
        ))}
      </ol>
      <Simulate m={m} />
    </header>
  );
}

function App({ direction }: { direction: number }) {
  const m = usePins();
  const [section, setSection] = useState<string | null>("tiedot");
  return (
    <div className={`ka ka-v${direction + 1}`}>
      <Band direction={direction} m={m} />
      <Live m={m} />
      <MemoryRouter>
        <PiModelsProvider enabled={false}>
          {/* The app's own settings layer and state wrappers (App.tsx). */}
          <div className="ah-settings-layer">
          <div className="ah-state">
          <AccountSettings
            routeSection={section}
            onNavigate={(path) => setSection(settingsSection(path.split("#")[0]) ?? null)}
            profile={{ name: "Aino Esimerkki", email: "", avatar_url: "" }}
            csrf="prototype"
            onClose={() => setSection("tiedot")}
          />
          </div>
          </div>
        </PiModelsProvider>
      </MemoryRouter>
      {section === "tiedot" &&
        (direction === 0 ? (
          <CardDirection m={m} />
        ) : direction === 1 ? (
          <SectionDirection m={m} />
        ) : (
          <PanelDirection m={m} />
        ))}
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const variants = DIRECTIONS.map(([name], direction) => {
  const item = document.createElement("button");
  item.className = "proto-picker-item";
  item.textContent = name;
  picker.append(item);
  return () => <App key={direction} direction={direction} />;
});
document.body.append(picker);
// An opaque Habitat frame cannot rewrite the enclosing view's URL.
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try {
      history.replaceState(...args);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "SecurityError")) throw e;
    }
  },
});
