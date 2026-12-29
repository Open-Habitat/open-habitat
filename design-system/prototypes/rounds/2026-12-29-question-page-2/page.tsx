import {
	Fragment,
	type KeyboardEvent,
	type ReactNode,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import {
	AttachmentChips,
	splitAttachments,
} from "../../../../web/src/components/AttachmentChips";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import {
	OpenQuestionsList,
	type PanelQuestion,
} from "../../../../web/src/components/OpenQuestions";
import { Field } from "./field";
import {
	type Exchange,
	type Writing,
	live,
	type Props,
	type Question,
	questionsOf,
	type View,
} from "./model";

export type Act = {
	answer: (q: Question, text: string, row?: boolean) => void;
	ask: (q: Question, text: string) => void;
	open: (id?: string, field?: Writing) => void;
	field: (field?: Writing) => void;
	hint: (text: string) => void;
	draft: (id: string, text: string) => void;
	askDraft: (id: string, text: string) => void;
	toMessage: (id: string, text: string) => void;
};
type Part = Props & { q: Question; act: Act };
const GONE = "Tuotos puuttuu tai se on poistettu.";

/* ---- Links: what opens or leads somewhere, as chosen in round 1 ---- */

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
function Read({ q, act, more }: { q: Question; act: Act; more?: boolean }) {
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
const Back = ({ act }: { act: Act }) => (
	<button
		type="button"
		className="qp-link qp-back"
		data-testid="qp-back"
		aria-label="Takaisin kysymysten listaan"
		onClick={() => act.open()}
	>
		<Icon name="back" />
		<span>Lista</span>
	</button>
);

/* ---- Answers: rows of one surface, as chosen in round 1 ---- */

let pen: CanvasRenderingContext2D | null | undefined;
function wide(text: string, font: string) {
	pen ??= document.createElement("canvas").getContext("2d");
	if (!pen) return text.length * 8;
	pen.font = font;
	return pen.measureText(text).width;
}
/** The effect is beside its answer when every row fits on one line. */
function useOneLine(q: Question) {
	const box = useRef<HTMLDivElement>(null);
	const [one, set] = useState(false);
	useLayoutEffect(() => {
		const el = box.current;
		if (!el) return;
		const measure = () => {
			const family = getComputedStyle(el).fontFamily;
			const most = (texts: string[], font: string) =>
				Math.max(0, ...texts.map((t) => wide(t, `${font} ${family}`)));
			const size = matchMedia("(max-width:800px)").matches ? 14 : 13.5;
			const label = most(
				q.options.map((o) => o.label),
				`600 ${size}px`,
			);
			const effect = most(
				q.options.map((o) => o.effect ?? ""),
				"400 12.5px",
			);
			const mark = q.recommended === undefined ? 0 : 70;
			set(label + effect + mark + 100 <= el.clientWidth);
		};
		measure();
		const watch = new ResizeObserver(measure);
		watch.observe(el);
		document.fonts.ready.then(measure);
		return () => watch.disconnect();
	}, [q]);
	return [box, one] as const;
}
const Mark = () => <span className="qp-mark">Suositus</span>;
function Rows({ q, act }: { q: Question; act: Act }) {
	const [box, one] = useOneLine(q);
	if (!q.options.length) return null;
	return (
		<div className="qp-rows" data-stacked={!one || undefined} ref={box}>
			{q.options.map((o, i) => {
				const best = q.recommended === i;
				return (
					<button
						type="button"
						key={o.label}
						className="qp-row"
						data-answer
						onClick={() => act.answer(q, o.label, true)}
					>
						<strong>{o.label}</strong>
						{(o.effect || (!one && best)) && (
							<span className="qp-effect">
								{!one && best && <Mark />} {o.effect}
							</span>
						)}
						{one && best && <Mark />}
						<Icon name="reply" />
					</button>
				);
			})}
		</div>
	);
}

/** Own words a pressed row or a withdrawal left behind are never lost. */
function Leftover({ q, text, act }: { q: Question; text: string; act: Act }) {
	return (
		<div className="qp-leftover">
			<span>Oma tekstisi jäi lähettämättä:</span>
			<div className="qp-unsent">
				<Sent value={text} />
			</div>
			<button
				type="button"
				className="qp-link"
				data-testid="qp-to-message"
				onClick={() => act.toMessage(q.id, text)}
			>
				<Icon name="message" />
				<span>Siirrä viestikenttään</span>
			</button>
		</div>
	);
}
function Done({ s, q, act }: Part) {
	const given = s.answers[q.id];
	const last = useRef(given);
	if (given !== undefined) last.current = given;
	return (
		<div className="qp-done" role="status" tabIndex={-1}>
			<Icon name="check" />
			<div>
				<strong>
					<Sent value={last.current ?? ""} />
				</strong>
				<span>Vastattu. Jos muutat mielesi, lähetä viesti.</span>
				{s.left[q.id] && <Leftover q={q} text={s.left[q.id]} act={act} />}
			</div>
		</div>
	);
}
/** The answers close and the given one opens in the same surface. */
function Swap({ children, ...p }: Part & { children: ReactNode }) {
	const given = p.s.answers[p.q.id] !== undefined;
	return (
		<div className="qp-swap" role="group" aria-label={`Vastaa: ${p.q.text}`}>
			<div className="qp-pane" data-open={!given || undefined} inert={given}>
				<div className="qp-answers">{children}</div>
			</div>
			<div className="qp-pane" data-open={given || undefined} inert={!given}>
				<div>
					<Done {...p} />
				</div>
			</div>
		</div>
	);
}

/* ---- One's own words ---- */

/** A draft on one line: its words, or what is attached when there are none. */
function useSaid(draft = "") {
	const { text, attachments } = splitAttachments(draft);
	const words = text.trim().replace(/\s+/g, " ");
	if (words) return `”${words}”`;
	return attachments.map((a) => a.name).join(", ");
}
function Sent({ value }: { value: string }) {
	const { text, attachments } = splitAttachments(value);
	return (
		<>
			{text}
			<AttachmentChips attachments={attachments} />
		</>
	);
}

/** The list's last row. In Kenttä 1 and 2 it opens into the field, in 3 the
 * row is the field, one line high until it is used. */
function OwnRow(p: Part) {
	const { s, q, act } = p;
	const only = !q.options.length;
	const open = s.field === "own";
	const said = useSaid(s.drafts[q.id]);
	if (s.f === 3 || only)
		return (
			<div className="qp-own-row" data-light>
				<Field {...p} />
			</div>
		);
	return (
		<div className="qp-own-row">
			<button
				type="button"
				className="qp-row qp-own"
				data-testid="qp-own"
				aria-expanded={open}
				onClick={() => act.field(open ? undefined : "own")}
			>
				<Icon name="pencil" />
				<strong>{said && !open ? "Jatka omaa vastausta" : "Oma vastaus"}</strong>
				{said && !open && <span className="qp-effect qp-draft">{said}</span>}
				<Icon name="down" />
			</button>
			{open && <Field {...p} />}
		</div>
	);
}

/* ---- Asking: a different place, colour, key and button ---- */

function Ask(p: Part) {
	const { s, q, act } = p;
	const open = s.field === "ask";
	if (s.answers[q.id] !== undefined || q.withdrawn) return null;
	return (
		<div className="qp-ask">
			<button
				type="button"
				className="qp-link"
				data-testid="qp-ask"
				aria-expanded={open}
				onClick={() => act.field(open ? undefined : "ask")}
			>
				<Icon name="question" />
				<span>
					{s.asks[q.id]?.trim() && !open
						? "Jatka selvennyspyyntöä"
						: "Kysy selvennystä"}
				</span>
			</button>
			{open && (
				<div className="qp-ask-form">
					<Field {...p} ask />
				</div>
			)}
		</div>
	);
}
const Reply = ({ x }: { x: Exchange }) =>
	x.reply ? (
		<Markdown text={x.reply} />
	) : (
		<p className="qp-status" role="status">
			{x.state === "working"
				? "Agentti sai kysymyksesi."
				: "Jonossa. Agentti tekee vielä muuta."}
		</p>
	);
function Folded({ x, open }: { x: Exchange; open?: boolean }) {
	return (
		<details className="qp-fold" open={open}>
			<summary>
				<span>{x.text}</span>
			</summary>
			<Reply x={x} />
		</details>
	);
}
/** 1: only the newest is in the way of the answers. 2: each is a line, the
 * newest open. 3: all open, as a conversation, since nothing is below them. */
function Thread({ v, q }: { v: number; q: Question }) {
	const list = q.thread ?? [];
	if (!list.length) return null;
	const older = list.slice(0, -1);
	const newest = list[list.length - 1];
	return (
		<section className="qp-thread" aria-label="Selvennykset">
			{v === 3 ? (
				list.map((x) => (
					<div className="qp-said" key={x.text}>
						<strong>{x.text}</strong>
						<Reply x={x} />
					</div>
				))
			) : v === 2 ? (
				list.map((x) => (
					<Folded
						key={`${x.text}${x === newest}`}
						x={x}
						open={x === newest}
					/>
				))
			) : (
				<>
					{older.length > 0 && (
						<details className="qp-fold qp-older">
							<summary data-testid="qp-older">
								<span>
									{older.length === 1
										? "1 aiempi selvennys"
										: `${older.length} aiempaa selvennystä`}
								</span>
							</summary>
							{older.map((x) => (
								<div className="qp-said" key={x.text}>
									<strong>{x.text}</strong>
									<Reply x={x} />
								</div>
							))}
						</details>
					)}
					<div className="qp-said">
						<strong>{newest.text}</strong>
						<Reply x={newest} />
					</div>
				</>
			)}
		</section>
	);
}

/* ---- The page ---- */

function Changed({ q }: { q: Question }) {
	if (q.prior === undefined || q.prior === q.recommended) return null;
	return (
		<p className="qp-status" role="status">
			Suositus muuttui. Aiempi suositus: {q.options[q.prior].label}
		</p>
	);
}
function Withdrawn({ s, q, act }: Part) {
	return (
		<div className="qp-withdrawn" role="status">
			<strong>Agentti perui kysymyksen.</strong>
			<Markdown text={q.withdrawn ?? ""} />
			{s.drafts[q.id]?.trim() && (
				<Leftover q={q} text={s.drafts[q.id].trim()} act={act} />
			)}
		</div>
	);
}
function Decide(p: Part) {
	const { s, q, act } = p;
	const id = useId();
	const given = s.answers[q.id] !== undefined;
	const dock = s.v === 3;
	if (q.withdrawn)
		return (
			<div className="qp-decide">
				<Withdrawn {...p} />
			</div>
		);
	return (
		<section className="qp-decide" aria-labelledby={id}>
			<h3 id={id} className={dock ? "qp-unseen" : undefined}>
				Vastauksesi
			</h3>
			{!given && <Changed q={q} />}
			<Swap {...p}>
				<div className="qp-options">
					<Rows q={q} act={act} />
				</div>
				<OwnRow {...p} />
			</Swap>
		</section>
	);
}

function Page(p: Part) {
	const { s, q, act } = p;
	const root = useRef<HTMLElement>(null);
	const heading = useRef<HTMLHeadingElement>(null);
	const id = useId();
	const [narrow, setNarrow] = useState(false);
	useLayoutEffect(() => {
		if (!s.field) heading.current?.focus({ preventScroll: true });
		const el = root.current;
		if (!el) return;
		const tell = () => setNarrow(el.clientWidth < 600);
		tell();
		const watch = new ResizeObserver(tell);
		watch.observe(el);
		return () => watch.disconnect();
	}, []);
	// A reply arriving above the answers must not move them under the pointer.
	const seen = useRef<{ replies: number; top?: number }>({ replies: -1 });
	const replies = q.thread?.filter((x) => x.reply).length ?? 0;
	useLayoutEffect(() => {
		const box = root.current?.closest<HTMLElement>(".ah-question-panel-body");
		const answers = root.current?.querySelector(".qp-decide");
		if (!box || !answers) return;
		const place = () => {
			const a = answers.getBoundingClientRect();
			const b = box.getBoundingClientRect();
			seen.current.top =
				a.top < b.bottom && a.bottom > b.top ? a.top : undefined;
		};
		const { replies: before, top } = seen.current;
		if (before >= 0 && before !== replies && top !== undefined)
			box.scrollTop += answers.getBoundingClientRect().top - top;
		seen.current.replies = replies;
		place();
		box.addEventListener("scroll", place, { passive: true });
		return () => box.removeEventListener("scroll", place);
	});
	const title = (
		<h2 id={id} ref={heading} tabIndex={-1}>
			{q.text}
		</h2>
	);
	const text = (
		<>
			{q.details && <Markdown text={q.details} />}
			<Thread v={s.v} q={q} />
			<Ask {...p} />
		</>
	);
	const common = {
		ref: root,
		className: "qp-page",
		"data-v": s.v,
		"aria-labelledby": id,
	};
	if (s.v === 1)
		return (
			<section {...common}>
				<Back act={act} />
				{title}
				<Read q={q} act={act} />
				{text}
				<Decide {...p} />
			</section>
		);
	if (s.v === 2)
		return (
			<section {...common}>
				<div className="qp-text-side">
					<Back act={act} />
					{title}
					<Read q={q} act={act} />
					{text}
				</div>
				<div className="qp-answer-side">
					<Decide {...p} />
				</div>
			</section>
		);
	// On a phone the keyboard and the answers would leave no room for the
	// question being written, so the answers step aside while asking.
	const aside = narrow && s.field === "ask" && s.answers[q.id] === undefined;
	return (
		<section {...common}>
			<div className="qp-bar">
				<Back act={act} />
				<Read q={q} act={act} />
			</div>
			<div className="qp-scroll">
				<div className="qp-column">
					{title}
					{text}
				</div>
			</div>
			<div className="qp-dock">
				{aside ? (
					<button
						type="button"
						className="qp-link qp-show"
						data-testid="qp-show-answers"
						onClick={() => act.field()}
					>
						<Icon name="up" />
						<span>Näytä vastaukset</span>
					</button>
				) : (
					<Decide {...p} />
				)}
			</div>
		</section>
	);
}

/* ---- The list the way back leads to: round 1's chosen cards ---- */

function Card(p: Part) {
	const { s, q, act } = p;
	const draft = useSaid(s.drafts[q.id]);
	return (
		<li className="qp-card" data-question={q.id}>
			<div className="qp-top">
				<p className="qp-text">{q.text}</p>
				<Read q={q} act={act} more />
			</div>
			{q.withdrawn ? (
				<Withdrawn {...p} />
			) : (
				<Swap {...p}>
					<Rows q={q} act={act} />
					{(draft || !q.options.length) && (
						<button
							type="button"
							className="qp-row qp-own"
							onClick={() => act.open(q.id, "own")}
						>
							<Icon name="pencil" />
							<strong>{draft ? "Jatka omaa vastausta" : "Oma vastaus"}</strong>
							{draft && <span className="qp-effect qp-draft">{draft}</span>}
						</button>
					)}
				</Swap>
			)}
		</li>
	);
}

/* ---- Today's page: the production component with the same content ---- */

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
			offers: q.views?.map((view) => (
				<div className="ah-question-offer" key={view.title}>
					<ControlButton
						size="row"
						onPress={() => act.hint(`Näkymä ”${view.title}” avautuisi viereen.`)}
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
			)),
			details: q.details,
			effects: q.options.map((o) => o.effect ?? ""),
			recommended: q.recommended,
			recommendationChanged: q.prior !== undefined,
			priorRecommendation: q.prior,
			withdrawn: q.withdrawn,
			thread: q.thread?.map((x, i) => ({
				id: String(i),
				text: x.text,
				state: x.state,
				reply: x.reply,
				reply_id: x.reply && String(i),
			})),
			draft: s.drafts[q.id] ?? "",
			changeDraft: (text) => act.draft(q.id, text),
			askDraft: s.asks[q.id] ?? "",
			changeAskDraft: (text) => act.askDraft(q.id, text),
			askObserved: !s.asks[q.id] && !!s.asked[q.id]?.length,
			ask: (text) => act.ask(q, text),
			send:
				given === undefined ? (text: string) => act.answer(q, text) : undefined,
		},
	};
}

