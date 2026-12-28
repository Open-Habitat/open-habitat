import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ViewPanel.css";
import "../../../../web/src/components/composer/composer.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
	UserMessage,
	AssistantMessage,
} from "../../../../web/src/components/Conversation";
import {
	BrowserPanel,
	BrowserFrame,
	BrowserTurnCard,
} from "../../../../web/src/components/ServerBrowser";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import type { BrowserVisits } from "../../../../web/src/app/turnBrowserVisits";
import "./round.css";

export const title = "Mistä pääsen takaisin selaimeen?";
export const check = {
	ready: ".journey",
	clicks: [
		[".ah-tc-toggle", ".return", ".close-panel", "#next", "#next", "#next"],
		["#next", ".return", ".close-panel", "#next", "#next"],
		["#next", "#next", "#next", ".return", ".close-panel"],
	],
};
const names = ["Kaikki", "Uusin", "Kenttä"];
const moments = {
	open: "Sivu jäi auki",
	start: "Keskustelun alku",
	work: "Agentti selaa",
	login: "Kirjautumispyyntö",
	later: "Kolme viestiä myöhemmin",
	closed: "Agentti sulki välilehtensä",
	stopped: "Chrome ei ole käynnissä",
	moved: "Siirryit toiselle sivulle",
	other: "Toisen keskustelun agentti selaa",
	off: "Ylläpitäjä esti selaimen",
	five: "Viisi selainkäyntiä",
	guest: "Kutsutun näkymä",
	panel: "Paneeli on jo auki",
	phone: "Puhelin",
};
type Moment = keyof typeof moments;
const visits = [
	[
		"Laituri",
		"Mistä Kuulas lähtee?",
		"Kuulas lähtee Kaupparannan laiturista 4.",
		"/lahtopaikka",
		"Kaupparanta · Laituri 4",
	],
	[
		"Liput",
		"Mitä edestakainen lippu maksaa?",
		"Aikuinen maksaa 18 euroa, lapsi 9 euroa.",
		"/liput",
		"Aikuinen 18 € · Lapsi 9 €",
	],
	[
		"Polkupyörät",
		"Saako pyörän mukaan?",
		"Saa, jos kannella on tilaa. Pyörä maksaa 4 euroa.",
		"/pyorat",
		"Polkupyörä 4 €",
	],
	[
		"Kahvila",
		"Onko saaressa kahvilaa?",
		"Sataman kahvila on auki lauantaina kello 10–16.",
		"/kahvila",
		"Lauantaisin 10–16",
	],
	[
		"Lauantain lähdöt",
		"Katso Kuulaksen sivuilta, milloin lautta lähtee lauantaina Kaislasaareen ja milloin pääsee takaisin.",
		"Kuulas lähtee Kaupparannasta klo 9.30 ja 12.00. Kaislasaaresta pääsee takaisin klo 14.15 ja 17.45.",
		"/aikataulu",
		"Kaupparanta → Kaislasaari",
	],
];
const more = [
	[
		"Paljonko aikaa saareen jää, jos otetaan ensimmäinen lautta?",
		"Ensimmäinen lähtö on klo 9.30. Saarella vietetty aika riippuu siitä, kuinka kauan lauttamatka kestää.\n\n• Paluu klo 14.15: lähtöjen väli on 4 t 45 min.\n• Paluu klo 17.45: lähtöjen väli on 8 t 15 min.\n\nVähennä kummastakin menomatkan kesto.",
	],
	[
		"Matka kestää puoli tuntia. Ehdimmekö kiertää luontopolun ja syödä ennen aikaista paluuta?",
		"Olette perillä kymmeneltä. Jos varaatte polkuun kaksi tuntia ja lounaaseen tunnin, jää vielä tunti ja vartti. Olkaa laiturilla viimeistään klo 14.00.",
	],
	[
		"Tee siitä lyhyt viesti muille.",
		"Nähdään lauantaina Kaupparannassa klo 9.15! Lautta lähtee puoli kymmeneltä. Kierretään Kaislasaaren luontopolku ja syödään yhdessä. Paluulautta lähtee klo 14.15, joten ollaan takaisin rannassa varttia vaille kolmelta.",
	],
];
const request = "Kirjaudu Kuulakseen, niin tarkistan varauksesi.";
const params = new URLSearchParams(location.search);
let moment: Moment = Object.hasOwn(moments, params.get("at") ?? "")
	? (params.get("at") as Moment)
	: "open";
