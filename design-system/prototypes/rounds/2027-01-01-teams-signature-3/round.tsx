import "../2027-01-01-teams-signature-2/offline";
import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createPortal, flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
	ControlButton,
	Segmented,
} from "../../../../web/src/components/ControlElements";
import { Surface } from "../../../../web/src/components/Surface";
import { Icon } from "../../../../web/src/components/Icon";
import {
	SettingsSearchField,
	SettingsSearchResults,
} from "../../../../web/src/components/SettingsSearch";
import {
	shownSettingsSections,
	searchSettings,
	fold,
	type SettingsHit,
} from "../../../../web/src/app/settingsIndex";
import { PermissionQuestion } from "../../../../web/src/components/PermissionQuestion";
import { Shell } from "../2027-01-01-teams-line-1/shell";
import {
	initial as fixture,
	proposal,
	ready,
} from "../2027-01-01-teams-signature-2/model";
import "./round.css";

export const title = "Agentin allekirjoitus Teamsissa · 3";
export const check = {
	ready: ".review",
	clicks: [
		[
			"#draft",
			"#next",
			"summary",
			"summary",
			"[data-testid=permission-allow]",
			"#settings",
		],
		[
			"[data-testid=segment-off]",
			"#next",
			"#settings",
			"[data-testid=segment-on]",
			"#next",
			"[data-testid=permission-deny]",
		],
		[
			"#toggle",
			"#next",
			"#settings",
			"#toggle",
			"#draft",
			"#next",
			"[data-testid=permission-stop]",
		],
	],
};
const names = ["Kenttä", "Kytkin", "Esimerkki"];
const cases = {
	first: "Valmis teksti",
	multi: "Monta riviä",
	off: "Pois käytöstä",
	required: "Aina mukana",
};
const label = "Agentin allekirjoitus";
const account = "anna@example.org";
const theme = initialTheme(["light", "dark"]);
setPersonalLanguage("fi");
const sections = shownSettingsSections("fi").filter((x) => !x.admin);
// Only Teams is interactive. The other pages provide the real search and
// navigation context without starting any Settings network clients.
const teamsPage = {
	id: "teams",
	label: "Teams",
	icon: "message",
	rows: [],
} as const;
const pages = sections.flatMap<(typeof sections)[number] | typeof teamsPage>(
	(x) => (x.id === "tiedot" ? [x, teamsPage] : [x]),
);
const blank = (text: string) =>
	!/[^\s\p{Default_Ignorable_Code_Point}]/u.test(text);
