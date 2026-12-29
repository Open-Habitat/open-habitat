import {
	type KeyboardEvent,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { splitAttachments } from "../../../../web/src/components/AttachmentChips";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { allSources, answerSources, speech } from "./field-data";
import type { Props, Question } from "./model";
import type { Act } from "./page";

const noop = () => {};
/** The production message field on the question's page, in the three ways the
 * round's Kenttä switch compares. `ask` is the clarification's field. */
export function Field({
	s,
	q,
	act,
	ask,
}: Props & { q: Question; act: Act; ask?: boolean }) {
	const value = (ask ? s.asks : s.drafts)[q.id] ?? "";
	const same = s.f === 1;
	const open = s.field === (ask ? "ask" : "own");
	const box = useRef<HTMLDivElement>(null);
	const [row, setRow] = useState<Element | null>(null);
	const [doubt, setDoubt] = useState(false);
	const [mode, setMode] = useState<"steer" | "follow_up">("steer");
	const [busy, setBusy] = useState(false);
	const { text, attachments } = splitAttachments(value);
	const ready = !!value.trim() || busy;
	const sources = useMemo(
		() => (ask ? undefined : same ? allSources(act.hint) : answerSources),
		[ask, same],
	);
	useLayoutEffect(
		() => setRow(box.current?.querySelector(".ah-crow") ?? null),
		[same],
	);
	useEffect(() => {
		if (!open) return;
		const el = box.current?.querySelector("textarea");
		if (el && document.activeElement !== el) {
			el.focus({ preventScroll: true });
			el.setSelectionRange(el.value.length, el.value.length);
		}
		box.current?.scrollIntoView({ block: "nearest" });
	}, [open]);
	const change = (next: string) => {
		setDoubt(false);
		(ask ? act.askDraft : act.draft)(q.id, next);
	};
	const send = (whole = value) => {
		const clean = whole.trim();
		if (!clean) return;
		if (ask) act.ask(q, clean);
		else if (same && /^[/!]/.test(clean))
			act.hint(
				"Komento menisi keskusteluun eikä vastaukseksi. Kysymys jäisi auki.",
			);
		else if (/\?\s*$/.test(splitAttachments(clean).text) && !doubt)
			setDoubt(true);
		else act.answer(q, clean);
	};
	/** Enter writes a line in an answer; an open list still takes it. */
	const keys = (e: KeyboardEvent) => {
		if (ask || same || e.key !== "Enter" || e.nativeEvent.isComposing) return;
		if (!(e.target instanceof HTMLTextAreaElement)) return;
		if (e.ctrlKey || e.metaKey) return;
		if (e.target.getAttribute("aria-activedescendant")) return;
		e.stopPropagation();
	};
	const mentions = !ask && !same && /(^|\s)\/[\w:.-]{2,}/.test(text);
	const hint = doubt
		? "Oliko tämä kysymys agentille? Vastaus sulkee avoimen kysymyksen."
		: ask
			? "Kysymys jää auki. Enter lähettää."
			: same
				? "Vastaus sulkee kysymyksen. Enter lähettää."
				: mentions
					? "Agentti näkee taidon nimen ja voi käyttää sitä. Komentoa ei ajeta."
					: "Vastaus sulkee kysymyksen. Enter vaihtaa riviä.";
	return (
		<div
			className="qp-form"
			data-field={s.f}
			data-ask={ask || undefined}
			data-rest={(!open && !busy) || undefined}
			data-ready={ready || undefined}
			data-doubt={doubt || undefined}
			ref={box}
			onKeyDownCapture={keys}
			onClickCapture={(e) => {
				// Taidot writes a mention at the caret; production's button would
				// put a command at the start of the text.
				if (same || !(e.target as Element).closest("[data-testid=command-palette]"))
					return;
				e.stopPropagation();
				const el = box.current?.querySelector("textarea");
				if (!el) return;
				el.focus();
				const at = el.selectionStart;
				const pad = at > 0 && !/\s/.test(el.value[at - 1]) ? " " : "";
				document.execCommand("insertText", false, `${pad}/`);
			}}
			onFocus={() => {
				if (!open) act.field(ask ? "ask" : "own");
			}}
			onBlur={(e) => {
				// The light field folds back when it was left empty.
				if (s.f !== 3 || ask || ready || !document.hasFocus()) return;
				if (e.currentTarget.contains(e.relatedTarget)) return;
				if (!q.options.length) return;
				act.field();
			}}
		>
			<Composer
				value={value}
				onChange={change}
				csrf="example"
				speech={speech}
				onDictating={setBusy}
				sources={sources}
				activity={same ? "working" : "idle"}
				selectedWorkingMode={mode}
				onModeChange={setMode}
				onInterrupt={
					same ? () => act.hint("Agentin työ pysähtyisi.") : undefined
				}
				shell={
					same && !ask
						? {
								workspaceLabel: "~/kevatnayttely",
								onRun: () =>
									act.hint(
										"Komento ajettaisiin työtilassa. Kysymys jäisi auki.",
									),
								onStop: noop,
							}
						: undefined
				}
				idlePlaceholder={ask ? "Kysy agentilta" : "Vastaa omin sanoin"}
				field={{
					label: `${ask ? "Selvennyspyyntö kysymykseen" : "Vastaus kysymykseen"}: ${q.text}`,
					testId: ask ? "qp-ask-input" : "qp-own-input",
				}}
				onSendNow={send}
				onSteer={send}
				onFollowUp={send}
			/>
			{row &&
				(!same || doubt) &&
				createPortal(
					<span className="qp-send">
						{doubt && (
							<ControlButton
								size="row"
								data-testid="qp-was-question"
								onPress={() => {
									act.draft(q.id, "");
									act.ask(q, value.trim());
								}}
							>
								Kysy agentilta
							</ControlButton>
						)}
						<ControlButton
							size="row"
							variant={ready && !ask ? "primary" : "secondary"}
							data-testid={ask ? "qp-ask-send" : "qp-send"}
							isDisabled={!ready}
							onPress={() =>
								// The field's own send also ends a dictation first.
								doubt
									? send()
									: box.current
											?.querySelector<HTMLElement>(".ah-crow-send")
											?.click()
							}
						>
							{ask ? "Kysy" : doubt ? "Lähetä vastauksena" : "Lähetä vastaus"}
						</ControlButton>
					</span>,
					row,
				)}
			<p className="qp-hint" role={doubt ? "status" : undefined}>
				{hint}
				{attachments.length > 0 && !doubt && !ask && (
					<> Liite lähtee vastauksen mukana.</>
				)}
			</p>
		</div>
	);
}
