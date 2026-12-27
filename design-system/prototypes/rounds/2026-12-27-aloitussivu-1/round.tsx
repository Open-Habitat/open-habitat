import { speech } from "./offline";
import { Icon } from "../../../../web/src/components/Icon";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ExplainMode } from "../../../../web/src/components/ExplainMode";
import { type ReactNode, useLayoutEffect, useMemo, useState } from "react";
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
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { NewConversationTools } from "../../../../web/src/app/NewConversationTools";
import type { StartGoal } from "../../../../web/src/app/composerReads";
import {
	type ConversationDraft,
	useDraftValue,
} from "../../../../web/src/app/useConversationDraft";
import { ConversationFrame } from "../../../../web/src/components/ConversationFrame";
import { AgentHeader } from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { WorkspaceIntro } from "../../../../web/src/components/WorkspaceIntro";
import { Composer } from "../../../../web/src/components/composer/Composer";
import {
	QuickModelPicker,
	type QuickChoice,
	type QuickModelSource,
} from "../../../../web/src/components/QuickModelPicker";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import {
	splitAttachments,
	joinAttachments,
} from "../../../../web/src/components/AttachmentChips";
import { icons, pages, workspaces } from "./pages";
import { previewWidth } from "./phone";
import "./round.css";

export const title = "Aloitussivu uudessa keskustelussa";
export const check = {
	ready: '[data-testid="message-input"]',
	clicks: [
		[
			".goal:first-child",
			"#reveal",
			".goal:first-child",
			"#cancel",
			".ncp-go:nth-child(2)",
			"#next",
		],
		[
			".ah-start-goal:first-child",
			"#reveal",
			".ah-start-goal:first-child",
			"#append",
			"#next",
		],
		[
			"#reveal",
			".ah-start-goal:first-child",
			"#reveal",
			".ah-start-goal:first-child",
			"#cancel",
			"#next",
		],
		[".ncp-go:nth-child(2)", ".ncp-go:nth-child(3)", "#next"],
	],
};
const names = ["Tavoitteet", "Koko sivu", "Rivi", "Lähtökohta"];
const lines = [
	"Tavoite tuo viestin kenttään muokattavaksi.",
	"Esittely ja tavoitteet vierivät kentän yllä.",
	"Rivi muistaa työtiloittain, jätitkö sen auki.",
	"Nykyinen sivu ilman aloitussivua.",
];
const moments = [
	"Kolme tavoitetta",
	"Vaihto napista",
	"Vaihto #-merkillä",
	"Ei aloitussivua",
	"Kahdeksan tavoitetta",
	"Luonnos ja tavoite",
	"Ensikäynti",
	"Matala ikkuna",
	"900 px",
	"Puhelin ja näppäimistö",
];
const params = new URLSearchParams(location.search);
let moment = Math.min(
	moments.length,
	Math.max(1, Number(params.get("m")) || 1),
);
const field = () =>
	document.querySelector<HTMLTextAreaElement>('[data-testid="message-input"]');
const focus = () => field()?.focus({ preventScroll: true });
const noop = () => {};

// The sandbox has neither sessionStorage nor a host. Only this mounted field owns its text.
function localDraft(value: string) {
	const listeners = new Set<() => void>();
	return {
		get: () => value,
		change(next: string) {
			value = next;
			listeners.forEach((fn) => fn());
		},
		subscribe(fn: () => void) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	} as ConversationDraft;
}
const entries = ["claude-opus-5-5", "claude-sonnet-5"].map((model) => ({
	provider: "anthropic",
	model,
	thinking: "medium",
}));
const quick = {
	list: { entries, chosen: true },
	models: entries.map(({ provider, model }, i) => ({
		provider,
		id: model,
		name: i ? "Sonnet 5" : "Opus 5.5",
		reasoning: true,
	})),
	routes: [{ provider: "anthropic", name: "Anthropic" }],
	ready: () => true,
	entry: (_: string, model: string) => entries.find((e) => e.model === model),
	levelsOf: () => ["low", "medium", "high"],
	metered: () => false,
	chatOnly: () => false,
	unavailable: noop,
} as unknown as QuickModelSource;