let step =
	moment === "start" ? -2 : moment === "work" ? -1 : moment === "later" ? 3 : 0;
function remember(url: URL) {
	try {
		history.replaceState(null, "", url);
	} catch {
		/* Habitat's frame has an opaque origin. */
	}
}
function Card({
	index,
	live,
	asking,
	signed,
	mine,
	guest,
	closed,
	look,
	take,
	give,
	action,
}: {
	index: number;
	live: boolean;
	asking: boolean;
	signed: boolean;
	mine: boolean;
	guest: boolean;
	closed: boolean;
	look: () => void;
	take: () => void;
	give: () => void;
	action: React.ReactNode;
}) {
	const wrapper = useRef<HTMLDivElement>(null);
	const [slot, setSlot] = useState<Element | null>(null);
	const state = asking ? (mine ? "control" : "ask") : live ? "working" : "done";
	useLayoutEffect(() => {
		const card = wrapper.current!.querySelector(".sb-card")!;
		if (state === "done") card.removeAttribute("data-surface-state");
		setSlot(card.querySelector(".sb-card-head"));
	}, [state]);
	const time = new Date(2026, 5, 6, 9, 10 + index * 2).getTime();
	const origin = "https://kuulas.example";
	const data: BrowserVisits = {
		coverage: "command-results-only",
		summary: {
			sites: [origin],
			pageCount: 1,
			downloadCount: 0,
			actionCount: 0,
			startedAt: time,
			endedAt: time + 30000,
		},
		detail: guest
			? undefined
			: {
					downloads: [],
					actions: [],
					pages: [
						{
							origin,
							path: asking
								? "/kirjaudu"
								: signed
									? "/varaus"
									: visits[index][3],
							title: asking
								? "Kirjaudu"
								: signed
									? "Oma varaus"
									: visits[index][0],
							at: time,
							callId: `visit-${index}`,
						},
					],
				},
	};
	return (
		<div ref={wrapper} className="visit">
			<BrowserTurnCard
				state={state}
				visits={data}
				tabsClosed={closed}
				request={request}
				onLook={look}
				onTake={take}
				onGiveBack={give}
			/>
			{slot &&
				action &&
				createPortal(<span className="sb-card-actions">{action}</span>, slot)}
		</div>
	);
}

