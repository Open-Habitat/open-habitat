import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Surface } from "../../../../web/src/components/Surface";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { Icon } from "../../../../web/src/components/Icon";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import {
  ACCOUNT,
  FOLDERS,
  PLACE,
  cloudPath,
  cost,
  fetchedPath,
  files,
  folder,
  localPath,
  size,
  usePins,
  type Folder,
  type Model,
} from "./model";
import { Cost, Live, Meter, Simulate, Status, Stop } from "./pieces";
import "./round.css";

export const title = "Microsoft-kansio palvelimella · Missä ja miten?";
export const check = {
  ready: ".kk-top",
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
      "[data-pin=arkisto]",
      "[data-fetched=syksy]",
      "[data-pin=syksy]",
      "[data-act=confirm-pin]",
      "[data-act=sim-edit]",
      "[data-pin=syksy]",
      "[data-choice=keep]",
      "[data-act=confirm-stop]",
    ],
    [
      "[data-say=arkisto]",
      "[data-child=arkisto-2]",
      "[data-say=syksy]",
      "[data-act=confirm-pin]",
      "[data-act=sim-edit]",
      "[data-say=unpin]",
      "[data-act=confirm-stop]",
    ],
  ],
};
setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);

const DIRECTIONS = [
  ["Asetukset", "Kansiot hallitaan Microsoft-tilin asetuksissa listana; lisäys ja lopetus tehdään erillisessä ikkunassa."],
  ["Tiedostot", "Kansio pidetään palvelimella suoraan pilvikansioiden selauksesta: rivin painike avaa hinnan rivin alle, ja tilamittari näkyy koko ajan."],
  ["Keskustelu", "Pyydät agenttia; agentti tuo keskusteluun kortin, jossa hinta näkyy ja jonka sinä vahvistat."],
];

function Top({ direction, m }: { direction: number; m: Model }) {
  return (
    <header className="kk-top">
      <ol className="kk-dirs" aria-label="Suunnat">
        {DIRECTIONS.map(([name, line], i) => (
          <li key={name} aria-current={i === direction ? "true" : undefined}>
            <strong>{name}</strong> {line}
          </li>
        ))}
      </ol>
      <Simulate m={m} />
    </header>
  );
}

const Spacer = () => <span className="kk-spacer" />;

/* ---------- 1 Asetukset ---------- */

function Navigation() {
  return (
    <nav className="s-nav" inert>
      <h1>Asetukset</h1>
      <div className="s-search">
        <div className="s-search-field">
          <Icon name="search" />
          <input placeholder="Hae asetuksista" readOnly />
          <span className="s-search-key">/</span>
        </div>
      </div>
      {settingsSections.slice(0, 15).map((s) => (
        <span
          className="s-nav-i"
          key={s.id}
          aria-current={s.id === "tiedot" ? "page" : undefined}
        >
          <Icon name={s.icon} />
          {s.label}
        </span>
      ))}
    </nav>
  );
}

