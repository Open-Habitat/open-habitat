import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { Dialog, Heading, Menu as AriaMenu, MenuTrigger, Modal, ModalOverlay, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { ControlButton, ControlMenuItem } from "../../../../web/src/components/ControlElements";
import { ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { EditorHeader } from "../../../../web/src/components/EditorHeader";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { OpenQuestionsList, OpenQuestionsNotice, type PanelQuestion } from "../../../../web/src/components/OpenQuestions";
import { Menu } from "../../../../web/src/components/Overlays";
import { TextField } from "../../../../web/src/components/Primitives";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { TerminalPanel } from "../../../../web/src/components/TerminalPanel";
import { ViewOfferCard } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewPanel, ViewSplit } from "../../../../web/src/components/ViewPanel";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import { motion } from "./motion";
import { address } from "./pages";
import * as story from "./story";
import { type Item, names, type Scene, space } from "./story";

const places = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
	server: "Palvelin",
};
const label = { waiting: "Odottaa sinua", working: "Työskentelee", idle: "Hiljainen" };
const others = [
	["Ruokalista viikolle", "koti", "waiting", 6],
	["Kirjahyllyn mitat", "koti", "idle", 50],
	["Kuvien nimeäminen", space, "idle", 1500],
	["Talkoiden muistilista", "yhdistys", "idle", 2900],
] as const;
const view = (id: "a" | "b") => ({
	view_id: id === "a" ? "vabcdefghijklmnopqrstuvwxyz" : "vbbcdefghijklmnopqrstuvwxyz",
	title: names[id],
	entry: "index.html",
	files: id === "a" ? 3 : 5,
	bytes: id === "a" ? 48200 : 91400,
	created_at: "2027-01-09T07:50:00Z",
	conversation_id: "pi:11111111-1111-4111-8111-111111111111",
});
type Explain = { explain: () => void };
type Said = { who: "me" | "agent"; text: string; card?: "a" | "b" };
const said: Said[] = [
	{ who: "me", text: "Suunnitellaan lauantain metsäretki. Meitä on kahdeksan, ja mukana on kaksi lasta. Haluaisin reitin, jonka varrella on laavu ja jolla pysytään alle kuudessa kilometrissä." },
	{
		who: "agent",
		text: "Lammenkierros sopii tähän hyvin. Se on viisi kilometriä pitkä ja alkaa pysäköintialueelta metsän reunasta. Ensimmäinen puolikas nousee hitaasti harjulle, josta näkyy koko lampi. Harjulta polku laskeutuu laavulle, ja laavulta palataan lammen länsipuolta tasaista rantapolkua.\n\nLasten kanssa aikaa kannattaa varata neljä ja puoli tuntia, kun mukaan lasketaan kaksi taukoa. Ilman taukoja kierroksen kävelee kahdessa tunnissa. Pitkospuut ovat ainoa kohta, jossa kuljetaan jonossa, ja ne ovat märkinä liukkaat.",
	},
	{ who: "me", text: "Tee tästä sivu, jonka voin lähettää muille. Aikataulu ensin, varusteet sen alle." },
	{
		who: "agent",
		text: "Sivu on valmis. Aikataulu on ylimpänä, ja sen alla ovat varusteet ja ohje sateen varalle. Lähdön ajan voi vielä vaihtaa, jolloin muut ajat siirtyvät samalla.\n\nLaavulla on kaivo ja polttopuut valmiina, joten vettä riittää puoli litraa kävelijää kohti. Tulen saa tehdä vain nuotiopaikalle, ja metsäpalovaroituksen aikana ei ollenkaan. Eväät syödään laavulla kello 12.",
		card: "a",
	},
	{ who: "me", text: "Näkyisikö reitti myös kartalla?" },
	{
		who: "agent",
		text: "Piirsin reitin kartalle ja merkitsin siihen lähdön, näköalapaikan ja laavun. Kartta on oma sivunsa, koska se on helpompi avata puhelimella matkan aikana.\n\nKolme asiaa on vielä auki. Kysyn ne, kun olet ehtinyt katsoa molemmat sivut.",
		card: "b",
	},
];