function Journey({ dir, at, n }: { dir: number; at: Moment; n: number }) {
	const guest = at === "guest",
		off = at === "off",
		five = at === "five";
	const [asking, setAsking] = useState(at === "login");
	const [signed, setSigned] = useState(false);
	const [panel, setPanel] = useState(at === "panel");
	const [mid, setMid] = useState(false);
	const [waiting, setWaiting] = useState(false);
	const [mine, setMine] = useState(false);
	const [page, setPage] = useState(
		at === "moved"
			? 5
			: at === "other"
				? 6
				: at === "closed" || at === "stopped"
					? 7
					: 4,
	);
	const [started, setStarted] = useState(at !== "stopped");
	const [draft, setDraft] = useState("");
	const [sent, setSent] = useState<string[]>([]);
	const thread = useRef<HTMLDivElement>(null);
	const focus = useRef<HTMLElement | null>(null);
	const live = n === -1 || asking;
	const other = at === "other";
	const available = page <= 4;
	const show = (target = page, control = false) => {
		if (!panel) focus.current = document.activeElement as HTMLElement;
		setStarted(true);
		setPage(target);
		setPanel(true);
		setMine(control);
	};
	const close = () => {
		setPanel(false);
		setMine(false);
		setMid(false);
		setWaiting(false);
		if (signed) setAsking(false);
		requestAnimationFrame(() =>
			focus.current?.isConnected
				? focus.current.focus({ preventScroll: true })
				: thread.current?.focus(),
		);
	};
	useLayoutEffect(() => {
		const el = thread.current!;
		// The return button mounts into the production row after its first layout.
		const id = requestAnimationFrame(() => {
			el.scrollTop = el.scrollHeight;
		});
		return () => cancelAnimationFrame(id);
	}, [n, sent.length]);
	React.useEffect(() => {
		if (!waiting) return;
		const id = setTimeout(() => {
			setWaiting(false);
			setMine(true);
		}, 900);
		return () => clearTimeout(id);
	}, [waiting]);
	useLayoutEffect(() => {
		if (panel)
			document
				.querySelector<HTMLElement>(".close-panel")
				?.focus({ preventScroll: true });
	}, [panel]);
	const field = dir === 3 && available;
	function route(index: number, byField = false) {
		if (
			guest ||
			live ||
			n < 0 ||
			(index !== 4 && dir !== 1) ||
			field !== byField
		)
			return null;
		if (signed && !panel)
			return (
				<ControlButton className="return" size="inline" onPress={() => show()}>
					<Icon name="browser" />
					{byField ? "Selain" : "Avaa varaus"}
				</ControlButton>
			);
		if (off) return <small>Ylläpitäjä on estänyt selaimen käytön.</small>;
		const target = available ? index : page;
		if (panel && page === target) return <small>Selain näkyvissä</small>;
		const label = !started
			? "Käynnistä selain"
			: other
				? "Katso selainta"
				: !available
					? "Avaa selain"
					: byField
						? "Selain"
						: panel
							? "Näytä sivu"
							: "Avaa sivu";
		return (
			<ControlButton
				className="return"
				size="inline"
				onPress={() => show(target, mine)}
			>
				<Icon name={other ? "eye" : "browser"} />
				{label}
			</ControlButton>
		);
	}
	// The sandbox has no system clipboard; copy into the local draft instead.
	const copy = (text: string) => () => {
		setDraft((value) => (value ? `${value}\n${text}` : text));
		document.querySelector<HTMLTextAreaElement>(".ah-cbox-field")?.focus();
	};
	const user = (text: string, time: string) => (
		<li data-kind="user">
			<UserMessage
				speaker={guest ? "Keskustelun omistaja" : undefined}
				sourceText={text}
				time={time}
				onCopy={copy(text)}
			/>
		</li>
	);
	const answer = (text: string, time: string) => (
		<li data-kind="assistant">
			<AssistantMessage time={time} streamState="complete" onCopy={copy(text)}>
				<span style={{ whiteSpace: "pre-line" }}>{text}</span>
			</AssistantMessage>
		</li>
	);
	const send = () => {
		if (draft.trim()) {
			setSent([...sent, draft.trim()]);
			setDraft("");
		}
	};
	const control = mine ? "person" : "agent";
	const title = signed
		? "Oma varaus"
		: asking
			? "Kirjaudu"
			: page === 5
				? "Retkisää"
				: page === 6
					? "Lukulista"
					: page === 7
						? "Uusi välilehti"
						: visits[page][0];
	const address = signed
		? "kuulas.example/varaus"
		: asking
			? "kuulas.example/kirjaudu"
			: page === 5
				? "pilvi.example/saari"
				: page === 6
					? "sivu.example/kirjat"
					: page === 7
						? ""
						: "kuulas.example" + visits[page][3];
	const take = () => {
		if (!mine && !waiting) {
			if (other || n === -1) setMid(true);
			else setMine(true);
		}
	};
	return (
		<main
			className="journey"
			data-panel={panel}
			data-phone={at === "phone"}
			data-dir={dir}
			onKeyDown={(e) => {
				if (panel && e.key === "Escape") close();
			}}
		>
			<section className="talk">
				<strong className="heading">
					Lauantai Kaislasaaressa {guest ? "· Kutsuttu" : ""}
				</strong>
				<div
					ref={thread}
					className="thread"
					tabIndex={0}
					aria-label="Keskustelu"
				>
					<ul className="messages ah-feed">
						{visits.map(([, question, response], i) => {
							if (!five && i !== 4) return null;
							const time = `9.${10 + i * 2}`;
							return (
								<React.Fragment key={question}>
									{user(
										at === "login"
											? "Tarkista, onko varaukseni lauantain ensimmäiselle lautalle."
											: question,
										time,
									)}
									{n === -2 ? null : (
										<>
											{live ? (
												<li className="work">
													{asking
														? "Odotan kirjautumista."
														: "Tarkistan lauantain lähdöt."}
												</li>
											) : (
												answer(
													at === "login"
														? "Varaus löytyi. Lähtö on klo 9.30."
														: response,
													time,
												)
											)}
											<li>
												<Card
													index={i}
													live={live}
													asking={asking}
													signed={signed}
													mine={mine}
													guest={guest}
													closed={at === "closed" || at === "stopped"}
													look={() => show(page, mine)}
													take={() => show(page, true)}
													give={close}
													action={route(i)}
												/>
											</li>
										</>
									)}
								</React.Fragment>
							);
						})}
						{more.slice(0, Math.max(0, n)).map(([q, a], i) => (
							<React.Fragment key={q}>
								{user(q, `9.2${i * 2}`)}
								{answer(a, `9.2${i * 2 + 1}`)}
							</React.Fragment>
						))}
						{sent.map((q, i) => (
							<React.Fragment key={i}>
								{user(q, "9.28")}
								{/selain|sivu/i.test(q) && !off && !guest ? (
									<li>
										<ControlButton size="inline" onPress={() => show()}>
											{started ? "Näytä selain" : "Käynnistä selain"}
										</ControlButton>
									</li>
								) : (
									answer(
										"Kokeilussa voit jatkaa valmiilla viesteillä yläpalkista.",
										"9.28",
									)
								)}
							</React.Fragment>
						))}
					</ul>
				</div>
				<div className="ah-composer">
					<div className="ah-cbox">
						<textarea
							className="ah-cbox-field"
							rows={1}
							placeholder="Kirjoita viesti…"
							aria-label="Viesti"
							value={draft}
							onChange={(e) => setDraft(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter" && !e.shiftKey) {
									e.preventDefault();
									send();
								}
							}}
						/>
						<div className="send">
							{route(4, true)}
							<ControlButton
								size="row"
								variant="primary"
								isDisabled={!draft.trim()}
								onPress={send}
							>
								Lähetä
							</ControlButton>
						</div>
					</div>
				</div>
			</section>
			{panel && (
				<BrowserPanel
					control={control}
					says={asking && !mine ? request : undefined}
					bar={
						<div className="sb-bar">
							<h2 className="sb-bar-title">
								<Icon name="browser" />
								Selain
							</h2>
							<div className="sb-bar-end">
								<span className="sb-turn" data-control={control}>
									<Icon name={mine ? "user" : "agent"} />
									{waiting
										? "Odotetaan"
										: mine
											? "Sinä"
											: other
												? "Toinen agentti"
												: live && !asking
													? "Agentti selaa"
													: "Agentti"}
								</span>
								<ControlButton
									className="close-panel"
									size="row"
									onPress={close}
								>
									{mine ? (
										"Valmis"
									) : (
										<>
											<Icon name="cross" />
											Sulje
										</>
									)}
								</ControlButton>
							</div>
						</div>
					}
				>
					<BrowserFrame
						control={control}
						agent={other || n === -1 ? "busy" : asking ? "waits" : "idle"}
						waiting={waiting}
						mid={mid ? { x: 0.03, y: 0.14 } : undefined}
						onTakeNow={() => {
							setMid(false);
							setMine(true);
						}}
						onTakeAfter={() => {
							setMid(false);
							setWaiting(true);
						}}
						onMidCancel={() => setMid(false)}
						onKeep={take}
					>
						<div
							className="chrome"
							tabIndex={0}
							role="group"
							aria-label="Selaimen kuva"
							onClick={take}
							onKeyDown={(e) => {
								if (e.key.length === 1 || e.key === "Enter") take();
							}}
						>
							<div className="tabs">
								{five && available ? (
									visits.map(([name], i) => (
										<button
											key={name}
											aria-pressed={i === page}
											onClick={() => {
												take();
												setPage(i);
											}}
										>
											{name}
										</button>
									))
								) : (
									<span>{title}</span>
								)}
							</div>
							<div className="url">{address || "Hae tai kirjoita osoite"}</div>
							<article>
								{page === 5 ? (
									<>
										<b>PILVI</b>
										<h2>Kaislasaari</h2>
										<p>Lauantai · +19 °C</p>
										<p>Puolipilvistä, tuuli 4 m/s.</p>
									</>
								) : page === 6 ? (
									<>
										<b>SIVU / KIRJASTO</b>
										<h2>Lukulista</h2>
										<p>Saaren puut</p>
										<p>Majakan päiväkirja</p>
									</>
								) : page === 7 ? (
									<>
										<h2>Uusi välilehti</h2>
										<p>Kuulaksen sivu ei ole auki.</p>
									</>
								) : (
									<>
										<b>≈ KUULAS</b>
										<h2>{title}</h2>
										{asking || signed ? (
											<>
												{signed ? (
													<p>Varaus vahvistettu · 9.30</p>
												) : (
													<button
														className="login"
														onClick={() => {
															take();
															setSigned(true);
														}}
													>
														Kirjaudu kokeilutilillä
													</button>
												)}
												<p>
													{signed
														? "Paina Valmis, niin agentti voi jatkaa."
														: "Kokeilu ei kysy tunnuksia."}
												</p>
											</>
										) : (
											<>
												<p>{visits[page][4]}</p>
												{page === 4 && (
													<>
														<strong>9.30　12.00</strong>
														<p>Kaislasaari → Kaupparanta</p>
														<strong>14.15　17.45</strong>
													</>
												)}
											</>
										)}
									</>
								)}
							</article>
						</div>
					</BrowserFrame>
				</BrowserPanel>
			)}
		</main>
	);
}

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme();
function Review({ dir }: { dir: number }) {
	const [at, setAt] = useState(moment);
	const [n, setN] = useState(step);
	const current =
		at === "start" || at === "work" || at === "open" || at === "later"
			? n === -2
				? "start"
				: n === -1
					? "work"
					: n === 3
						? "later"
						: "open"
			: at;
	const [run, setRun] = useState(0);
	const [dark, setDark] = useState(
		document.documentElement.dataset.theme === "dark",
	);
	function change(next: Moment, value = 0) {
		moment = next;
		step = value;
		setAt(next);
		setN(value);
		setRun(run + 1);
		const url = new URL(location.href);
		url.searchParams.set("at", next);
		remember(url);
	}
	function advance() {
		if (n === 3 || at === "login") return change("start", -2);
		step = n + 1;
		setN(step);
		if (["start", "work", "open", "later"].includes(at)) {
			moment = step === -1 ? "work" : step === 3 ? "later" : "open";
			const url = new URL(location.href);
			url.searchParams.set("at", moment);
			remember(url);
		}
	}
	return (
		<>
			<header className="review">
				<p>
					{at === "login"
						? "Kokeile kirjautumista ja palauta ohjaus agentille."
						: at === "guest"
							? "Kutsuttu näkee vain käynnin yhteenvedon."
							: at === "off"
								? "Käynti näkyy, vaikka selainta ei enää saa käyttää."
								: n < 0
									? "Jatka keskustelua, kunnes vastaus on valmis."
									: at === "five"
										? "Vieritä ylös ja kokeile palata ensimmäiseen käyntiin."
										: at === "closed" ||
												at === "stopped" ||
												at === "moved" ||
												at === "other"
											? "Mitä selaimessa näkyy nyt?"
											: n === 3
												? "Etsi nyt lautan aikataulu selaimesta."
												: n === 0
													? "Paina Jatka keskustelua kolmesti ja etsi sitten lautan aikataulu."
													: `Jatka vielä ${n === 1 ? "kahdesti" : "kerran"}.`}
				</p>
				<div>
					<ControlButton
						size="row"
						id="next"
						variant="primary"
						onPress={advance}
					>
						{n === 3 || at === "login" ? "Aloita alusta" : "Jatka keskustelua"}
					</ControlButton>
					<select
						aria-label="Hetki"
						value={current}
						onChange={(e) => {
							const m = e.target.value as Moment;
							change(
								m,
								m === "start" ? -2 : m === "work" ? -1 : m === "later" ? 3 : 0,
							);
						}}
					>
						{Object.entries(moments).map(([v, label]) => (
							<option key={v} value={v}>
								{label}
							</option>
						))}
					</select>
					<ControlButton
						size="row"
						onPress={() => {
							document.documentElement.dataset.theme = dark ? "light" : "dark";
							setDark(!dark);
						}}
					>
						{dark ? "Päivä" : "Yö"}
					</ControlButton>
				</div>
			</header>
			<Journey key={run} dir={dir} at={at} n={n} />
		</>
	);
}
const root = createRoot(document.getElementById("root")!);
const stage = {
	set innerHTML(view: React.ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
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
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => <Review dir={i + 1} />),
	{ replaceState: (_: unknown, __: string, url: URL) => remember(url) },
);
