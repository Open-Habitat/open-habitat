import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { workspaceModelText } from "../../../../web/src/text/workspaceModel";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { playSound } from "../../../../web/src/app/attentionSound";
import type { SoundId } from "../../../../web/src/app/soundSynth";
import { WorkspaceStrip } from "../../../../web/src/components/WorkspaceStrip";
import {
	WorkspaceActions,
	WorkspacePathCopy,
} from "../../../../web/src/components/WorkspaceActions";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { modelDisplayName } from "../../../../web/src/components/modelPresentation";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/WorkspacePage.css";
import "../../../../web/src/app/WorkspaceHeader.css";
import "./round.css";

export const title = "Työtilan yläpalkki";
export const check = {
	ready: ".ws-strip",
	clicks: [
		[
			"[data-testid=strip-sound]",
			"[data-testid=strip-sound-pick-lasit]",
			"[data-testid=strip-sound-done]",
		],
		[
			"[data-testid=strip-model]",
			'[data-choice="1"]',
			"[data-testid=conversation-start]",
		],
		[
			"#settings",
			"[data-testid=workspace-archive]",
			"[data-testid=workspace-restore]",
			"#settings",
		],
		[
			"[data-testid=strip-name]",
			"[data-testid=strip-name-cancel]",
			"[data-testid=new-worktree]",
		],
	],
};
const names = ["Laatat", "Nimi ensin", "Asetukset", "Lähtökohta"];
const lines = [
	"Laatassa lukee vain valittu arvo. Pitkä nimi jatkuu seuraavalle riville.",
	"Vie osoitin merkin päälle tai siirry siihen sarkaimella, niin näet sen nimen.",
	"Ääni, malli, piilotus ja poisto löytyvät rattaan takaa.",
	"Nykyinen palkki katkaisee pitkät tekstit.",
];
const moments = {
	normal: "Tavallinen työtila",
	long: "Pitkä nimi ja polku",
	own: "Pitkät nimet · työtilan malli",
	default: "Pitkät nimet · oletusmalli",
	plain: "Ilman Gitiä",
	sound: "Vaihda ääni",
	model: "Vaihda malli",
	missing: "Moninpeli puuttuu",
	paused: "Moninpeli tauolla",
	allowed: "Moninpeli käytössä",
	wide: "900 px",
	phone: "Puhelin",
};
const models = [
	"anthropic/claude-opus-5-6",
	"openai-codex/gpt-6.1-terra",
	"openai-codex/gpt-6.3-astra-healthcare",
];
const query = new URLSearchParams(location.search);
let at = query.get("at") || "normal";
if (!Object.hasOwn(moments, at)) at = "normal";
setPersonalLanguage("fi");
function theme(value: string) {
	document.documentElement.dataset.theme = value;
	document.documentElement.style.colorScheme = value;
}
theme(initialTheme(["light", "dark"]));
// Keep the real action buttons, but confine their effects to this document.
Object.defineProperty(navigator, "clipboard", {
	value: {
		writeText: async (text: string) => {
			document.dispatchEvent(new CustomEvent("copied", { detail: text }));
		},
	},
});
window.open = () => {
	document.dispatchEvent(new Event("github"));
	return null;
};

// The sandbox blocks even the default action before the form's submit handler.
// Route the implicit Enter click and the checkmark through that handler locally.
document.addEventListener(
	"click",
	(event) => {
		const save = (event.target as Element).closest<HTMLButtonElement>(
			"[data-testid=strip-name-save]",
		);
		if (save?.form) {
			event.preventDefault();
			save.form.dispatchEvent(
				new Event("submit", { bubbles: true, cancelable: true }),
			);
		}
	},
	true,
);

