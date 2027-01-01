import {
	BrowserBar,
	BrowserFrame,
	BrowserGaveBackLine,
	BrowserPanel,
	BrowserTurnCard,
} from "../../../../web/src/components/ServerBrowser";
import { Icon } from "../../../../web/src/components/Icon";
import { actions, focus, next, type Props, status, tasks } from "./model";

export function Card({ s, set }: Props) {
	const i = s.current,
		task = tasks[i];
	const state = status(s, i) ?? "done";
	if (
		!task.site ||
		(i === 2 && !status(s, i) && !s.returned.includes(i) && !s.gone.includes(i))
	)
		return null;
	const origin = `https://${task.site.toLowerCase()}.example`;
	const { open, give } = actions({ s, set });
	return (
		<>
			<BrowserTurnCard
				state={state}
				request={task.ask}
				agentWindow={task.site}
				visits={{
					coverage: "command-results-only",
					summary: {
						pageCount: 1,
						sites: [origin],
						actionCount: 0,
						downloadCount: 0,
					},
					detail: {
						pages: [{ origin, title: task.site, path: "/", callId: "visit" }],
						actions: [],
						downloads: [],
					},
				}}
				onLook={() => open(i)}
				onTake={() => open(i, true)}
				onGiveBack={give}
				doneAction={
					s.page === i
						? { kind: "visible" }
						: { kind: "open", onPress: () => open(i) }
				}
			/>
			{s.returned.includes(i) && (
				<BrowserGaveBackLine at={new Date().setHours(13, 10)} />
			)}
			{state === "done" && (
				<p>
					{s.gone.includes(i)
						? "Jatkan ilman selainta. Löysin tiedot liitteestä."
						: "Kiitos, jatkan tästä."}
				</p>
			)}
		</>
	);
}

export function Panel({ s, set }: Props) {
	const { open, close, give } = actions({ s, set });
	const task = tasks[s.page],
		asked = s.waits.includes(s.page);
	const other = s.waits.find((i) => i !== s.page);
	const turn = {
		control: s.mine ? "person" : "agent",
		agent: asked ? "waits" : "idle",
		waiting: false,
	} as const;
	const take = () => open(s.page, true);
	const hint = () =>
		set({ hint: "Tässä mallissa sivu toimii yhdellä painalluksella." });
	// Unlike the live browser, this fixture transfers control synchronously,
	// even before the menu that requested it has finished closing.
	return (
		<BrowserPanel
			control={turn.control}
			says={asked ? task.ask : undefined}
			bar={
				<BrowserBar
					key={turn.control}
					{...turn}
					running
					keysOn={false}
					popup={false}
					mac={false}
					onTake={take}
					onGiveKeep={() => {
						set({
							mine: false,
							finished: false,
							returned: [...s.returned, s.page],
						});
						focus("[data-testid=browser-bar-title]");
					}}
					onDone={give}
					onClose={close}
					onKeys={hint}
					onClip={hint}
					onStop={() =>
						set({
							page: 0,
							mine: false,
							finished: false,
							waits: [],
							gone: [1, 2],
							hint: "Selain pysäytetty. Valitse uusi tilanne.",
						})
					}
				/>
			}
		>
			{asked && !s.now && (
				<div className="handoff">
					<span className="here" key={s.pulse}>
						<Icon name="browser" />
						{s.v === 2 ? `${task.verb} · ${task.site}` : "Odottaa sinua"}
					</span>
					<button id="take" onClick={take}>
						Ota ohjaus
					</button>
				</div>
			)}
			{other && !s.mine && !s.now && (
				<button className="another" onClick={() => open(next(s))}>
					<Icon name="browser" />
					Myös {tasks[other].title} odottaa →
				</button>
			)}
			<BrowserFrame
				{...turn}
				onTakeNow={take}
				onTakeAfter={take}
				onMidCancel={hint}
				onKeep={hint}
			>
				<div className="site">
					<div className="address">
						<Icon name="browser" /> {task.site?.toLowerCase()}.example
					</div>
					<div className="paper">
						<strong>{task.site}</strong>
						<h2>
							{s.finished || s.returned.includes(s.page)
								? task.done
								: task.title}
						</h2>
						<p>
							{s.page === 1
								? "Näyttelyluettelo · 100 kpl"
								: "Lauantai · klo 10–12"}
						</p>
						{!s.finished && !s.returned.includes(s.page) && (
							<button
								id="do"
								onClick={() => {
									if (!s.mine) return take();
									set({ finished: true });
									focus("[data-testid=browser-done]");
								}}
							>
								{task.action}
							</button>
						)}
					</div>
				</div>
			</BrowserFrame>
		</BrowserPanel>
	);
}
