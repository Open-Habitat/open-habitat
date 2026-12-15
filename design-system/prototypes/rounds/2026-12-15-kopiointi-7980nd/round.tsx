import { useState, useLayoutEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Icon } from "../../../../web/src/components/Icon";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../lib/picker.css";
import "./round.css";

export const title = "Miten kopioitava teksti erottuu vastauksesta?";
export const check = {
	ready: ".answer",
	clicks: [
		["#copy0", ".expand", "#deny", "#copy1", ".selectAll"],
		["#copy0", ".expand", "#deny", "#copy1", ".selectAll"],
		["#copy1", "#field0", "#copy0", "#deny", "#field1", "#copy1", ".selectAll"],
	],
};
const directions = [
	["Viesti", "Arvot näkyvät ohjeen lomassa."],
	["Lista", "Kaksi tiivistä riviä, asetukset kiinni."],
	["Kenttä", "Yksi arvo kerrallaan, asetukset auki."],
];
const names = ["Nimi", "Asetukset"];
const values = [
	"ilta-ajo",
	`schedule:
  timezone: Europe/Helsinki
  weekdays:
    - monday
    - wednesday
    - friday
  at: '18:30'

report:
  language: fi
  sections:
    - summary
    - changes
    - next_steps
  format: markdown
  intro: |
    Päivän kooste
    Muutokset alla.

archive:
  enabled: true
  keep_days: 30
  group_by: week

notifications:
  on_success: false
  on_failure: true
  channels:
    - inbox
  retry:
    attempts: 3
    delay_seconds: 60
`,
];
const lines = values[1].split("\n").length - 1;
const summary = `YAML · ${lines} riviä · lopussa rivinvaihto`;

function Conversation({ mode, deny }: { mode: number; deny: boolean }) {
	const [field, setField] = useState(1);
	const [expanded, setExpanded] = useState(false);
	const [result, setResult] = useState<{
		index: number;
		failed: boolean;
		text: string;
	}>();
	const manual = useRef<HTMLTextAreaElement>(null);
	function selectAll() {
		manual.current?.focus();
		manual.current?.select();
	}
	useLayoutEffect(() => {
		if (result?.failed) {
			selectAll();
			manual.current?.parentElement?.scrollIntoView({ block: "nearest" });
		} else if (result) {
			document.getElementById("copy" + result.index)?.focus();
		}
	}, [result]);
	function copy(index: number) {
		setResult({ index, failed: deny, text: values[index] });
	}
	function action(i: number) {
		const done = result?.index === i && !result.failed;
		return (
			<button
				id={"copy" + i}
				className="copy"
				aria-label={`${done ? "Kopioitu" : "Kopioi"}: ${names[i]}`}
				onClick={() => copy(i)}
			>
				<Icon name={done ? "check" : "copy"} />
				{done ? "Kopioitu" : i ? `Kopioi ${lines} riviä` : "Kopioi"}
			</button>
		);
	}
	function response(i: number) {
		if (result?.index !== i) return null;
		return result.failed ? (
			<section className="failure">
				<strong role="alert">Selain esti kopioinnin.</strong>
				<p>
					Kopioi valittu teksti näppäimillä Ctrl+C tai ⌘C tai valitse puhelimen
					valikosta Kopioi.
				</p>
				<textarea
					ref={manual}
					aria-label={names[i] + ", kopioi käsin"}
					readOnly
					wrap="off"
					rows={i ? 5 : 1}
					value={result.text}
				/>
				<div className="row">
					<button className="selectAll" onClick={selectAll}>
						Valitse kaikki
					</button>
					<button onClick={() => copy(i)}>Yritä uudelleen</button>
				</div>
			</section>
		) : (
			<div className="receipt" role="status">
				{i
					? `Kaikki ${lines} riviä kopioitu sisennyksineen.`
					: `Kopioitu: ${result.text}`}
			</div>
		);
	}
	const config = (
		<pre tabIndex={0} aria-label="Asetukset kokonaan">
			{values[1]}
		</pre>
	);
	const toggle = (
		<button
			className="expand"
			aria-expanded={expanded}
			onClick={() => setExpanded(!expanded)}
		>
			<Icon name={expanded ? "up" : "down"} />
			{expanded ? "Supista" : `Näytä kaikki ${lines} riviä`}
		</button>
	);
	return (
		<main>
			<article className="question">
				<header>
					Sinä <time>14.07</time>
				</header>
				Anna iltaraportin nimi ja asetukset. Mihin laitan rajapinta-avaimen?
			</article>
			<div className="thread">
				<article className="answer">
					<header>
						Pi <time>14.08</time>
					</header>
					<p>Liitä nämä arvot raporttipalvelun ajastukseen.</p>
					{mode === 0 ? (
						<>
							<div className="row">
								Nimi-kenttään <code>{values[0]}</code>
								{action(0)}
							</div>
							{response(0)}
							<p>Asetukset-kenttään koko lohko:</p>
							<section className="box">
								<div className="row">
									<small>{summary}</small>
									{action(1)}
								</div>
								{response(1)}
								{expanded ? (
									config
								) : (
									<pre>{values[1].split("\n").slice(0, 4).join("\n")}</pre>
								)}
								{toggle}
							</section>
						</>
					) : mode === 1 ? (
						<section className="list">
							{names.map((name, i) => (
								<div className="item" key={name}>
									<div className="row">
										<div>
											<b>{name}</b>
											{i ? <small>{summary}</small> : <code>{values[i]}</code>}
										</div>
										{action(i)}
									</div>
									{response(i)}
									{i === 1 && (
										<>
											{toggle}
											{expanded && config}
										</>
									)}
								</div>
							))}
						</section>
					) : (
						<section className="box">
							<div className="tabs">
								{names.map((name, i) => (
									<button
										id={"field" + i}
										key={name}
										aria-pressed={field === i}
										onClick={() => {
											setField(i);
											setResult(undefined);
										}}
									>
										{name}
									</button>
								))}
							</div>
							<div className="row">
								<small>{field ? summary : "Teksti · ei rivinvaihtoa"}</small>
								{action(field)}
							</div>
							{response(field)}
							{field ? config : <pre>{values[0]}</pre>}
						</section>
					)}
					<aside>
						<Icon name="lock" />
						<div>
							<b>Rajapinta-avain</b>
							<br />
							Täytä avain suoraan raporttipalvelun Salaisuudet-kohdassa. Älä
							lähetä sitä keskusteluun.
						</div>
					</aside>
				</article>
			</div>
		</main>
	);
}

