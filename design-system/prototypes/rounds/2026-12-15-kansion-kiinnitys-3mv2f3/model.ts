import { useEffect, useRef, useState } from "react";

// Synthetic fixture shared by every direction: one Microsoft 365 account in
// the organisation Esimerkkistudio, its site Projektit and library Asiakirjat.
// Nothing here reaches a real account; every change lives in this page.

export const ACCOUNT = "aino@esimerkkistudio.example";
export const PLACE = ["Esimerkkistudio", "Projektit", "Asiakirjat"];
export const QUOTA_MB = 10000;
export const USED_MB = 7000;
const LOCAL = "~/cloud/sharepoint/esimerkkistudio/Projektit/Asiakirjat/";
const FETCHED =
  "~/cloud/microsoft-fetched/aino@esimerkkistudio.example/esimerkkistudio.sharepoint.com/sites/Projektit/Asiakirjat/";

export type Fetched = { name: string; mb: number; edited?: boolean };
export type Folder = {
  id: string;
  name: string;
  mb: number;
  files: number;
  parent?: string;
  children?: Folder[];
  fetched?: Fetched[];
};

export const FOLDERS: Folder[] = [
  {
    id: "syksy",
    name: "Syksy",
    mb: 1200,
    files: 480,
    fetched: [
      { name: "Tarjous Kaupunginkirjasto.docx", mb: 2.4, edited: true },
      { name: "Aikataulu.xlsx", mb: 0.6 },
      { name: "Kansikuva.jpg", mb: 15 },
    ],
  },
  { id: "kevat", name: "Kevät", mb: 640, files: 212 },
  {
    id: "arkisto",
    name: "Arkisto 2024",
    mb: 4000,
    files: 1620,
    children: [
      {
        id: "arkisto-1",
        name: "Tammi–kesäkuu",
        mb: 2300,
        files: 910,
        parent: "arkisto",
      },
      {
        id: "arkisto-2",
        name: "Heinä–joulukuu",
        mb: 1700,
        files: 710,
        parent: "arkisto",
      },
    ],
  },
];
export const ALL = FOLDERS.flatMap((f) => [f, ...(f.children ?? [])]);
export const folder = (id: string) => ALL.find((f) => f.id === id)!;
export const cloudPath = (f: Folder) =>
  [...PLACE, ...(f.parent ? [folder(f.parent).name] : []), f.name].join(" › ");
export const localPath = (f: Folder) =>
  LOCAL + (f.parent ? folder(f.parent).name + "/" : "") + f.name + "/";
export const fetchedPath = (f: Folder, name: string) =>
  FETCHED + f.name + "/" + name;