export function Questions(p: Omit<Part, "q">) {
	const { s, act } = p;
	const list = questionsOf(s).map((q) => live(s, q));
	const q = list.find((x) => x.id === s.page);
	const keys = (e: KeyboardEvent) => {
		// Escape in a field closes the field, not the whole panel.
		if (e.key !== "Escape" || !s.field || s.now) return;
		if (!(e.target instanceof HTMLTextAreaElement) || e.defaultPrevented) return;
		e.preventDefault();
		e.stopPropagation();
		const back = s.field === "ask" ? "qp-ask" : "qp-own";
		act.field();
		e.target.blur();
		requestAnimationFrame(() =>
			document.querySelector<HTMLElement>(`[data-testid=${back}]`)?.focus(),
		);
	};
	return (
		<div className="qp" onKeyDown={keys}>
			<Fragment key={`${s.at}-${s.now}`}>
				{s.now ? (
					<OpenQuestionsList
						questions={list.map((x) => production(p, x))}
						selected={s.page}
						onSelect={(id) => act.open(id)}
					/>
				) : q ? (
					<Page {...p} q={q} key={q.id} />
				) : (
					<ul className="qp-list">
						{list.map((x) => (
							<Card {...p} q={x} key={x.id} />
						))}
					</ul>
				)}
			</Fragment>
		</div>
	);
}
