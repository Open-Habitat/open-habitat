import { useLayoutEffect, useState } from "react";
import { AgentLetter } from "../../../../web/src/components/AgentMessage";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { BackgroundStrip } from "../../../../web/src/components/BackgroundStrip";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import {
	ConversationTimeline,
	UserMessage,
} from "../../../../web/src/components/Conversation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { LiveWorkLine } from "../../../../web/src/components/LiveWorkLine";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader } from "../../../../web/src/components/Navigation";
import { OpenQuestionsNotice } from "../../../../web/src/components/OpenQuestions";
import { SentQuote } from "../../../../web/src/components/ReplyQuote";
import { WakeLineMarker } from "../../../../web/src/components/ScheduledWake";
import { WakeChip } from "../../../../web/src/components/WakeChip";
import "../../../../web/src/app/composerStack.css";
import { type Chat, label } from "./chats";
import { LetterBox } from "./letter";
import { type Entry, focus, type Props, taskTitle } from "./model";

export const wakeAt = (s: Props["s"]) =>
	Date.parse(s.day === "monday" ? "2027-01-14T09:00:00" : "2027-01-11T09:00:00");

function content(e: Entry, i: number, explain: () => void) {
	const at = new Date(
		`${e.time.startsWith("9.") ? "2027-01-11" : "2027-01-07"}T${e.time.padStart(5, "0").replace(".", ":")}:00`,
	).getTime();
	if (e.who === "wake")
		return (
			<WakeLineMarker
				line={{
					kind: "fired",
					wakes: [
						{
							at: "2027-01-11T09:00:00",
							fired_at: "2027-01-11T09:00:00",
							set_at: "2027-01-07T13:11:00",
							note: e.text,
						},
					],
				}}
			/>
		);
	if (e.who === "habitat")
		return (
			<aside className="ah-wake-line" role="note" data-testid="connected-line">
				<Icon name="check" className="ah-wake-icon" aria-hidden="true" />
				<span className="ah-wake-line-who">Open Habitat</span>{" "}
				<span>{e.text}</span>
			</aside>
		);
	if (e.who === "peer")
		return (
			<AgentLetter
				messageId={`peer${i}`}
				peerId="task"
				peerTitle={taskTitle}
				peerWorkspace="nayttely"
				at={at}
				text={e.text}
			/>
		);
	if (e.who === "me")
		return (
			<UserMessage
				time={e.time}
				sourceText={e.text}
				onCopy={explain}
				quote={
					e.quote ? <SentQuote entryKey={`q${i}`} excerpt={e.quote} /> : undefined
				}
			/>
		);
	return (
		<AgentTurn
			steps={[
				{
					kind: "text",
					key: `reply${i}`,
					text: e.text,
					at,
					node: (
						<>
							<Markdown text={e.text} />
							{e.letter ? <LetterBox letter={e.letter} /> : null}
							{e.after ? <Markdown text={e.after} /> : null}
						</>
					),
				},
			]}
		/>
	);
}

export function Talk({
	s,
	act,
	chat,
	explain,
}: Props & { chat: Chat; explain: () => void }) {
	const { set } = act;
	// The conversation where the agent takes care of the sign-in.
	const mine = chat.id === (s.v === 2 ? "need" : "task");
	const [details, toggle] = useState(false);
	const [other, write] = useState("");
	const [sent, add] = useState<string[]>([]);
	const entries: Entry[] = [
		...chat.messages.map((text, j) => ({
			who: j % 2 ? ("agent" as const) : ("me" as const),
			time: `13.0${j}`,
			text,
		})),
		...(mine ? s.log : chat.id === "need" ? s.need : []),
		...(mine
			? []
			: sent.map((text) => ({ who: "me" as const, time: "13.30", text }))),
	];
	const draft = mine ? s.typed : other;
	const change = (typed: string) => (mine ? set({ typed }) : write(typed));
	const send = () => {
		const text = draft.trim();
		if (!text) return;
		if (mine) return act.say(text);
		add([...sent, text]);
		write("");
	};
	const question = mine && !s.busy ? s.q : undefined;
	const working = mine && (s.busy || s.signing);
	const activity = working ? "working" : question ? "waiting" : chat.activity;
	// The latest reply is read from its beginning when it is taller than the view.
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when something is said.
	useLayoutEffect(() => {
		const pane = document.querySelector<HTMLElement>(".ah-conversation-stream");
		if (!pane) return;
		const place = () => {
			pane.scrollTop = pane.scrollHeight;
			const rows = [
				...pane.querySelectorAll<HTMLElement>("li[data-kind]"),
			].filter((e) => e.dataset.kind !== "work");
			const last = rows[rows.length - 1];
			if (!last) return;
			const over =
				last.getBoundingClientRect().top - pane.getBoundingClientRect().top;
			if (over < 0) pane.scrollTop += over - 12;
		};
		place();
		const two = requestAnimationFrame(() => requestAnimationFrame(place));
		return () => cancelAnimationFrame(two);
	}, [entries.length, s.busy, s.page, chat.id]);
	const notice = question ? (
		<OpenQuestionsNotice
			questions={[
				{
					id: question.id,
					text: question.text,
					source: "agent",
					page: { draft: "", changeDraft: () => {} },
				},
			]}
			pressed={s.open}
			onToggle={() => {
				set({ open: !s.open });
				if (!s.open) focus("[data-testid=open-question-choice]");
			}}
		/>
	) : null;
	const wakes = mine && s.wake;
	return (
		<ConversationFrame view="opened">
			<AgentHeader
				title={chat.title}
				workspaceLabel={chat.space}
				workspaceHref="/workspaces/show"
				activityLabel={label[activity]}
				activityKind={working ? "working" : "neutral"}
				controlLabel=""
				detailsExpanded={details}
				onToggleDetails={() => toggle(!details)}
				modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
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
			<ConversationStream label={chat.title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={() =>
						document.querySelector(".ah-conversation-stream")?.scrollTo(0, 1e6)
					}
					latestWorking={working}
					items={[
						...entries.map((e, i) => ({
							id: `${chat.id}-${i}`,
							kind: e.who === "me" ? "user" : "assistant",
							content: content(e, i, explain),
						})),
						...(working
							? [
									{
										id: `${chat.id}-work`,
										kind: "work",
										content: (
											<LiveWorkLine
												preview={
													s.signing && !s.busy
														? { kind: "thinking", sentence: "Odotan kirjautumista" }
														: { kind: "thinking" }
												}
											/>
										),
									},
								]
							: []),
					]}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						value={draft}
						onChange={change}
						activity={working ? "working" : "idle"}
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						onInterrupt={explain}
						selectedWorkingMode="steer"
						onModeChange={() => {}}
						beforeField={
							wakes || notice ? (
								<>
									{wakes ? (
										<BackgroundStrip
											assets={
												<WakeChip
													wakes={[
														{
															id: "wake",
															at: wakeAt(s),
															note: "Katso, onko työtilin hyväksynnästä vastattu.",
														},
													]}
													onMove={explain}
													onCancel={() => set({ wake: false })}
												/>
											}
										/>
									) : null}
									{notice}
								</>
							) : undefined
						}
					/>
				</div>
			</div>
		</ConversationFrame>
	);
}