/** Finnish sizes: 1,2 Gt, 1,18 Gt, 16 Mt. */
export function size(mb: number) {
  if (mb < 1000) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} Mt`.replace(".", ",");
  const gb = Math.round(mb / 10) / 100;
  return `${gb.toFixed(gb * 10 === Math.round(gb * 10) ? 1 : 2)} Gt`.replace(".", ",");
}
export const files = (n: number) =>
  `${n.toLocaleString("fi-FI").replace(/\s/g, " ")} tiedostoa`;

/** Already fetched copies that move into the pinned folder instead of
 * being downloaded again. An edited copy moves only when the person
 * chooses to send their edit to the cloud. */
export function moved(f: Folder, useEdit: boolean) {
  return (f.fetched ?? [])
    .filter((x) => !x.edited || useEdit)
    .reduce((s, x) => s + x.mb, 0);
}
export const cost = (f: Folder, useEdit: boolean) => f.mb - moved(f, useEdit);
export const edited = (f: Folder) => f.fetched?.find((x) => x.edited);

export type Status = "copying" | "synced" | "uploading" | "finishing";
export type Pin = {
  id: string;
  status: Status;
  done: number;
  pending: number;
  useEdit: boolean;
  /** Stop mode while finishing: remove the copy or keep it unsynced. */
  ending?: "remove" | "keep";
};

export type Model = ReturnType<typeof usePins>;

export function usePins() {
  const [pins, setPins] = useState<Pin[]>([]);
  const [detached, setDetached] = useState<{ id: string; useEdit: boolean }[]>([]);
  const [message, setMessage] = useState("");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const update = (id: string, change: (p: Pin) => Pin | undefined) =>
    setPins((all) =>
      all.flatMap((p) => {
        if (p.id !== id) return [p];
        const next = change(p);
        return next ? [next] : [];
      }),
    );
  const spent =
    pins.reduce((s, p) => s + cost(folder(p.id), p.useEdit), 0) +
    detached.reduce((s, d) => s + cost(folder(d.id), d.useEdit), 0);
  const free = QUOTA_MB - USED_MB - spent;
  const pinOf = (id: string) => pins.find((p) => p.id === id);
  const isDetached = (id: string) => detached.some((d) => d.id === id);
  /** Why a folder cannot be pinned now, in the person's words. */
  const blocked = (f: Folder) => {
    if (pinOf(f.id)) return "Kansio on jo palvelimella.";
    if (isDetached(f.id))
      return "Kansion irrotettu kopio on yhä palvelimella. Poista se ensin Tiedostoista.";
    const other = pins.find(
      (p) => folder(p.id).parent === f.id || f.parent === p.id,
    );
    if (other) return `Kansio ${folder(other.id).name} on jo palvelimella.`;
    if (cost(f, false) > free)
      return `Ei mahdu: tarvitaan ${size(cost(f, false))}, vapaana ${size(free)}.`;
    return "";
  };
  function pin(id: string, useEdit: boolean) {
    const f = folder(id);
    setPins((all) => [
      ...all,
      { id, status: "copying", done: 0, pending: 0, useEdit },
    ]);
    setMessage(`Kansiota ${f.name} kopioidaan palvelimelle.`);
    const steps = 8;
    for (let i = 1; i <= steps; i++)
      later(i * 160, () =>
        update(id, (p) =>
          p.status === "copying"
            ? i === steps
              ? { ...p, status: "synced", done: f.files }
              : { ...p, done: Math.round((f.files * i) / steps) }
            : p,
        ),
      );
    later(steps * 160, () =>
      setMessage(`${f.name} on palvelimella ja ajan tasalla.`),
    );
  }
  /** Simulation: an agent edits two files in the pinned copy. */
  function edit(id: string) {
    update(id, (p) => ({ ...p, status: "uploading", pending: 2 }));
    setMessage("Agentti muokkasi kahta tiedostoa. Muutokset viedään pilveen.");
    later(6000, () =>
      update(id, (p) =>
        p.status === "uploading" ? { ...p, status: "synced", pending: 0 } : p,
      ),
    );
  }
  function unpin(id: string, mode: "remove" | "keep") {
    const f = folder(id);
    const p = pinOf(id)!;
    const finish = () => {
      setPins((all) => all.filter((x) => x.id !== id));
      if (mode === "keep")
        setDetached((all) => [...all, { id, useEdit: p.useEdit }]);
      setMessage(
        mode === "remove"
          ? `Paikallinen kopio kansiosta ${f.name} poistettiin. Pilven tiedostot ovat ennallaan.`
          : `${f.name} jäi palvelimelle tavallisena kansiona eikä enää päivity.`,
      );
    };
    update(id, (x) => ({ ...x, status: "finishing", ending: mode }));
    setMessage(
      p.pending
        ? `Viedään ${p.pending} muutosta pilveen ennen lopetusta.`
        : `Lopetetaan kansion ${f.name} pitäminen palvelimella.`,
    );
    later(p.pending ? 1200 : 500, finish);
  }
  return { pins, detached, free, message, pinOf, isDetached, blocked, pin, edit, unpin };
}

/** One sentence each for the shared states. */
export function statusText(p: Pin) {
  const f = folder(p.id);
  switch (p.status) {
    case "copying":
      return `Kopioidaan · ${p.done} / ${files(f.files)}`;
    case "synced":
      return "Ajan tasalla molempiin suuntiin";
    case "uploading":
      return `Viedään ${p.pending} muutosta pilveen`;
    case "finishing":
      return p.pending
        ? `Viedään ${p.pending} muutosta pilveen, sitten ${p.ending === "keep" ? "synkronointi loppuu" : "kopio poistetaan"}`
        : p.ending === "keep"
          ? "Lopetetaan synkronointi"
          : "Poistetaan paikallista kopiota";
  }
}