function Scene({ v, m, reset }: { v: number; m: number; reset: () => void }) {
	const first = m === 7;
	const [ws, setWs] = useState(
		m === 2
			? "Retket"
			: m === 4
				? "Vihko"
				: m === 5
					? "Kesäteatteri"
					: "Kylälehti",
	);
	const [from, setFrom] = useState(m === 2 ? "Kylälehti" : "");
	const [draft] = useState(() =>
		localDraft(
			m === 6 ? "Aloitetaan torin haastatteluista." : m === 3 ? "#ret" : "",
		),
	);
	const text = useDraftValue(draft, (value) => value);
	const [list, setList] = useState<string[] | null>(null);
	const choices = useMemo(
		() => ({
			list,
			quick: list ?? workspaces.slice(0, 5).map((w) => w.id),
			default: list?.[0] ?? "Kylälehti",
			answered: [],
			offer: null,
			usage: {},
		}),
		[list],
	);
	const [open, setOpen] = useState<Record<string, boolean>>({});
	const [reading, setReading] = useState(false);
	const [pending, setPending] = useState<StartGoal | undefined>(
		m === 6 && v !== 4 ? pages.Kylälehti!.goals[0] : undefined,
	);
	const [panel, setPanel] = useState("");
	const [details, setDetails] = useState(false);
	const [model, setModel] = useState<QuickChoice>(entries[0]);
	const [sent, setSent] = useState("");
	const page = v === 4 ? undefined : pages[ws];
	const expanded = text ? reading : v !== 3 || !!open[ws];
	const sources = useMemo(
		() => ({
			workspaceName: ws,
			commands: async () => ({
				answered_by: "helper" as const,
				commands: [
					{
						name: "tiivistä",
						description: "Tiivistä teksti",
						source: "prompt" as const,
						scope: "project" as const,
					},
				],
			}),
			files: async () => ({
				files: [{ path: "muistiinpanot.md" }],
				matched: 1,
				truncated: false,
			}),
		}),
		[ws],
	);
	useLayoutEffect(() => {
		focus();
		if (m === 3) field()?.setSelectionRange(4, 4);
	}, [m, ws]);
	function change(value: string) {
		setPending(undefined);
		setReading(false);
		draft.change(value);
	}
	function choose(id: string, value: string) {
		if (id !== ws) setFrom(ws);
		setPanel("");
		setWs(id);
		change(value);
		focus();
	}
	function insert(goal: StartGoal) {
		const { text: current, attachments } = splitAttachments(draft.get());
		change(
			joinAttachments(
				current ? `${current}\n\n${goal.prompt}` : goal.prompt,
				attachments,
			),
		);
		focus();
		requestAnimationFrame(() => {
			const input = field();
			if (input)
				input.setSelectionRange(input.value.length, input.value.length);
		});
	}
	function pick(goal: StartGoal) {
		if (draft.get()) {
			setPending(goal);
			focus();
		} else insert(goal);
	}
	function toggle() {
		if (text) setReading(!reading);
		else setOpen({ ...open, [ws]: !expanded });
		focus();
	}
	const count = page?.goals.length;
	const start = page && (
		<div
			className="start"
			key={ws}
			onMouseDown={(e) => {
				if ((e.target as Element).closest("button")) e.preventDefault();
			}}
		>
			{pending ? (
				<div className="confirm" role="group" aria-label="Lisää luonnokseen">
					<strong>Lisätäänkö viestin loppuun?</strong>
					<p>{pending.prompt}</p>
					<ControlButton
						id="append"
						size="row"
						variant="secondary"
						onPress={() => insert(pending)}
					>
						Lisää loppuun
					</ControlButton>{" "}
					<ControlButton
						id="cancel"
						size="row"
						variant="quiet"
						onPress={() => {
							setPending(undefined);
							focus();
						}}
					>
						Peru
					</ControlButton>
				</div>
			) : (
				<>
					{(v === 3 || text) && (
						<button id="reveal" aria-expanded={expanded} onClick={toggle}>
							<span>
								{text || expanded ? "Aloitussivu" : page.body.split("\n")[0]}
							</span>
							<b>
								{expanded ? "Sulje" : `${count} tapaa aloittaa`}{" "}
								<svg
									width="12"
									height="8"
									viewBox="0 0 12 8"
									aria-hidden="true"
								>
									<path
										d={expanded ? "M1 7L6 2L11 7" : "M1 1L6 6L11 1"}
										fill="none"
										stroke="currentColor"
										strokeWidth="1.5"
									/>
								</svg>
							</b>
						</button>
					)}
					{expanded &&
						(v === 1 ? (
							<div className="goals">
								{page.goals.map((goal) => (
									<button
										className="goal"
										key={goal.title}
										onClick={() => pick(goal)}
									>
										{goal.title}
										<span aria-hidden="true">↘</span>
									</button>
								))}
							</div>
						) : (
							<WorkspaceIntro
								page={page}
								state="ready"
								onGoal={pick}
								onRetry={noop}
								onCreatePage={noop}
								previewHint={
									text
										? "Saat valita, lisäätkö tekstin viestisi loppuun."
										: "Voit muokata viestiä ennen lähetystä."
								}
							/>
						))}
				</>
			)}
		</div>
	);
	return (
		<ConversationFrame view="creation" className="sample">
			<ExplainMode />
			<AgentHeader
				title="Uusi keskustelu"
				activityLabel=""
				activityKind="neutral"
				controlLabel=""
				workspaceLabel={ws}
				workspaceHref="/"
				emptyConversation
				editorControl={
					<span className="ah-editor-controls">
						<ControlButton
							size="row"
							variant="quiet"
							aria-label="Muokkain"
							aria-pressed={panel === "Muokkain"}
							onPress={() => setPanel(panel === "Muokkain" ? "" : "Muokkain")}
						>
							<Icon name="editor" />
						</ControlButton>
					</span>
				}
				terminal={
					<TerminalToggle
						count={0}
						open={panel === "Pääte"}
						onPress={() => setPanel(panel === "Pääte" ? "" : "Pääte")}
					/>
				}
				detailsExpanded={details}
				onToggleDetails={() => setDetails(!details)}
				detailsFacts={[{ label: "Työtila", value: ws }]}
			/>
			{panel && (
				<div className="notice" role="status">
					{panel} ei ole käytössä tässä esikatselussa.{" "}
					<ControlButton
						variant="quiet"
						size="inline"
						onPress={() => {
							setPanel("");
							focus();
						}}
					>
						Sulje
					</ControlButton>
				</div>
			)}
			{sent ? (
				<div className="receipt">
					<strong>{ws} · Esikatselu</strong>
					<p>{sent}</p>
					<ControlButton onPress={reset}>Uusi keskustelu</ControlButton>
				</div>
			) : (
				<>
					<div
						className="ah-conversation-stream preview"
						key={`${ws}-${!!pending}-${expanded}`}
						data-short={v === 1 || !expanded || !!pending || undefined}
					>
						{start}
					</div>
					<div className="ncp-draft-tools">
						<NewConversationTools
							identity="demo"
							draft={draft}
							workspaceId={ws}
							workspaces={first ? workspaces.slice(0, 1) : workspaces}
							choices={choices}
							icons={icons}
							why="here"
							fromId={from}
							fromName={from}
							keyHint="Alt+N"
							loading={false}
							saving={false}
							resumed={false}
							onChoose={choose}
							onStartBlank={reset}
							saveList={async (ids) => {
								setList(ids);
								return true;
							}}
							answerOffer={async () => true}
						/>
					</div>
					<div className="ah-composer-stack">
						<div className="ah-composer-hold">
							<Composer
								value={text}
								onChange={change}
								activity="idle"
								selectedWorkingMode="steer"
								onModeChange={noop}
								onSendNow={(value) => setSent(value ?? text)}
								onSteer={noop}
								onFollowUp={noop}
								idlePlaceholder={
									first ? "Kirjoita agentille…" : `Kirjoita agentille, ${ws}`
								}
								csrf="demo"
								sources={sources}
								speech={{
									deps: speech,
									onOpenSettings: () => setPanel("Saneluasetus"),
								}}
								modelPicker={
									<QuickModelPicker
										quick={quick}
										value={model}
										onPick={setModel}
										onClose={focus}
									/>
								}
							/>
						</div>
					</div>
				</>
			)}
		</ConversationFrame>
	);
}

