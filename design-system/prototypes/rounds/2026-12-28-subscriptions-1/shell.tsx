// Adapted from 2026-12-28-server-resources-3/shell.tsx. All links stay inside the view.
import { useEffect, useLayoutEffect, useState } from "react";
import { MemoryRouter } from "react-router";
import {
	AgentHeader,
	AppShell,
	NowSections,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import {
	UserMessage,
	Composer,
	ConversationTimeline,
} from "../../../../web/src/components/Conversation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Menu } from "../../../../web/src/components/Overlays";
import "../../../../web/src/app/composerStack.css";
import { Pages } from "./pages";
import {
	back,
	current,
	remaining,
	openSpace,
	inChat,
	titles,
	type Props,
} from "./model";
const phone = () => matchMedia("(max-width:800px)").matches;
const places = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
	server: "Palvelin",
};
const messages = [
	[
		"Vertaa perhelipun hintaa irtolippuihin.",
		"Kuinka monta aikuista ja lasta otan mukaan?",
		"Kaksi aikuista ja kaksi lasta.",
		"Lauantain liput maksavat erikseen 48 euroa. Perhelippu maksaa 40 euroa.",
		"Näytä säästö myös kassalla.",
		"Lisäsin hinnan alle rivin ”Säästät 8 €”.",
	],
	[
		"Milloin lukija piippaa kahdesti?",
		"Kun lippu on jo käytetty.",
		"Näytä myös ensimmäinen lukuaika.",
		"Lisäsin ajan lipun numeron alle.",
	],
	[
		"Mitä kylvän ensin?",
		"Chilit helmikuussa, tomaatit maaliskuussa.",
		"Entä pavut?",
		"Odota kesäkuuhun, kunnes maa on lämmin.",
	],
];
function Talk({ s, set, explain }: Props & { explain: () => void }) {
	const i = s.index,
		id = current(s),
		archive = s.page === "archive",
		fresh = s.page === "fresh" || (archive && s.archivedFresh[i]);
	const title = fresh ? "Uusi keskustelu" : titles[i] || "Keskustelu";
	const blocked = !archive && id === 1 && s.fault;
	const send = () => {
		if (!blocked && !archive && s.draft.trim())
			set({ sent: [...s.sent, s.draft], draft: "" });
	};
	const items = (fresh ? [] : messages[i] || [])
		.concat(archive ? s.archivedMessages[i] || [] : s.sent)
		.map((text, j) => {
			const reply = !fresh && j < (messages[i]?.length || 0) && j % 2 === 1;
			const time = "12." + (46 + j * 2);
			return {
				id: `m${j}`,
				kind: reply ? "assistant" : "user",
				content: reply ? (
					<AgentTurn
						steps={[
							{
								kind: "text",
								key: `reply${j}`,
								text,
								node: text,
								at: new Date(
									`2026-01-15T${time.replace(".", ":")}:00`,
								).getTime(),
							},
						]}
					/>
				) : (
					<UserMessage
						time={j >= 6 ? undefined : time}
						sourceText={text}
						onCopy={() => set({ copy: text })}
					>
						{text}
					</UserMessage>
				),
			};
		});
	useLayoutEffect(() => {
		const e = document.querySelector(".ah-conversation-stream");
		if (e) e.scrollTop = e.scrollHeight;
	}, [i, s.page, s.sent.length]);
	const model = <ModelChip compact model={"openai-codex/" + s.model} />;
	const payer = !s.single && !archive && (
		<button
			id="payer"
			aria-label={`Tilaus: ${s.names[id]}${s.v === 3 ? `, malli ${s.model}` : ""}`}
			className="payer"
			onClick={() => set({ page: s.v === 3 ? "model" : "detail" })}
		>
			{s.v === 3 && model}
			<span>{s.names[id]}</span>
			{s.v === 2 && (
				<small>
					{" "}
					·{" "}
					{blocked === "expired"
						? "Käyttö ei tiedossa"
						: `${remaining(s, id)} jäljellä`}
				</small>
			)}
		</button>
	);
	const running = i === 0 && !s.stopped && !archive;
	return (
		<ConversationFrame>
			<AgentHeader
				title={title}
				workspaceLabel={s.spaces[i]}
				workspaceHref="/spaces"
				guideControl={s.v === 1 ? payer : undefined}
				activityLabel={
					archive
						? "Vain luku"
						: blocked
							? "Pysähtyi"
							: running
								? "Työskentelee"
								: "Odottaa sinua"
				}
				activityKind={running ? "working" : "neutral"}
				controlLabel=""
				detailsExpanded={false}
				onToggleDetails={() =>
					archive ? explain() : set({ page: s.single ? "model" : "detail" })
				}
				modelPicker={
					archive || (s.v === 3 && !s.single) ? null : (
						<button
							className="payer ah-set-chip"
							onClick={() => set({ page: "model" })}
						>
							{model}
						</button>
					)
				}
				editorControl={
					<ControlButton
						size="row"
						variant="quiet"
						className="ah-editor-toggle"
						aria-label="Editori"
						onPress={explain}
					>
						<Icon name="editor" />
					</ControlButton>
				}
				terminal={
					<ControlButton
						size="row"
						variant="quiet"
						className="ah-topbar-icon ah-terminal-toggle"
						aria-label="Pääte"
						onPress={explain}
					>
						<Icon name="terminal" />
					</ControlButton>
				}
			/>
			<ConversationStream label={title}>
				{fresh && !archive && !s.sent.length ? (
					<div className="empty">
						<h2>{s.spaces[i]}</h2>
						<p>Aloita uusi keskustelu.</p>
						{i in s.archives && (
							<button onClick={() => set({ page: "archive" })}>
								Lue aiempi keskustelu
							</button>
						)}
					</div>
				) : (
					<ConversationTimeline
						state="ready"
						items={items}
						onJumpToLatest={() => {
							const e = document.querySelector(".ah-conversation-stream");
							if (e) e.scrollTop = e.scrollHeight;
						}}
					/>
				)}
			</ConversationStream>
			<div className="ah-composer-stack">
				{archive ? (
					<div className="notice">
						<strong>
							Vain luku ·{" "}
							{id < 0 ? "Aiempi tilaus ei ole tiedossa" : s.names[id]}
						</strong>
						<p>
							Työtila käyttää nyt tilausta {s.names[s.owners[i]]}. Viestit eivät
							siirry.
						</p>
						<button id="fresh" onClick={() => set({ page: "fresh" })}>
							Uusi keskustelu
						</button>
					</div>
				) : (
					<>
						{blocked && (
							<div className="notice" role="status">
								<strong>
									{s.names[id]} ·{" "}
									{blocked === "quota"
										? "Käyttö loppui"
										: "Kirjautuminen vanheni"}
								</strong>
								<p>
									{blocked === "quota"
										? "Voit lähettää viestin tänään klo 15.20. "
										: ""}
									Viesti säilyy. Työ pysähtyi ja ajastukset jäivät tauolle.
									Tilaus ei vaihdu.
								</p>
								{blocked === "expired" && (
									<button id="renew" onClick={() => set({ page: "renew" })}>
										Kirjaudu uudelleen
									</button>
								)}
							</div>
						)}
						<div className="context">
							{s.v !== 1 && payer}
							{i === 0 && !s.single && (
								<>
									<button
										id="schedule"
										onClick={() => set({ page: "schedule" })}
									>
										Ajastus{s.paused ? " tauolla" : ""}
									</button>
									<button id="worker" onClick={() => set({ page: "worker" })}>
										Työntekijä{s.stopped ? " pysähtyi" : ""}
									</button>
								</>
							)}
						</div>
						<div className="ah-composer-hold">
							<Composer
								value={s.draft}
								onChange={(draft) => set({ draft })}
								activity="idle"
								selectedWorkingMode="steer"
								onModeChange={() => {}}
								onSendNow={send}
								onSteer={send}
								onFollowUp={send}
								availability={
									blocked
										? {
												state: "disabled",
												reason:
													blocked === "quota"
														? "Käyttö loppui."
														: "Kirjaudu uudelleen.",
											}
										: undefined
								}
								editorAvailability={{ state: "enabled" }}
								idlePlaceholder="Kirjoita viesti"
							/>
						</div>
					</>
				)}
			</div>
		</ConversationFrame>
	);
}
export function Shell({ s, set }: Props) {
	const [mobile, resize] = useState(phone),
		[collapsed, fold] = useState(false),
		[quiet, hide] = useState(false),
		[workspace, filter] = useState<string | null>(null),
		[toast, say] = useState("");
	const explain = () =>
		say("Tässä kokeilussa voit vaihtaa työtilaa ja tutkia tilauksia.");
	const dismiss = () =>
		document
			.querySelector<HTMLButtonElement>(
				".ah-mobile-open [data-testid=close-navigation]",
			)
			?.click();
	const open = (page: typeof s.page) => {
		dismiss();
		set({ page });
	};
	useEffect(() => {
		if (!toast) return;
		const t = setTimeout(() => say(""), 2200);
		return () => clearTimeout(t);
	}, [toast]);
	useEffect(() => {
		const change = () => resize(phone());
		const esc = (e: KeyboardEvent) => {
			if (
				e.key === "Escape" &&
				!document.querySelector(".ah-mobile-open,[role=menu]")
			) {
				if (s.copy) set({ copy: "" });
				else if (!inChat(s)) open(back(s));
			}
		};
		const local = (e: MouseEvent) => {
			if (!(e.target instanceof Element)) return;
			const reply = e.target
				.closest("[data-testid=message-copy]")
				?.closest(".ah-turn-reply");
			if (reply) {
				e.stopPropagation();
				set({ copy: reply.querySelector(".ah-prose")?.textContent || "" });
				return;
			}
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			dismiss();
			const href = a.getAttribute("href") || "";
			if (href === "/spaces") open("spaces");
			else if (href.startsWith("/c/")) set(openSpace(s, Number(href.slice(3))));
			else explain();
		};
		addEventListener("resize", change);
		document.addEventListener("click", local, true);
		document.addEventListener("keydown", esc);
		return () => {
			removeEventListener("resize", change);
			document.removeEventListener("click", local, true);
			document.removeEventListener("keydown", esc);
		};
	}, [s]);
	const rows = s.spaces.map((ws, j) => {
		const running = j === 0 && !s.stopped;
		return {
			agentId: String(j),
			href: `/c/${j}`,
			title:
				j in s.archives ? "Uusi keskustelu" : titles[j] || "Uusi keskustelu",
			workspaceId: ws,
			workspaceName: ws,
			detail: ws,
			controlLabel: "",
			activity: running ? "working" : j === 1 ? "idle" : "waiting",
			activityLabel: running
				? "Työskentelee"
				: j === 1
					? "Hiljainen"
					: "Odottaa sinua",
			changedAt: Date.now() - [2, 70, 6][j] * 60000 || Date.now(),
			selected: j === s.index && inChat(s),
		};
	});
	const shelf = (
		<div className="ah-account-shelf" data-account-controls>
			<Menu
				sheet={mobile}
				label="Tilivalikko"
				triggerLabel="Tilivalikko, Verso"
				triggerTestId="account-menu-trigger"
				triggerPresentation="account"
				trigger={
					<span className="ah-account-trigger">
						<span className="ah-account-presentation">
							<span className="ah-account-avatar">V</span>
							<strong className="ah-rail-identity">Verso</strong>
						</span>
					</span>
				}
				popoverClassName="ah-account-menu"
				placement="top start"
				items={[
					{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> },
				]}
				onAction={() => open("ai")}
			/>
		</div>
	);
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!collapsed)}
			onNew={() => open("spaces")}
			showNew
			sessionActions={shelf}
			newShellPlaces={Object.entries(places).map(([id, label]) => ({
				id,
				label,
				shortLabel: label,
				testId: "place-" + id,
				icon: id === "server" ? <Icon name="server" /> : placeIcon(id),
				said: label,
				onOpen:
					id === "spaces"
						? () => open("spaces")
						: id === "schedules"
							? () => {
									dismiss();
									set({ index: 0, page: "schedule" });
								}
							: explain,
			}))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.filter((r) => r.activity === "waiting")}
					running={rows.filter((r) => r.activity === "working")}
					quiet={
						<QuietSection
							rows={rows.filter((r) => r.activity === "idle")}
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
	return (
		<MemoryRouter>
			<StatusBellProvider items={[]}>
				<AppShell
					mobileTitle={
						inChat(s)
							? s.page === "fresh"
								? "Uusi keskustelu"
								: titles[s.index]
							: "Open Habitat"
					}
					navigationBadge={rows.filter((r) => r.activity === "waiting").length}
					rail={rail}
					main={
						inChat(s) ? (
							<Talk s={s} set={set} explain={explain} />
						) : (
							<Pages s={s} set={set} />
						)
					}
				/>
				{s.copy && (
					<div className="hint">
						<label>
							Kopioi valittu teksti
							<textarea
								autoFocus
								readOnly
								onFocus={(e) => e.target.select()}
								value={s.copy}
							/>
						</label>
						<button onClick={() => set({ copy: "" })}>Sulje</button>
					</div>
				)}
				{toast && (
					<div className="hint" role="status">
						{toast}
					</div>
				)}
			</StatusBellProvider>
		</MemoryRouter>
	);
}
