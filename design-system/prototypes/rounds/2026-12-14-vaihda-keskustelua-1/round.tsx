import {
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/components/BackgroundStrip.css";
import {
	AgentHeader,
	AgentNavItem,
	AppShell,
	WorkspaceRail,
	WorkspaceNavRow,
} from "../../../../web/src/components/Navigation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import {
	AssistantMessage,
	ConversationTimeline,
	UserMessage,
	Composer,
} from "../../../../web/src/components/Conversation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { WorkerMark } from "../../../../web/src/components/WorkerMark";
import { Surface } from "../../../../web/src/components/Surface";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "./round.css";

export const title = "Jatka uudessa keskustelussa";
export const check = {
	ready: "#start",
	clicks: [
		["#peek", "#start", "#previous", "#next"],
		["#start", "#select-1", "#select-1", "#confirm", "#previous", "#next"],
		["#start", "#accept", "#previous", "#next"],
	],
};
const noop = () => {};
const workspace = "retkiopas";
const old = "Reittisivun suunnittelu";
const next = "Reittisivun viimeistely";
const jobs = ["Kartta", "Kuvat"];
const opening =
	"Viimeistele Kalliojärven reittisivu. Käytä sovittua järjestystä: kartta, reittiohje, kuvat. Tarkista sivu puhelimella ja näytä esikatselu. Älä julkaise.";
const sources = {
	workspaceName: workspace,
	commands: async () => ({ commands: [], answered_by: "running" as const }),
	files: async () => ({ files: [], matched: 0, truncated: false }),
};
const names = (ids: number[]) => ids.map((i) => jobs[i]).join(" ja ");
type Phase =
	| "offer"
	| "later"
	| "edit"
	| "starting"
	| "failed"
	| "question"
	| "receipt"
	| "done";