let selectMoment: (m: number) => void;
function Round({ v }: { v: number }) {
	const [m, setMoment] = useState(moment);
	const [run, setRun] = useState(0);
	const [theme, setTheme] = useState(document.documentElement.dataset.theme);
	selectMoment = (next) => {
		moment = next;
		previewWidth(next);
		setMoment(next);
		setRun((r) => r + 1);
		const url = new URL(location.href);
		url.searchParams.set("m", String(next));
		safeHistory.replaceState(null, "", url);
	};
	useLayoutEffect(() => {
		const size = () =>
			document.documentElement.style.setProperty(
				"--review-scale",
				String(Math.min(1, innerWidth / 900)),
			);
		size();
		window.addEventListener("resize", size);
		return () => window.removeEventListener("resize", size);
	}, []);
	return (
		<>
			<header className="review">
				<div>
					<button
						aria-label="Edellinen hetki"
						onClick={() => selectMoment(m === 1 ? moments.length : m - 1)}
					>
						‹
					</button>
					<select
						aria-label="Hetki"
						value={m}
						onChange={(e) => selectMoment(+e.target.value)}
					>
						{moments.map((name, i) => (
							<option key={name} value={i + 1}>
								{i + 1}. {name}
							</option>
						))}
					</select>
					<button
						id="next"
						aria-label="Seuraava hetki"
						onClick={() => selectMoment((m % moments.length) + 1)}
					>
						›
					</button>
					<button aria-label="Alusta" onClick={() => selectMoment(m)}>
						↻
					</button>
					<button
						onClick={() =>
							setTheme(
								(document.documentElement.dataset.theme =
									theme === "dark" ? "light" : "dark"),
							)
						}
					>
						{theme === "dark" ? "Vaalea" : "Tumma"}
					</button>
				</div>
				<p>{lines[v - 1]}</p>
			</header>
			<main data-m={m} data-v={v}>
				<MemoryRouter key={run}>
					<StatusBellProvider items={[]}>
						<Scene v={v} m={m} reset={() => selectMoment(1)} />
					</StatusBellProvider>
				</MemoryRouter>
				{m === 10 && (
					<div className="keyboard" aria-label="Näppäimistö">
						{["qwertyuiopå", "asdfghjklöä", "zxcvbnm⌫", "Välilyönti"].map(
							(row) => (
								<div key={row}>
									{(row === "Välilyönti" ? [row] : [...row]).map((key) => (
										<button
											key={key}
											onMouseDown={(e) => e.preventDefault()}
											onClick={() => {
												focus();
												document.execCommand(
													key === "⌫" ? "delete" : "insertText",
													false,
													key.length > 1 ? " " : key,
												);
											}}
										>
											{key}
										</button>
									))}
								</div>
							),
						)}
					</div>
				)}
			</main>
		</>
	);
}

setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
previewWidth(moment);
const box = document.getElementById("root")!;
box.addEventListener(
	"click",
	(event) => {
		if ((event.target as Element).closest(".ah-header-workspace")) {
			event.preventDefault();
			event.stopPropagation();
			box
				.querySelector<HTMLButtonElement>('[data-testid="header-details"]')
				?.click();
		}
	},
	true,
);
const root = createRoot(box);
const stage = {
	set innerHTML(view: ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
	},
};
const variants = names.map((_, i) => () => <Round v={i + 1} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.dataset.position = "top";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>' +
	names
		.map((name) => `<button class="proto-picker-item">${name}</button>`)
		.join("");
document.body.append(picker);
const safeHistory = {
	replaceState(...args: Parameters<History["replaceState"]>) {
		try {
			history.replaceState(...args);
		} catch {
			/* opaque frame */
		}
	},
};
new Function("stage", "variants", "history", pickerSource)(
	stage,
	variants,
	safeHistory,
);
Object.assign(window, {
	startRound: {
		names,
		moments,
		show(v: number, m = 1) {
			moment = m;
			previewWidth(m);
			picker.querySelectorAll("button")[v - 1].click();
			return new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			);
		},
	},
});
