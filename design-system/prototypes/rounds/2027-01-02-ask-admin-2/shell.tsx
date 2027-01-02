import { useEffect, useRef, useState } from "react";
import { MemoryRouter } from "react-router";
import {
	fold as plain,
	searchSettings,
	shownSettingsSections,
} from "../../../../web/src/app/settingsIndex";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import {
	type AgentNavModel,
	AppShell,
	NowSections,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import {
	SettingsSearchField,
	SettingsSearchResults,
} from "../../../../web/src/components/SettingsSearch";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import "../../../../web/src/app/NewConversationTools.css";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { chats, label, needChat, taskChat } from "./chats";
import { focus, type Props } from "./model";
import { Questions } from "./questions";
import { Connections } from "./settings";
import { Talk, wakeAt } from "./talk";

const places = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
	server: "Palvelin",
};
const icon = (name: string) => ({
	name,
	glyph: {
		letters: name.slice(0, 2).toUpperCase(),
		hue: [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 6,
	},
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
type More = Props & { width: number };

const sections = shownSettingsSections("fi").filter((x) => !x.admin);
/** The production settings page's frame around the production page. */
function Settings(p: More) {
	const { s } = p;
	const { set } = p.act;
	const [detail, open] = useState(true);
	const [query, ask] = useState("");
	const [index, move] = useState(0);
	const field = useRef<HTMLInputElement>(null);
	const hits = searchSettings(plain(query), { admin: false, scope: "personal" });
	const selected = Math.min(index, Math.max(0, hits.length - 1));
	const close = () => {
		set({ page: "talk" });
		focus("[data-testid=message-input]");
	};
	const pick = (id: string) => {
		if (id !== "tiedot") return set({ hint: "Kokeilussa on mukana vain Tiedot agenteille." });
		ask("");
		open(true);
		focus(".s-main h2");
	};
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			if (e.key !== "Escape" || s.stage !== "none" || s.message || s.outside)
				return;
			e.preventDefault();
			if (query) ask("");
			else close();
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	});
	return (
		<div className="ah-settings-layer">
			<div className="ah-state">
				<section
					className={`ah-account-settings s-page${detail ? " detail" : ""}`}
				>
					<ControlButton
						className="s-close"
						size="row"
						variant="quiet"
						presentation="icon"
						aria-label="Sulje asetukset"
						data-testid="settings-close"
						onPress={close}
					>
						<Icon name="cross" />
					</ControlButton>
					<nav className="s-nav" aria-label="Asetukset">
						<h1>Asetukset</h1>
						<SettingsSearchField
							inputRef={field}
							query={query}
							hits={hits}
							selected={selected}
							onQuery={(q) => {
								ask(q);
								move(0);
							}}
							onKeyDown={(e) => {
								if (!hits.length) return;
								if (e.key === "Enter") pick(hits[selected].section);
								if (e.key === "ArrowDown" || e.key === "ArrowUp") {
									e.preventDefault();
									move(
										(selected + (e.key === "ArrowDown" ? 1 : -1) + hits.length) %
											hits.length,
									);
								}
							}}
						/>
						{query.trim() ? (
							<SettingsSearchResults
								query={query}
								hits={hits}
								selected={selected}
								onPick={(i) => pick(hits[i].section)}
							/>
						) : (
							sections.map((x) => (
								<button
									type="button"
									key={x.id}
									className="s-nav-i"
									aria-current={x.id === "tiedot" ? "page" : undefined}
									onClick={() => pick(x.id)}
								>
									<Icon name={x.icon} />
									{x.label}
								</button>
							))
						)}
					</nav>
					<div className="s-main" data-settings-page="tiedot">
						<ControlButton
							className="s-back"
							variant="quiet"
							size="row"
							presentation="back"
							onPress={() => open(false)}
						>
							Takaisin asetuksiin
						</ControlButton>
						<h2 tabIndex={-1}>Tiedot agenteille</h2>
						<Connections {...p} />
					</div>
				</section>
			</div>
		</div>
	);
}

export function Shell(p: More) {
	const { s, width } = p;
	const { set } = p.act;
	const mobile = width <= 800;
	const [folded, fold] = useState(false);
	const [total, measure] = useState(0);
	const [wide, widen] = useState<number>();
	const all = [needChat(s.now || s.at === "noagent" ? 1 : s.v), ...(s.task ? [taskChat] : []), ...chats];
	const current = all.some((c) => c.id === s.current) ? s.current : "need";
	const chat = all.find((c) => c.id === current) ?? all[0];
	/** The conversation where the agent takes care of this. */
	const mine = s.v === 2 ? "need" : "task";
	const collapsed = !mobile && folded;
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const explain = () => set({ hint: "Tämä osa ei ole mukana kokeilussa." });
	const shut = () => {
		if (mobile)
			document.querySelector<HTMLElement>(".ah-mobile-close")?.click();
	};
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			const href = a.getAttribute("href") ?? "";
			if (href === "#main") return document.getElementById("main")?.focus();
			if (href.includes("adminconsent") || href.includes("admin-consent"))
				return set({ outside: "admin" });
			if (href.startsWith("https://login.microsoft"))
				return set({ outside: "person" });
			const id =
				href.match(/[?&]conversation=(\w+)/)?.[1] ?? href.split("/c/")[1];
			if (!id) return explain();
			shut();
			set({ page: "talk", current: id, open: false });
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	});
	const rows: AgentNavModel[] = all.map((c) => {
		const here = c.id === mine && !s.now;
		const ready =
			here && !s.signing && !s.busy && !s.wake && s.log.length > 0;
		const more = c.id === "need" && s.need.length > 0;
		const activity = here && (s.busy || s.signing)
			? "working"
			: (here && s.q) || ready || more
				? "waiting"
				: c.activity;
		const wake = here && s.wake && !s.q ? wakeAt(s) : undefined;
		return {
			agentId: c.id,
			href: `/c/${c.id}`,
			title: c.title,
			workspaceId: c.space,
			workspaceName: c.space,
			workspaceIcon: icon(c.space),
			detail: "",
			controlLabel: "",
			// The rail draws every other activity as quiet.
			activity: (activity === "idle" ? undefined : activity) as AgentNavModel["activity"],
			activityLabel: label[activity],
			changedAt: Date.now() - (here && s.log.length ? 0 : c.minutes) * 60000,
			...(here && s.q ? { question: true, askKind: "question" as const } : {}),
			...(wake ? { wakeAt: wake, waitTarget: "wake" as const } : {}),
			selected: c.id === current,
		};
	});
	const open = s.open && !!s.q && s.page === "talk" && current === mine;
	const close = () => {
		set({ open: false });
		focus("[data-testid=open-questions-notice]");
	};
	const max = Math.max(320, total - 360);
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
						items={[
							{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> },
						]}
						onAction={() => {
							shut();
							set({ page: "settings" });
							focus(".s-main h2");
						}}
					/>
				</div>
			}
			newShellPlaces={Object.entries(places).map(([id, name]) => ({
				id,
				label: name,
				shortLabel: name,
				testId: `place-${id}`,
				icon: placeIcon(id),
				said: name,
				onOpen: explain,
			}))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.filter((r) => r.activity === "waiting")}
					running={rows.filter((r) => r.activity === "working")}
					quiet={
						<QuietSection
							rows={rows.filter((r) => !r.activity)}
							choice={{
								workspace,
								sort: "newest",
								onWorkspace: filter,
								onSort: explain,
							}}
							folded={quiet}
							onFold={hide}
						/>
					}
				/>
			}
		/>
	);
	const settings = s.page === "settings";
	return (
		<MemoryRouter>
			<StatusBellProvider items={[]}>
				<AppShell
					mobileTitle={chat.title}
					navigationBadge={rows.filter((r) => r.activity === "waiting").length}
					newShellPlus={{ onPress: explain, unsent: false }}
					rail={rail}
					main={
						<>
							<div
								className="ah-state"
								data-under-settings={settings ? "" : undefined}
							>
								<ViewSplit
									open={open}
									expanded={mobile}
									min={320}
									max={max}
									width={Math.min(wide ?? Math.max(320, Math.round(total * 0.42)), max)}
									onMeasure={measure}
									measureWhenClosed
									onResize={widen}
									onReset={() => widen(undefined)}
									onShowConversation={close}
									panel={
										open && (
											<section
												className="ah-view-pane"
												data-testid="open-questions-panel"
												aria-label="Avoimet kysymykset"
												onKeyDown={(e) => {
													if (e.key !== "Escape" || e.defaultPrevented) return;
													e.preventDefault();
													close();
												}}
											>
												<ViewHeader
													mark={<Icon name="question" />}
													title="Avoimet kysymykset"
													expanded={mobile}
													onToggleExpanded={close}
													onClose={close}
													closeLabel="Sulje"
												/>
												<div className="ah-question-panel-body">
													<Questions {...p} />
												</div>
											</section>
										)
									}
								>
									<Talk key={current} {...p} explain={explain} chat={chat} />
								</ViewSplit>
							</div>
							{settings ? <Settings {...p} /> : null}
						</>
					}
				/>
			</StatusBellProvider>
		</MemoryRouter>
	);
}
