import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createRoot } from "react-dom/client";
import { createPortal, flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/components/Integrations.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { settingsHref } from "../../../../web/src/app/settingsRoute";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { connectionStatus } from "../../../../web/src/app/WorkspaceRailView";
import {
  AccountSettings,
  AccountShelf,
} from "../../../../web/src/components/Account";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import {
  AppShell,
  NowSections,
  WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import {
  ACCOUNT,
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
  type Pin,
} from "./model";
import { Cost, Live, Meter, Simulate, Status, Stop } from "./pieces";
import "./round.css";

export const title =
  "Microsoft-kansio palvelimella · Missä kohtaa Tiedot agenteille -sivua?";
export const check = {
  ready: "[data-act=add], [data-act=manage]",
  clicks: [
    [
      "[data-act=add]",
      "[data-folder=arkisto]",
      "[data-folder=syksy]",
      "[data-choice=use]",
      "[data-act=confirm-pin]",
      "[data-act=sim-edit]",
      "[data-unpin=syksy]",
      "[data-act=confirm-stop]",
    ],
    [
      "[data-act=add]",
      "[data-folder=arkisto]",
      "[data-child=arkisto-2]",
      "[data-folder=syksy]",
      "[data-act=confirm-pin]",
      "[data-act=sim-edit]",
      "[data-unpin=syksy]",
      "[data-choice=keep]",
      "[data-act=confirm-stop]",
    ],
    [
      "[data-act=manage]",
      "[data-toggle=arkisto]",
      "[data-toggle=syksy]",
      "[data-act=confirm-pin]",
      "[data-act=close]",
      "[data-act=sim-edit]",
      "[data-act=summary]",
      "[data-toggle=syksy]",
      "[data-act=confirm-stop]",
    ],
  ],
};

// Round 2 of m365-pin-folders. The chosen base is "Asetukset": pinned
// folders are managed on Asetukset › Tiedot agenteille. This round asks
// where on that page, and how. The page is production's AccountSettings on
// its real route (IntegrationsSettings → IntegrationsOverview → AccountCard)
// reading a synthetic /api; each direction adds its piece to the real
// Microsoft account card through a prototype-only slot (see useSlot).

setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);

const DIRECTIONS = [
  [
    "Palvelurivillä",
    "Kansiot ovat Microsoft-kortin SharePoint-rivin alla, ja lisäys ja lopetus avautuvat samaan kohtaan ilman ikkunaa.",
  ],
  [
    "Oma kortti",
    "Kansioilla on oma korttinsa Microsoft-tilin alla tilamittareineen; lisäys ja lopetus tehdään ikkunassa.",
  ],
  [
    "Hallintaikkuna",
    "Sivulla on vain tilin Kansiot palvelimella -painike ja yhden rivin yhteenveto; kaikki hoidetaan yhdessä ikkunassa kytkimillä.",
  ],
];

/* ---------- synthetic host ---------- */

const CHECKED = "2026-12-01T09:58:00Z";
const ok = (id: string) => ({ id, state: "ok", access: "full" });
const LIST = {
  schema_version: 1,
  skill: "current",
  providers: [
    {
      id: "google",
      available: true,
      login: "pasted_redirect",
      services: ["mail", "calendar", "contacts", "drive"],
    },
    {
      id: "microsoft",
      available: true,
      login: "device_code",
      services: ["onedrive", "sharepoint", "mail", "calendar", "contacts"],
    },
    { id: "apple", available: true, login: "app_password", services: ["mail", "calendar", "contacts"] },
    { id: "dropbox", available: false, login: "pasted_redirect", services: ["dropbox"] },
    { id: "imap", available: true, login: "app_password", services: ["mail"] },
    { id: "caldav", available: true, login: "app_password", services: ["calendar"] },
    { id: "carddav", available: true, login: "app_password", services: ["contacts"] },
  ],
  accounts: [
    {
      provider: "google",
      address: "aino.esimerkki@example.org",
      checked_at: CHECKED,
      level: "full",
      services: [ok("mail"), ok("calendar"), ok("contacts"), ok("drive")],
    },
    {
      provider: "microsoft",
      address: ACCOUNT,
      checked_at: CHECKED,
      level: "full",
      services: [
        ok("onedrive"),
        ok("sharepoint"),
        ok("mail"),
        ok("calendar"),
        ok("contacts"),
      ],
    },
  ],
};

const json = (value: unknown) =>
  new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
  });