function Agent({ m, i, s, explain }: { m: Said; i: number; s: Scene } & Explain) {
	const at = Date.now() - (said.length - i) * 240000;
	const steps = [
		{ kind: "text" as const, key: "text", text: m.text, at, node: m.text.split("\n\n").map((p, n) => <p key={`p${n + 1}`}>{p}</p>) },
		...(m.card
			? [
					{
						kind: "attachment" as const,
						key: "card",
						node: (
							<div className="ah-offer-row" data-pm-card={m.card}>
								<ViewOfferCard view={view(m.card)} open={s.revision >= 0 && story.isOpen(m.card)} onToggle={(el) => story.toggle(m.card!, el)} onOpenTab={explain} />
							</div>
						),
					},
				]
			: []),
	];
	return <AgentTurn steps={steps} startedAt={at - 30000} working={false} />;
}

// ---- the surfaces ---------------------------------------------------------------
/** Today's link back, kept with the thing it was shown on while that leaves. */
const backs: Partial<Record<Item, Item>> = {};
function Resident({ item, s, children }: { item: Item; s: Scene; children: ReactNode }) {
	const at = s.slot.indexOf(item), top = s.slot.at(-1) === item;
	const pile = (motion.layout.cover ? motion.mix.F : s.slot.includes("questions") && motion.mix.P !== 4 ? motion.mix.K : motion.mix.P) === 4;
	const half = story.halves(s);
	const under = pile && at >= 0 && !top;
	if (top) backs[item] = pile || half ? undefined : s.prev;
	const back = backs[item];
	const level = useRef(0);
	if (at >= 0) level.current = pile ? Math.min(3, at) : 0;
	return (
		<div
			className="pm-res"
			data-item={item}
			data-top={top || undefined}
			data-under={under || undefined}
			data-above={(half && at === 0) || undefined}
			data-lower={(!motion.layout.cover && motion.mix.K === 3 && item === "questions" && (half || (at < 0 && s.slot.length > 0))) || undefined}
			inert={at < 0 || undefined}
			style={{ "--level": level.current } as React.CSSProperties}
		>
			{under ? (
				<button type="button" className="pm-hem" data-testid={`pm-back-${item}`} onClick={() => story.goBack(item)}>
					<Icon name="back" />
					<span>{names[item]}</span>
				</button>
			) : null}
			{back ? (
				<div className="ah-slot-navigation">
					<ControlButton size="row" variant="quiet" data-testid="pm-slot-back" onPress={() => story.goBack(back)}>
						<Icon name="back" /> <span>Takaisin: {names[back]}</span>
					</ControlButton>
				</div>
			) : null}
			<div className="pm-body" inert={under || undefined}>
				{children}
			</div>
		</div>
	);
}
function Questions({ s }: { s: Scene }) {
	const list: PanelQuestion[] = s.questions.map((q) => ({
		id: q.id,
		text: q.text,
		source: "agent",
		options: q.options,
		pendingAnswer: q.answer,
		page: {
			draft: q.field === "answer" ? q.draft : "",
			changeDraft: (draft) => story.write(q.id, { draft }),
			details: q.more,
			effects: q.effects,
			recommended: q.best,
			send: (text) => story.answer(q.id, text),
			field: q.field,
			changeField: (field) => story.write(q.id, { field }),
			askDraft: q.field === "ask" ? q.draft : "",
			changeAskDraft: (draft) => story.write(q.id, { draft }),
			ask: () => story.say("Kysymys lähetettiin"),
		},
	}));
	return (
		<div className="ah-question-panel-body" data-open={s.sheet || s.slot.includes("questions") || undefined}>
			<OpenQuestionsList questions={list} selected={s.page} onSelect={(page) => story.set({ page })} />
		</div>
	);
}
const QuestionsHead = ({ s, explain }: { s: Scene } & Explain) => (
	<ViewHeader mark={<Icon name="question" />} title={names.questions} expanded={s.expanded} onToggleExpanded={s.sheet ? explain : () => story.expand()} onClose={() => story.close("questions")} closeLabel="Sulje kysymykset" />
);
function Panels({ s, explain }: { s: Scene } & Explain) {
	const wide = () => story.expand();
	return (
		<div className="pm-residents">
			{(["a", "b"] as const).map((id) => (
				<Resident key={id} item={id} s={s}>
					<ViewPanel title={names[id]} facts={id === "a" ? "Näkymä · 47 kt" : "Näkymä · 89 kt"} src={address(id)} expanded={s.expanded} onToggleExpanded={wide} onReopen={explain} onClose={() => story.close(id)} />
				</Resident>
			))}
			<Resident item="c" s={s}>
				<section className="ah-editor-pane" aria-label={names.c}>
					<EditorHeader title="ohjelma.md" collapsed={s.expanded} onToggleCollapsed={wide} onClose={() => story.close("c")} />
					<iframe title="ohjelma.md" src={address("c")} sandbox="allow-scripts" />
				</section>
			</Resident>
			{story.inSheet() ? null : (
				<Resident item="questions" s={s}>
					<section className="ah-view-pane pm-questions" aria-label={names.questions}>
						<QuestionsHead s={s} explain={explain} />
						<Questions s={s} />
					</section>
				</Resident>
			)}
		</div>
	);
}

