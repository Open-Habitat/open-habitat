import { useLayoutEffect, useRef, useSyncExternalStore } from "react";

const narrow = matchMedia("(max-width:560px)");
function subscribe(notify: () => void) {
	narrow.addEventListener("change", notify);
	return () => narrow.removeEventListener("change", notify);
}
import { Icon } from "../../../../web/src/components/Icon";
import { facts, num, readings, sequence, program, type Props } from "./model";
import { Monitor } from "../2026-12-28-server-resources-2/history";
import { Work, Process, Spark } from "../2026-12-28-server-resources-2/work";

function Machine({ s }: Props) {
	const m = facts(s);
	const series = sequence(60).map((i) => readings(s, s.tick - 59 + i).cpu);
	const missing = s.at === "missing";
	function dial(name: string, pct: number, detail: string, alarm = false) {
		return (
			<div className="dial">
				<span
					className="ring"
					style={{
						background: `conic-gradient(var(--ah-${alarm ? "err" : "accent"}) ${pct}%, var(--ah-line) 0)`,
					}}
				>
					<b>
						{Math.round(pct)}
						<span className="percent">%</span>
					</b>
				</span>
				<span>
					{name}
					<strong>{detail}</strong>
				</span>
			</div>
		);
	}
	const heat = (n: number) =>
		n > 0.8 ? "var(--ah-warn)" : n > 0.5 ? "var(--ah-ok)" : "var(--ah-accent)";
	return (
		<section className="machine">
			<div className="cpu">
				<div className="line">
					<strong>Suoritin · {m.cpu} %</strong>
					<span>{m.threads} säiettä · 2 min</span>
				</div>

				<div
					className="lights"
					role="img"
					aria-label={`Suoritin viimeiset kaksi minuuttia, ${Math.min(...series)}–${Math.max(...series)} %`}
				>
					{series.map((n, i) => (
						<span key={i}>
							{sequence(9).map((j) => (
								<i
									key={j}
									style={{
										background:
											(n * 9) / 100 > 8 - j ? heat((9 - j) / 9) : undefined,
									}}
								/>
							))}
						</span>
					))}
				</div>
				<div
					className="threads"
					style={{
						gridTemplateColumns: `repeat(${Math.min(m.threads, 16)},1fr)`,
					}}
				>
					{sequence(m.threads).map((i) => {
						const n = Math.min(
							1,
							Math.max(
								0,
								m.cpu / 100 +
									0.36 *
										Math.sin(
											(i % 2 ? Math.PI : 0) +
												Math.floor(i / 2) * 1.6 +
												s.tick * 0.55,
										) *
										Math.min(1, (100 - m.cpu) / 36, m.cpu / 36),
							),
						);
						const label = `Säie ${i + 1} · ${Math.round(100 * n)} %`;
						return (
							<i
								key={i}
								role="img"
								aria-label={label}
								title={label}
								style={{ background: heat(n), opacity: 0.18 + 0.82 * n }}
							/>
						);
					})}
				</div>
			</div>
			<div className="dials">
				{missing ? (
					<span>
						Muisti
						<br />
						Ei lukemaa
					</span>
				) : (
					dial(
						"Muisti",
						100 - m.free * 2.5,
						`${num(m.free)} Gt vapaana`,
						m.free < 6,
					)
				)}
				{dial("Levy", 100 - m.disk / 2, `${m.disk} Gt vapaana`, m.disk < 10)}
				{s.at !== "small" && (
					<>
						{dial("Vaihtomuisti", m.swap * 12.5, `${num(m.swap)} / 8 Gt`)}
						{dial("Grafiikka", m.gpu, `${m.gpu} % käytössä`)}
					</>
				)}
			</div>
			{s.at === "small" && (
				<span>Ei vaihtomuistia eikä grafiikkasuoritinta.</span>
			)}
		</section>
	);
}
function Terminal({ s, set }: Props) {
	const m = facts(s);
	return (
		<section className="btop">
			<button onClick={() => set({ terminal: false })}>‹ Sulje pääte</button>
			<h2>Pääte · kajo</h2>
			<pre>$ btop</pre>
			{s.at === "absent" ? (
				<p>
					btop ei ole asennettuna. Voit tarkistaa työt palvelimen näkymässä.
				</p>
			) : (
				<>
					<code>╭─ cpu ─ {m.cpu} %</code>
					<Spark
						values={sequence(55).map((i) => readings(s, s.tick - 54 + i).cpu)}
					/>
					<pre>
						{`╰─ mem  ${s.at === "missing" ? "?" : num(m.total.memory)} / 40 Gt\n\n PID   PROGRAM    GiB    CPU\n`}
						{m.rows
							.filter((p) => p.account === "kajo")
							.map(
								(p) =>
									` ${p.id}  ${program(p).padEnd(10)} ${num(p.memory).padStart(4)} ${Math.round(
										p.cpu * 100,
									)
										.toString()
										.padStart(5)}%\n`,
							)}
					</pre>
				</>
			)}
			<small>Esimerkki oman tilin päätteestä.</small>
		</section>
	);
}
export function Panel(props: Props) {
	const { s, set } = props,
		m = facts(s),
		p = m.rows.find(
			(p) =>
				p.id === (s.confirm ?? s.selected) && (s.admin || p.account === "kajo"),
		);
	const box = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		const el = box.current;
		if (el) {
			el.scrollTop = 0;
			if (
				navigator.userActivation.isActive &&
				!document.activeElement?.matches("[role=separator]")
			)
				el.focus({ preventScroll: true });
		}
	}, [s.at, s.history, s.glance, s.terminal, p?.id]);
	const stopped = s.stopped.at(-1),
		last = readings({ ...s, stopped: [] }).rows.find(
			(row) => row.id === stopped,
		);
	const close = () =>
		set({
			open: false,
			glance: false,
			terminal: false,
			selected: undefined,
			confirm: undefined,
		});
	const separateActions =
		useSyncExternalStore(subscribe, () => narrow.matches) && s.v !== 3;
	const actions = !p && !s.terminal && (
		<>
			{s.v !== 1 && !s.history && (
				<button
					className={s.glance ? "more" : "less"}
					onClick={() => set({ glance: !s.glance, width: 410 })}
				>
					{s.glance ? "Avaa seuranta →" : "‹ Yhteenveto"}
				</button>
			)}
			<button
				id={s.history ? "now" : "history"}
				onClick={() =>
					set({
						history: !s.history,
						cursor: s.history ? undefined : m.past ? 826 : undefined,
					})
				}
			>
				{s.history ? "Nyt" : "Historia"}
			</button>
		</>
	);
	return (
		<section
			ref={box}
			tabIndex={-1}
			aria-label="Palvelimen tila"
			className="panel"
		>
			<header className="line">
				{s.v !== 3 && (
					<>
						<strong>
							Palvelin
							{m.alert && (
								<span className="alarm-dot" aria-label="Varoitus" role="img" />
							)}
						</strong>
						<span>
							{m.offline ? "Viimeksi " : ""}
							{m.stamp}
						</span>
					</>
				)}
				{!separateActions && actions}
				{s.v !== 3 && (
					<button className="return" onClick={close}>
						← Keskusteluun
					</button>
				)}
			</header>
			<div className="inside">
				{separateActions && actions && <div className="actions">{actions}</div>}
				<div className={`notice ${m.alert ? "warn" : ""}`} role="status">
					<strong>{m.title}</strong> {m.advice}{" "}
					{m.offline && (
						<button
							data-testid="retry"
							onClick={() =>
								set({
									at: "back",
									tick: 0,
									rank: 0,
									history: false,
									cursor: undefined,
								})
							}
						>
							Yritä uudelleen
						</button>
					)}
				</div>
				{last && (
					<div role="status">
						{program(last)} · {last.id} pysäytettiin.{" "}
						{last.parent
							? "Agentti sai tiedon."
							: "Työ ei kuulunut keskusteluun."}
					</div>
				)}
				{s.terminal ? (
					<Terminal {...props} />
				) : p ? (
					<Process {...props} p={p} />
				) : s.history ? (
					<Monitor {...props} />
				) : (
					<>
						<Machine {...props} />
						{!s.glance && (
							<div className="totals">
								{[
									[
										"Muisti",
										s.at === "missing"
											? "Ei lukemaa"
											: `${num(m.total.memory)} / 40 Gt`,
									],
									["Suoritin", `${num(m.total.cpu)} ydintä`],
									["Levy", `${num(m.total.io)} Mt/s`],
								].map(([label, value]) => (
									<div key={label}>
										{label}
										<strong>{value}</strong>
									</div>
								))}
								<div className="wait">
									Muistia odotettu · 10 s{" "}
									<strong>{m.offline ? "18" : "0,1"} %</strong>
								</div>
							</div>
						)}
						{s.glance && <strong>{s.admin ? "Tilit" : "Omat työt"}</strong>}
						<Work
							set={set}
							s={
								s.glance
									? {
											...s,
											v: 1,
											group: s.admin ? "accounts" : "jobs",
											direct: false,
											filter: "",
										}
									: { ...s, v: 3 }
							}
						/>
					</>
				)}
				{!s.terminal && !p && (
					<footer className="line">
						<span>Käynnissä 27.12. klo 10.15 alkaen</span>
						{!m.offline && (
							<button id="btop" onClick={() => set({ terminal: true })}>
								<Icon name="terminal" /> Avaa btop
							</button>
						)}
					</footer>
				)}
			</div>
		</section>
	);
}
