import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { createPortal } from "react-dom";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import {
	ConnectDialog,
	IntegrationsOverview,
	levelName,
	ProviderMark,
} from "../../../../web/src/components/Integrations";
import { Surface } from "../../../../web/src/components/Surface";
import {
	focus,
	link,
	list,
	type Ms,
	message,
	microsoft,
	type Props,
	person,
} from "./model";

const nameOf = (level: Ms) => levelName("microsoft", level);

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

/** The same message in every direction: what is copied is what is shown. */
function Message({ s, set }: Props) {
	const [head, url, tail] = message(s.level, nameOf(s.level));
	const copy = (what: "message" | "link") => {
		void navigator.clipboard.writeText(
			what === "link" ? url : head + url + tail,
		);
		set({ copied: what, asked: { level: s.level, day: "tänään" } });
	};
	const stale = s.asked && s.asked.level !== s.level;
	return (
		<>
			{stale && s.asked ? (
				<p className="ig-notice" data-testid="ask-stale">
					<Icon name="info" />
					<span>
						Aiempi viestisi pyysi tasoa {nameOf(s.asked.level)}. Tämä taso
						tarvitsee oman hyväksynnän, joten lähetä uusi viesti.
					</span>
				</p>
			) : null}
			<div className="aa-message">
				<div className="aa-bar">
					<ControlButton
						data-testid="ask-copy"
						size="row"
						variant="primary"
						onPress={() => copy("message")}
					>
						<Icon name={s.copied === "message" ? "check" : "copy"} />
						{s.copied === "message" ? "Viesti kopioitu" : "Kopioi viesti"}
					</ControlButton>
					<ControlButton
						data-testid="ask-copy-link"
						size="row"
						variant="quiet"
						onPress={() => copy("link")}
					>
						<Icon name={s.copied === "link" ? "check" : "copy"} />
						{s.copied === "link" ? "Linkki kopioitu" : "Kopioi vain linkki"}
					</ControlButton>
				</div>
				<div className="aa-text" data-testid="ask-text">
					{head}
					<span className="aa-url">{url}</span>
					{tail.replace(/^\n/, "")}
				</div>
			</div>
			<p className="ig-p" role="status" data-testid="ask-next">
				{s.copied
					? s.v === 2
						? "Lähetä se pääkäyttäjälle. Kun hän on hyväksynyt, jatka tältä sivulta."
						: "Lähetä se pääkäyttäjälle. Kun hän on hyväksynyt, yhdistä tili uudelleen. Taso on silloin valmiiksi valittuna."
					: "Habitat ei lähetä mitään itse."}
			</p>
			<p className="ig-p aa-self">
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
		</>
	);
}

/** Directions 1 and 2, and every direction when Microsoft told the reason:
 * the message in the dialog, in the place of what was there. */
function Panel(p: Props & { begin: () => void; close: () => void }) {
	const { s, set } = p;
	useEffect(() => {
		focus("[data-testid=ask-title]");
	}, []);
	const back = s.stage === "code";
	return (
		<div className="aa-panel" data-testid="ask-panel">
			{s.at === "known" && s.opened === "failed" ? (
				<p className="ig-result bad" role="alert">
					<Icon name="warning" />
					<span>
						Organisaatiosi vaatii pääkäyttäjän hyväksynnän. Mitään ei yhdistetty.
					</span>
				</p>
			) : null}
			<p className="ig-h" tabIndex={-1} data-testid="ask-title">
				Viesti pääkäyttäjälle
				<span className={`ig-lv ${s.level === "full" ? "full" : "narrow"}`}>
					{nameOf(s.level)}
				</span>
			</p>
			<Message {...p} />
			<div className="ig-row">
				<ControlButton
					data-testid="ask-level"
					size="page"
					variant="quiet"
					onPress={() => {
						set({ stage: "intro", message: false, copied: "" });
						focus("[data-testid=integration-title]");
					}}
				>
					Vaihda taso
				</ControlButton>
				{back ? (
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
						onPress={p.begin}
					>
						Aloita alusta
					</ControlButton>
				) : null}
				{s.copied || !back ? (
					<ControlButton
						data-testid="ask-done"
						size="page"
						variant={s.copied ? "primary" : "secondary"}
						onPress={p.close}
					>
						{s.copied ? "Valmis" : "Sulje"}
					</ControlButton>
				) : null}
			</div>
		</div>
	);
}

