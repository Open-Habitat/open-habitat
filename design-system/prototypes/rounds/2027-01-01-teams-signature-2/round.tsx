import "./offline";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createPortal, flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { PermissionQuestion } from "../../../../web/src/components/PermissionQuestion";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Shell } from "../2027-01-01-teams-line-1/shell";
import {
	names,
	labels,
	axes,
	cases,
	initial,
	proposal,
	ready,
	type Scene,
} from "./model";
import "./round.css";

export const title = "Agentin allekirjoitus Teamsissa · 2";
export const check = {
	ready: ".review",
	clicks: [
		[
			"#open",
			"#once",
			"#open",
			"#omit",
			"#restore",
			"summary",
			"summary",
			"[data-testid=permission-allow]",
			"#next",
		],
		[
			"#open",
			"#scopeOnce",
			"#save",
			"#settings",
			"#toggle",
			"#save",
			"[data-testid=permission-deny]",
			"#next",
		],
		[
			"#open",
			"#pick1",
			"#open",
			"#new",
			"#cancel",
			"[data-testid=permission-stop]",
			"#next",
		],
	],
};
const html = document.documentElement;
const theme = initialTheme(["light", "dark"]);
setPersonalLanguage("fi");
const params = new URLSearchParams(location.search);
let scene = initial(
	{ at: (params.get("at") || "first") as Scene["at"], old: params.has("old") },
	theme,
);
const root = createRoot(document.getElementById("root")!);
let revision = 0;
function draw(change: Partial<Scene>) {
	scene = { ...scene, ...change };
	html.dataset.theme = scene.theme;
	flushSync(() => root.render(<Round key={revision} s={scene} />));
}
function reset(input: Partial<Scene>) {
	revision++;
	scene = initial(input, scene.theme);
	draw({});
}
const focus = (id: string) => document.getElementById(id)?.focus();
function close(change: Partial<Scene> = {}) {
	draw({ panel: undefined, ...change });
	focus(
		scene.decision
			? "next"
			: scene.old
				? "settings"
				: scene.once === ""
					? "restore"
					: "open",
	);
	const preview = document.querySelector(".ah-permission-preview");
	if (preview && !scene.old) preview.scrollTop = preview.scrollHeight;
}
function open(panel: Scene["panel"], draft?: string) {
	draw({
		panel,
		draft:
			draft ?? (panel === "settings" ? scene.saved : scene.once || scene.saved),
		permanent:
			panel === "settings" ||
			(scene.v === 2 && scene.enabled && scene.once === undefined),
	});
}
function save(text: string, permanent: boolean, keep = false) {
	const choices = keep ? [...new Set([text, ...scene.choices])] : scene.choices;
	close(
		permanent
			? { saved: text, enabled: true, once: undefined, choices }
			: { once: text, choices },
	);
}
function Button({
	id,
	children,
	run,
	disabled = false,
	primary = false,
}: {
	id: string;
	children: ReactNode;
	run: () => void;
	disabled?: boolean;
	primary?: boolean;
}) {
	return (
		<ControlButton
			variant={primary ? "primary" : "quiet"}
			size="page"
			id={id}
			onPress={run}
			isDisabled={disabled}
		>
			{children}
		</ControlButton>
	);
}
function Field({ s }: { s: Scene }) {
	const ref = useRef<HTMLTextAreaElement>(null);
	useLayoutEffect(() => {
		const el = ref.current!;
		el.focus();
		el.setSelectionRange(el.value.length, el.value.length);
		el.scrollIntoView({ block: "nearest" });
	}, []);
	return (
		<textarea
			id="draft"
			aria-label={labels[s.v - 1]}
			dir="auto"
			ref={ref}
			rows={s.v === 1 && s.panel === "edit" ? 2 : 4}
			value={s.draft}
			onChange={(e) => draw({ draft: e.target.value })}
		/>
	);
}
function blank(text: string) {
	return !/[^\s\p{Default_Ignorable_Code_Point}]/u.test(text);
}
function Blank({ s }: { s: Scene }) {
	return blank(s.draft) ? (
		<span role="alert">
			Kirjoita allekirjoitus tai{" "}
			<button
				className="link"
				id="ready"
				onClick={() => {
					draw({ draft: ready });
					focus("draft");
				}}
			>
				palauta ehdotus
			</button>
			.
		</span>
	) : null;
}
function Omit({ s }: { s: Scene }) {
	return !s.required && proposal(s).signature ? (
		<Button id="omit" run={() => close({ once: "" })}>
			Jätä tästä pois
		</Button>
	) : null;
}
function Controls({ s }: { s: Scene }) {
	const { signature } = proposal(s);
	if (s.old)
		return (
			<div className="comparison">
				{!s.required && (
					<label>
						<input
							id="oldCheck"
							type="checkbox"
							checked={!!signature}
							onChange={() => draw({ once: signature ? "" : ready })}
						/>{" "}
						Lisää loppuun maininta agentin avusta
					</label>
				)}
				<div>{signature}</div>
				{!s.required && <small>Valinta koskee vain tätä viestiä.</small>}
			</div>
		);
	if (s.v === 1 && s.panel === "edit")
		return (
			<div className="inline">
				<Blank s={s} />
				<div className="actions">
					<Button
						id="once"
						primary
						disabled={blank(s.draft)}
						run={() => save(s.draft, false)}
					>
						Vain tähän
					</Button>
					<Button
						id="always"
						disabled={blank(s.draft)}
						run={() => save(s.draft, true)}
					>
						Myös jatkossa
					</Button>
					<Omit s={s} />
					<Button id="cancel" run={() => close()}>
						Peruuta
					</Button>
				</div>
			</div>
		);
	return (
		<div className="toolsig">
			{s.once !== undefined && (
				<>
					<span>
						{signature
							? "Vain tässä viestissä"
							: "Ei allekirjoitusta tässä viestissä"}
					</span>
					<button
						className="link"
						id="restore"
						onClick={() => close({ once: undefined })}
					>
						Kumoa
					</button>
				</>
			)}
			<button
				className="link"
				id="open"
				onClick={() => open(s.v === 3 ? "list" : "edit")}
			>
				{signature ? labels[s.v - 1] : "Lisää allekirjoitus"}{" "}
				<span aria-hidden="true">{s.v === 3 ? "⌄" : "›"}</span>
			</button>
		</div>
	);
}
// Keep the real preview, its measured scroll hint and the production decision row.
function Preview({ s }: { s: Scene }) {
	const ref = useRef<HTMLSpanElement>(null);
	const [slot] = useState(() => document.createElement("div"));
	useLayoutEffect(() => {
		ref.current!.closest("section")!.parentElement!.after(slot);
		return () => slot.remove();
	}, [slot]);
	const m = proposal(s);
	return (
		<>
			<span ref={ref}>{m.body}</span>
			{s.v === 1 && s.panel === "edit" ? (
				<>
					{"\n\n"}
					<Field s={s} />
				</>
			) : !s.old && m.signature ? (
				"\n\n" + m.signature
			) : null}
			{createPortal(<Controls s={s} />, slot)}
		</>
	);
}
function Panel({ s }: { s: Scene }) {
	const ref = useRef<HTMLDialogElement>(null);
	const settings = s.panel === "settings",
		list = s.panel === "list";
	const [on, setOn] = useState(s.enabled || s.required);
	useLayoutEffect(() => {
		const d = ref.current!;
		d.showModal();
		if (!settings && !list) focus("draft");
		return () => d.close();
	}, []);
	const end = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const el = end.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [s.draft]);
	const active = !settings || on;
	const { body } = proposal(s);
	return (
		<dialog
			ref={ref}
			aria-labelledby="heading"
			onCancel={(e) => {
				e.preventDefault();
				close();
			}}
		>
			<small>
				{settings
					? "Asetukset › Integraatiot › Microsoft 365 › Teams"
					: "Teams"}{" "}
				· anna@example.org
			</small>
			<h2 id="heading">{s.old ? "Oma rivi" : labels[s.v - 1]}</h2>
			{settings && !s.required && (
				<label className="switch">
					<input
						id="toggle"
						type="checkbox"
						checked={on}
						onChange={() => setOn(!on)}
					/>
					Lisää automaattisesti Teams-viesteihin
				</label>
			)}
			{!settings && s.v === 2 && (
				<div className="scope">
					{[false, true].map((p) => (
						<label key={String(p)}>
							<input
								id={p ? "scopeAlways" : "scopeOnce"}
								name="scope"
								type="radio"
								checked={p === s.permanent}
								onChange={() => draw({ permanent: p })}
							/>
							{p ? "Myös jatkossa" : "Vain tähän"}
						</label>
					))}
				</div>
			)}
			{s.old ? (
				<p>{proposal({ ...s, enabled: true, once: undefined }).signature}</p>
			) : list ? (
				<>
					{s.choices.map((text, i) => (
						<div className="choice" key={text}>
							<button id={"pick" + i} onClick={() => save(text, false)}>
								<small>
									{text === s.saved ? "Oletus · " : ""}Käytä tässä viestissä
								</small>
								<span dir="auto">{text}</span>
							</button>
							<button
								className="link"
								id={"edit" + i}
								onClick={() => open("edit", text)}
							>
								Muokkaa
							</button>
						</div>
					))}
					<Button id="new" run={() => open("edit", "")}>
						+ Uusi allekirjoitus
					</Button>
				</>
			) : (
				active && (
					<>
						{settings && s.v === 3 && (
							<select
								aria-label="Valitse oletus"
								value={s.choices.indexOf(s.draft)}
								onChange={(e) =>
									draw({ draft: s.choices[Number(e.target.value)] })
								}
							>
								<option disabled value={-1}>
									Oma teksti
								</option>
								{s.choices.map((x, i) => (
									<option key={x} value={i}>
										{x}
									</option>
								))}
							</select>
						)}
						<Field s={s} />
						<Blank s={s} />
						{s.v === 2 && !settings && (
							<>
								<small>Viestin loppu</small>
								<div className="tail" ref={end} tabIndex={0} dir="auto">
									{body}
									{s.draft ? "\n\n" + s.draft : ""}
								</div>
							</>
						)}
					</>
				)
			)}
			<div className="actions">
				{!list &&
					(s.v === 3 && !settings ? (
						<>
							<Button
								primary
								id="once"
								disabled={blank(s.draft)}
								run={() => save(s.draft, false)}
							>
								Vain tähän
							</Button>
							<Button
								id="keep"
								disabled={blank(s.draft)}
								run={() => save(s.draft, false, true)}
							>
								Lisää valikoimaan ja käytä nyt
							</Button>
							<Button
								id="always"
								disabled={blank(s.draft)}
								run={() => save(s.draft, true, true)}
							>
								Käytä nyt ja aseta oletukseksi
							</Button>
						</>
					) : (
						<Button
							primary
							id="save"
							disabled={active && blank(s.draft)}
							run={() =>
								active
									? save(s.draft, s.permanent, s.v === 3)
									: close({ enabled: false, once: undefined })
							}
						>
							{settings
								? "Tallenna"
								: s.permanent
									? "Käytä nyt ja jatkossa"
									: "Käytä tässä viestissä"}
						</Button>
					))}
				{!settings && <Omit s={s} />}
				<Button id="cancel" run={() => close()}>
					Peruuta
				</Button>
			</div>
		</dialog>
	);
}
function Round({ s }: { s: Scene }) {
	const [hint, say] = useState("");
	useLayoutEffect(() => {
		if (hint) {
			const t = setTimeout(() => say(""), 2200);
			return () => clearTimeout(t);
		}
	}, [hint]);
	const m = proposal(s),
		inline = s.panel === "edit" && s.v === 1;
	function finish(decision: Scene["decision"]) {
		draw({ decision, panel: undefined });
		focus("next");
	}
	const settings = () => open("settings");
	return (
		<>
			<header className="review">
				<div className="tools">
					<select
						id="case"
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) => {
							reset({ v: s.v, at: e.target.value as Scene["at"], old: s.old });
							focus("case");
						}}
					>
						{Object.entries(cases).map(([k, v]) => (
							<option key={k} value={k}>
								{v}
							</option>
						))}
					</select>
					<button id="settings" onClick={settings}>
						Tilin asetukset
					</button>
					<button
						id="old"
						aria-pressed={s.old}
						onClick={() => {
							draw({
								old: !s.old,
								panel: undefined,
								once: undefined,
								decision: undefined,
							});
							focus("old");
						}}
					>
						Oma rivi · 1
					</button>
					<button
						id="theme"
						onClick={() =>
							draw({ theme: s.theme === "dark" ? "light" : "dark" })
						}
					>
						Teema
					</button>
					<button
						id="next"
						onClick={() => {
							reset({
								...s,
								at: "chat",
								once: undefined,
								panel: undefined,
								decision: undefined,
							});
							focus(s.old ? "next" : "open");
						}}
					>
						Seuraava viesti
					</button>
				</div>
				<output>
					{hint ||
						(s.decision
							? s.decision === "allow"
								? "Lupa annettu. Kokeilu ei lähetä viestiä."
								: "Viestiä ei lähetetty."
							: s.old
								? "Vertailu: Oma rivi ensimmäiseltä kierrokselta."
								: axes[s.v - 1])}
				</output>
			</header>
			<div className="product">
				<Shell
					prompt={m.prompt}
					action={m.action}
					hint={say}
					settings={settings}
					admin={() => say("Tässä kokeillaan Teams-viestin hyväksymistä.")}
					decision={s.decision}
				>
					<PermissionQuestion
						requestId={m.content}
						available
						allowDisabled={inline}
						onAnswer={finish}
						onStop={() => finish("stop")}
						permission={{
							action: m.action,
							account: { provider: "Microsoft", address: "anna@example.org" },
							call: m.call,
							consequence: m.stake,
							preview: {
								text: (<Preview s={s} />) as unknown as string,
								warnings: [],
							},
						}}
					/>
				</Shell>
			</div>
			{s.panel && !inline && <Panel key={s.panel} s={s} />}
		</>
	);
}
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.dataset.position = "top";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
html.append(picker);
let requested: Scene | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (v) {
			reset(requested ?? { v, at: scene.at, old: v === scene.v && scene.old });
			requested = undefined;
		}
	},
};
document.addEventListener("keydown", (e) => {
	if (scene.panel === "edit" && scene.v === 1 && e.key === "Escape") {
		e.preventDefault();
		close();
	}
	if (
		scene.panel ||
		(e.target instanceof Element &&
			e.target.closest("[role=menu], [role=dialog]"))
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
const frame = () => new Promise((r) => requestAnimationFrame(r));
Object.assign(window, {
	teams: {
		cases,
		names,
		state: () => ({ ...scene, ...proposal(scene) }),
		async show({
			scroll,
			technical = false,
			...input
		}: Partial<Scene> & {
			scroll?: "start" | "end";
			technical?: boolean;
		} = {}) {
			requested = initial(input, theme);
			picker.querySelectorAll("button")[requested.v - 1].click();
			await frame();
			await document.fonts.ready;
			await frame();
			const details = document.querySelector<HTMLDetailsElement>(
				".ah-permission-tech",
			);
			if (details) details.open = technical;
			const el = document.querySelector(".ah-permission-preview");
			if (el && scroll) el.scrollTop = scroll === "end" ? el.scrollHeight : 0;
			await frame();
			return { ...scene };
		},
	},
});
