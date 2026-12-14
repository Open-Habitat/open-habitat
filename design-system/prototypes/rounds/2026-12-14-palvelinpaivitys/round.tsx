import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import {
	AppShell,
	WorkspaceRail,
	AgentNavItem,
	AgentHeader,
} from "../../../../web/src/components/Navigation";
import { AccountIdentity } from "../../../../web/src/components/Account";
import { Menu } from "../../../../web/src/components/Overlays";
import {
	StatusBellProvider,
	type StatusItem,
} from "../../../../web/src/components/StatusBell";
import {
	ServerSection,
	SectionRow,
	SectionCard,
	SectionSubhead,
} from "../../../../web/src/components/ServerSection";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import {
	ConversationTimeline,
	Composer,
	AssistantMessage,
	UserMessage,
} from "../../../../web/src/components/Conversation";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "./round.css";
export const title = "Palvelimen uusi julkaisu";
export const check = {
	ready: "#scene",
	clicks: [
		[
			"[data-testid=status-bell]",
			"[data-testid=release]",
			"#later",
			"#tomorrow",
		],
		[".version:visible", "#hide", "#undo"],
		["#note", "#prepare", "#ask", "#back", "#close"],
	],
};
const profile = {
	name: "Aino Esimerkki",
	email: "aino@example.invalid",
	avatar_url: "",
};
const noop = () => {};
const sources = {
	workspaceName: "puutarha",
	commands: async () => ({ commands: [], answered_by: "running" as const }),
	files: async () => ({ files: [], matched: 0, truncated: false }),
};
const situations = {
	direct: "Suora reitti",
	gap: "Reitti epäselvä",
	unknown: "Tieto puuttuu",
	member: "Tavallinen käyttäjä",
	done: "Päivitetty",
};
type Scene = keyof typeof situations;
let scene: Scene = "direct";
let draft = "Lisää vielä maininta omista työkäsineistä.";
const sent: string[] = [];
const intro = "Palvelimelle on julkaistu Open Habitat 0.8.4";
const benefit = "Luonnos säilyy, vaikka yhteys katkeaa kesken kirjoittamisen.";
function bubble(text: string, i: number, user: boolean) {
	const id = `line-${i}`;
	const copy = () => {
		const selection = getSelection();
		selection?.selectAllChildren(document.getElementById(id)!);
		if (document.execCommand("copy")) selection?.removeAllRanges();
	};
	const content = <span id={id}>{text}</span>;
	return {
		id,
		kind: user ? ("user" as const) : ("assistant" as const),
		content: user ? (
			<UserMessage
				time={i < 0 ? "10.17" : i ? "10.24" : "10.21"}
				onCopy={copy}
				sourceText={text}
			>
				{content}
			</UserMessage>
		) : (
			<AssistantMessage
				time={i < 0 ? "10.18" : "10.22"}
				streamState="complete"
				onCopy={copy}
			>
				{content}
			</AssistantMessage>
		),
	};
}
function Action({
	id,
	run,
	children,
	primary = false,
}: {
	id: string;
	run: () => void;
	children: ReactNode;
	primary?: boolean;
}) {
	return (
		<ControlButton
			id={id}
			size="row"
			variant={primary ? "primary" : "secondary"}
			onPress={run}
		>
			{children}
		</ControlButton>
	);
}
function App({ v }: { v: number }) {
	const [state, change] = useState(scene),
		[theme, paint] = useState(document.documentElement.dataset.theme);
	const [text, edit] = useState(draft),
		[details, toggle] = useState(false),
		[collapsed, collapse] = useState(false),
		[filter, search] = useState("");
	const [quiet, mute] = useState<"later" | "hide" | null>(null);
	const [panel, show] = useState<"release" | "settings" | "help" | null>(null);
	const [question, ask] = useState("");
	const [receipt, confirm] = useState(false);
	useEffect(() => {
		if (!quiet) {
			confirm(false);
			return;
		}
		confirm(true);
		const timer = setTimeout(() => confirm(false), 6500);
		return () => clearTimeout(timer);
	}, [quiet]);
	const stream = useRef<HTMLDivElement>(null),
		modal = useRef<HTMLDialogElement>(null);
	const admin = state !== "member",
		gap = state === "gap",
		unknown = state === "unknown",
		done = state === "done";
	const current = done ? "0.8.4" : gap ? "0.8.1" : "0.8.3";
	const news = admin && !done && !unknown,
		visible = news && !quiet;
	const title = "Talkookutsu";
	useLayoutEffect(() => {
		const pane = stream.current!;
		pane.scrollTop = pane.scrollHeight;
		const frame = requestAnimationFrame(() => {
			pane.scrollTop = pane.scrollHeight;
		});
		return () => cancelAnimationFrame(frame);
	}, []);
	const changeDraft = (s: string) => {
		draft = s;
		edit(s);
	};
	const close = () => {
		modal.current?.close();
		show(null);
		requestAnimationFrame(() => {
			if (document.activeElement === document.body)
				document
					.querySelector<HTMLElement>("#main")
					?.focus({ preventScroll: true });
		});
	};
	const open = () => {
		document.querySelector<HTMLButtonElement>(".ah-mobile-close")?.click();
		ask("");
		show("release");
	};
	const dismiss = (mode: "later" | "hide") => {
		mute(mode);
		close();
	};
	useLayoutEffect(() => {
		if (panel) {
			const d = modal.current!;
			if (!d.open) d.showModal();
			d.scrollTop = 0;
			d.querySelector<HTMLElement>("h2")?.focus();
		}
	}, [panel]);
	const bell: StatusItem[] =
		visible && v === 0
			? [
					{
						key: "release",
						tone: "info",
						group: "server",
						icon: "server",
						short: "Uusi julkaisu",
						title: intro,
						meta: `Käytössä ${current}`,
						body: gap ? "Suoraa päivitystä ei ole vahvistettu." : benefit,
						actions: [
							{ label: "Julkaisutiedot", testId: "release", onPress: open },
							{ label: "Huomenna", onPress: () => dismiss("later") },
						],
					},
				]
			: [];
	const chip =
		visible && v === 1 ? (
			<button
				className="version"
				aria-label="Uusi palvelinversio 0.8.4"
				onClick={open}
			>
				<Icon name="server" /> Uusi <span>versio</span> 0.8.4
			</button>
		) : null;
	const account = (
		<div className="ah-account-shelf" data-account-controls>
			{!collapsed && chip}
			<Menu
				label="Tilivalikko"
				triggerTestId="account"
				triggerLabel="Tilivalikko, Aino"
				triggerPresentation="account"
				trigger={
					<span className="ah-account-trigger">
						<AccountIdentity profile={profile} compact />
					</span>
				}
				heading={<AccountIdentity profile={profile} />}
				popoverClassName="ah-account-menu"
				placement="top start"
				items={[
					{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> },
					...(admin
						? [
								{
									id: "server",
									label: "Palvelimen ylläpito",
									icon: <Icon name="server" />,
								},
							]
						: []),
				]}
				onAction={(id) => {
					if (id === "server") open();
					else {
						document
							.querySelector<HTMLButtonElement>(".ah-mobile-close")
							?.click();
						show("settings");
					}
				}}
			/>
		</div>
	);
	const rail = (
		<WorkspaceRail
			collapsed={collapsed}
			serverLabel="Habitat"
			connectionLabel="Yhdistetty"
			connectionTone="success"
			filterValue={filter}
			resultSummary="1 keskustelu"
			listState="ready"
			onToggle={() => collapse(!collapsed)}
			onFilter={search}
			onRefresh={() => search("")}
			sessionActions={account}
		>
			{title.toLowerCase().includes(filter.toLowerCase()) && (
				<AgentNavItem
					agentId="spring"
					workspaceId="garden"
					workspaceName="puutarha"
					href="/"
					title={title}
					activity="waiting"
					activityLabel="Odottaa"
					controlLabel=""
					detail="puutarha"
					selected
					now={Date.now()}
					changedAt={Date.now() - 60000}
				/>
			)}
		</WorkspaceRail>
	);
	const items = [
		bubble(
			"Mitä viime kevään talkoolistasta kannattaa ottaa mukaan tänä vuonna?",
			-2,
			true,
		),
		bubble(
			"Haravointi ja istutuslaatikoiden kunnostus ovat taas ajankohtaisia. Aidan maalaus jäi viimeksi kesken, mutta siihen tarvitaan kuiva päivä. Jättäisin sen erilliseksi työksi.",
			-1,
			false,
		),
		bubble(
			"Tee lauantain talkoista lyhyt kutsu ilmoitustaululle. Aloitetaan kymmeneltä ja lopetetaan yhteiseen lounaaseen.",
			0,
			true,
		),
		bubble(
			"Tervetuloa kevättalkoisiin lauantaina klo 10! Kokoonnutaan pihalla haravoimaan ja kunnostamaan istutuslaatikoita. Päätetään talkoot yhteiseen lounaaseen.",
			1,
			false,
		),
		...sent.map((s, i) => bubble(s, i + 2, true)),
	];
	const note =
		visible && v === 2 ? (
			<aside className="note">
				<button id="note" onClick={open}>
					<Icon name="server" />
					<span>
						Palvelimelle uusi versio <b>0.8.4</b>
						<small>
							{gap
								? "Suoraa päivitystä ei ole vahvistettu."
								: "Korjaus luonnosten säilymiseen"}
						</small>
					</span>
				</button>
				<button
					aria-label="Muistuta huomenna"
					title="Muistuta huomenna"
					onClick={() => dismiss("later")}
				>
					Huomenna
				</button>
			</aside>
		) : null;
	const main = (
		<ConversationFrame>
			<AgentHeader
				title={title}
				workspaceLabel="puutarha"
				workspaceHref="/"
				activityLabel="Odottaa"
				controlLabel=""
				detailsExpanded={details}
				onToggleDetails={() => toggle(!details)}
				detailsFacts={[{ label: "Työtila", value: "puutarha" }]}
				editorControl={
					chip && (
						<div className={collapsed ? "compact-chip always" : "compact-chip"}>
							{chip}
						</div>
					)
				}
			/>
			<ConversationStream streamRef={stream}>
				<ConversationTimeline
					state="ready"
					items={items}
					onJumpToLatest={() =>
						stream.current?.scrollTo(0, stream.current.scrollHeight)
					}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						sources={sources}
						value={text}
						onChange={changeDraft}
						beforeField={note}
						activity="idle"
						selectedWorkingMode="steer"
						onModeChange={noop}
						onSteer={noop}
						onFollowUp={noop}
						onInterrupt={noop}
						onSendNow={(value = draft) => {
							if (value.trim()) {
								sent.push(value);
								changeDraft("");
								requestAnimationFrame(() =>
									stream.current?.scrollTo(0, stream.current.scrollHeight),
								);
							}
						}}
					/>
				</div>
			</div>
		</ConversationFrame>
	);
	const themeChoice = (
		<select
			aria-label="Teema"
			value={theme}
			onChange={(e) =>
				paint((document.documentElement.dataset.theme = e.target.value))
			}
		>
			<option value="light">Päivä</option>
			<option value="dark">Yö</option>
			<option value="contrast">Kontrasti</option>
		</select>
	);
	return (
		<>
			<div className="lab">
				<span>Prototyyppi</span>
				<select
					id="scene"
					aria-label="Tilanne"
					value={state}
					onChange={(e) => {
						scene = e.target.value as Scene;
						change(scene);
						mute(null);
					}}
				>
					{Object.entries(situations).map(([id, label]) => (
						<option key={id} value={id}>
							{label}
						</option>
					))}
				</select>
				{themeChoice}
				<button
					id="tomorrow"
					onClick={() => mute(null)}
					disabled={quiet !== "later"}
				>
					Seuraava päivä
				</button>
			</div>
			<StatusBellProvider items={bell}>
				<AppShell
					mobileTitle={title}
					navigationBadge={0}
					rail={rail}
					main={main}
				/>
			</StatusBellProvider>
			{quiet && receipt && (
				<div className="receipt" role="status">
					{quiet === "later" ? "Muistutus huomenna" : "Ilmoitus piilotettu"} ·{" "}
					<button id="undo" onClick={() => mute(null)}>
						Kumoa
					</button>{" "}
					<button onClick={open}>Palvelimen ylläpito</button>
				</div>
			)}
			<dialog
				className="release"
				ref={modal}
				aria-labelledby="heading"
				onCancel={(e) => {
					e.preventDefault();
					close();
				}}
				onClick={(e) => {
					if (e.target === modal.current) close();
				}}
			>
				<section>
					<header>
						<span>
							{panel === "settings"
								? "Asetukset"
								: "Palvelimen ylläpito · Yleiset"}
						</span>
						<Action id="close" run={close}>
							Sulje
						</Action>
					</header>
					{panel === "settings" ? (
						<>
							<h2 id="heading" tabIndex={-1}>
								Ulkoasu
							</h2>
							<SectionCard>
								<SectionRow label="Teema">{themeChoice}</SectionRow>
							</SectionCard>
						</>
					) : panel === "help" ? (
						<>
							<h2 id="heading" tabIndex={-1}>
								Valmistele päivitys
							</h2>
							<p>
								Esimerkkikeskustelu · Vain neuvoja. Mitään ei lähetetä eikä
								ajeta.
							</p>
							<div className="advice">
								<strong>Miten etenisin version 0.8.4 kanssa?</strong>
								<p>
									{gap
										? "Pyydä koneen ylläpitäjää selvittämään tuettu reitti versiosta 0.8.1. Älä kokeile väliversioita arvauksen perusteella."
										: "Pyydä koneen ylläpitäjää tarkistamaan 0.8.4:n tiedostot ja päivityssuunnitelma erillisellä ylläpitoyhteydellä."}{" "}
									Sopikaa katko vasta tarkistuksen jälkeen.
								</p>
								<div className="choices">
									<Action run={() => ask("notice")} id="ask">
										Mitä kerron muille?
									</Action>
									<Action run={() => ask("down")} id="down">
										Jos Habitat ei aukea?
									</Action>
								</div>
								<div aria-live="polite">
									{question && (
										<p
											key={question}
											ref={(node) => {
												node?.scrollIntoView({ block: "nearest" });
											}}
										>
											{question === "notice"
												? "Viestipohja: ”Suunnittelemme huoltoa. Ilmoitamme ajan erikseen. Tallenna työsi ennen katkoa, koska keskusteluissa käynnistetyt ohjelmat pysähtyvät.”"
												: "Koneen ylläpitäjä tarkistaa alkuperäisen työn tilan erillisellä yhteydellä. Älä aloita toista päivitystä, vaikka selain ei vastaa."}
										</p>
									)}
								</div>
							</div>
							<Action id="back" run={open}>
								Takaisin julkaisutietoihin
							</Action>
						</>
					) : (
						panel === "release" &&
						admin && (
							<>
								<h2 id="heading" tabIndex={-1}>
									{unknown
										? "Julkaisutietoa ei saatu"
										: done
											? "Palvelin on ajan tasalla"
											: "Uusi palvelinversio"}
								</h2>
								<ServerSection>
									<SectionCard>
										<SectionRow
											label="Palvelimella käytössä"
											description="Selain käyttää samaa versiota."
										>
											<code>{current}</code>
										</SectionRow>
										{!unknown && !done && (
											<SectionRow
												label="Uusi julkaisu"
												description="Esijulkaisu · 14.12.2026"
											>
												<code>0.8.4</code>
											</SectionRow>
										)}
									</SectionCard>
									{unknown ? (
										<>
											<p>
												Julkaisulähde ei vastannut. Viimeisin onnistunut
												tarkistus oli eilen klo 8.15. Uusinta versiota ei
												tiedetä.
											</p>
											<Action
												id="retry"
												run={() => {
													scene = "direct";
													change(scene);
												}}
											>
												Yritä uudelleen
											</Action>
										</>
									) : (
										<>
											<SectionSubhead>
												Mikä muuttui versiossa 0.8.4?
											</SectionSubhead>
											<ul>
												<li>{benefit}</li>
												<li>
													Puhelimella voit palata pitkän keskustelun viimeiseen
													lukukohtaan.
												</li>
											</ul>
											{done ? (
												<p>
													Versio 0.8.4 on käytössä. Uudempaa julkaisua ei
													löytynyt klo 10.20.
												</p>
											) : (
												<>
													<div className="next">
														<strong>
															{gap
																? "Suoraa päivitystä ei ole vahvistettu"
																: "Julkaisu tukee suoraa päivitystä"}
														</strong>
														<p>
															{gap
																? "Pyydä koneen ylläpitäjää selvittämään tuettu reitti versiosta 0.8.1 ennen huollon sopimista."
																: "Nykyinen asennus vastaa julkaisun lähtöversiota. Koneen ylläpitäjän pitää vielä tarkistaa päivityssuunnitelma erillisellä ylläpitoyhteydellä."}
														</p>
													</div>
													<p>
														Habitatin ylläpitäjän rooli ei anna asennusoikeutta.
														Sivun lataaminen uudelleen ei päivitä palvelinta.
														Huoltokatkoa ei ole sovittu.
													</p>
													<div className="choices">
														<Action id="prepare" run={() => show("help")}>
															Valmistele päivitys
														</Action>
														<small>Avaa erillisen neuvontakeskustelun</small>
													</div>
													<footer>
														{quiet ? (
															<Action id="restore" run={() => mute(null)}>
																Palauta ilmoitus
															</Action>
														) : (
															<>
																<Action id="later" run={() => dismiss("later")}>
																	Muistuta huomenna
																</Action>
																<Action id="hide" run={() => dismiss("hide")}>
																	Piilota tämä julkaisu
																</Action>
															</>
														)}
														<small>
															Löydät tiedot tilivalikosta: Palvelimen ylläpito →
															Yleiset.
														</small>
													</footer>
												</>
											)}
										</>
									)}
								</ServerSection>
							</>
						)
					)}
				</section>
			</dialog>
		</>
	);
}
setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme([
	"light",
	"dark",
	"contrast",
]);
const root = createRoot(document.getElementById("root")!);
const stage = {
	set innerHTML(view: ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
	},
};
const labels = ["Kello", "Tili", "Tauko"];
const variants = labels.map((_, v) => () => (
	<MemoryRouter>
		<App v={v} />
	</MemoryRouter>
));
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>' +
	labels
		.map((label) => `<button class="proto-picker-item">${label}</button>`)
		.join("") +
	'<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>';
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
	replaceState(...args: Parameters<History["replaceState"]>) {
		try {
			history.replaceState(...args);
		} catch {
			/* Opaque preview frame. */
		}
	},
});