/** One sentence with the way to the message inside it. */
function Line({ s, set }: Props) {
	return (
		<p className="ig-fine aa-line" data-testid="ask-line">
			{s.stage === "failed"
				? "Pyysikö Microsoft pääkäyttäjän hyväksyntää? "
				: "Pyytääkö Microsoft pääkäyttäjän hyväksyntää? "}
			<button
				type="button"
				className="aa-link"
				data-testid="ask-open"
				onClick={() =>
					set({
						message: true,
						opened: s.stage === "failed" ? "failed" : "code",
					})
				}
			>
				Näytä viesti hänelle
			</button>
		</p>
	);
}

/** Direction 3: the message follows the level as it is chosen. */
function Before(p: Props) {
	const { s, set } = p;
	const box = useRef<HTMLDivElement>(null);
	// The message opens below the edge of the dialog: bring it into view.
	const reveal = () =>
		requestAnimationFrame(() =>
			box.current?.scrollIntoView({
				block: "start",
				behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
					? "auto"
					: "smooth",
			}),
		);
	return (
		<div ref={box} className="aa-before" data-open={s.message || undefined}>
			<button
				type="button"
				className="aa-fold"
				data-testid="ask-open"
				aria-expanded={s.message}
				aria-controls="aa-before"
				onClick={() => {
					set({ message: !s.message });
					if (!s.message) reveal();
				}}
			>
				<Icon name="down" />
				Tarvitseeko organisaatiosi pääkäyttäjän hyväksynnän?
			</button>
			{s.message ? (
				<div id="aa-before" className="aa-unfolded">
					<Message {...p} />
				</div>
			) : null}
		</div>
	);
}

/** Direction 2: the unfinished connection on the page, in the shape of the
 * production card of an organisation that is not connected. */
function Unfinished(p: Props & { begin: () => void }) {
	const { s, set } = p;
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
					<span className="ig-rn">Microsoft 365</span>
					<span className="ig-meta" data-testid="ask-card-state">
						{s.asked
							? `${nameOf(s.asked.level)}. Viesti pääkäyttäjälle kopioitu ${s.asked.day}`
							: "Kirjautuminen jäi kesken."}
					</span>
				</div>
				<ControlButton
					data-testid="ask-open"
					size="row"
					variant="secondary"
					onPress={() =>
						set({
							message: true,
							opened: "page",
							stage: "none",
							level: s.asked?.level ?? s.level,
							copied: "",
						})
					}
				>
					{s.asked ? "Näytä viesti" : "Viesti pääkäyttäjälle"}
				</ControlButton>
				<ControlButton
					data-testid="ask-continue"
					size="row"
					variant={s.asked ? "primary" : "secondary"}
					onPress={p.begin}
				>
					{s.asked ? "Jatka yhdistämistä" : "Yritä uudelleen"}
				</ControlButton>
				<ControlButton
					data-testid="ask-remove"
					size="row"
					variant="quiet"
					presentation="icon"
					aria-label="Poista kesken jäänyt yhteys"
					onPress={() => {
						set({ left: false, asked: undefined });
						focus(
							"[data-testid=integration-tile-microsoft] [data-testid=integration-connect-open]",
						);
					}}
				>
					<Icon name="cross" />
				</ControlButton>
			</div>
		</Surface>
	);
}

