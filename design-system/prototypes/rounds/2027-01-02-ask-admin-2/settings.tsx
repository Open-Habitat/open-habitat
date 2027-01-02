import {
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useState,
} from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { createPortal } from "react-dom";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import {
	ConnectDialog,
	IntegrationsOverview,
	ProviderMark,
} from "../../../../web/src/components/Integrations";
import { Surface } from "../../../../web/src/components/Surface";
import {
	code,
	device,
	focus,
	levelNames,
	link,
	list,
	type Ms,
	microsoft,
	type Props,
	person,
} from "./model";
import { LetterBox } from "./letter";
import { Questions } from "./questions";
import { request } from "./story";

/** Places children beside something the production component draws, so the
 * dialog and the page stay the real ones. */
function Slot({
	before,
	after,
	children,
}: {
	before?: string;
	after?: string;
	children: ReactNode;
}) {
	const [box] = useState(() => {
		const div = document.createElement("div");
		div.className = "aa-slot";
		return div;
	});
	useLayoutEffect(() => {
		const place = () => {
			const found = document.querySelectorAll(`.product ${before ?? after}`);
			const at = found[found.length - 1];
			if (!at) return;
			if (before && at.previousSibling !== box) at.before(box);
			if (after && at.nextSibling !== box) at.after(box);
		};
		place();
		const watch = new MutationObserver(place);
		watch.observe(document.querySelector(".product") ?? document.body, {
			childList: true,
			subtree: true,
		});
		return () => {
			watch.disconnect();
			box.remove();
		};
	}, [box, before, after]);
	return createPortal(children, box);
}

/** An agent can take the matter: one is connected and the site allows it. */
const helps = (s: Props["s"]) => !s.now && s.at !== "noagent";

/** Round 1's message in the dialog, for a person who sends it oneself. */
function Panel({ s, act, begin, close }: Props & { begin: () => void; close: () => void }) {
	const { set } = act;
	const letter = request(s.level, "");
	useEffect(() => {
		focus("[data-testid=ask-title]");
	}, []);
	return (
		<div className="aa-panel" data-testid="ask-panel">
			<p className="ig-h" tabIndex={-1} data-testid="ask-title">
				Viesti pääkäyttäjälle
				<span className={`ig-lv ${s.level === "full" ? "full" : "narrow"}`}>
					{levelNames[s.level]}
				</span>
			</p>
			<LetterBox
				letter={letter}
				copied={s.copied}
				onCopy={(copied) => set({ copied, asked: s.level })}
			/>
			<p className="ig-p" role="status" data-testid="ask-next">
				{s.copied
					? "Lähetä se pääkäyttäjälle. Kun hän on hyväksynyt, yhdistä tili uudelleen. Taso on silloin valmiiksi valittuna."
					: "Habitat ei lähetä mitään itse."}
			</p>
			<p className="ig-p">
				Oletko itse pääkäyttäjä?{" "}
				<button
					type="button"
					className="aa-link"
					data-testid="ask-admin"
					onClick={() => set({ outside: "admin" })}
				>
					Avaa hyväksyntäsivu
				</button>
			</p>
			<div className="ig-row">
				{s.stage === "code" ? (
					<ControlButton
						data-testid="ask-back"
						size="page"
						variant="secondary"
						onPress={() => {
							set({ message: false });
							focus("[data-testid=ask-open]");
						}}
					>
						Takaisin koodiin
					</ControlButton>
				) : s.stage === "failed" ? (
					<ControlButton
						data-testid="ask-retry"
						size="page"
						variant="secondary"
						onPress={begin}
					>
						Aloita alusta
					</ControlButton>
				) : null}
				<ControlButton
					data-testid="ask-done"
					size="page"
					variant={s.copied ? "primary" : "secondary"}
					onPress={close}
				>
					{s.copied ? "Valmis" : "Sulje"}
				</ControlButton>
			</div>
		</div>
	);
}