const prompt = <b>retki $ </b>;
function Terminal() {
	const [lines, add] = useState<[string, string][]>([["ls", "kartta.geojson  ohjelma.md  sivu/"]]);
	const [text, type] = useState("");
	return (
		<div className="ah-terminal-surface pm-shell ah-mono">
			{lines.map(([a, b], i) => (
				<div key={`${i}${a}`}>
					{prompt}
					{a}
					<br />
					{b}
				</div>
			))}
			<label>
				{prompt}
				<input
					className="pm-shell-in"
					aria-label="Komento"
					autoComplete="off"
					spellCheck={false}
					value={text}
					onChange={(e) => type(e.target.value)}
					onKeyDown={(e) => {
						if (e.key !== "Enter") return;
						const word = text.trim();
						add([...lines.slice(-20), [text, word === "ls" ? "kartta.geojson  ohjelma.md  sivu/" : word ? `${word.split(" ")[0]}: komentoa ei ole tässä kokeilussa` : ""]]);
						type("");
					}}
				/>
			</label>
		</div>
	);
}

function Actions({ s, explain }: { s: Scene } & Explain) {
	const pick = (id: string) => {
		if (id === "rename") return story.dialog(true);
		story.menu(false);
		if (id === "editor") story.toggle("c", story.button("menu"));
		else if (id === "ask") story.ask();
		else explain();
	};
	return (
		<MenuTrigger isOpen={s.menu} onOpenChange={story.menu}>
			<ControlButton size="row" variant="quiet" className="ah-topbar-icon" data-testid="pm-menu" aria-label="Keskustelun valikko">
				<Icon name="more" />
			</ControlButton>
			<Popover className="ah-popover pm-menu" placement="bottom end">
				<AriaMenu aria-label="Keskustelun valikko" onAction={(key) => pick(String(key))}>
					{(
						[
							["rename", "pencil", "Nimeä uudelleen…"],
							["editor", "editor", "Avaa editori"],
							["ask", "question", "Agentti kysyy"],
							["copy", "copy", "Kopioi linkki"],
						] as const
					).map(([id, icon, name]) => (
						<ControlMenuItem id={id} key={id} data-testid={`pm-item-${id}`} textValue={name}>
							<Icon name={icon} />
							<span>{name}</span>
						</ControlMenuItem>
					))}
				</AriaMenu>
			</Popover>
		</MenuTrigger>
	);
}
function Rename({ s }: { s: Scene }) {
	const [name, change] = useState(s.title);
	useLayoutEffect(() => {
		if (s.dialog) change(s.title);
	}, [s.dialog, s.title]);
	return (
		<ModalOverlay className="ah-overlay pm-dialog" isOpen={s.dialog} onOpenChange={story.dialog} isDismissable>
			<Modal className="ah-modal">
				<Dialog className="ah-dialog" data-testid="pm-dialog">
					<Heading slot="title">Nimeä keskustelu</Heading>
					<form
						onSubmit={(e) => {
							e.preventDefault();
							story.rename(name);
						}}
					>
						<TextField label="Nimi" value={name} onChange={change} autoFocus data-testid="pm-name" />
						<div className="ah-dialog-actions">
							<ControlButton size="page" variant="secondary" onPress={() => story.dialog(false)}>
								Peruuta
							</ControlButton>
							<ControlButton size="page" variant="primary" type="submit" data-testid="pm-save">
								Tallenna
							</ControlButton>
						</div>
					</form>
				</Dialog>
			</Modal>
		</ModalOverlay>
	);
}

