import { useRef, useState } from "react";
import { getLab, QUIET, setLab, useLab } from "./store";
import { NAMES } from "./text";
import { asText, PRESETS, show, SLIDERS, type Times } from "./times";

/** The maintainer's own times: presets, sliders, what was just measured, and
 * the values as text to copy. */
export function Panel({ v }: { v: number }) {
  const lab = useLab();
  const [copied, setCopied] = useState<string>();
  const out = useRef<HTMLTextAreaElement>(null);
  const times = lab.times[v];
  const set = (next: Times, preset: string) => {
    setCopied(undefined);
    setLab({ times: getLab().times.map((t, i) => (i === v ? next : t)), preset: getLab().preset.map((p, i) => (i === v ? preset : p)) });
  };
  const copy = () => {
    const el = out.current;
    if (!el) return;
    el.focus();
    el.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* Refused in a frame: the text stays selected. */ }
    setCopied(ok ? "Kopioitu" : "Valittu, kopioi näppäimellä");
  };
  const h = lab.heard;
  if (!lab.open) return null;
  return (
    <aside className="lab-panel" aria-label="Ajat" data-testid="panel">
      <header><b>Ajat</b><span>{NAMES[v]}</span><button type="button" id="panel-close" aria-label="Sulje ajat" onClick={() => setLab({ open: false })}>×</button></header>
      <div className="lab-presets">
        {PRESETS[v].map((p, i) => <button key={p.name} id={`preset-${i}`} type="button" aria-pressed={lab.preset[v] === p.name} onClick={() => set(p.times, p.name)}>{p.name}</button>)}
      </div>
      {SLIDERS.filter((s) => s.only === undefined || s.only === v).map((s) => (
        <label key={s.key}>
          <span>{s.label}</span><output>{show(s.key, times[s.key])}</output>
          <input type="range" id={`t-${s.key}`} min={s.min} max={s.max} step={s.step} value={times[s.key]} onChange={(e) => set({ ...times, [s.key]: Number(e.target.value) }, "Omat arvot")} />
        </label>
      ))}
      <div className="lab-heard" data-testid="heard">
        <b>Äsken: {h.name ?? "ei vielä mitään"}</b>
        <span>{[h.named !== undefined ? `nimi ${h.named} ms` : "", h.told !== undefined ? `selitys ${h.told} ms` : ""].filter(Boolean).join(", ") || " "}</span>
        {h.why ? <span>{h.why}</span> : null}
        <span>Pyytämättä tuli {h.names} nimeä ja {h.tells} selitystä. <button type="button" id="zero" onClick={() => setLab({ heard: QUIET })}>Nollaa</button></span>
      </div>
      <textarea ref={out} readOnly rows={6} aria-label="Valitut arvot" data-testid="values" value={asText(v, lab.preset[v] === "Omat arvot" ? `${NAMES[v]}, omat arvot` : `${NAMES[v]}, ${lab.preset[v].toLowerCase()}`, times)} />
      <button type="button" id="copy" onClick={copy}>{copied ?? "Kopioi arvot"}</button>
    </aside>
  );
}