/** Tiedot agenteille with the production page and sign-in dialog. */
export function Connections(p: Props & { later: (run: () => void) => void }) {
	const { s, set, later } = p;
	const explain = () => set({ hint: "Kokeilussa on mukana vain Microsoft 365." });
	const choose = () => {
		set({
			stage: "intro",
			message: false,
			copied: "",
			level: s.asked && !s.now ? s.asked.level : "full",
		});
	};
	const begin = () => {
		const level = s.stage === "none" && s.asked ? s.asked.level : s.level;
		set({
			stage: "starting",
			level,
			message: false,
			copied: "",
			expires: new Date(Date.now() + 15 * 60000 - 1000).toISOString(),
		});
		later(() => set({ stage: "code" }));
	};
	const close = () => {
		// 2 keeps the unfinished connection on the page; the others nothing.
		const unfinished =
			["code", "failed"].includes(s.stage) || (s.message && s.left);
		const left = !s.now && s.v === 2 && (unfinished || (s.left && !!s.asked));
		set({ stage: "none", message: false, copied: "", left });
		focus(
			left
				? "[data-testid=ask-continue]"
				: s.connected
					? "[data-testid=integration-account-microsoft]"
					: "[data-testid=integration-tile-microsoft] [data-testid=integration-connect-open]",
		);
	};
	// The production level choice keeps its own state; the round reads it from
	// its radios, and presses the level asked before when the dialog opens.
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
		// Only when the choice opens: afterwards the person moves it.
		// biome-ignore lint/correctness/useExhaustiveDependencies: see above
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
	const panel = s.message && (s.v !== 3 || s.stage === "failed");
	const open = s.stage !== "none" || panel;
	return (
		<>
			<IntegrationsOverview
				list={list(s.connected)}
				checking={new Set()}
				onCheck={explain}
				onConnect={(provider) =>
					provider.id === "microsoft" ? choose() : explain()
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
			{open ? (
				<UNSAFE_PortalProvider
					getContainer={() => document.querySelector<HTMLElement>(".product")}
				>
					<ConnectDialog
						provider={microsoft}
						level={s.level}
						accounts={list(s.connected).accounts}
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
															user_code: "KAJO4XV7T",
															verification_uri:
																"https://login.microsoft.com/device",
															expires_at: s.expires,
														}
													: s.stage === "done"
														? { state: "completed", address: person }
														: {
																state: "failed",
																failure: s.failure,
																...(s.failure === "consent_required"
																	? { consent_url: link(s.level) }
																	: {}),
															}),
										},
									}
						}
						onContinue={begin}
						onPassword={explain}
						onPaste={explain}
						onFolders={explain}
						onRestart={() => {
							if (s.v === 3 && !s.now)
								set({ stage: "intro", message: true, copied: "" });
							else begin();
						}}
						onClose={close}
					/>
				</UNSAFE_PortalProvider>
			) : null}
			{panel ? (
				<Slot before=".ig-flow > :first-child:not(.aa-slot)">
					<Panel {...p} begin={begin} close={close} />
				</Slot>
			) : null}
			{!s.now && !panel && s.v === 1 && s.stage === "code" ? (
				<Slot after="[data-testid=integration-work-account-approval]">
					<Line {...p} />
				</Slot>
			) : null}
			{!s.now &&
			!panel &&
			s.stage === "failed" &&
			s.failure !== "consent_required" ? (
				<Slot before=".ig-flow > .ig-row">
					{s.v === 3 ? (
						<p className="ig-p" data-testid="ask-pointer">
							Jos Microsoft pyysi pääkäyttäjän hyväksyntää, aloita alusta. Saat
							viestin hänelle tason valinnasta.
						</p>
					) : (
						<Line {...p} />
					)}
				</Slot>
			) : null}
			{!s.now && s.v === 3 && s.stage === "intro" ? (
				<>
					<Slot after=".ig-flow > .ig-levels">
						<Before {...p} />
					</Slot>
					{s.asked ? (
						<Slot
							after={`[data-testid=integration-level-${s.asked.level}] .ig-level-name`}
						>
							<span className="aa-mark" data-testid="ask-mark">
								Viesti kopioitu {s.asked.day}
							</span>
						</Slot>
					) : null}
				</>
			) : null}
		</>
	);
}

/** Not a part of the product: a stand-in for what Microsoft shows, so that
 * the whole way can be tried. */
export function Outside({ s, set }: Props) {
	const admin = s.outside === "admin";
	const done = () => {
		const was = s.outside;
		if (was === "person" && s.approved)
			set({ outside: "", stage: "done", connected: s.level, left: false });
		else set({ outside: "" });
		focus(
			was === "admin"
				? "[data-testid=ask-admin]"
				: s.approved
					? "[data-testid=integration-done]"
					: "[data-testid=integration-provider-link]",
		);
	};
	useEffect(() => {
		focus("[data-testid=outside-title]");
	}, []);
	const app = `Open Habitat – ${{ full: "täysi", nosend: "ei lähetystä", drafts: "luonnokset", read: "vain luku" }[s.level]}`;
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
									set({
										outside: "",
										approved: true,
										hint: "Hyväksytty. Kirjautuminen onnistuu nyt.",
									});
									focus("[data-testid=ask-admin]");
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