function Talk({ s, explain }: { s: Scene } & Explain) {
	const [details, toggle] = useState(false);
	const grip = useRef(s.dockH);
	const hangs = motion.mix.T === 2 && !motion.layout.dockCover;
	const hold = () => {
		grip.current = s.dockH;
	};
	return (
		<ConversationFrame view="opened" terminalDock={s.dock ? "open" : undefined}>
			<AgentHeader
				title={s.title}
				workspaceLabel={space}
				workspaceHref="/workspaces/retki"
				activityLabel={label.idle}
				activityKind="idle"
				controlLabel=""
				detailsExpanded={details}
				onToggleDetails={() => toggle(!details)}
				editorControl={
					<ControlButton size="row" variant="quiet" className="ah-editor-toggle" data-testid="pm-editor" aria-label="Editori" aria-pressed={story.isOpen("c")} onPress={() => story.toggle("c", story.button("editor"))}>
						<Icon name="editor" />
					</ControlButton>
				}
				terminal={
					<>
						<ControlButton size="row" variant="quiet" className="ah-topbar-icon ah-terminal-toggle" data-testid="pm-terminal" aria-label="Pääte" aria-pressed={s.dock} onPress={() => story.toggleDock(story.button("terminal"))}>
							<Icon name="terminal" />
						</ControlButton>
						<Actions s={s} explain={explain} />
					</>
				}
			/>
			<ConversationStream label={s.title}>
				<ConversationTimeline
					state="ready"
					latestWorking={false}
					latestDuration=""
					onJumpToLatest={explain}
					items={said.map((m, i) => ({
						id: String(i),
						kind: m.who === "me" ? "user" : "assistant",
						content:
							m.who === "me" ? (
								<UserMessage at={{ ms: Date.now() - (said.length - i) * 240000 }} sourceText={m.text} onCopy={explain}>
									<div className="pm-said">{m.text}</div>
								</UserMessage>
							) : (
								<Agent m={m} i={i} s={s} explain={explain} />
							),
					}))}
				/>
			</ConversationStream>
			{story.inSheet() ? (
				<section className="pm-sheet pm-questions" data-open={s.sheet || undefined} inert={!s.sheet || undefined} aria-label={names.questions}>
					<QuestionsHead s={{ ...s, expanded: false }} explain={explain} />
					<Questions s={s} />
				</section>
			) : null}
			<div className="ah-composer-stack">
				{s.questions.length ? (
					<OpenQuestionsNotice
						questions={s.questions.map((q) => ({ id: q.id, text: q.text, source: "agent", pendingAnswer: q.answer }))}
						keepClose
						pressed={story.isOpen("questions")}
						onToggle={(el) => story.toggle("questions", el)}
					/>
				) : null}
				<div className="ah-composer-hold">
					<Composer
						value={s.draft}
						onChange={(draft) => story.set({ draft })}
						csrf="example"
						activity="idle"
						onSendNow={() => {
							story.set({ draft: "" });
							explain();
						}}
						selectedWorkingMode="steer"
						onModeChange={explain}
						modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
						sources={
							{
								commands: async () => ({ commands: [] }),
								files: async () => ({ files: [], matched: 0, truncated: false }),
								tree: async () => ({ folders: [], changed: 0, truncated: false }),
								workspaceName: space,
							} as never
						}
					/>
				</div>
			</div>
			<div className="pm-dock" onPointerDownCapture={hold} onKeyDownCapture={hold}>
				<TerminalPanel
					workspaceLabel={space}
					tabs={[{ key: "1", name: "bash", busy: false }]}
					activeKey="1"
					height={s.dockH}
					maximized={false}
					onSelectTab={() => {}}
					onCloseTab={() => story.toggleDock(null, false)}
					onNew={explain}
					onAttach={explain}
					onToggleMax={explain}
					onHide={() => story.toggleDock(null, false)}
					onResize={(h) => story.set({ dockH: Math.min(480, Math.max(140, hangs ? 2 * grip.current - h : h)) })}
					onKey={explain}
					onClipboardPaste={explain}
					onPasteAnswer={explain}
					onCopySelection={explain}
					onFocusTerminal={() => document.querySelector<HTMLElement>(".pm-shell-in")?.focus()}
				>
					<Terminal key={s.revision} />
				</TerminalPanel>
			</div>
		</ConversationFrame>
	);
}