type Scene = {
	v: number;
	theme: "light" | "dark";
	at: keyof typeof cases;
	view: "settings" | "card" | "search";
	saved: string;
	enabled: boolean;
	required: boolean;
	decision?: "allow" | "deny" | "stop";
	query: string;
};
function initial(input: Partial<Scene>): Scene {
	const { v = 1, at = "first", required = at === "required" } = input;
	const enabled = required || (input.enabled ?? at !== "off");
	const text =
		input.saved ?? (at === "multi" ? fixture({ at }, theme).saved : ready);
	return {
		theme,
		view: "settings",
		query: "",
		decision: undefined,
		...input,
		v,
		at,
		required,
		enabled,
		saved: !enabled && v === 1 ? "" : blank(text) ? ready : text,
	};
}
const params = new URLSearchParams(location.search);
let scene = initial({
	at: (params.get("at") as Scene["at"]) || "first",
	view: (params.get("view") as Scene["view"]) || "settings",
});
const root = createRoot(document.getElementById("root")!);
let revision = 0;
function draw(change: Partial<Scene>) {
	scene = { ...scene, ...change };
	document.documentElement.dataset.theme = scene.theme;
	flushSync(() => root.render(<Round key={revision} s={scene} />));
}
function focus(selector: string) {
	const target = document.querySelector<HTMLElement>(selector);
	if (target?.tagName === "H2") target.tabIndex = -1;
	target?.focus();
}
function open(view: Scene["view"]) {
	draw({ view, decision: undefined, query: "" });
	focus(
		view === "card"
			? ".ah-permission-title"
			: view === "search"
				? ".s-search input"
				: ".s-main h2",
	);
}
function Signature({ s }: { s: Scene }) {
	const simple = s.v === 1 && !s.required;
	const example = s.v === 3;
	const [draft, setDraft] = useState(s.saved);
	const prior = useRef(s.saved);
	const toggle = () => draw({ enabled: !s.enabled });
	return (
		<Surface
			pad="none"
			divided
			className={"s-card signature" + (example ? " example" : "")}
		>
			<div className="s-row">
				<div className="s-lbl">
					<strong>{label}</strong>
					<span className="s-desc">{account}</span>
				</div>
				{!s.required && s.v === 2 && (
					<Segmented
						label={label}
						size="row"
						value={s.enabled ? "on" : "off"}
						options={[
							{ id: "on", label: "Käytössä" },
							{ id: "off", label: "Pois" },
						]}
						onChange={(id) => {
							if ((id === "on") !== s.enabled) toggle();
						}}
					/>
				)}
			</div>
			{(simple || s.enabled || example) && (
				<div className="s-row">
					<div className="s-editor">
						{example && (
							<>
								<span className="s-desc">Esimerkkiviesti</span>
								<div>Ripustus alkaa perjantaina klo 14. Nähdään salissa!</div>
							</>
						)}
						{(simple || s.enabled) && (
							<textarea
								id="draft"
								aria-label={label}
								dir="auto"
								rows={example ? 2 : 3}
								value={draft}
								placeholder={simple ? "Ei allekirjoitusta" : ready}
								onFocus={() => {
									prior.current = s.saved;
								}}
								onChange={(e) => {
									const value = e.target.value;
									setDraft(value);
									if (!blank(value) || simple)
										draw({
											saved: blank(value) ? "" : value,
											enabled: !blank(value),
										});
								}}
								onBlur={() => {
									if (blank(draft)) {
										const saved = simple ? "" : prior.current;
										setDraft(saved);
										draw({ saved });
									}
								}}
							/>
						)}
						{simple && (
							<span className="s-desc">Tyhjä kenttä = ei allekirjoitusta</span>
						)}
						{example && !s.required && (
							<ControlButton
								id="toggle"
								variant="quiet"
								size="row"
								onPress={toggle}
							>
								{s.enabled
									? "Poista allekirjoitus käytöstä"
									: "Ota allekirjoitus käyttöön"}
							</ControlButton>
						)}
					</div>
				</div>
			)}
		</Surface>
	);
}
function Settings({ s }: { s: Scene }) {
	const field = useRef<HTMLInputElement>(null);
	const [detail, setDetail] = useState(s.view !== "search");
	const [page, select] = useState("teams");
	const current = pages.find((x) => x.id === page)!;
	const words = fold(s.query.trim()).split(/\s+/);
	const matches =
		!!s.query.trim() &&
		words.every((word) =>
			fold(
				`${label} Teams Microsoft 365 allekirjoitus tekoäly signature ${ready} ${s.saved} ${account}`,
			).includes(word),
		);
	const hits: SettingsHit[] = searchSettings(s.query, {
		admin: false,
		scope: "personal",
	}).filter(
		(hit) => !(matches && hit.kind === "section" && hit.section === "tiedot"),
	);
	// Reuse the Microsoft section's result slot: the host has no Teams
	// route yet. Distinguish the synthetic hit by identity when picked.
	const signature: SettingsHit = {
		kind: "section",
		section: "tiedot",
		label,
		path: "Teams",
		icon: "message",
		score: 1,
		desc: s.saved || ready,
	};
	if (matches) hits.unshift(signature);
	const [index, setIndex] = useState(0);
	useLayoutEffect(() => {
		document
			.querySelector(".s-result[aria-selected=true]")
			?.scrollIntoView({ block: "nearest" });
	}, [index]);
	const selected = Math.min(index, Math.max(0, hits.length - 1));
	function choose(i: number) {
		pick(hits[i] === signature ? "teams" : hits[i].section);
	}
	function change(query: string) {
		setIndex(0);
		draw({ query });
	}
	function list() {
		flushSync(() => setDetail(false));
		focus(".s-search input");
	}
	function pick(id: string) {
		flushSync(() => {
			select(id);
			setDetail(true);
		});
		focus(".s-main h2");
	}
	useLayoutEffect(() => {
		const key = (e: KeyboardEvent) => {
			if (
				e.key === "/" &&
				!(
					e.target instanceof HTMLTextAreaElement ||
					e.target instanceof HTMLInputElement
				)
			) {
				e.preventDefault();
				list();
			}
			if (e.key === "Escape") {
				e.preventDefault();
				if (s.query) {
					change("");
					list();
				} else {
					if (e.target instanceof HTMLTextAreaElement) e.target.blur();
					open("card");
				}
			}
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	}, [s.query]);
	return (
		<div className="ah-settings-layer">
			<div className="ah-state">
				<section
					className={"ah-account-settings s-page" + (detail ? " detail" : "")}
				>
					<ControlButton
						className="s-close"
						size="row"
						variant="quiet"
						presentation="icon"
						aria-label="Sulje asetukset"
						onPress={() => open("card")}
					>
						<Icon name="cross" />
					</ControlButton>
					<nav className="s-nav" aria-label="Asetukset">
						<h1>Asetukset</h1>
						<SettingsSearchField
							inputRef={field}
							query={s.query}
							hits={hits}
							selected={selected}
							onQuery={change}
							onKeyDown={(e) => {
								if (!hits.length) return;
								if (e.key === "Enter") choose(selected);
								if (e.key === "ArrowDown" || e.key === "ArrowUp") {
									e.preventDefault();
									setIndex(
										(selected +
											(e.key === "ArrowDown" ? 1 : -1) +
											hits.length) %
											hits.length,
									);
								}
							}}
						/>
						{s.query.trim() ? (
							<SettingsSearchResults
								query={s.query}
								hits={hits}
								selected={selected}
								onPick={choose}
							/>
						) : (
							pages.map((x) => (
								<button
									key={x.id}
									className="s-nav-i"
									aria-current={page === x.id ? "page" : undefined}
									onClick={() => pick(x.id)}
								>
									<Icon name={x.icon} />
									{x.label}
								</button>
							))
						)}
					</nav>
					<div className="s-main" data-settings-page={page}>
						<ControlButton
							className="s-back"
							variant="quiet"
							size="row"
							presentation="back"
							onPress={list}
						>
							{s.query ? "Takaisin hakutuloksiin" : "Takaisin asetuksiin"}
						</ControlButton>
						<h2 tabIndex={-1}>{current.label}</h2>
						{page === "teams" ? (
							<Signature s={s} />
						) : (
							<Surface className="s-card" pad="none" divided>
								{"intro" in current && current.intro && (
									<p className="s-row">{current.intro}</p>
								)}
								{current.rows.map((row) => (
									<div key={row.id} className="s-row">
										<div className="s-lbl">
											<strong>{row.label}</strong>
											<span className="s-desc">{row.desc}</span>
										</div>
										{row.id === "microsoft" && (
											<ControlButton
												variant="quiet"
												size="row"
												onPress={() => pick("teams")}
											>
												Teams
											</ControlButton>
										)}
									</div>
								))}
							</Surface>
						)}
					</div>
				</section>
			</div>
		</div>
	);
}
function message(s: Scene) {
	return proposal(
		fixture(
			{ saved: s.saved, enabled: s.enabled, required: s.required },
			s.theme,
		),
	);
}
function Round({ s }: { s: Scene }) {
	const [main, setMain] = useState<HTMLElement | null>(null);
	const [hint, say] = useState("");
	const settings = s.view !== "card";
	useLayoutEffect(() => {
		setMain(document.querySelector(".ah-shell-body > main"));
	}, []);
	useLayoutEffect(() => {
		if (hint) {
			const t = setTimeout(() => say(""), 2200);
			return () => clearTimeout(t);
		}
	}, [hint]);
	const m = message(s);
	function finish(decision: Scene["decision"]) {
		draw({ decision });
		focus("#next");
	}
	return (
		<>
			<header className="review">
				<div className="tools">
					<select
						id="case"
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) => {
							revision++;
							draw(
								initial({
									v: s.v,
									theme: s.theme,
									at: e.target.value as Scene["at"],
									view: s.view,
								}),
							);
							focus("#case");
						}}
					>
						{Object.entries(cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<button
						id="theme"
						onClick={() =>
							draw({ theme: s.theme === "dark" ? "light" : "dark" })
						}
					>
						Teema
					</button>
					{!settings && (
						<button id="settings" onClick={() => open("settings")}>
							Asetukset
						</button>
					)}
					{(settings || s.decision) && (
						<button id="next" onClick={() => open("card")}>
							Seuraava viesti
						</button>
					)}
				</div>
				<output>
					{hint ||
						(s.decision === "allow"
							? "Lupa annettu. Kokeilu ei lähetä viestiä."
							: "")}
				</output>
			</header>
			<div className="product">
				<Shell
					prompt={m.prompt}
					action={m.action}
					hint={say}
					settings={() => open("search")}
					admin={() => say("Tässä kokeillaan Teams-asetuksia.")}
					decision={s.decision}
				>
					{!settings && (
						<PermissionQuestion
							requestId={m.content}
							available
							onAnswer={finish}
							onStop={() => finish("stop")}
							permission={{
								action: m.action,
								account: { provider: "Microsoft", address: account },
								call: m.call,
								consequence: m.stake,
								preview: { text: m.content, warnings: [] },
							}}
						/>
					)}
				</Shell>
				{main &&
					settings &&
					createPortal(<Settings key={s.view} s={s} />, main)}
			</div>
		</>
	);
}
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.dataset.position = "top";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
document.documentElement.append(picker);
let requested: Scene | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (v) {
			revision++;
			draw(
				requested ??
					initial({ v, theme: scene.theme, at: scene.at, view: scene.view }),
			);
			requested = undefined;
		}
	},
};
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
const frame = () => new Promise((r) => requestAnimationFrame(r));
Object.assign(window, {
	teams: {
		names,
		cases,
		state: () => ({ ...scene, ...message(scene) }),
		async show(
			input: Partial<Scene> & { focus?: boolean; technical?: boolean } = {},
		) {
			const { focus: editing, technical, ...options } = input;
			requested = initial(options);
			picker.querySelectorAll("button")[requested.v - 1].click();
			await frame();
			await document.fonts.ready;
			await frame();
			if (editing)
				focus(scene.view === "search" ? ".s-search input" : "#draft");
			const details = document.querySelector<HTMLDetailsElement>(
				".ah-permission-tech",
			);
			if (details) details.open = !!technical;
			await frame();
			return { ...scene };
		},
	},
});
