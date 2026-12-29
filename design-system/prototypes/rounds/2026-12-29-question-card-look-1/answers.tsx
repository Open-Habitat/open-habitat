import { Fragment, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import {
	OpenQuestionsList,
	type PanelQuestion,
} from "../../../../web/src/components/OpenQuestions";
import { TextArea } from "../../../../web/src/components/Primitives";
import { type Props, type Question, type View, questionsOf } from "./model";

export type Act = {
	answer: (q: Question, text: string) => void;
	open: (id?: string, field?: boolean) => void;
	hint: (text: string) => void;
	draft: (id: string, text: string) => void;
};
type Part = Props & { q: Question; act: Act };
const GONE = "Tuotos puuttuu tai se on poistettu.";
const longest = (q: Question) =>
	Math.max(0, ...q.options.map((o) => o.label.length));

/* ---- What only opens or tells more: links, never boxes ---- */

function ViewLink({ view, act }: { view: View; act: Act }) {
	if (view.gone)
		return (
			<span className="qp-gone" role="status">
				<Icon name="eye" />
				{GONE}
			</span>
		);
	return (
		<span className="qp-view">
			<button
				type="button"
				className="qp-link"
				onClick={() =>
					act.hint(`Näkymä ”${view.title}” avautuisi keskustelun viereen.`)
				}
			>
				<Icon name="eye" />
				<span>{view.title}</span>
			</button>
			<button
				type="button"
				className="qp-link qp-tab"
				aria-label={`Avaa uudessa välilehdessä: ${view.title}`}
				title="Avaa uudessa välilehdessä"
				onClick={() =>
					act.hint(`Näkymä ”${view.title}” avautuisi uuteen välilehteen.`)
				}
			>
				<Icon name="external" />
			</button>
		</span>
	);
}
function Read({ q, act, more }: { q: Question; act: Act; more: boolean }) {
	if (!more && !q.views?.length) return null;
	return (
		<div className="qp-read">
			{q.views?.map((view) => (
				<ViewLink key={view.title} view={view} act={act} />
			))}
			{more && (
				<button
					type="button"
					className="qp-link qp-more"
					data-more={q.id}
					aria-label={`Lisätietoa: ${q.text}`}
					onClick={() => act.open(q.id)}
				>
					<span>Lisätietoa</span>
					<Icon name="forward" />
				</button>
			)}
		</div>
	);
}

/* ---- The three directions ---- */

type Choice = {
	label: string;
	effect?: string;
	recommended: boolean;
	press: () => void;
	id: string;
};
const Mark = () => <span className="qp-mark">Suositus</span>;

/** 1: rows of one surface. The reply arrow says that the row answers. */
function Rows({ list, stacked }: { list: Choice[]; stacked: boolean }) {
	return (
		<div className="qp-rows" data-stacked={stacked || undefined}>
			{list.map((c) => (
				<button
					type="button"
					key={c.id}
					className="qp-row"
					data-answer
					onClick={c.press}
				>
					<strong>{c.label}</strong>
					{(c.effect || (stacked && c.recommended)) && (
						<span className="qp-effect">
							{stacked && c.recommended && <Mark />} {c.effect}
						</span>
					)}
					{!stacked && c.recommended && <Mark />}
					<Icon name="reply" />
				</button>
			))}
		</div>
	);
}
/** 2: a button as wide as its word, the effect always readable below it. */
function Words({ list, width }: { list: Choice[]; width: number }) {
	const bare = list.every((c) => !c.effect);
	return (
		<div
			className="qp-words"
			data-bare={bare || undefined}
			data-long={width > 22 || undefined}
			style={{ "--col": `${Math.max(104, width * 8 + 28)}px` } as never}
		>
			{list.map((c) => (
				<div className="qp-word" key={c.id}>
					<ControlButton
						size="row"
						className="qp-answer"
						data-answer
						data-recommended={c.recommended || undefined}
						aria-describedby={bare ? undefined : `${c.id}-e`}
						onPress={c.press}
					>
						{c.label}
						{bare && c.recommended && <Mark />}
					</ControlButton>
					{!bare && (
						<span className="qp-effect" id={`${c.id}-e`}>
							{c.recommended && <Mark />} {c.effect}
						</span>
					)}
				</div>
			))}
		</div>
	);
}
/** 3: the recommended answer is a full action in its own place; the others
 * are small buttons with their effect beside them. */
function Lead({ list, long }: { list: Choice[]; long: boolean }) {
	const bare = list.every((c) => !c.effect);
	return (
		<div className="qp-lead" data-bare={bare || undefined}>
			{list.map((c) =>
				c.recommended ? (
					<ControlButton
						key={c.id}
						size="row"
						className="qp-answer qp-first"
						data-answer
						onPress={c.press}
					>
						<span className="qp-first-name">
							<strong>{c.label}</strong>
							{!long && <Mark />}
						</span>
						{(c.effect || long) && (
							<span className="qp-effect">
								{long && <Mark />} {c.effect}
							</span>
						)}
					</ControlButton>
				) : (
					<div className="qp-other" key={c.id}>
						<ControlButton
							size="row"
							className="qp-answer"
							data-answer
							aria-describedby={c.effect ? `${c.id}-e` : undefined}
							onPress={c.press}
						>
							{c.label}
						</ControlButton>
						{c.effect && (
							<span className="qp-effect" id={`${c.id}-e`}>
								{c.effect}
							</span>
						)}
					</div>
				),
			)}
		</div>
	);
}

function Done({ text }: { text: string }) {
	return (
		<div className="qp-done" role="status" tabIndex={-1}>
			<Icon name="check" />
			<span>
				<strong>{text}</strong>
				<span>Vastattu. Jos muutat mielesi, lähetä viesti.</span>
			</span>
		</div>
	);
}

function Answers({ s, q, act, page }: Part & { page: boolean }) {
	const id = useId();
	const given = s.answers[q.id];
	if (given !== undefined) return <Done text={given} />;
	const list = q.options.map((o, i) => ({
		...o,
		id: `${id}-${i}`,
		recommended: q.recommended === i,
		press: () => act.answer(q, o.label),
	}));
	const draft = s.drafts[q.id]?.trim();
	const ownLabel = draft ? "Jatka omaa vastausta" : "Oma vastaus";
	// The card offers one's own words when nothing else answers there, or
	// when a started answer would otherwise be forgotten on the page.
	const offerOwn = page ? !s.field : !list.length || !!draft;
	const own = offerOwn && (
		<OwnButton v={s.v} label={ownLabel} draft={page ? undefined : draft}>
			{() => act.open(q.id, true)}
		</OwnButton>
	);
	return (
		<div className="qp-answers" role="group" aria-label={`Vastaa: ${q.text}`}>
			{list.length > 0 &&
				(s.v === 1 ? (
					<Rows
						list={list}
						stacked={
							longest(q) > 13 ||
							(list.some((c) => c.effect) &&
								list.some((c) => (c.effect?.length ?? 0) > 44))
						}
					/>
				) : s.v === 2 ? (
					<Words list={list} width={longest(q)} />
				) : (
					<Lead list={list} long={longest(q) > 22} />
				))}
			{own}
		</div>
	);
}
function OwnButton({
	v,
	label,
	draft,
	children,
}: {
	v: number;
	label: string;
	draft?: string;
	children: () => void;
}) {
	const said = draft && <span className="qp-effect qp-draft">”{draft}”</span>;
	return v === 1 ? (
		<button type="button" className="qp-row qp-own" onClick={children}>
			<Icon name="pencil" />
			<strong>{label}</strong>
			{said}
		</button>
	) : (
		<div className="qp-own-line">
			<ControlButton
				size="row"
				variant="quiet"
				className="qp-own"
				onPress={children}
			>
				<Icon name="pencil" /> {label}
			</ControlButton>
			{said}
		</div>
	);
}

/** Asking works as today: its own field, and the question stays open. */
function Ask({ s, set, q }: Part) {
	const [open, setOpen] = useState(false);
	const [text, write] = useState("");
	const [asked, add] = useState<string[]>([]);
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (open) box.current?.querySelector("textarea")?.focus();
	}, [open]);
	// One field at a time, so that a question is not sent as an answer.
	useEffect(() => {
		if (s.field) setOpen(false);
	}, [s.field]);
	if (s.answers[q.id] !== undefined) return null;
	return (
		<>
			{asked.map((line) => (
				<div className="qp-asked" key={line}>
					<strong>{line}</strong>
					<span className="qp-effect" role="status">
						Jonossa. Agentti tekee vielä muuta.
					</span>
				</div>
			))}
			{open ? (
				<div className="ah-question-field ah-question-ask-field" ref={box}>
					<TextArea
						rows={3}
						label="Kysyt agentilta. Avoin kysymys jää auki."
						value={text}
						onChange={write}
					/>
					<ControlButton
						variant="primary"
						size="row"
						className="qp-start"
						data-testid="qp-ask-send"
						isDisabled={!text.trim()}
						onPress={() => {
							add([...asked, text.trim()]);
							write("");
							setOpen(false);
						}}
					>
						Kysy
					</ControlButton>
				</div>
			) : (
				<ControlButton
					variant="quiet"
					size="row"
					className="qp-start"
					data-testid="qp-ask"
					onPress={() => {
						if (q.options.length) set({ field: false });
						setOpen(true);
					}}
				>
					<Icon name="question" /> Kysy selvennystä
				</ControlButton>
			)}
		</>
	);
}