function App() {
	const [mode, setMode] = useState(
		() => Number(new URLSearchParams(location.search).get("v")) - 1,
	);
	const current = directions[mode] ? mode : 0;
	const [revision, replay] = useState(0);
	const [deny, setDeny] = useState(false);
	const [theme, setTheme] = useState(() => initialTheme());
	const nav = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		document.documentElement.dataset.theme = theme;
	}, [theme]);
	useLayoutEffect(() => {
		const picker = nav.current!;
		function move() {
			const active = picker.querySelector<HTMLElement>("[data-active]")!;
			const highlight = picker.querySelector<HTMLElement>("span")!;
			highlight.style.width = active.offsetWidth + "px";
			highlight.style.transform = `translateX(${active.offsetLeft}px)`;
		}
		move();
		window.addEventListener("resize", move);
		requestAnimationFrame(() =>
			requestAnimationFrame(() => picker.setAttribute("data-ready", "")),
		);
		const url = new URL(location.href);
		url.searchParams.set("v", String(current + 1));
		try {
			history.replaceState(null, "", url);
		} catch {
			/* A sandbox may forbid history changes. */
		}
		function key(e: KeyboardEvent) {
			const target = e.target as HTMLElement;
			if (
				e.ctrlKey ||
				e.altKey ||
				e.metaKey ||
				e.shiftKey ||
				target.isContentEditable ||
				/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)
			)
				return;
			if (/^[123]$/.test(e.key)) setMode(Number(e.key) - 1);
			if (e.key === "ArrowRight") setMode((current + 1) % 3);
			if (e.key === "ArrowLeft") setMode((current + 2) % 3);
			if (e.key === "r") replay((r) => r + 1);
		}
		document.addEventListener("keydown", key);
		return () => {
			document.removeEventListener("keydown", key);
			window.removeEventListener("resize", move);
		};
	}, [current]);
	return (
		<>
			<section className="review">
				<h1>{title}</h1>
				{directions.map(([name, line], i) => (
					<div className="direction" data-selected={current === i} key={name}>
						<b>
							{i + 1} · {name}
						</b>
						{line}
					</div>
				))}
				<div className="controls">
					<label>
						<input
							id="deny"
							type="checkbox"
							checked={deny}
							onChange={(e) => setDeny(e.target.checked)}
						/>{" "}
						Simuloi esto
					</label>
					<select
						aria-label="Teema"
						value={theme}
						onChange={(e) => setTheme(e.target.value)}
					>
						<option value="light">Päivä</option>
						<option value="dark">Yö</option>
						<option value="contrast">Korkea kontrasti</option>
					</select>
				</div>
				<small>
					Kokeilu ei muuta leikepöytää. Vain käsin kopiointi on oikea.
				</small>
			</section>
			<Conversation key={current + ":" + revision} mode={current} deny={deny} />
			<nav ref={nav} className="proto-picker" aria-label="Prototype variants">
				<span className="proto-picker-highlight" aria-hidden="true" />
				{directions.map(([name], i) => (
					<button
						key={name}
						className="proto-picker-item"
						data-active={current === i ? "" : undefined}
						aria-current={current === i ? "true" : undefined}
						onClick={() => setMode(i)}
					>
						{name}
					</button>
				))}
			</nav>
		</>
	);
}
createRoot(document.getElementById("root")!).render(<App />);