/** One line in the place of today's sentence about approval. */
function Line({ s, act }: Props) {
	const agent = helps(s) && s.v === 1;
	return (
		<div className="aa-line" data-testid="ask-line">
			<p className="ig-fine">
				{s.stage === "failed" ? "Pyysikö" : "Pyytääkö"} Microsoft pääkäyttäjän
				hyväksyntää?{" "}
				{agent ? null : (
					<button
						type="button"
						className="aa-link"
						data-testid="ask-open"
						onClick={() => act.set({ message: true })}
					>
						Näytä viesti hänelle
					</button>
				)}
			</p>
			{agent ? (
				<div className="aa-choice">
					<ControlButton
						data-testid="agent-take"
						size="row"
						variant="secondary"
						onPress={() => act.go("ask")}
					>
						<Icon name="message" />
						Anna agentin hoitaa
					</ControlButton>
					<button
						type="button"
						className="aa-link aa-quiet"
						data-testid="ask-open"
						onClick={() => act.set({ message: true })}
					>
						Näytä viesti
					</button>
				</div>
			) : null}
		</div>
	);
}

/** Direction 3: the unfinished connection on the page. What it says of the
 * agent comes from the agent's conversation: its open question, its wake, or the
 * one line in which the agent tells how the request ended. */
function Unfinished({ s, act, begin }: Props & { begin: () => void }) {
	const { set } = act;
	const ready = s.task && s.approved;
	const state = s.busy
		? "Agentti hoitaa pyyntöä."
		: ready
			? `${s.who.split(" ")[0] || "Pääkäyttäjä"} hyväksyi pyynnön. Voit jatkaa.`
			: s.step === "refused"
				? `${s.who.split(" ")[0] || "Pääkäyttäjä"} ei hyväksynyt pyyntöä.`
			: s.step === "self"
				? "Avaa hyväksyntäsivu keskustelusta. Jatka sitten tästä."
				: s.q
					? "Agentti kysyy sinulta."
					: s.wake
						? `Agentti palaa asiaan ${s.day === "monday" ? "to 14.1." : "ma 11.1."} klo 9.`
						: s.task
							? "Agentti vastasi keskustelussa."
							: "Kirjautuminen jäi kesken.";
	const talk = () => {
		set({ page: "talk", current: "task", open: false });
		focus("[data-testid=message-input]");
	};
	return (
		<Surface
			as="article"
			pad="none"
			className="ig-card aa-card"
			aria-label="Microsoft 365, kirjautuminen kesken"
			data-testid="ask-card"
		>
			<div className="ig-acc">
				<ProviderMark provider="microsoft" />
				<div>
					<span className="ig-rn">
						Microsoft 365 <span className="aa-level">{levelNames[s.level]}</span>
					</span>
					<span className="ig-meta" role="status" data-testid="ask-card-state">
						{state}
					</span>
				</div>
				{!s.task && helps(s) ? (
					<ControlButton
						data-testid="agent-take"
						size="row"
						variant="primary"
						onPress={() => act.go("ask")}
					>
						Anna agentin hoitaa hyväksyntä
					</ControlButton>
				) : null}
				{s.task ? (
					<ControlButton
						data-testid="card-talk"
						size="row"
						variant={s.step === "self" ? "secondary" : "quiet"}
						onPress={talk}
					>
						Avaa keskustelu
					</ControlButton>
				) : null}
				{!s.task || ready || s.step === "self" ? (
					<ControlButton
						data-testid="ask-continue"
						size="row"
						variant={ready ? "primary" : "secondary"}
						onPress={begin}
					>
						{s.task ? "Jatka yhdistämistä" : "Yritä uudelleen"}
					</ControlButton>
				) : null}
				<ControlButton
					data-testid="ask-remove"
					size="row"
					variant="quiet"
					presentation="icon"
					aria-label="Poista kesken jäänyt yhteys"
					onPress={() => {
						set({ left: false });
						focus(
							"[data-testid=integration-tile-microsoft] [data-testid=integration-connect-open]",
						);
					}}
				>
					<Icon name="cross" />
				</ControlButton>
			</div>
			{s.task && s.q && !s.busy ? (
				<div className="aa-card-question">
					<Questions s={s} act={act} />
				</div>
			) : null}
			{s.task ? null : (
				<p className="aa-card-foot">
					{helps(s) ? "Tai lähetä pyyntö itse: " : "Pyysikö Microsoft pääkäyttäjän hyväksyntää? "}
					<button
						type="button"
						className="aa-link aa-quiet"
						data-testid="ask-open"
						onClick={() => set({ message: true, copied: "" })}
					>
						Näytä viesti
					</button>
				</p>
			)}
		</Surface>
	);
}