/* ---- Card and page ---- */

function Card(p: Part) {
	return (
		<li className="qp-card" data-question={p.q.id}>
			<div className="qp-top">
				<p className="qp-text">{p.q.text}</p>
				<Read q={p.q} act={p.act} more />
			</div>
			<Answers {...p} page={false} />
		</li>
	);
}

function Page(p: Part) {
	const { s, set, q, act } = p;
	const heading = useRef<HTMLHeadingElement>(null);
	const field = useRef<HTMLDivElement>(null);
	const id = useId();
	const wasOpen = useRef(s.field);
	useEffect(() => {
		if (s.field && q.options.length && s.drafts[q.id])
			field.current?.querySelector("textarea")?.focus();
		else heading.current?.focus({ preventScroll: true });
	}, []);
	useEffect(() => {
		if (s.field && !wasOpen.current)
			field.current?.querySelector("textarea")?.focus();
		wasOpen.current = s.field;
	}, [s.field]);
	const draft = s.drafts[q.id] ?? "";
	return (
		<section className="qp-page" aria-labelledby={id}>
			<ControlButton
				size="row"
				className="qp-back"
				data-testid="qp-back"
				onPress={() => act.open()}
			>
				<Icon name="back" /> Lista
			</ControlButton>
			<h2 id={id} ref={heading} tabIndex={-1}>
				{q.text}
			</h2>
			<Read q={q} act={act} more={false} />
			<Markdown text={q.details} />
			{q.ready?.map((pair) => (
				<details key={pair.question} className="qp-ready">
					<summary>{pair.question}</summary>
					<Markdown text={pair.answer} />
				</details>
			))}
			<Ask {...p} />
			<div className="qp-decide">
				<h3>Vastauksesi</h3>
				<Answers {...p} page />
				{s.field && s.answers[q.id] === undefined && (
					<div className="ah-question-field qp-field" ref={field}>
						<TextArea
							rows={3}
							label="Vastaat. Avoin kysymys sulkeutuu."
							value={draft}
							onChange={(text) => act.draft(q.id, text)}
						/>
						<ControlButton
							variant="primary"
							size="row"
							data-testid="qp-send"
							isDisabled={!draft.trim()}
							onPress={() => act.answer(q, draft.trim())}
						>
							Lähetä vastaus
						</ControlButton>
					</div>
				)}
			</div>
		</section>
	);
}