/** Native modal dialog: Esc and the close button return focus to the opener. */
function Dialog({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="kk-dialog"
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}

function AddDialog({ m, onClose }: { m: Model; onClose: () => void }) {
  const [pick, setPick] = useState("");
  const [useEdit, setUseEdit] = useState(false);
  const f = pick ? folder(pick) : undefined;
  const row = (x: Folder, child?: boolean) => {
    const pinned = m.pinOf(x.id) || m.isDetached(x.id);
    return (
      <label
        key={x.id}
        className={`kk-pick${child ? " child" : ""}`}
        data-folder={x.id}
      >
        <input
          type="radio"
          name="kk-folder"
          value={x.id}
          checked={pick === x.id}
          disabled={!!pinned}
          onChange={() => setPick(x.id)}
        />
        <Icon name="folder" />
        <span className="kk-pick-name">{x.name}</span>
        <span className="kk-meta">
          {pinned ? "Palvelimella" : `${size(x.mb)} · ${files(x.files)}`}
        </span>
      </label>
    );
  };
  return (
    <Dialog label="Pidä kansio palvelimella" onClose={onClose}>
      <h2>Pidä kansio palvelimella</h2>
      <p className="kk-crumb">
        <Icon name="folder" /> {PLACE.join(" › ")}
      </p>
      <fieldset className="kk-picks">
        <legend className="ah-sr-only">Kansio</legend>
        {FOLDERS.map((x) => [row(x), ...(x.children ?? []).map((c) => row(c, true))])}
      </fieldset>
      {f ? (
        <Cost
          f={f}
          m={m}
          useEdit={useEdit}
          setUseEdit={setUseEdit}
          children={(c) => (
            <ControlButton size="inline" variant="quiet" onPress={() => setPick(c.id)}>
              Valitse {c.name} · {size(c.mb)}
            </ControlButton>
          )}
        />
      ) : (
        <p className="kk-desc kk-empty">Valitse kansio, niin näet ennen kopiointia, paljonko se vie tilaa.</p>
      )}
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
    </Dialog>
  );
}

function StopDialog({ m, id, onClose }: { m: Model; id: string; onClose: () => void }) {
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  const p = m.pinOf(id);
  if (!p) return null;
  return (
    <Dialog label={`Lopeta kansion ${folder(id).name} pitäminen palvelimella`} onClose={onClose}>
      <h2>Lopetetaanko kansion {folder(id).name} pitäminen palvelimella?</h2>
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
    </Dialog>
  );
}

function SettingsDirection({ m }: { m: Model }) {
  const [adding, setAdding] = useState(false);
  const [stopping, setStopping] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const restore = () => opener.current?.focus();
  return (
    <main className="kk-settings">
      <div className="kk-phone-heading" inert>
        <Icon name="menu" />
        Asetukset
        <Icon name="home" />
      </div>
      <section className="ah-account-settings s-page detail">
        <Navigation />
        <div className="s-main" data-settings-page="tiedot">
          <span className="s-back">← Asetukset</span>
          <h2>Tiedot agenteille</h2>
          <div className="s-stack">
            <p className="s-intro">
              Tilit, joiden postia, kalentereita ja tiedostoja agenttisi käyttävät.
            </p>
            <section>
              <h3 className="s-h3">Microsoft 365</h3>
              <Surface pad="none" divided className="s-card">
                <div className="s-row s-marked kk-account">
                  <LetterMark mark="M" tone={2} small />
                  <div className="s-lbl">
                    <strong className="kk-mono">{ACCOUNT}</strong>
                    <span className="s-desc">Esimerkkistudio · Täysi</span>
                  </div>
                </div>
                <div className="s-row">
                  <div className="s-lbl">
                    <strong>OneDrive ja SharePoint</strong>
                    <span className="s-desc">
                      Agentit etsivät tiedostoja Microsoftin haulla ja noutavat
                      tarvitsemansa.
                    </span>
                  </div>
                </div>
              </Surface>
            </section>
            <section>
              <h3 className="s-h3">Palvelimella pidettävät kansiot</h3>
              <p className="kk-lead">
                Kansio, jota agentit käyttävät jatkuvasti tai tavallisilla
                tiedostotyökaluilla, voi pysyä palvelimella kokonaisena kopiona.
                Se päivittyy molempiin suuntiin ja vie tilaa kotihakemistostasi.
              </p>
              <Surface pad="none" divided className="s-card">
                {m.pins.map((p) => {
                  const f = folder(p.id);
                  return (
                    <div className="s-row s-marked kk-pinrow" key={p.id}>
                      <Icon name="folder" />
                      <div className="s-lbl">
                        <strong>{f.name}</strong>
                        <span className="s-desc">
                          {cloudPath(f)} · {size(cost(f, p.useEdit))}
                        </span>
                        <Status p={p} />
                        <span className="kk-mono kk-path">{localPath(f)}</span>
                      </div>
                      <div className="s-val">
                      <ControlButton
                        size="row"
                        variant="secondary"
                        data-unpin={p.id}
                        isDisabled={p.status === "finishing"}
                        onPress={() => {
                          opener.current = document.activeElement as HTMLElement;
                          setStopping(p.id);
                        }}
                      >
                        Lopeta…
                      </ControlButton>
                      </div>
                    </div>
                  );
                })}
                {m.detached.map((d) => (
                  <Detached key={d.id} id={d.id} />
                ))}
                {m.pins.length + m.detached.length === 0 && (
                  <div className="s-row">
                    <p className="s-desc">
                      Ei kansioita. Agentit noutavat tiedostot tarvittaessa.
                    </p>
                  </div>
                )}
                <div className="s-row kk-addrow">
                  <Meter free={m.free} />
                  <ControlButton
                    size="row"
                    variant="secondary"
                    data-act="add"
                    onPress={() => {
                      opener.current = document.activeElement as HTMLElement;
                      setAdding(true);
                    }}
                  >
                    <Icon name="plus" /> Lisää kansio…
                  </ControlButton>
                </div>
              </Surface>
            </section>
          </div>
        </div>
      </section>
      {adding && (
        <AddDialog
          m={m}
          onClose={() => {
            setAdding(false);
            restore();
          }}
        />
      )}
      {stopping && (
        <StopDialog
          m={m}
          id={stopping}
          onClose={() => {
            setStopping("");
            restore();
          }}
        />
      )}
    </main>
  );
}

function Detached({ id }: { id: string }) {
  const f = folder(id);
  return (
    <div className="s-row s-marked kk-pinrow">
      <Icon name="folder" />
      <div className="s-lbl">
        <strong>{f.name}</strong>
        <span className="s-desc">
          Irrotettu kopio · ei päivity · {size(f.mb)}. Poista se Tiedostoista,
          kun et enää tarvitse sitä.
        </span>
        <span className="kk-mono kk-path">{localPath(f)}</span>
      </div>
    </div>
  );
}

/* ---------- 2 Tiedostot ---------- */

type Drawer = { id: string; kind: "pin" | "stop" } | null;

function FilesDirection({ m }: { m: Model }) {
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [useEdit, setUseEdit] = useState(false);
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  const [open, setOpen] = useState<string[]>([]);
  const [showFetched, setShowFetched] = useState(false);
  const preview =
    drawer?.kind === "pin" && !m.blocked(folder(drawer.id))
      ? cost(folder(drawer.id), useEdit)
      : drawer?.kind === "stop" && mode === "remove" && m.pinOf(drawer.id)
        ? -cost(folder(drawer.id), m.pinOf(drawer.id)!.useEdit)
        : 0;
  const toggle = (id: string) => {
    if (drawer?.id === id) return setDrawer(null);
    setUseEdit(false);
    setMode("remove");
    setDrawer({ id, kind: m.pinOf(id) ? "stop" : "pin" });
  };
  const row = (f: Folder, depth: number): ReactNode => {
    const p = m.pinOf(f.id);
    const gone = m.isDetached(f.id);
    const expanded = open.includes(f.id);
    const here = drawer?.id === f.id;
    const fetched = f.fetched ?? [];
    return (
      <li key={f.id} className={`kk-node${p ? " pinned" : ""}`} style={{ "--depth": depth } as never}>
        <div className="kk-line">
          {f.children ? (
            <button
              className="kk-twisty"
              aria-expanded={expanded}
              aria-label={`${expanded ? "Sulje" : "Avaa"} ${f.name}`}
              onClick={() =>
                setOpen(expanded ? open.filter((x) => x !== f.id) : [...open, f.id])
              }
            >
              <Icon name={expanded ? "down" : "forward"} />
            </button>
          ) : (
            <span className="kk-twisty" />
          )}
          <Icon name="folder" />
          <div className="kk-name">
            <strong>{f.name}</strong>
            <span className="kk-meta">
              {size(f.mb)} · {files(f.files)}
            </span>
            {p ? (
              <Status p={p} />
            ) : gone ? (
              <span className="kk-meta">Irrotettu kopio · ei päivity</span>
            ) : fetched.length ? (
              <button
                className="kk-linkish"
                data-fetched={f.id}
                aria-expanded={showFetched}
                onClick={() => setShowFetched(!showFetched)}
              >
                <Icon name="download" /> Pilvessä · {fetched.length} haettu tänne
              </button>
            ) : (
              <span className="kk-meta">Pilvessä · noudetaan tarvittaessa</span>
            )}
          </div>
          <button
            className="kk-toggle"
            data-pin={f.id}
            aria-pressed={!!p}
            aria-expanded={here}
            disabled={gone || p?.status === "finishing"}
            onClick={() => toggle(f.id)}
          >
            <span className="kk-knob" aria-hidden="true">
              <Icon name={p ? "check" : "server"} />
            </span>
            <span>{p ? "Palvelimella" : "Pidä palvelimella"}</span>
          </button>
        </div>
        {showFetched && fetched.length > 0 && !p && (
          <ul className="kk-fetched-list">
            {fetched.map((x) => (
              <li key={x.name}>
                <Icon name="file" />
                <span>
                  <span className="kk-mono">{x.name}</span>{" "}
                  <span className="kk-meta">
                    {size(x.mb)}
                    {x.edited ? " · muokattu haun jälkeen, ei pilvessä" : ""}
                  </span>
                  <span className="kk-mono kk-path">{fetchedPath(f, x.name)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {here && drawer && (
          <div className="kk-drawer" role="group" aria-label={drawer.kind === "pin" ? `Pidä ${f.name} palvelimella` : `Lopeta ${f.name}`}>
            {drawer.kind === "pin" ? (
              <>
                <Cost
                  f={f}
                  m={m}
                  useEdit={useEdit}
                  setUseEdit={setUseEdit}
                  children={(c) => (
                    <ControlButton
                      size="inline"
                      variant="quiet"
                      onPress={() => {
                        setOpen([...open, f.id]);
                        setDrawer({ id: c.id, kind: "pin" });
                      }}
                    >
                      Näytä {c.name} · {size(c.mb)}
                    </ControlButton>
                  )}
                />
                <div className="kk-actions">
                  <ControlButton size="row" variant="secondary" onPress={() => setDrawer(null)}>
                    Peruuta
                  </ControlButton>
                  <ControlButton
                    size="row"
                    variant="primary"
                    data-act="confirm-pin"
                    isDisabled={!!m.blocked(f)}
                    onPress={() => {
                      m.pin(f.id, useEdit);
                      setDrawer(null);
                    }}
                  >
                    Pidä palvelimella · {size(cost(f, useEdit))}
                  </ControlButton>
                </div>
              </>
            ) : p ? (
              <>
                <p className="kk-drawer-title">Lopetetaanko kansion {f.name} pitäminen palvelimella?</p>
                <Stop p={p} mode={mode} setMode={setMode} m={m} />
                <div className="kk-actions">
                  <ControlButton size="row" variant="secondary" onPress={() => setDrawer(null)}>
                    Peruuta
                  </ControlButton>
                  <ControlButton
                    size="row"
                    variant="primary"
                    data-act="confirm-stop"
                    onPress={() => {
                      m.unpin(f.id, mode);
                      setDrawer(null);
                    }}
                  >
                    Lopeta
                  </ControlButton>
                </div>
              </>
            ) : null}
          </div>
        )}
        {f.children && expanded && (
          <ul className="kk-tree">{f.children.map((c) => row(c, depth + 1))}</ul>
        )}
      </li>
    );
  };
  return (
    <main className="kk-files">
      <header className="kk-files-head">
        <div>
          <p className="kk-crumb">Tiedostot › Microsoft 365</p>
          <h1>Asiakirjat</h1>
          <p className="kk-crumb">{PLACE.join(" › ")}</p>
        </div>
        <Meter free={m.free} change={preview} />
      </header>
      <ul className="kk-tree root">{FOLDERS.map((f) => row(f, 0))}</ul>
      <p className="kk-legend">
        <span>
          <Icon name="download" /> <strong>Pilvessä:</strong> agentit noutavat
          tiedostot tarvittaessa, eikä muokkaus palaa pilveen itsestään.
        </span>
        <span>
          <Icon name="server" /> <strong>Palvelimella:</strong> kokonainen kopio,
          joka päivittyy molempiin suuntiin myös selaimen ollessa kiinni.
        </span>
      </p>
    </main>
  );
}

/* ---------- 3 Keskustelu ---------- */

type Entry =
  | { key: number; kind: "person" | "agent"; text: ReactNode }
  | { key: number; kind: "pin" | "stop"; id: string; state: "open" | "done" | "cancelled" | "superseded"; useEdit?: boolean };

function ConversationDirection({ m }: { m: Model }) {
  const [feed, setFeed] = useState<Entry[]>([
    { key: 1, kind: "person", text: "Hae Syksy-kansiosta kirjaston tarjous ja päivitä siihen uudet hinnat." },
    {
      key: 2,
      kind: "agent",
      text: (
        <>
          Hain tiedoston <code>Tarjous Kaupunginkirjasto.docx</code> ja päivitin
          hinnat haettuun kopioon. Muutos ei ole vielä SharePointissa: haettu
          kopio ei päivity pilveen itsestään.
        </>
      ),
    },
  ]);
  const [draft, setDraft] = useState("");
  const next = useRef(3);
  const end = useRef<HTMLDivElement>(null);
  const lastAsk = useRef(0);
  useEffect(() => {
    if (feed.length > 2)
      document
        .querySelector(`[data-entry="${lastAsk.current}"]`)
        ?.scrollIntoView({ block: "start" });
  }, [feed.length]);
  const add = (...entries: Omit<Entry, "key">[]) =>
    setFeed((all) => [
      ...all.map((e) =>
        (e.kind === "pin" || e.kind === "stop") && e.state === "open"
          ? { ...e, state: "superseded" as const }
          : e,
      ),
      ...entries.map((e, i) => {
        if (i === 0) lastAsk.current = next.current;
        return { ...e, key: next.current++ } as Entry;
      }),
    ]);
  const propose = (said: string, id: string) => {
    const f = folder(id);
    const reason = m.blocked(f);
    add(
      { kind: "person", text: said },
      {
        kind: "agent",
        text: reason
          ? `${f.name} ei mahdu tilaasi. Tässä vaihtoehdot.`
          : `Tässä, paljonko ${f.name} vie tilaa. Kopioin sen vasta, kun vahvistat.`,
      },
      { kind: "pin", id, state: "open" },
    );
  };
  const ask = (text: string) => {
    const t = text.toLowerCase();
    const pinned = m.pins[0];
    if (/lopeta|irrota|poista/.test(t)) {
      if (!pinned)
        return add({ kind: "person", text }, { kind: "agent", text: "Mikään kansio ei ole nyt palvelimella." });
      return add(
        { kind: "person", text },
        { kind: "agent", text: `Valitse, mitä paikalliselle kopiolle tehdään. Pilven tiedostot eivät muutu kummassakaan.` },
        { kind: "stop", id: pinned.id, state: "open" },
      );
    }
    const hit = FOLDERS.find((f) => t.includes(f.name.toLowerCase().split(" ")[0]));
    if (hit) return propose(text, hit.id);
    add(
      { kind: "person", text },
      { kind: "agent", text: "Voin pitää palvelimella kansion Syksy, Kevät tai Arkisto 2024. Kerro, minkä." },
    );
  };
  const settle = (key: number, state: "done" | "cancelled", useEdit?: boolean) =>
    setFeed((all) => all.map((e) => (e.key === key ? ({ ...e, state, useEdit } as Entry) : e)));
  const syksy = m.pinOf("syksy");
  const chips = [
    !syksy && !m.isDetached("syksy") && ["syksy", "Pidä Syksy-kansio palvelimella"],
    !m.pinOf("arkisto") && ["arkisto", "Pidä Arkisto 2024 palvelimella"],
    m.pins.length > 0 && ["unpin", `Lopeta kansion ${folder(m.pins[0].id).name} pitäminen palvelimella`],
  ].filter(Boolean) as string[][];
  return (
    <main className="kk-convo">
      <div className="kk-convo-bar">
        <Icon name="message" />
        <strong>Syksyn tarjoukset</strong>
        <span className="kk-meta kk-mono">esimerkkistudio</span>
      </div>
      <div className="kk-feed">
        {feed.map((e) =>
          e.kind === "person" ? (
            <p key={e.key} data-entry={e.key} className="kk-bubble">{e.text}</p>
          ) : e.kind === "agent" ? (
            <p key={e.key} className="kk-agent">{e.text}</p>
          ) : e.kind === "pin" ? (
            <PinCard key={e.key} e={e} m={m} settle={settle} propose={propose} />
          ) : (
            <StopCard key={e.key} e={e} m={m} settle={settle} />
          ),
        )}
        <div ref={end} />
      </div>
      <form
        className="kk-composer"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!draft.trim()) return;
          ask(draft.trim());
          setDraft("");
        }}
      >
        <div className="kk-chips" aria-label="Ehdotukset">
          {chips.map(([id, label]) => (
            <button type="button" key={id} data-say={id} onClick={() => ask(label)}>
              {label}
            </button>
          ))}
        </div>
        <div className="kk-field">
          <input
            aria-label="Viesti agentille"
            placeholder="Kirjoita agentille…"
            value={draft}
            onChange={(ev) => setDraft(ev.target.value)}
          />
          <ControlButton size="row" variant="primary" type="submit" aria-label="Lähetä">
            <Icon name="arrowUp" />
          </ControlButton>
        </div>
      </form>
    </main>
  );
}

type CardProps = {
  e: Extract<Entry, { kind: "pin" | "stop" }>;
  m: Model;
  settle: (key: number, state: "done" | "cancelled", useEdit?: boolean) => void;
};

function PinCard({ e, m, settle, propose }: CardProps & { propose: (said: string, id: string) => void }) {
  const f = folder(e.id);
  const [useEdit, setUseEdit] = useState(false);
  const p = m.pinOf(e.id);
  return (
    <section className={`kk-card ${e.state}`} aria-label={`Pidä ${f.name} palvelimella`}>
      <header>
        <Icon name="server" />
        <span>
          <strong>Pidä palvelimella</strong>
          <span className="kk-meta">{cloudPath(f)}</span>
        </span>
      </header>
      {e.state === "open" && (
        <>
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
                onPress={() => propose(`Pidä ${c.name} palvelimella`, c.id)}
              >
                Ehdota {c.name} · {size(c.mb)}
              </ControlButton>
            )}
          />
          <div className="kk-actions">
            <ControlButton size="row" variant="secondary" onPress={() => settle(e.key, "cancelled")}>
              Ei nyt
            </ControlButton>
            {!m.blocked(f) && (
              <ControlButton
                size="row"
                variant="primary"
                data-act="confirm-pin"
                onPress={() => {
                  m.pin(f.id, useEdit);
                  settle(e.key, "done", useEdit);
                }}
              >
                Pidä palvelimella · {size(cost(f, useEdit))}
              </ControlButton>
            )}
          </div>
          <p className="kk-desc">Vain sinä voit vahvistaa. Agentti ei kopioi kansiota itse.</p>
        </>
      )}
      {e.state === "done" && (
        <div className="kk-card-done">
          {p ? <Status p={p} /> : <span className="kk-meta">{m.isDetached(f.id) ? "Irrotettu kopio · ei päivity" : "Lopetettu · paikallinen kopio poistettu"}</span>}
          <span className="kk-mono kk-path">{localPath(f)}</span>
        </div>
      )}
      {e.state === "cancelled" && <p className="kk-meta">Ei kopioitu.</p>}
      {e.state === "superseded" && <p className="kk-meta">Ohitettu uudella pyynnöllä. Mitään ei kopioitu.</p>}
    </section>
  );
}

function StopCard({ e, m, settle }: CardProps) {
  const f = folder(e.id);
  const [mode, setMode] = useState<"remove" | "keep">("remove");
  const p = m.pinOf(e.id);
  return (
    <section className={`kk-card ${e.state}`} aria-label={`Lopeta ${f.name}`}>
      <header>
        <Icon name="server" />
        <span>
          <strong>Lopeta pitäminen palvelimella</strong>
          <span className="kk-meta">{cloudPath(f)}</span>
        </span>
      </header>
      {e.state === "open" && p && (
        <>
          <Stop p={p} mode={mode} setMode={setMode} m={m} />
          <div className="kk-actions">
            <ControlButton size="row" variant="secondary" onPress={() => settle(e.key, "cancelled")}>
              Peruuta
            </ControlButton>
            <ControlButton
              size="row"
              variant="primary"
              data-act="confirm-stop"
              isDisabled={p.status === "finishing"}
              onPress={() => {
                m.unpin(f.id, mode);
                settle(e.key, "done");
              }}
            >
              Lopeta
            </ControlButton>
          </div>
        </>
      )}
      {e.state === "done" && (
        <div className="kk-card-done">
          {p ? (
            <Status p={p} />
          ) : (
            <span className="kk-meta">
              {m.isDetached(f.id)
                ? "Kopio jäi palvelimelle eikä enää päivity."
                : "Paikallinen kopio poistettu. Pilven tiedostot ovat ennallaan."}
            </span>
          )}
        </div>
      )}
      {e.state === "cancelled" && <p className="kk-meta">Kansio pysyy palvelimella.</p>}
      {e.state === "superseded" && <p className="kk-meta">Ohitettu uudella pyynnöllä.</p>}
    </section>
  );
}

/* ---------- harness ---------- */

function App({ direction }: { direction: number }) {
  const m = usePins();
  return (
    <div className={`kk kk-d${direction + 1}`}>
      <Top direction={direction} m={m} />
      <Live m={m} />
      {direction === 0 ? (
        <SettingsDirection m={m} />
      ) : direction === 1 ? (
        <FilesDirection m={m} />
      ) : (
        <ConversationDirection m={m} />
      )}
      <Spacer />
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