type Scene = "success" | "fail" | "ask";
function Action({
	id,
	children,
	run,
	primary = false,
	disabled = false,
}: {
	id: string;
	children: ReactNode;
	run: () => void;
	primary?: boolean;
	disabled?: boolean;
}) {
	return (
		<ControlButton
			key={id}
			id={id}
			size="row"
			variant={primary ? "primary" : "secondary"}
			isDisabled={disabled}
			onPress={run}
		>
			{children}
		</ControlButton>
	);
}
function message(id: string, text: string, user = false, time = "14.32") {
	const content = <span className="copy-text">{text}</span>;
	const copy = () => {
		const selection = window.getSelection();
		const node = document.getElementById(id);
		if (node && selection) {
			selection.selectAllChildren(node);
			if (document.execCommand("copy")) selection.removeAllRanges();
		}
	};
	return {
		id,
		kind: user ? "user" : "assistant",
		content: user ? (
			<UserMessage time={time} onCopy={copy} sourceText={text}>
				<span id={id}>{content}</span>
			</UserMessage>
		) : (
			<AssistantMessage time={time} streamState="complete" onCopy={copy}>
				<span id={id}>{content}</span>
			</AssistantMessage>
		),
	};
}
function Workers({
	ids,
	waiting,
	answer,
}: {
	ids: number[];
	waiting: boolean;
	answer: string;
}) {
	const [open, toggle] = useState(false);
	const mark = (i: number) => (
		<WorkerMark
			key={i}
			kind={waiting && i === 0 ? "waiting_parent" : "working"}
			waited
		/>
	);
	return ids.length ? (
		<section className="ah-bg-strip" aria-label="Taustatyö">
			<div
				className="ah-bg-wrap"
				onBlur={(e) => {
					if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
				}}
				onKeyDown={(e) => {
					if (e.key === "Escape") toggle(false);
				}}
			>
				{open && (
					<div className="ah-bg-pop">
						<div className="ah-bg-pop-body">
							{ids.map((i) => (
								<p key={i}>
									{mark(i)} <strong>{jobs[i]}</strong> ·{" "}
									{i
										? "Pienentää kuvia puhelinta varten"
										: waiting
											? "Odottaa vastausta"
											: answer
												? `Vastaus saatu: ${answer}`
												: "Piirtää reittiviivaa"}
								</p>
							))}
						</div>
					</div>
				)}
				<div className="ah-bg-badges">
					<ControlButton
						id="workers"
						size="inline"
						presentation="pill"
						className="ah-bg-badge"
						data-kind="spin"
						aria-label={`Työntekijät: ${names(ids)}`}
						title={names(ids)}
						aria-expanded={open}
						onPress={() => toggle(!open)}
					>
						<Icon name="branch" className="ah-bg-kind-ic" />
						<span className="ah-bg-marks">{ids.map(mark)}</span>
					</ControlButton>
				</div>
			</div>
		</section>
	) : null;
}
function Story({ v, scene }: { v: number; scene: Scene }) {
	const [phase, setPhase] = useState<Phase>("offer");
	const [prompt, edit] = useState(opening);
	const [peek, show] = useState(false);
	const [selected, select] = useState([0, 1]);
	const [failed, fail] = useState(false);
	const [asked, ask] = useState(false);
	const [answer, reply] = useState("");
	const [here, visit] = useState<0 | 1>(0);
	const [drafts, draft] = useState(["", ""]);
	const [sent, send] = useState<string[][]>([[], []]);
	const [filter, search] = useState("");
	const [collapsed, collapse] = useState(false);
	const stream = useRef<HTMLElement>(null);
	const done = phase === "done";
	const remaining = [0, 1].filter((i) => !selected.includes(i));
	const archived = done && !remaining.length;

	const waiting = asked && !answer;
	const owned = (index: number) =>
		index ? selected : done ? remaining : [0, 1];
	const titleOf = (index: number) => (index ? next : old);
	const status = (index: number) =>
		!index && archived
			? "Arkistoitu"
			: !index && waiting
				? "Odottaa vastausta"
				: owned(index).length
					? "Odottaa taustatyötä"
					: "Odottaa viestiä";
	function finish() {
		if (!remaining.length) draft((d) => ["", d[0]]);
		setPhase("done");
		visit(1);
	}
	function start() {
		show(false);
		setPhase("starting");
	}
	function proceed() {
		if (v === 2) setPhase("receipt");
		else finish();
	}
	useEffect(() => {
		if (phase !== "starting") return;
		const timer = setTimeout(
			() => {
				if (scene === "fail" && !failed) {
					fail(true);
					setPhase("failed");
				} else if (scene === "ask" && !answer) {
					ask(true);
					setPhase("question");
				} else proceed();
			},
			v === 2 ? 1550 : 1100,
		);
		return () => clearTimeout(timer);
	}, [phase]);
	const prev = useRef(phase);
	useLayoutEffect(() => {
		const el = stream.current;
		if (!el) return;
		const target = waiting
			? "north"
			: phase === "edit"
				? "prompt"
				: phase === "receipt"
					? "accept"
					: phase === "failed"
						? "retry"
						: phase === "later"
							? "return"
							: phase === "offer"
								? "start"
								: phase === "starting"
									? "progress"
									: here
										? "previous"
										: "next";
		if (prev.current !== phase || done || (!waiting && phase === "later"))
			document.getElementById(target)?.focus({ preventScroll: true });
		prev.current = phase;
		const scroll = () => {
			el.scrollTop = el.scrollHeight;
			const active = document.activeElement;
			if (active instanceof HTMLElement && el.contains(active))
				active.scrollIntoView({ block: "nearest" });
		};
		scroll();
		const frame = requestAnimationFrame(scroll);
		return () => cancelAnimationFrame(frame);
	}, [phase, here, peek, sent, answer]);
	const later = (
		<Action
			id="later"
			run={() => {
				show(false);
				setPhase("later");
			}}
		>
			{phase === "receipt" ? "Älä siirrä" : "Jatka tässä"}
		</Action>
	);
	const preview = (
		<Action id="peek" run={() => show(!peek)}>
			{peek ? "Piilota viesti" : "Näytä aloitusviesti"}
		</Action>
	);
	const text = peek ? (
		<Surface level="sunken" pad="row" className="copy-text">
			{prompt}
		</Surface>
	) : null;
	const scope = remaining.length
		? `${names(remaining)} ${remaining.length === 2 || remaining.includes(1) ? "jäävät" : "jää"} alkuperäiseen keskusteluun. Molemmat keskustelut pysyvät auki.`
		: "Tämä keskustelu siirtyy arkistoon vasta kun uusi on valmis.";
	const review = (
		<>
			<label htmlFor="prompt">
				<strong>Aloitusviesti · {next}</strong>
			</label>
			<textarea
				id="prompt"
				rows={4}
				value={prompt}
				onChange={(e) => edit(e.target.value)}
			/>
			<div className="choices">
				Siirrä mukana
				{jobs.map((job, i) => (
					<label key={job}>
						<input
							type="checkbox"
							id={`select-${i}`}
							checked={selected.includes(i)}
							onChange={() =>
								select(
									selected.includes(i)
										? selected.filter((n) => n !== i)
										: [...selected, i].sort(),
								)
							}
						/>
						{job}
					</label>
				))}
			</div>
			<div>{scope} Vanhat viestit eivät kopioidu.</div>
			{!prompt.trim() && <strong>Kirjoita aloitusviesti.</strong>}
			<div className="actions">
				<Action primary id="confirm" disabled={!prompt.trim()} run={start}>
					Aloita uusi keskustelu
				</Action>
				{later}
			</div>
		</>
	);
	function choose(value: string) {
		reply(value);
		if (phase === "question") proceed();
	}
	const question = (
		<>
			<strong>Kartta kysyy: kumpi lähtöpaikka merkitään?</strong>
			<div>
				{phase === "later"
					? "Kartan tekijä odottaa vastausta täällä."
					: "Vastaat täällä ennen siirtoa. Työ jatkuu samasta kohdasta."}
			</div>
			<div className="actions">
				<Action id="north" run={() => choose("Pohjoisportti")}>
					Pohjoisportti
				</Action>
				<Action id="south" run={() => choose("Eteläportti")}>
					Eteläportti
				</Action>
			</div>
		</>
	);
	function offer() {
		switch (phase) {
			case "later":
				return waiting ? (
					question
				) : (
					<div className="actions">
						<Action id="return" run={() => setPhase("offer")}>
							Näytä jatkoehdotus
						</Action>
					</div>
				);
			case "offer":
				return (
					<>
						<strong>Jatketaanko uudessa keskustelussa?</strong>
						<div>
							{v === 2
								? "Uusi agentti kertoo ensin, miten se jatkaisi. Päätät vasta sitten, siirrätkö työt."
								: v === 1
									? "Voit muokata aloitusviestiä ja valita, mitkä työt siirtyvät."
									: "Kartan ja kuvien tekijät jatkavat mukana."}{" "}
							{v !== 1 &&
								"Siirrän aloitusviestin. Aiemmat viestit jäävät arkistoon."}
						</div>
						{text}
						<div className="actions">
							<Action
								primary
								id="start"
								run={
									v === 1
										? () => {
												show(false);
												setPhase("edit");
											}
										: start
								}
							>
								{["Jatka uudessa", "Tarkista ja valitse", "Pyydä kuittaus"][v]}
							</Action>
							{v !== 1 && preview}
							{later}
						</div>
					</>
				);
			case "edit":
				return review;
			case "starting":
				return (
					<div id="progress" tabIndex={-1} role="status">
						{v === 2
							? "Uusi agentti lukee aloitusviestiä…"
							: "Avaan uutta keskustelua…"}{" "}
						Työt ovat vielä täällä.
					</div>
				);
			case "failed":
				return (
					<>
						<strong>Uusi keskustelu ei käynnistynyt.</strong>
						<div>Aloitusviesti on tallessa. Työt jatkuvat täällä.</div>
						{text}
						<div className="actions">
							<Action primary id="retry" run={start}>
								Yritä uudelleen
							</Action>
							{v === 1 ? (
								<Action id="revise" run={() => setPhase("edit")}>
									Muokkaa
								</Action>
							) : (
								preview
							)}
							{later}
						</div>
					</>
				);
			case "question":
				return question;
			case "receipt":
				return (
					<>
						<strong>{next} · Valmis ottamaan työt vastaan</strong>
						<div>
							Odotan kartan ja kuvien valmistumista. Tarkistan sen jälkeen
							puhelinnäkymän ja näytän sen sinulle julkaisematta sivua.
							{answer && ` Kartan lähtöpaikka: ${answer}.`} Aloitan vasta kun
							hyväksyt siirron.
						</div>
						<div className="choices">
							{jobs.map((job) => (
								<span key={job}>
									<WorkerMark kind="working" /> {job}
								</span>
							))}{" "}
							· vielä täällä
						</div>
						{text}
						<div className="actions">
							<Action primary id="accept" run={finish}>
								Hyväksy ja siirry
							</Action>
							{preview}
							{later}
						</div>
					</>
				);
			case "done":
				return (
					<>
						<div>
							{here
								? archived
									? `Aiemmat viestit: ${old} · Arkistoitu`
									: scope
								: `${selected.length ? names(selected) + (selected.length === 2 || selected.includes(1) ? " siirtyivät" : " siirtyi") + " uuteen keskusteluun. " : ""}${archived ? "Arkistoitu · Vain luku" : scope}`}
						</div>
						<div className="actions">
							<Action
								id={here ? "previous" : "next"}
								run={() => visit(here ? 0 : 1)}
							>
								{here
									? `Avaa ${archived ? "arkisto" : "edellinen"}`
									: `Avaa ${next}`}
							</Action>
						</div>
					</>
				);
		}
	}
	const items = here
		? [
				message("initial", prompt, true),
				message(
					"response",
					`${selected.length ? `Otin vastuulleni työt: ${names(selected)}. ${selected.includes(0) && answer ? `Kartan lähtöpaikaksi on sovittu ${answer}. ` : ""}Odotan tulokset täällä.` : "Aloitan ilman työntekijöitä."} ${prompt === opening ? "Tarkistan puhelimella ensin, näkyykö reitin alku kartalla ilman zoomausta. Näytän esikatselun enkä julkaise sivua." : "Jatkan muokkaamasi aloitusviestin mukaan."}`,
				),
			]
		: [
				message(
					"request",
					"Tee Kalliojärven reitille oma sivu. Laita kartta ja kuvat työn alle.",
					true,
					"14.06",
				),
				message(
					"started",
					"Kartan tekijä piirtää reitin. Kuvien tekijä tekee kuvista kevyemmät versiot puhelimelle.",
					false,
					"14.09",
				),
				message(
					"decision",
					"Kartta ensin, sitten reittiohje ja lopuksi kuvat. Haluan nähdä sivun ennen julkaisua.",
					true,
					"14.26",
				),
				message(
					"ready",
					"Sivun runko on valmis. Reittiohje on paikallaan, ja jätin kartalle ja kuville tilaa. Viimeistelyn voi aloittaa puhtaalta pöydältä.",
					false,
					"14.31",
				),
			];
	if (!here && answer)
		items.push(
			message("answered", `Välitin kartan tekijälle vastauksesi: ${answer}.`),
		);
	sent[here].forEach((value, i) =>
		items.push(
			message(`sent${i}`, value, true),
			message(`reply${i}`, "Jatketaan tässä keskustelussa."),
		),
	);
	items.push({
		id: "handoff",
		kind: "notice",
		content: (
			<Surface
				pad="row"
				className="offer"
				state={phase === "question" ? "attention" : undefined}
			>
				<div key={phase + here} className="inside">
					{offer()}
					{!done && drafts[0] && (
						<small>
							Luonnos{" "}
							{remaining.length
								? "jää tänne"
								: "siirtyy uuteen kirjoituskenttään"}
							. Sitä ei lähetetä.
						</small>
					)}
				</div>
			</Surface>
		),
	});
	const main = (
		<div
			className="ah-state story"
			data-phase={phase}
			data-view={here ? "new" : "old"}
		>
			<ConversationFrame>
				<AgentHeader
					title={titleOf(here)}
					workspaceLabel={workspace}
					workspaceHref="/workspaces/guide"
					activityLabel={status(here)}
					controlLabel=""
					detailsExpanded={false}
					onToggleDetails={noop}
				/>
				<ConversationStream streamRef={stream}>
					<ConversationTimeline
						state="ready"
						items={items}
						onJumpToLatest={noop}
					/>
				</ConversationStream>
				{(!archived || here === 1) && (
					<div className="ah-composer-stack">
						<div className="ah-composer-hold">
							<Composer
								key={here}
								sources={sources}
								value={drafts[here]}
								onChange={(value) =>
									draft((d) => d.map((s, i) => (i === here ? value : s)))
								}
								activity="idle"
								selectedWorkingMode="steer"
								onModeChange={noop}
								onSteer={noop}
								onFollowUp={noop}
								onInterrupt={noop}
								onSendNow={(value = drafts[here]) => {
									if (!value.trim()) return;
									send((s) =>
										s.map((list, i) => (here === i ? [...list, value] : list)),
									);
									draft((d) => d.map((s, i) => (i === here ? "" : s)));
									if (!done) setPhase("later");
								}}
								beforeField={
									<Workers
										ids={owned(here)}
										waiting={waiting}
										answer={answer}
									/>
								}
							/>
						</div>
					</div>
				)}
			</ConversationFrame>
		</div>
	);
	const rail = (
		<WorkspaceRail
			adaptive={{
				places: [
					{
						id: "home",
						testId: "home-link",
						label: "Etusivu",
						href: "/workspaces",
					},
				],
				search: {
					label: "Hae",
					keyHint: "/",
					onOpen: () =>
						document.querySelector<HTMLInputElement>(".ah-rail input")?.focus(),
				},
				filter: true,
			}}
			collapsed={collapsed}
			serverLabel="Habitat"
			connectionLabel="Yhdistetty"
			connectionTone="success"
			filterValue={filter}
			resultSummary="1 työtila"
			listState="ready"
			onToggle={() => collapse(!collapsed)}
			onFilter={search}
			onRefresh={() => search("")}
			now={
				<>
					{([1, 0] as const).map((i) => {
						if (
							(i && !done) ||
							!`${workspace} ${titleOf(i)}`
								.toLowerCase()
								.includes(filter.toLowerCase())
						)
							return null;
						const read = !i && archived;
						return (
							<section className="ah-now" key={i}>
								<h2 className="ah-rail-section-head">
									{read
										? "Arkisto"
										: i
											? "Jatko"
											: done
												? "Edellinen"
												: "Käynnissä"}
								</h2>
								<ul className="rail-list">
									<li
										onClickCapture={(e) => {
											e.preventDefault();
											visit(i);
										}}
									>
										<AgentNavItem
											agentId={String(i)}
											workspaceId="guide"
											workspaceName={workspace}
											href={`/?conversation=${i}`}
											title={titleOf(i)}
											activity={
												read
													? "closed"
													: owned(i).length
														? "waiting_background"
														: "waiting"
											}
											activityLabel={status(i)}
											controlLabel=""
											detail={`${workspace} · ${status(i)}`}
											selected={here === i}
											now={Date.now()}
											changedAt={Date.now() - 60000}
											spinoffWorking={!!owned(i).length}
											spinoffWaited={!!owned(i).length}
											question={!i && waiting}
										/>
									</li>
								</ul>
							</section>
						);
					})}
				</>
			}
		>
			<WorkspaceNavRow name={workspace} href="/" />
		</WorkspaceRail>
	);
	return (
		<StatusBellProvider items={[]}>
			<AppShell
				mobileTitle={titleOf(here)}
				navigationBadge={0}
				rail={rail}
				main={main}
			/>
		</StatusBellProvider>
	);
}

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
window.fetch = async () =>
	Response.json({
		schema_version: 1,
		name: "Habitat",
		administrator: false,
		version: "0.0.0-proto",
	});