/* ---- Today's look: the production component with the same content ---- */

function production({ s, act }: Omit<Part, "q">, q: Question): PanelQuestion {
	const given = s.answers[q.id];
	return {
		id: q.id,
		text: q.text,
		source: "agent",
		options: q.options.map((o) => o.label),
		pendingAnswer: given,
		page: {
			// The same markup as ViewHost's QuestionOfferActions.
			offers: q.views?.map((view) =>
				view.gone ? (
					<span key={view.title} role="status">
						{GONE}
					</span>
				) : (
					<div className="ah-question-offer" key={view.title}>
						<ControlButton
							size="row"
							onPress={() =>
								act.hint(`Näkymä ”${view.title}” avautuisi viereen.`)
							}
						>
							<Icon name="external" /> {view.title}
						</ControlButton>
						<ControlButton
							size="row"
							variant="quiet"
							aria-label={`Avaa uudessa välilehdessä: ${view.title}`}
							onPress={() =>
								act.hint(`Näkymä ”${view.title}” avautuisi uuteen välilehteen.`)
							}
						>
							<Icon name="external" />
						</ControlButton>
					</div>
				),
			),
			details: q.details,
			effects: q.options.map((o) => o.effect ?? ""),
			recommended: q.recommended,
			ready: q.ready,
			draft: s.drafts[q.id] ?? "",
			changeDraft: (text) => act.draft(q.id, text),
			changeAskDraft: () => {},
			send:
				given === undefined ? (text: string) => act.answer(q, text) : undefined,
		},
	};
}
export function Today(p: Omit<Part, "q"> & { cards?: boolean }) {
	return (
		<OpenQuestionsList
			questions={questionsOf(p.s).map((q) => production(p, q))}
			selected={p.cards ? undefined : p.s.page}
			onSelect={(id) => p.act.open(id)}
		/>
	);
}

export function Questions(p: Omit<Part, "q">) {
	const list = questionsOf(p.s);
	const q = list.find((x) => x.id === p.s.page);
	let body: ReactNode;
	if (p.s.now) body = <Today {...p} />;
	else if (q) body = <Page {...p} q={q} key={q.id} />;
	else
		body = (
			<ul className="qp-list">
				{list.map((x) => (
					<Card {...p} q={x} key={x.id} />
				))}
			</ul>
		);
	return (
		<>
			<div className="qp" data-look={p.s.now ? "now" : p.s.v}>
				<Fragment key={`${p.s.at}-${p.s.now}`}>{body}</Fragment>
			</div>
			{/* Today's cards at the same width, unseen, only to be measured. */}
			<div className="measure" inert aria-hidden="true">
				<Today {...p} cards />
			</div>
		</>
	);
}