/** Tiedot agenteille with the production page and sign-in dialog. */
export function Connections(p: Props) {
	const { s, act } = p;
	const { set } = act;
	const explain = () => set({ hint: "Kokeilussa on mukana vain Microsoft 365." });
	const begin = () => {
		set({
			stage: "starting",
			message: false,
			copied: "",
			expires: new Date(Date.now() + 15 * 60000 - 1000).toISOString(),
		});
		act.later(() => set({ stage: "code" }));
	};
	const close = () => {
		const left =
			!s.now && s.v === 3 && !s.connected && (s.left || ["code", "failed"].includes(s.stage));
		const done = s.stage === "done" && s.v === 3 && s.task;
		set({ stage: "none", message: false, copied: "", left });
		if (done) act.go("done");
		focus(
			left
				? s.task
					? "[data-testid=ask-continue]"
					: s.at === "noagent"
						? "[data-testid=ask-continue]"
						: "[data-testid=agent-take]"
				: s.connected
					? "[data-testid=integration-account-microsoft]"
					: "[data-testid=integration-tile-microsoft] [data-testid=integration-connect-open]",
		);
	};
	// The production level choice keeps its own state; the round presses the
	// level asked before when the choice opens, and reads it from there.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only when it opens; afterwards the person moves it.
	useLayoutEffect(() => {
		if (s.stage !== "intro") return;
		const press = () => {
			const radio = document.querySelector<HTMLInputElement>(
				`.product .ig-levels input[value=${s.level}]`,
			);
			if (radio && !radio.checked) radio.click();
			return !!radio;
		};
		if (!press()) requestAnimationFrame(press);
	}, [s.stage]);
	useEffect(() => {
		if (s.stage !== "intro") return;
		const read = () => {
			const chosen = document.querySelector<HTMLElement>(
				".product .ig-level[data-selected]",
			);
			const level = chosen?.dataset.testid?.split("-").pop() as Ms | undefined;
			if (level && level !== s.level) set({ level, copied: "" });
		};
		const watch = new MutationObserver(read);
		watch.observe(document.querySelector(".product") ?? document.body, {
			attributeFilter: ["data-selected"],
			subtree: true,
		});
		return () => watch.disconnect();
	});
	const accounts = list(s.mail, s.connected);
	return (
		<>
			<IntegrationsOverview
				list={accounts}
				checking={new Set()}
				onCheck={explain}
				onConnect={(provider) =>
					provider.id === "microsoft"
						? set({ stage: "intro", message: false, copied: "" })
						: explain()
				}
				onSignInAgain={explain}
				onChangeLevel={explain}
				onRemove={explain}
			/>
			{s.left && !s.connected ? (
				<Slot before=".ig-main > .ig-h3">
					<Unfinished {...p} begin={begin} />
				</Slot>
			) : null}
			{s.stage !== "none" || s.message ? (
				<UNSAFE_PortalProvider
					getContainer={() => document.querySelector<HTMLElement>(".product")}
				>
					<ConnectDialog
						provider={microsoft}
						level={s.level}
						accounts={accounts.accounts}
						stage={
							s.stage === "intro" || s.stage === "none"
								? { stage: "intro" }
								: {
										stage: "login",
										view: {
											schema_version: 1,
											provider: "microsoft",
											...(s.stage === "starting"
												? { state: "starting" }
												: s.stage === "code"
													? {
															state: "device_code",
															user_code: code,
															verification_uri: device,
															expires_at:
																s.expires ||
																new Date(Date.now() + 14 * 60000).toISOString(),
														}
													: s.stage === "done"
														? { state: "completed", address: person }
														: { state: "failed", failure: s.failure }),
										},
									}
						}
						onContinue={begin}
						onPassword={explain}
						onPaste={explain}
						onFolders={explain}
						onRestart={begin}
						onClose={close}
					/>
				</UNSAFE_PortalProvider>
			) : null}
			{s.message ? (
				<Slot before=".ig-flow > :first-child:not(.aa-slot)">
					<Panel {...p} begin={begin} close={close} />
				</Slot>
			) : null}
			{/* 3 says nothing in the dialog: its card comes when this closes. */}
			{!s.message && s.stage === "code" && !s.approved && (s.v !== 3 || s.now) ? (
				<Slot after="[data-testid=integration-work-account-approval]">
					<Line {...p} />
				</Slot>
			) : null}
			{!s.message && s.stage === "failed" ? (
				<Slot before=".ig-flow > .ig-row">
					<Line {...p} />
				</Slot>
			) : null}
		</>
	);
}