let scenario: Scene = "success";
function App({ v }: { v: number }) {
	const [scene, setScene] = useState(scenario);
	const [reset, restart] = useState(0);
	const [theme, setTheme] = useState(document.documentElement.dataset.theme);
	return (
		<>
			<div className="lab">
				<label>
					Kokeile{" "}
					<select
						id="scene"
						value={scene}
						onChange={(e) => {
							scenario = e.target.value as Scene;
							setScene(scenario);
						}}
					>
						<option value="success">Onnistuu</option>
						<option value="fail">Ei käynnisty</option>
						<option value="ask">Kartta kysyy</option>
					</select>
				</label>
				<button id="reset" onClick={() => restart(reset + 1)}>
					Alusta
				</button>
				<button
					onClick={() =>
						setTheme(
							(document.documentElement.dataset.theme =
								theme === "dark" ? "light" : "dark"),
						)
					}
				>
					{theme === "dark" ? "Päivä" : "Yö"}
				</button>
			</div>
			<MemoryRouter key={`${scene}:${reset}`}>
				<Story v={v} scene={scene} />
			</MemoryRouter>
		</>
	);
}
const root = createRoot(document.getElementById("root")!);
const stage = {
	set innerHTML(view: ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
	},
};
const labels = ["Suoraan", "Tarkista", "Kuittaa"];
const variants = labels.map((_, v) => () => <App key={v} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>' +
	labels
		.map((label) => `<button class="proto-picker-item">${label}</button>`)
		.join("");
document.body.append(picker);
// An opaque sandbox can refuse URL replacement; switching must still work.
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
	replaceState(...args: Parameters<History["replaceState"]>) {
		try {
			history.replaceState(...args);
		} catch {}
	},
});