function Header({ v, scene }: { v: number; scene: string }) {
	const mt = useText(workspaceModelText),
		mp = useText(multiplayerText);
	const big = scene === "long",
		stress = scene === "own" || scene === "default",
		git = scene !== "plain";
	const [name, rename] = useState(
		big
			? "Saariston lintutornien kevätmuuton havaintopäiväkirja"
			: "Lintukartta",
	);
	const folder = big
		? "retket/saariston-lintutornit/kevatmuutto/havaintopaivakirja-ja-vertailukartat"
		: "lintukartta";
	const path = `~/src/${folder}`;
	const [emoji, setEmoji] = useState("🦉");
	const [sound, setSound] = useState<SoundId | null>(
		stress ? "tunnus-puu" : null,
	);
	const [choice, choose] = useState<number | null>(scene === "own" ? 2 : null);
	const fallback = stress ? 2 : 0;
	const model = models[choice ?? fallback],
		label = modelDisplayName(model);
	const [hidden, hide] = useState(false),
		[settings, expand] = useState(["sound", "model"].includes(scene));
	const [note, say] = useState(""),
		[removing, confirm] = useState(false),
		[removed, remove] = useState(false);
	const page = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const copied = (e: CustomEvent) =>
			say(`Polku kopioitu kokeilun leikepöydälle: ${e.detail}`);
		const github = () => say("GitHubissa avautuisi lintukartan lähdekoodi.");
		document.addEventListener("copied", copied);
		document.addEventListener("github", github);
		const frame = requestAnimationFrame(() => {
			if (scene === "sound" || scene === "model")
				page.current
					?.querySelector<HTMLButtonElement>(`[data-testid=strip-${scene}]`)
					?.click();
		});
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("copied", copied);
			document.removeEventListener("github", github);
		};
	}, [scene]);
	const status = choice === null ? "Oma oletus" : "Työtilan malli";
	const modelTile = (
		<DialogTrigger>
			<Button
				className="ws-item ws-square ws-model-square"
				data-testid="strip-model"
				data-own={choice === null ? undefined : ""}
				aria-label={`Malli: ${label}. ${status}`}
			>
				<span className="ws-label">Malli</span>
				<span className="ws-box">
					<ModelGlyph model={model} thinking="high" size={v === 2 ? 30 : 48} />
				</span>
				<span className="ws-value">
					<span className="ws-value-name">{label}</span>
					{choice === null && (
						<span className="ws-value-suffix">{mt.personal}</span>
					)}
				</span>
			</Button>
			<Popover placement="bottom end" className="ah-popover demo-panel">
				<Dialog aria-label="Uuden keskustelun malli">
					{({ close }) => (
						<>
							<strong>Uuden keskustelun malli</strong>
							<p>
								{status}: {label}
							</p>
							{[null, 0, 1, 2].map((i) => (
								<button
									key={i ?? "default"}
									data-choice={i ?? "default"}
									aria-pressed={i === choice}
									onClick={() => {
										choose(i);
										close();
									}}
								>
									<ModelGlyph
										model={models[i ?? fallback]}
										thinking={i === choice ? "high" : "off"}
										size={24}
									/>
									<span>
										{i === null ? "Käytä omaa oletusta: " : ""}
										{modelDisplayName(models[i ?? fallback])}
									</span>
									{i === choice && <Icon name="check" />}
								</button>
							))}
						</>
					)}
				</Dialog>
			</Popover>
		</DialogTrigger>
	);
	const icon = (
		<DialogTrigger>
			<ControlButton
				size="row"
				className="ah-wsip-head"
				aria-label={`Kuvake: ${emoji}`}
				variant="quiet"
			>
				<WorkspaceIcon
					size="l"
					icon={{
						name,
						show: { kind: "emoji", value: emoji },
						glyph: { letters: "LK", hue: 150 },
						source: "emoji",
					}}
				/>
			</ControlButton>
			<Popover className="ah-popover demo-panel">
				<Dialog aria-label="Kuvake">
					{({ close }) => (
						<>
							<strong>Työtilan kuvake</strong>
							<div className="emojis">
								{["🦉", "🐦", "🦆", "🦅", "🪶"].map((e) => (
									<button
										key={e}
										aria-pressed={emoji === e}
										onClick={() => {
											setEmoji(e);
											close();
										}}
									>
										{e}
									</button>
								))}
							</div>
						</>
					)}
				</Dialog>
			</Popover>
		</DialogTrigger>
	);
	const notice =
		scene === "missing"
			? mp.startWithoutKey
			: scene === "paused"
				? mp.startRule
				: "";
	const actions = (
		<WorkspaceActions
			page
			workspace={
				{
					workspace_id: "map",
					name,
					visibility: hidden ? "hidden" : "visible",
					kind: git ? "git_main_worktree" : "directory",
					git_summary: git ? { github_repo: "example/lintukartta" } : undefined,
				} as never
			}
			settingsAvailable
			onNew={() => say(`Uusi keskustelu · ${label}`)}
			onNewWorktree={() => say("Uusi worktree haarasta main")}
			startModel={{ model, thinking: "high" }}
			onHide={() => {
				hide(!hidden);
				say(
					hidden
						? "Työtila näkyy taas sivupalkissa."
						: "Työtila on piilotettu sivupalkista.",
				);
			}}
			onDelete={() => {
				say("");
				confirm(true);
			}}
			multiplayer={
				hidden ? undefined : scene === "allowed" ? (
					<ControlButton
						variant="secondary"
						size="row"
						className="ah-c2a-multiplayer"
						onPress={() => say("Uusi moninpeli · Kutsu osallistujat")}
					>
						<Icon name="users" />
						<span>{mp.start}</span>
					</ControlButton>
				) : notice && v === 4 ? (
					<p className="ah-c2a-problem">{notice}</p>
				) : undefined
			}
		/>
	);
	if (removed)
		return (
			<div className="feedback">
				Työtila siirrettiin roskakoriin.{" "}
				<button onClick={() => remove(false)}>Palauta</button>
			</div>
		);
	return (
		<div
			ref={page}
			className={`ah-workspace-page v${v} ${v !== 4 ? "clean" : ""} ${v === 2 || v === 3 ? "compact" : ""}`}
			data-settings={settings}
			data-length={name.length > 20 || path.length > 38 ? "long" : "short"}
		>
			<WorkspaceStrip
				workspaceId="map"
				name={name}
				folder={path}
				icon={icon}
				iconFrom="emoji"
				onRename={(value) => rename(value || "Lintukartta")}
				headingPath={
					<div className="ws-heading-path">
						<code title={path}>{path}</code>
						<WorkspacePathCopy path={`/home/demo/src/${folder}`} inline />
					</div>
				}
				sound={sound ?? "kalimba"}
				defaultSound="kalimba"
				ownSound={sound ?? undefined}
				enabled
				length="short"
				onChooseSound={setSound}
				onPreview={(id, where) => playSound(id, "short", where)}
				modelTile={modelTile}
				actions={
					<>
						{actions}
						{v === 3 && (
							<ControlButton
								variant="secondary"
								size="row"
								presentation="icon"
								aria-label="Työtilan asetukset"
								title="Työtilan asetukset"
								id="settings"
								aria-expanded={settings}
								onPress={(e) => {
									expand(!settings);
									if (!settings && e.pointerType === "keyboard")
										requestAnimationFrame(() =>
											page.current
												?.querySelector<HTMLButtonElement>(
													"[data-testid=strip-sound]",
												)
												?.focus(),
										);
								}}
							>
								<Icon name="gear" />
							</ControlButton>
						)}
					</>
				}
			/>
			{v !== 4 && !hidden && scene === "paused" && (
				<div className="feedback">{notice}</div>
			)}
			{removing ? (
				<div className="feedback" role="group" aria-label="Vahvista poisto">
					<strong>Siirretäänkö {name} roskakoriin?</strong>
					<div>
						<ControlButton
							variant="secondary"
							size="row"
							onPress={() => confirm(false)}
						>
							Peruuta
						</ControlButton>{" "}
						<ControlButton
							variant="secondary"
							size="row"
							className="ah-c2a-delete"
							onPress={() => {
								confirm(false);
								remove(true);
							}}
						>
							Siirrä roskakoriin
						</ControlButton>
					</div>
				</div>
			) : (
				note && (
					<div className="feedback" role="status">
						{note}
					</div>
				)
			)}
			<section className="summary">
				<strong>Kevätmuutto</strong>
				<p>
					Lintutornien havainnot kartalla. Päivitä lajilista ennen viikonlopun
					retkeä.
				</p>
			</section>
			<section className="threads">
				<h2>
					Keskustelut <span>2</span>
				</h2>
				{[
					"Lisää kartalle uudet havaintopaikat",
					"Tarkista toukokuun lajilista",
				].map((s, i) => (
					<button key={s} onClick={() => say(`Keskustelu: ${s}`)}>
						{s}
						<small>{i ? "Eilen" : "10.24"}</small>
					</button>
				))}
			</section>
		</div>
	);
}