/** Not a part of the product: a stand-in for what Microsoft shows, so that
 * the whole way can be tried. */
export function Outside({ s, act }: Props) {
	const admin = s.outside === "admin";
	const done = () => {
		if (admin) {
			act.set({ outside: "" });
			return focus(
				s.message ? "[data-testid=ask-admin]" : "[data-testid=message-input]",
			);
		}
		if (s.approved) {
			if (s.page === "settings") {
				act.set({ outside: "", stage: "done", connected: s.level, left: false });
				return focus("[data-testid=integration-done]");
			}
			act.set({ outside: "" });
			return act.go("done");
		}
		act.set({
			outside: "",
			...(s.v === 2 && s.page === "talk" && s.step === "start"
				? { typed: "Microsoft pyytää pääkäyttäjän hyväksyntää.", step: "back" as const }
				: {}),
		});
		focus(
			s.page === "settings"
				? "[data-testid=integration-provider-link]"
				: "[data-testid=message-input]",
		);
	};
	useEffect(() => {
		focus("[data-testid=outside-title]");
	}, []);
	const app = `Open Habitat – ${levelNames[s.level].toLowerCase()}`;
	return (
		<div className="outside" data-testid="outside" data-react-aria-top-layer="">
			<section aria-labelledby="outside-title">
				<small>Kuvitus Microsoftin sivusta. Oikea sivu näyttää toiselta.</small>
				<h2 id="outside-title" data-testid="outside-title" tabIndex={-1}>
					{admin
						? "Permissions requested"
						: s.approved
							? "You have signed in"
							: "Need admin approval"}
				</h2>
				{admin ? (
					<>
						<p>
							<b>{app}</b> <span className="outside-mark">unverified</span>
						</p>
						<ul>
							{new URL(link(s.level)).searchParams
								.get("scope")
								?.split(" ")
								.slice(3)
								.map((x) => (
									<li key={x}>{x}</li>
								))}
						</ul>
					</>
				) : s.approved ? (
					<p>Voit palata Habitatiin.</p>
				) : (
					<p>
						<b>{app}</b> needs permission to access resources in your
						organization that only an admin can grant.
					</p>
				)}
				<div className="outside-row">
					{admin ? (
						<>
							<button type="button" data-testid="outside-cancel" onClick={done}>
								Cancel
							</button>
							<button
								type="button"
								data-testid="outside-accept"
								onClick={() => {
									done();
									act.set({
										approved: true,
										hint: "Hyväksytty. Kirjautuminen onnistuu nyt.",
									});
								}}
							>
								Accept
							</button>
						</>
					) : (
						<button type="button" data-testid="outside-back" onClick={done}>
							Palaa Habitatiin
						</button>
					)}
				</div>
			</section>
		</div>
	);
}