const min = 320, minTalk = 360;
/** Today each kind has a width of its own; in the directions the room has one. */
const share = (s: Scene, total: number) => s.width ?? Math.round(total * (motion.mix.P ? 0.5 : s.slot.at(-1) === "c" ? 0.62 : 0.5));
function Room({ s, explain, onMeasure }: { s: Scene; onMeasure: (total: number) => void } & Explain) {
	const total = motion.layout.total || 1000, max = Math.max(min, total - minTalk);
	const width = Math.min(max, Math.max(min, share(s, total)));
	return (
		<>
			<ViewSplit
				open={!!s.slot.length}
				expanded={s.expanded}
				width={width}
				min={min}
				max={max}
				panel={<Panels s={s} explain={explain} />}
				onMeasure={onMeasure}
				onResize={(next) => story.set({ width: Math.min(max, Math.max(min, next)) })}
				onReset={() => story.set({ width: undefined })}
				onShowConversation={() => story.expand(false)}
			>
				<div className="ah-state">
					<Talk s={s} explain={explain} />
				</div>
				{s.slot.length && motion.layout.cover && motion.mix.F === 4 ? (
					<button type="button" className="pm-hem pm-hem-talk" data-testid="pm-back-talk" onClick={story.closeSlot}>
						<Icon name="back" />
						<span>{s.title}</span>
					</button>
				) : null}
			</ViewSplit>
		</>
	);
}

const icon = (name: string) => ({
	name,
	glyph: { letters: name.slice(0, 2).toUpperCase(), hue: { koti: 3, retki: 1, yhdistys: 4 }[name] ?? 2 },
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
export function Shell({ s, width, explain, onMeasure }: { s: Scene; width: number; onMeasure: (total: number) => void } & Explain) {
	const mobile = width <= 800;
	const [folded, fold] = useState(width < 1100);
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const collapsed = !mobile && folded;
	const rows = [[s.title, space, "idle", 1] as const, ...others].map(([name, where, activity, minutes], i) => ({
		agentId: String(i),
		href: `/c/${i}`,
		title: name,
		workspaceId: where,
		workspaceName: where,
		workspaceIcon: icon(where),
		detail: "",
		controlLabel: "",
		activity,
		activityLabel: label[activity],
		changedAt: Date.now() - minutes * 60000,
		selected: !i,
	}));
	useEffect(() => {
		function click(e: MouseEvent) {
			const a = e.target instanceof Element && e.target.closest(".product a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			if (a.getAttribute("href") === "#main") document.getElementById("main")?.focus();
			else explain();
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	}, [explain]);
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!folded)}
			onNew={explain}
			showNew
			sessionActions={
				<div className="ah-account-shelf" data-account-controls>
					<Menu
						sheet={mobile}
						label="Tilivalikko"
						triggerLabel="Tilivalikko, Kajo"
						triggerTestId="account-menu-trigger"
						triggerPresentation="account"
						trigger={
							<span className="ah-account-trigger">
								<span className="ah-account-presentation">
									<span className="ah-account-avatar">K</span>
									<strong className="ah-rail-identity">Kajo</strong>
								</span>
							</span>
						}
						popoverClassName="ah-account-menu"
						placement="top start"
						items={[{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> }]}
						onAction={explain}
					/>
				</div>
			}
			newShellPlaces={Object.entries(places).map(([id, name]) => ({ id, label: name, shortLabel: name, testId: `place-${id}`, icon: placeIcon(id), said: name, onOpen: explain }))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.filter((r) => r.activity === "waiting")}
					running={[]}
					quiet={<QuietSection rows={rows.filter((r) => r.activity === "idle")} choice={{ workspace, sort: "newest", onWorkspace: filter, onSort: explain }} folded={quiet} onFold={hide} />}
				/>
			}
		/>
	);
	return (
		<MemoryRouter>
			<UNSAFE_PortalProvider getContainer={() => document.querySelector<HTMLElement>(".product")}>
				<StatusBellProvider items={[]}>
					<AppShell mobileTitle={s.title} navigationBadge={1} newShellPlus={{ onPress: explain, unsent: false }} rail={rail} main={<Room s={s} explain={explain} onMeasure={onMeasure} />} />
					<Rename s={s} />
					{s.toast ? (
						<div className="ah-toast pm-toast" role="status">
							{s.toast}
						</div>
					) : null}
				</StatusBellProvider>
			</UNSAFE_PortalProvider>
		</MemoryRouter>
	);
}