function App({ v }: { v: number }) {
	const [scene, set] = useState(at);
	const [mode, change] = useState(document.documentElement.dataset.theme);
	return (
		<>
			<header className="review">
				<div>
					<strong>{title}</strong>
					<select
						aria-label="Tilanne"
						id="scene"
						value={scene}
						onChange={(e) => {
							at = e.target.value;
							set(at);
							const url = new URL(location.href);
							url.searchParams.set("at", at);
							history.replaceState(null, "", url);
						}}
					>
						{Object.entries(moments).map(([id, label]) => (
							<option key={id} value={id}>
								{label}
							</option>
						))}
					</select>
					<select
						aria-label="Teema"
						value={mode}
						onChange={(e) => {
							theme(e.target.value);
							change(e.target.value);
						}}
					>
						<option value="light">Vaalea</option>
						<option value="dark">Tumma</option>
					</select>
				</div>
				<p>{lines[v - 1]}</p>
				{scene === "wide" && (
					<small>
						900 pikselin näkymä. Kapeassa ikkunassa voit vierittää sivulle.
					</small>
				)}
			</header>
			<div className="viewport">
				<main data-scene={scene}>
					<Header key={scene} v={v} scene={scene} />
				</main>
			</div>
		</>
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
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>';
names.forEach((name) => {
	const b = document.createElement("button");
	b.className = "proto-picker-item";
	b.textContent = name.replaceAll(" ", " ");
	picker.append(b);
});
document.body.append(picker);
// Keep the picker clear of the sound sheet's Done button on small screens.
new MutationObserver(() => {
	picker.dataset.position = document.querySelector(".ws-popover")
		? "top"
		: "bottom";
}).observe(document.body, { subtree: true, childList: true });
new Function("stage", "variants", pickerSource)(
	stage,
	names.map((_, i) => () => <App v={i + 1} />),
);
Object.assign(window, {
	showHeader(v: number, scene = "normal") {
		if (
			!Object.hasOwn(moments, scene) ||
			!Number.isInteger(v) ||
			v < 1 ||
			v > names.length
		)
			throw Error("Tuntematon suunta tai tilanne");
		at = scene;
		const url = new URL(location.href);
		url.searchParams.set("at", at);
		history.replaceState(null, "", url);
		(picker.children[v] as HTMLButtonElement).click();
	},
});