/** Paths the page asked for that this prototype has no answer to. */
const unanswered: string[] = [];
Object.assign(window, { __unanswered: unanswered });
window.fetch = async (input: RequestInfo | URL) => {
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (path === "/api/v1/server")
    return json({ schema_version: 1, name: "habitat", administrator: false, version: "0.9.0" });
  if (path === "/api/v1/integrations") return json(LIST);
  if (path === "/api/v1/pi/models")
    return json({ schema_version: 1, catalog_status: "native_cached", models: [] });
  if (path === "/api/v1/integrations/login")
    return json({ schema_version: 1, state: "none" });
  if (path === "/api/v1/web-search/key")
    return json({
      schema_version: 1,
      present: false,
      backend: null,
      suffix: null,
      source: null,
      refused_at: null,
      native_providers: [],
    });
  unanswered.push(path);
  return new Response("", { status: 404 });
};

/* ---------- prototype-only seam ---------- */

/** A place inside production's rendered card for a direction's piece.
 * Production draws the card; this adds one element beside the nodes React
 * owns and keeps it there when the page draws the section again. */
function useSlot(
  host: RefObject<HTMLElement | null>,
  name: string,
  place: (root: HTMLElement, slot: HTMLElement) => boolean,
  tag = "div",
) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const placer = useRef(place);
  placer.current = place;
  useLayoutEffect(() => {
    const root = host.current;
    if (!root) return;
    let el: HTMLElement | null = null;
    const sync = () => {
      if (el?.isConnected) return;
      const next = document.createElement(tag);
      next.className = `ka-slot ka-slot-${name}`;
      next.dataset.pinnedSlot = name;
      if (placer.current(root, next)) {
        el = next;
        setSlot(next);
      } else if (el) {
        el = null;
        setSlot(null);
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      el?.remove();
    };
  }, [host, name]);
  return slot;
}
const card = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-testid="integration-account-microsoft"]');
const afterSharePoint = (root: HTMLElement, slot: HTMLElement) => {
  const row = card(root)?.querySelector('[data-testid="integration-service-sharepoint"]');
  row?.after(slot);
  return !!row;
};

/* ---------- shared pieces of this round ---------- */

type Props = { m: Model; host: RefObject<HTMLElement | null> };

