import type { ReactNode } from "react";
import {
  Heading,
  Dialog as AriaDialog,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { RadioGroup } from "../../../../web/src/components/Primitives";
import {
  ALL,
  QUOTA_MB,
  cost,
  edited,
  fetchedPath,
  files,
  folder,
  localPath,
  moved,
  size,
  statusText,
  type Folder,
  type Model,
  type Pin,
} from "./model";

// Shared pieces of the three directions. Fixtures, flows and wording come
// from the Asetukset direction of 2026-12-15-kansion-kiinnitys-3mv2f3; the
// controls are production components (RadioGroup, ControlButton, the
// react-aria modal with the app's ah-overlay/ah-modal/ah-dialog classes).

/** Home quota as one bar: taken, this change, free. A positive change is
 * what pinning would take; a negative one is what stopping would release. */
export function Meter({
  free,
  change = 0,
  compact,
}: {
  free: number;
  change?: number;
  compact?: boolean;
}) {
  const taken = QUOTA_MB - free;
  const after = free - change;
  const over = after < 0;
  const pct = (mb: number) => `${Math.max(0, (mb / QUOTA_MB) * 100)}%`;
  const label = change
    ? change > 0 && over
      ? `Ei mahdu. Vapaana ${size(free)} / ${size(QUOTA_MB)}, tarvitaan ${size(change)}.`
      : `Vapaana nyt ${size(free)}, sen jälkeen ${size(after)} / ${size(QUOTA_MB)}.`
    : `Kotihakemistossa vapaana ${size(free)} / ${size(QUOTA_MB)}.`;
  return (
    <div className={`kk-meter${compact ? " compact" : ""}`}>
      <div className="kk-bar" role="img" aria-label={label}>
        <span
          className="taken"
          style={{ width: pct(change < 0 ? taken + change : taken) }}
        />
        {change > 0 && (
          <span
            className={over ? "add over" : "add"}
            style={{ width: pct(Math.min(change, free)) }}
          />
        )}
        {change < 0 && <span className="release" style={{ width: pct(-change) }} />}
      </div>
      <p className="kk-meter-text" aria-hidden="true">
        {change ? (
          over ? (
            <>
              <Icon name="warning" /> Vapaana {size(free)}, tarvitaan {size(change)}
            </>
          ) : (
            <>
              Vapaana {size(free)} → <strong>{size(after)}</strong> / {size(QUOTA_MB)}
            </>
          )
        ) : (
          <>
            Kotihakemistossa vapaana <strong>{size(free)}</strong> / {size(QUOTA_MB)}
          </>
        )}
      </p>
    </div>
  );
}

/** The library's folders as one production radio list; a folder already
 * on the server, or inside one, says so instead of being choosable. */
export function FolderChoice({
  m,
  value,
  onChange,
}: {
  m: Model;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <RadioGroup
      label="Kansio"
      // No choice yet: null, not "", so react-aria gives the first radio
      // the tab stop.
      value={(value || null) as string}
      onChange={onChange}
      options={ALL.map((f) => {
        const on = m.pinOf(f.id) || m.isDetached(f.id);
        return {
          value: f.id,
          label: f.parent ? `${folder(f.parent).name} › ${f.name}` : f.name,
          description: `${size(f.mb)} · ${files(f.files)}`,
          availability: on
            ? { state: "read_only" as const, reason: "Jo palvelimella." }
            : { state: "enabled" as const },
        };
      })}
    />
  );
}

/** Everything the person sees before committing a pin. */
export function Cost({
  f,
  m,
  useEdit,
  setUseEdit,
  children: childAction,
}: {
  f: Folder;
  m: Model;
  useEdit: boolean;
  setUseEdit: (v: boolean) => void;
  /** How this direction offers a subfolder that fits. */
  children?: (child: Folder) => ReactNode;
}) {
  const reason = m.blocked(f);
  const fits = !reason;
  const e = edited(f);
  const already = f.fetched?.length ?? 0;
  const smaller = (f.children ?? []).filter((c) => !m.blocked(c));
  return (
    <div className="kk-cost" data-cost={f.id}>
      <p className="kk-size">
        <strong>{size(cost(f, useEdit))}</strong>
        <span>{files(f.files)} · kotihakemistosi tilasta</span>
      </p>
      <Meter free={m.free} change={cost(f, useEdit)} />
      {!fits && (
        <div className="kk-note warn" role="status">
          <Icon name="warning" />
          <div>
            <p>
              <strong>{reason}</strong> Mitään ei kopioida.
            </p>
            {smaller.length > 0 ? (
              <>
                <p>Alikansio mahtuu erikseen:</p>
                <ul className="kk-children">
                  {smaller.map((c) => (
                    <li key={c.id}>{childAction?.(c)}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                Vapauta tilaa Tallennustila-asetuksista tai pyydä ylläpitäjältä
                lisää.
              </p>
            )}
          </div>
        </div>
      )}
      {fits && already > 0 && (
        <div className="kk-fetched">
          <p>
            <Icon name="download" /> Olet hakenut tästä kansiosta jo {already}{" "}
            tiedostoa. Muuttamattomat siirtyvät kansioon, eikä niitä ladata
            uudelleen ({size(moved(f, false))}).
          </p>
          {e && (
            <div className="ka-edited" data-edited>
              <RadioGroup
                label={`${e.name}: muokkasit haettua kopiota, eikä muutos ole vielä pilvessä.`}
                value={useEdit ? "use" : "keep"}
                onChange={(v) => setUseEdit(v === "use")}
                options={[
                  {
                    value: "keep",
                    label: "Pidä muokattu kopio erillään",
                    description:
                      "Kansioon tulee pilven versio. Muokkaamasi kopio jää paikalleen.",
                  },
                  {
                    value: "use",
                    label: "Vie muokkaukseni pilveen",
                    description:
                      "Muokattu versio korvaa pilven version. Edellinen versio jää SharePointin versiohistoriaan.",
                  },
                ]}
              />
              {!useEdit && (
                <span className="kk-mono kk-path">{fetchedPath(f, e.name)}</span>
              )}
            </div>
          )}
        </div>
      )}
      {fits && (
        <p className="kk-where">
          Kopio tulee polkuun <span className="kk-mono">{localPath(f)}</span>.
          Se päivittyy molempiin suuntiin myös selaimen ollessa kiinni.
        </p>
      )}
    </div>
  );
}

/** Choosing how to stop: nothing in the cloud is touched either way. */
export function Stop({
  p,
  mode,
  setMode,
  m,
}: {
  p: Pin;
  mode: "remove" | "keep";
  setMode: (v: "remove" | "keep") => void;
  m: Model;
}) {
  const f = folder(p.id);
  const c = cost(f, p.useEdit);
  return (
    <div className="kk-stop" data-stop={p.id}>
      {p.pending > 0 && (
        <div className="kk-note" role="status">
          <Icon name="refresh" />
          <p>
            <strong>{p.pending} muutosta on vielä viemättä pilveen.</strong> Ne
            viedään ensin, eikä keskeneräistä työtä menetetä.
          </p>
        </div>
      )}
      <RadioGroup
        label="Mitä paikalliselle kopiolle tehdään"
        value={mode}
        onChange={setMode}
        options={[
          {
            value: "remove",
            label: "Poista paikallinen kopio",
            description: `Vapauttaa ${size(c)}. Agentit noutavat tiedostot taas tarvittaessa.`,
          },
          {
            value: "keep",
            label: "Jätä tiedostot palvelimelle",
            description: `Kopio ei enää päivity, eikä siihen tehtyjä muutoksia viedä pilveen. Vie edelleen ${size(c)}.`,
          },
        ]}
      />
      {mode === "remove" && <Meter free={m.free} change={-c} compact />}
      <p className="kk-safe">
        <Icon name="shield" /> OneDrivesta ja SharePointista ei poisteta mitään.
      </p>
    </div>
  );
}

export function Status({ p }: { p: Pin }) {
  const f = folder(p.id);
  const busy = p.status !== "synced";
  return (
    <span className={`kk-status ${p.status}`} data-status={p.status}>
      {busy ? <span className="kk-spin" aria-hidden="true" /> : <Icon name="check" />}
      <span>{statusText(p)}</span>
      {p.status === "copying" && (
        <span className="ig-bar kk-progress" aria-hidden="true">
          <span style={{ width: `${(p.done / f.files) * 100}%` }} />
        </span>
      )}
    </span>
  );
}

/** A production modal (the same overlay, modal and dialog classes as the
 * page's own Poista… dialog): Esc and Peruuta close it, focus returns. */
export function Modalish({
  label,
  className = "",
  overlay = "",
  children,
  onClose,
}: {
  label: string;
  className?: string;
  overlay?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <ModalOverlay
      className={`ah-overlay ${overlay}`}
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className={`ah-modal ${className}`}>
        <AriaDialog className="ah-dialog ka-dialog" aria-label={label}>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
export { Heading };

/** Prototype-only control: lets the reviewer create unsynced work. */
export function Simulate({ m }: { m: Model }) {
  const p = m.pinOf("syksy");
  const ready = p?.status === "synced";
  const why = !p
    ? "Pidä ensin Syksy palvelimella."
    : !ready
      ? "Odota, että Syksy on ajan tasalla."
      : "";
  return (
    <div className="kk-sim">
      <span className="kk-sim-tag">Kokeilu</span>
      <ControlButton
        size="inline"
        variant="quiet"
        data-act="sim-edit"
        isDisabled={!ready}
        onPress={() => m.edit("syksy")}
      >
        Agentti muokkaa kahta tiedostoa Syksyssä
      </ControlButton>
      {why && <span className="kk-desc">{why}</span>}
    </div>
  );
}

export function Live({ m }: { m: Model }) {
  return (
    <p className="ah-sr-only" role="status" aria-live="polite">
      {m.message}
    </p>
  );
}