function Window({
  label,
  onClose,
  wide,
  children,
}: {
  label: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className={`ah-modal ka-modal${wide ? " wide" : ""}`}>
        <AriaDialog className="ah-dialog ka-dialog" aria-label={label}>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/** The folders of the one synthetic library, one choice. */
function Picks({
  m,
  pick,
  setPick,
}: {
  m: Model;
  pick: string;
  setPick: (id: string) => void;
}) {
  const row = (x: Folder, child?: boolean) => {
    const taken = m.pinOf(x.id) || m.isDetached(x.id);
    return (
      <label key={x.id} className={`kk-pick${child ? " child" : ""}`} data-folder={x.id}>
        <input
          type="radio"
          name="ka-folder"
          value={x.id}
          checked={pick === x.id}
          disabled={!!taken}
          onChange={() => setPick(x.id)}
        />
        <Icon name="folder" />
        <span className="kk-pick-name">{x.name}</span>
        <span className="kk-meta">
          {taken ? "Palvelimella" : `${size(x.mb)} · ${files(x.files)}`}
        </span>
      </label>
    );
  };
  return (
    <>
      <p className="kk-crumb">
        <Icon name="folder" /> {PLACE.join(" › ")}
      </p>
      <fieldset className="kk-picks">
        <legend className="ah-sr-only">Kansio</legend>
        {FOLDERS.map((x) => [row(x), ...(x.children ?? []).map((c) => row(c, true))])}
      </fieldset>
    </>
  );
}

/** Choosing a folder and seeing its cost; the frame around it differs. */
function AddBody({ m, onDone }: { m: Model; onDone: () => void }) {
  const [pick, setPick] = useState("");
  const [useEdit, setUseEdit] = useState(false);
  const f = pick ? folder(pick) : undefined;
  return (
    <>
      <Picks m={m} pick={pick} setPick={setPick} />
      {f ? (
        <Cost
          f={f}
          m={m}
          useEdit={useEdit}
          setUseEdit={setUseEdit}
          children={(c) => (
            <ControlButton
              size="inline"
              variant="quiet"
              data-child={c.id}
              onPress={() => setPick(c.id)}
            >
              Valitse {c.name} · {size(c.mb)}
            </ControlButton>
          )}
        />
      ) : (
        <p className="kk-desc kk-empty">
          Valitse kansio, niin näet ennen kopiointia, paljonko se vie tilaa.
        </p>
      )}
      <div className="kk-actions">
        <ControlButton size="row" variant="secondary" onPress={onDone}>
          Peruuta
        </ControlButton>
        <ControlButton
          size="row"
          variant="primary"
          data-act="confirm-pin"
          isDisabled={!f || !!m.blocked(f)}
          onPress={() => {
            m.pin(f!.id, useEdit);
            onDone();
          }}
        >
          Pidä palvelimella{f && !m.blocked(f) ? ` · ${size(cost(f, useEdit))}` : ""}
        </ControlButton>
      </div>
    </>
  );
}

function StopBody({ m, p, onDone }: { m: Model; p: Pin; onDone: () => void }) {
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  return (
    <>
      <Stop p={p} mode={mode} setMode={setMode} m={m} />
      <div className="kk-actions">
        <ControlButton size="row" variant="secondary" onPress={onDone}>
          Peruuta
        </ControlButton>
        <ControlButton
          size="row"
          variant="primary"
          data-act="confirm-stop"
          onPress={() => {
            m.unpin(p.id, mode);
            onDone();
          }}
        >
          Lopeta
        </ControlButton>
      </div>
    </>
  );
}

function PinFacts({ p }: { p: Pin }) {
  const f = folder(p.id);
  return (
    <div className="ka-facts">
      <span className="ig-rn">{f.name}</span>
      <span className="ig-meta">
        {cloudPath(f)} · {size(cost(f, p.useEdit))}
      </span>
      <Status p={p} />
      <span className="kk-mono kk-path">{localPath(f)}</span>
    </div>
  );
}
function DetachedFacts({ id }: { id: string }) {
  const f = folder(id);
  return (
    <div className="ka-facts">
      <span className="ig-rn">{f.name}</span>
      <span className="ig-meta">
        Irrotettu kopio · ei päivity · {size(f.mb)}. Poista se Tiedostoista, kun et
        enää tarvitse sitä.
      </span>
      <span className="kk-mono kk-path">{localPath(f)}</span>
    </div>
  );
}

/* ---------- 1 Palvelurivillä ---------- */

/** An inline panel under the row that opened it: focus goes in when it
 * opens, Esc closes it, and the caller returns focus to its opener. */
function Inline({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const keys = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // Settings closes on Esc unless something nearer took the key.
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };
  return (
    <div
      ref={ref}
      className="ka-inline"
      role="group"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={keys}
    >
      <p className="ka-inline-title">{label}</p>
      {children}
    </div>
  );
}

function RowDirection({ m, host }: Props) {
  const slot = useSlot(host, "row", afterSharePoint);
  const [open, setOpen] = useState<"" | "add" | string>("");
  const opener = useRef<HTMLElement | null>(null);
  const show = (what: string) => {
    opener.current = document.activeElement as HTMLElement;
    setOpen(what);
  };
  const close = () => {
    setOpen("");
    const back = opener.current;
    requestAnimationFrame(() =>
      (back?.isConnected && !(back as HTMLButtonElement).disabled
        ? back
        : slot?.querySelector<HTMLElement>("[data-act=add]")
      )?.focus(),
    );
  };
  if (!slot) return null;
  const stopping = open && open !== "add" ? m.pinOf(open) : undefined;
  return createPortal(
    <div className="ka-sub" role="group" aria-label="SharePoint-kansiot palvelimella">
      {m.pins.map((p) => (
        <div className="ka-subrow" key={p.id} data-pinned={p.id}>
          <Icon name="folder" />
          <PinFacts p={p} />
          <ControlButton
            size="row"
            variant="quiet"
            data-unpin={p.id}
            aria-expanded={open === p.id}
            isDisabled={p.status === "finishing"}
            onPress={() => (open === p.id ? close() : show(p.id))}
          >
            Lopeta…
          </ControlButton>
          {stopping?.id === p.id && (
            <Inline
              label={`Lopetetaanko kansion ${folder(p.id).name} pitäminen palvelimella?`}
              onClose={close}
            >
              <StopBody m={m} p={p} onDone={close} />
            </Inline>
          )}
        </div>
      ))}
      {m.detached.map((d) => (
        <div className="ka-subrow" key={d.id}>
          <Icon name="folder" />
          <DetachedFacts id={d.id} />
        </div>
      ))}
      <div className="ka-subrow ka-subadd">
        <ControlButton
          size="row"
          variant="quiet"
          data-act="add"
          aria-expanded={open === "add"}
          onPress={() => (open === "add" ? close() : show("add"))}
        >
          <Icon name="plus" />
          Pidä kansio palvelimella…
        </ControlButton>
        {m.pins.length + m.detached.length === 0 && open !== "add" && (
          <span className="ig-meta">
            Kokonainen kopio, joka päivittyy molempiin suuntiin ja vie tilaa
            kotihakemistostasi.
          </span>
        )}
        {open === "add" && (
          <Inline label="Pidä kansio palvelimella" onClose={close}>
            <AddBody m={m} onDone={close} />
          </Inline>
        )}
      </div>
    </div>,
    slot,
  );
}

/* ---------- 2 Oma kortti ---------- */

function CardDirection({ m, host }: Props) {
  const slot = useSlot(host, "card", (root, el) => {
    const account = card(root);
    account?.after(el);
    return !!account;
  });
  const [adding, setAdding] = useState(false);
  const [stopping, setStopping] = useState("");
  const p = stopping ? m.pinOf(stopping) : undefined;
  if (!slot) return null;
  return (
    <>
      {createPortal(
        <Surface
          as="article"
          pad="none"
          className="ig-card ka-card"
          aria-label={`Palvelimella pidettävät kansiot · ${ACCOUNT}`}
        >
          <div className="ig-acc ka-cardhead">
            <span className="ig-ic sm">
              <Icon name="server" />
            </span>
            <div>
              <span className="ig-rn">Palvelimella pidettävät kansiot</span>
              <span className="ig-meta">
                Kokonainen kopio OneDrive- tai SharePoint-kansiosta. Päivittyy
                molempiin suuntiin ja vie tilaa kotihakemistostasi.
              </span>
            </div>
            <ControlButton
              size="row"
              variant="secondary"
              data-act="add"
              onPress={() => setAdding(true)}
            >
              <Icon name="plus" />
              Lisää kansio…
            </ControlButton>
          </div>
          {m.pins.map((x) => (
            <div className="ig-svc ka-cardrow" key={x.id} data-pinned={x.id}>
              <span className="ig-ic sm">
                <Icon name="folder" />
              </span>
              <PinFacts p={x} />
              <div className="ig-sv">
                <ControlButton
                  size="row"
                  variant="quiet"
                  data-unpin={x.id}
                  isDisabled={x.status === "finishing"}
                  onPress={() => setStopping(x.id)}
                >
                  Lopeta…
                </ControlButton>
              </div>
            </div>
          ))}
          {m.detached.map((d) => (
            <div className="ig-svc ka-cardrow" key={d.id}>
              <span className="ig-ic sm">
                <Icon name="folder" />
              </span>
              <DetachedFacts id={d.id} />
            </div>
          ))}
          {m.pins.length + m.detached.length === 0 && (
            <p className="ig-meta ka-none">
              Ei kansioita. Agentit noutavat tiedostot tarvittaessa.
            </p>
          )}
          <div className="ka-cardfoot">
            <Meter free={m.free} />
          </div>
        </Surface>,
        slot,
      )}
      {adding && (
        <Window label="Pidä kansio palvelimella" onClose={() => setAdding(false)}>
          <Heading slot="title">Pidä kansio palvelimella</Heading>
          <AddBody m={m} onDone={() => setAdding(false)} />
        </Window>
      )}
      {p && (
        <Window
          label={`Lopeta kansion ${folder(p.id).name} pitäminen palvelimella`}
          onClose={() => setStopping("")}
        >
          <Heading slot="title">
            Lopetetaanko kansion {folder(p.id).name} pitäminen palvelimella?
          </Heading>
          <StopBody m={m} p={p} onDone={() => setStopping("")} />
        </Window>
      )}
    </>
  );
}

/* ---------- 3 Hallintaikkuna ---------- */

type Drawer = { id: string; kind: "pin" | "stop" } | null;

function ManageWindow({ m, onClose }: { m: Model; onClose: () => void }) {
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [useEdit, setUseEdit] = useState(false);
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  // A closing drawer takes the focused button with it: focus goes back to
  // the folder's switch, or to the window while the switch is disabled.
  const shut = (id: string) => {
    setDrawer(null);
    requestAnimationFrame(() => {
      const back = document.querySelector<HTMLButtonElement>(`[data-toggle="${id}"]`);
      (back && !back.disabled
        ? back
        : document.querySelector<HTMLElement>(".ka-dialog")
      )?.focus();
    });
  };
  const toggle = (id: string) => {
    if (drawer?.id === id) return setDrawer(null);
    setUseEdit(false);
    setMode("remove");
    setDrawer({ id, kind: m.pinOf(id) ? "stop" : "pin" });
  };
  const row = (f: Folder, child?: boolean): ReactNode => {
    const p = m.pinOf(f.id);
    const gone = m.isDetached(f.id);
    const here = drawer?.id === f.id;
    return (
      <li key={f.id} className={`ka-node${child ? " child" : ""}`}>
        <div className="ka-line">
          <Icon name="folder" />
          <div className="ka-facts">
            <span className="ig-rn">{f.name}</span>
            {p ? (
              <Status p={p} />
            ) : (
              <span className="ig-meta">
                {gone
                  ? "Irrotettu kopio · ei päivity"
                  : `${size(f.mb)} · ${files(f.files)}`}
              </span>
            )}
          </div>
          <button
            type="button"
            role="switch"
            className="ka-switch"
            data-toggle={f.id}
            aria-checked={!!p}
            aria-expanded={here}
            aria-label={`Pidä ${f.name} palvelimella`}
            disabled={gone || p?.status === "finishing"}
            onClick={() => toggle(f.id)}
          >
            <span aria-hidden="true" />
          </button>
        </div>
        {here && drawer.kind === "pin" && (
          <div className="ka-drawer" role="group" aria-label={`Pidä ${f.name} palvelimella`}>
            <Cost
              f={f}
              m={m}
              useEdit={useEdit}
              setUseEdit={setUseEdit}
              children={(c) => (
                <ControlButton
                  size="inline"
                  variant="quiet"
                  data-child={c.id}
                  onPress={() => setDrawer({ id: c.id, kind: "pin" })}
                >
                  Näytä {c.name} · {size(c.mb)}
                </ControlButton>
              )}
            />
            <div className="kk-actions">
              <ControlButton size="row" variant="secondary" onPress={() => shut(f.id)}>
                Peruuta
              </ControlButton>
              <ControlButton
                size="row"
                variant="primary"
                data-act="confirm-pin"
                isDisabled={!!m.blocked(f)}
                onPress={() => {
                  m.pin(f.id, useEdit);
                  shut(f.id);
                }}
              >
                Pidä palvelimella{m.blocked(f) ? "" : ` · ${size(cost(f, useEdit))}`}
              </ControlButton>
            </div>
          </div>
        )}
        {here && drawer.kind === "stop" && p && (
          <div className="ka-drawer" role="group" aria-label={`Lopeta ${f.name}`}>
            <p className="ka-inline-title">
              Lopetetaanko kansion {f.name} pitäminen palvelimella?
            </p>
            <Stop p={p} mode={mode} setMode={setMode} m={m} />
            <div className="kk-actions">
              <ControlButton size="row" variant="secondary" onPress={() => shut(f.id)}>
                Peruuta
              </ControlButton>
              <ControlButton
                size="row"
                variant="primary"
                data-act="confirm-stop"
                onPress={() => {
                  m.unpin(f.id, mode);
                  shut(f.id);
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
    <Window label={`Kansiot palvelimella · ${ACCOUNT}`} onClose={onClose} wide>
      <div className="ka-winhead">
        <div>
          <Heading slot="title">Kansiot palvelimella</Heading>
          <p className="ig-meta">{ACCOUNT}</p>
        </div>
        <ControlButton
          size="row"
          variant="quiet"
          presentation="icon"
          aria-label="Sulje"
          data-act="close"
          onPress={onClose}
        >
          <Icon name="cross" />
        </ControlButton>
      </div>
      <Meter free={m.free} />
      <p className="kk-crumb">
        <Icon name="folder" /> {PLACE.join(" › ")}
      </p>
      <ul className="ka-tree">
        {FOLDERS.map((f) => [row(f), ...(f.children ?? []).map((c) => row(c, true))])}
      </ul>
      <p className="ig-meta">
        Kytkin päällä: kokonainen kopio, joka päivittyy molempiin suuntiin myös
        selaimen ollessa kiinni. Pois: agentit noutavat tiedostot tarvittaessa.
      </p>
    </Window>
  );
}

function WindowDirection({ m, host }: Props) {
  const button = useSlot(host, "manage", (root, el) => {
    const recheck = card(root)?.querySelector('[data-testid="integration-recheck"]');
    recheck?.before(el);
    return !!recheck;
    // Not a div: production sizes the head's div as the account's name.
  }, "span");
  const line = useSlot(host, "summary", afterSharePoint);
  const [open, setOpen] = useState(false);
  const count = m.pins.length + m.detached.length;
  const used =
    m.pins.reduce((s, p) => s + cost(folder(p.id), p.useEdit), 0) +
    m.detached.reduce((s, d) => s + cost(folder(d.id), d.useEdit), 0);
  return (
    <>
      {button &&
        createPortal(
          <ControlButton
            size="row"
            variant="secondary"
            data-act="manage"
            onPress={() => setOpen(true)}
          >
            Kansiot palvelimella
          </ControlButton>,
          button,
        )}
      {line &&
        count > 0 &&
        createPortal(
          <button
            type="button"
            className="ka-summary"
            data-act="summary"
            onClick={() => setOpen(true)}
          >
            <Icon name="server" />
            <span>
              Palvelimella: {[...m.pins, ...m.detached].map((x) => folder(x.id).name).join(", ")}{" "}
              · {size(used)}
            </span>
            {m.pins[0] && <Status p={m.pins[0]} />}
            <Icon name="forward" />
          </button>,
          line,
        )}
      {open && <ManageWindow m={m} onClose={() => setOpen(false)} />}
    </>
  );
}

/* ---------- the real page ---------- */

const PROFILE = { name: "Aino Esimerkki", email: "", avatar_url: "" };
const noop = () => {};
const sectionOf = (path: string) => {
  const [base, row] = path.split("#");
  const hit = settingsSections.find((s) => settingsHref(s.id) === base);
  return { section: base === "/settings" ? null : (hit?.id ?? "tiedot"), row };
};

function Rail({ note }: { note: (text: string) => void }) {
  const status = connectionStatus("live" as never, "confirmed");
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="habitat"
      connectionLabel={status.label}
      connectionTone={status.tone}
      sessionActions={
        <AccountShelf
          profile={PROFILE}
          onSettings={noop}
          onLogout={() => note("Uloskirjautuminen ei kuulu tähän kokeiluun.")}
        />
      }
      adaptive={{
        places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }],
        search: { label: "Hae", keyHint: "Ctrl K", onOpen: noop },
        filter: false,
      }}
      now={<NowSections yours={[]} running={[]} />}
      onCreateWorkspace={() => note("Uusi työtila ei kuulu tähän kokeiluun.")}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      // biome-ignore lint/suspicious/noExplicitAny: the round passes only what the rail draws here.
      {...({} as any)}
    />
  );
}

function Page({ note }: { note: (text: string) => void }) {
  const [route, setRoute] = useState<{ section: string | null; row?: string }>({
    section: "tiedot",
  });
  return (
    <StatusBellProvider items={[]}>
      <PiModelsProvider enabled={false}>
        <MemoryRouter initialEntries={["/settings/tiedot"]}>
          <AppShell
            mobileTitle="Asetukset"
            rail={<Rail note={note} />}
            main={
              <div className="ah-settings-layer" data-testid="settings-layer">
                <div className="ah-state">
                  <AccountSettings
                    signInProvider="local"
                    profile={PROFILE}
                    name={PROFILE.name}
                    routeSection={route.section}
                    routeRow={route.row}
                    onNavigate={(path) => setRoute(sectionOf(path))}
                    onClose={() => note("Etusivu ei kuulu tähän kokeiluun.")}
                  />
                </div>
              </div>
            }
          />
        </MemoryRouter>
      </PiModelsProvider>
    </StatusBellProvider>
  );
}

/* ---------- harness ---------- */

const bare = new URLSearchParams(location.search).has("bare");

function App({ direction }: { direction: number }) {
  const m = usePins();
  const host = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  // The round opens on the direction's own piece inside the Microsoft
  // account. Production's row landing centres the whole provider section,
  // which on a phone leaves the piece out of sight.
  useEffect(() => {
    const [selector, block] = (
      [
        ['[data-testid="integration-account-microsoft"] [data-testid="integration-service-sharepoint"]', "start"],
        [".ka-card", "center"],
        ['[data-testid="integration-account-microsoft"]', "start"],
      ] as const
    )[direction];
    const timer = window.setInterval(() => {
      const target = host.current?.querySelector(selector);
      if (!target) return;
      window.clearInterval(timer);
      target.scrollIntoView({ block });
    }, 50);
    return () => window.clearInterval(timer);
  }, [direction]);
  const Direction = [RowDirection, CardDirection, WindowDirection][direction];
  return (
    <div className={`ka ka-d${direction + 1}`}>
      <header className="ka-top">
        <ol className="ka-dirs" aria-label="Suunnat">
          {DIRECTIONS.map(([name, line], i) => (
            <li key={name} aria-current={i === direction ? "true" : undefined}>
              <strong>{name}</strong> {line}
            </li>
          ))}
        </ol>
        <Simulate m={m} />
      </header>
      <Live m={m} />
      <div className="ka-stage" ref={host}>
        <Page note={setToast} />
      </div>
      {/* ?bare leaves the page as production draws it, for comparing layout. */}
      {!bare && <Direction m={m} host={host} />}
      {toast && (
        <p className="ka-toast" role="status">
          {toast}
        </p>
      )}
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
  item.textContent = name.replace(" ", "\u00a0");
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
