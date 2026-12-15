import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { initialTheme } from "../../lib/view-theme.js";
import "../../lib/picker.css";
import "./round.css";

export const title = "Microsoft 365 · Kansion kiinnitys";
export const check = {
	ready: "main",
	clicks: [
		["#large", "#small", "#pin", "#edit", "#unpin", "#retry", "#release"],
		[
			"#large",
			"#large",
			"#small",
			"#pin",
			"#edit",
			"#small",
			"#retry",
			"#release",
		],
		["#large", "#small", "#pin", "#edit", "#unpin", "#retry", "#release"],
	],
};
const names = ["Kansiot", "Tila", "Keskustelu"];
const descriptions = [
	"Avaa kiinnitys suoraan Microsoft-yhteyden kansioriviltä.",
	"Valitse kansiot yhdessä ja tarkista tilankäyttö ennen tallennusta.",
	"Jatka agentin noutamasta tiedostosta koko kansioon.",
];
const folders = ["Syksy", "Arkisto"];
const gb = (n: number) => `${(n / 10).toLocaleString("fi-FI")} Gt`;
function Action({
	id,
	children,
	onClick,
	primary = false,
}: {
	id: string;
	children: ReactNode;
	onClick: () => void;
	primary?: boolean;
}) {
	return (
		<ControlButton
			id={id}
			size={primary ? "page" : "row"}
			variant={primary ? "primary" : "secondary"}
			onPress={onClick}
		>
			{children}
		</ControlButton>
	);
}
function Round({ mode }: { mode: number }) {
	const [selected, select] = useState(0);
	const [phase, setPhase] = useState<
		"cloud" | "loading" | "ready" | "pending" | "saving" | "released"
	>("cloud");
	const busy = phase === "loading" || phase === "saving";
	const pinned = phase !== "cloud" && phase !== "released";
	const budget = mode === 1,
		chat = mode === 2;
	const small = !!(selected & 1),
		large = !!(selected & 2);
	const remove = budget ? pinned && !small : small && pinned;
	const add = !pinned && small;
	const free = pinned ? 18 : 30;
	const after = free + (remove ? 12 : add ? -12 : 0) - (large ? 40 : 0);
	const [progress, setProgress] = useState(0);
	const panel = useRef<HTMLDivElement>(null);
	const decision = useRef<HTMLDivElement>(null);
	const [focus, requestFocus] = useState(0);
	function show(value: number) {
		select(value);
		requestFocus((i) => i + 1);
	}
	useLayoutEffect(() => {
		const target = decision.current ?? panel.current;
		if (!target) return;
		if (focus && !budget) target.focus({ preventScroll: true });
		if (decision.current || pinned || phase === "released")
			target.scrollIntoView({ block: "nearest" });
	}, [focus, selected, phase]);
	useEffect(() => {
		if (!busy) return;
		const timer = setInterval(() => setProgress((n) => n + 1), 400);
		return () => clearInterval(timer);
	}, [busy]);
	useEffect(() => {
		if (progress >= 6) {
			setPhase("ready");
			setProgress(0);
		}
	}, [progress]);
	function commit(next: "loading" | "released") {
		setPhase(next);
		show(budget && next === "loading" ? 1 : 0);
	}
	const fetched = (
		<div className="file">
			<Icon name="file" />
			<div>
				<strong>Ohjelma.docx</strong> · Syksy
				<p>
					Agentin jo noutama kopio säilyy erikseen. Sen muokkaukset eivät siirry
					pilveen.
				</p>
			</div>
		</div>
	);
	const info = (
		<p>
			Agentti noutaa yksittäisiä tiedostoja tarpeen mukaan. Kiinnitys kopioi
			koko kansion Habitatin palvelimelle, ei omalle koneellesi. Muutokset
			siirtyvät sen jälkeen molempiin suuntiin.
		</p>
	);
	const live = (
		<div role="status" className="status" tabIndex={-1} ref={panel}>
			{busy ? (
				<>
					<strong>
						<Icon name="refresh" />
						{phase === "loading"
							? `Kopioidaan · ${progress * 80} / 480 tiedostoa`
							: "Tallennetaan muutos OneDriveen…"}
					</strong>
					<progress max={6} value={progress} />
				</>
			) : phase === "pending" ? (
				<strong className="warning">Syksy · 1 muutos odottaa lähetystä</strong>
			) : pinned ? (
				<strong className="ok">
					<Icon name="check" />
					Syksy · 480 tiedostoa ajan tasalla
				</strong>
			) : phase === "released" ? (
				<strong className="ok">
					<Icon name="check" />
					Kiinnitys poistettu. Vapautui 1,2 Gt. Pilvitiedostot ja erikseen
					noudettu kopio säilyivät.
				</strong>
			) : null}
			{pinned && <p>OneDrive ↔ Habitatin palvelin · 1,2 Gt</p>}
			{!busy && (
				<div className="actions">
					{phase === "ready" && !remove && (
						<Action
							id="edit"
							onClick={() => {
								setPhase("pending");
								show(budget ? 1 : 0);
							}}
						>
							Simuloi paikallinen muutos
						</Action>
					)}
					{pinned && !budget && !remove && (
						<Action id="unpin" onClick={() => show(1)}>
							Poista kiinnitys…
						</Action>
					)}
					{phase === "pending" && !remove && (
						<Action id="retry" onClick={() => setPhase("saving")}>
							Synkronoi nyt
						</Action>
					)}
				</div>
			)}
		</div>
	);
	const review =
		!busy && (large || add || remove) ? (
			<div
				className="review"
				ref={decision}
				tabIndex={-1}
				role="region"
				aria-label="Muutoksen tarkistus"
			>
				{large ? (
					<>
						<h2 className="warning">Arkisto ei mahdu</h2>
						<p>
							Tarvitset {gb(-after)} lisää tilaa.{" "}
							{budget
								? "Jätä Arkisto pois valinnasta."
								: "Voit yhä noutaa yksittäisiä tiedostoja."}
						</p>
					</>
				) : add ? (
					<>
						<h2>Kiinnitä Projektit / Syksy</h2>
						<p>
							480 tiedostoa vie 1,2 Gt kotihakemistostasi. Vapaaksi jää{" "}
							<b>1,8 Gt</b>.
						</p>
					</>
				) : phase === "pending" ? (
					<>
						<h2 className="warning">Tallenna muutos ensin</h2>
						<p>
							Synkronoidun kansion tiedosto Ohjelma.docx on muuttunut
							palvelimella. Kiinnitys pysyy voimassa, kunnes muutos on pilvessä
							ja vahvistat poiston.
						</p>
					</>
				) : (
					<>
						<h2>Poistetaanko Syksyn kiinnitys?</h2>
						<p>
							Synkronointi päättyy. Vain palvelimen synkronoitu kansio poistuu.
							OneDriven alkuperäiset ja erikseen noudettu tiedosto säilyvät.
							Tilaa vapautuu 1,2 Gt.
						</p>
					</>
				)}
				<div className="actions">
					{!large &&
						(add ? (
							<Action id="pin" primary onClick={() => commit("loading")}>
								Kiinnitä palvelimelle
							</Action>
						) : phase === "pending" ? (
							<Action id="retry" primary onClick={() => setPhase("saving")}>
								Synkronoi ensin
							</Action>
						) : (
							<Action id="release" primary onClick={() => commit("released")}>
								Poista kiinnitys
							</Action>
						))}
					<Action id="cancel" onClick={() => show(budget && pinned ? 1 : 0)}>
						{large && !budget ? "Sulje" : "Peru"}
					</Action>
				</div>
			</div>
		) : null;
	const list = folders.map((name, i) => {
		const bit = i + 1,
			active = !!(selected & bit),
			id = i ? "large" : "small";
		const label = (
			<>
				<Icon name="folder" />
				<span>
					<b>{name}</b>
					<small>{i ? "4 Gt" : "1,2 Gt · 480 tiedostoa"}</small>
				</span>
			</>
		);
		if (budget)
			return (
				<label key={name} className="choice">
					<input
						type="checkbox"
						checked={active}
						id={id}
						disabled={busy}
						onChange={() => select(selected ^ bit)}
					/>
					{label}
				</label>
			);
		if (chat)
			return (
				<ControlButton
					key={name}
					id={id}
					size="row"
					isDisabled={busy || (!i && pinned)}
					onPress={() => show(bit)}
				>
					<Icon name="folder" />
					{name} · {i ? "4" : "1,2"} Gt
				</ControlButton>
			);
		return (
			<div key={name} className="row">
				<div className="line">
					{label}
					{!i && pinned ? (
						<b className="ok">Kiinnitetty</b>
					) : (
						<ControlButton
							id={id}
							size="row"
							isDisabled={busy}
							aria-label={`${active ? "Sulje" : "Kiinnitä"} ${name}`}
							aria-expanded={active}
							onPress={() => show(active ? 0 : bit)}
						>
							{active ? "Sulje" : "Kiinnitä…"}
						</ControlButton>
					)}
				</div>
				{!i && pinned && live}
				{active && review}
			</div>
		);
	});
	const origin = (
		<div className="origin">
			Esimerkkistudio <span>/</span> OneDrive <span>/</span> Projektit
		</div>
	);
	const available = (
		<div className="available">
			<Icon name="server" />
			Kotihakemistossa vapaana <b>{gb(free)}</b>
		</div>
	);
	return (
		<main className={`view v${mode}`}>
			<header>
				<div>
					<b>Kokeilu · {names[mode]}</b>
					<p>{descriptions[mode]}</p>
				</div>
				<ControlButton
					size="row"
					onPress={() => {
						const root = document.documentElement;
						root.dataset.theme =
							root.dataset.theme === "light" ? "dark" : "light";
					}}
				>
					Vaihda teemaa
				</ControlButton>
			</header>
			<article>
				{chat ? (
					<>
						<h1>Syksyn ohjelma</h1>
						<div className="question">
							Nouda syksyn ohjelma. Tarvitsen pian muutkin projektin tiedostot.
						</div>
						<section className="reply">
							<b>Agentti</b>
							<p>Noudin ohjelman Esimerkkistudion OneDrivesta.</p>
							{fetched}
							<div className="proposal">
								<h2>Pidetäänkö koko kansio ajan tasalla?</h2>
								{info}
								{origin}
								<div className="actions">{list}</div>
								{available}
								{live}
								{review}
							</div>
						</section>
					</>
				) : budget ? (
					<>
						<div className="crumb">Asetukset / Tallennustila</div>
						<h1>Kotihakemiston tila</h1>
						<div className="plan">
							<section>
								<h2>Microsoft 365</h2>
								{origin}
								{list}
								{info}
							</section>
							<aside>
								<div className="meter">
									<Icon name="server" />
									Habitatin palvelin
								</div>
								<div className="numbers">
									{gb(free)} <span>vapaana</span>
								</div>
								<div className="track" aria-hidden="true">
									<div
										className={after < 0 ? "over" : ""}
										style={{
											width: `${Math.min(100, ((30 - after) / 30) * 100)}%`,
										}}
									/>
								</div>
								<b className={after < 0 ? "warning" : ""}>
									{after < 0
										? `Puuttuu ${gb(-after)}`
										: `Valinnan jälkeen ${gb(after)} vapaana`}
								</b>
								{live}
								{review}
							</aside>
						</div>
						{fetched}
					</>
				) : (
					<>
						<div className="crumb">Asetukset / Tiedot agenteille</div>
						<h1>Microsoft 365</h1>
						{origin}
						{info}
						<section className="directory">{list}</section>
						{available}
						{!pinned && live}
						{fetched}
					</>
				)}
			</article>
		</main>
	);
}

// React version of the shared picker. A sandbox may deny replaceState.
function App() {
	const [version, setVersion] = useState(0);
	const [mode, setMode] = useState(() =>
		Math.max(
			0,
			Math.min(
				2,
				(Number(new URLSearchParams(location.search).get("v")) || 1) - 1,
			),
		),
	);
	const nav = useRef<HTMLElement>(null);
	function choose(i: number) {
		setMode(i);
		setVersion((n) => n + 1);
		window.scrollTo(0, 0);
		const url = new URL(location.href);
		url.searchParams.set("v", String(i + 1));
		try {
			history.replaceState(null, "", url);
		} catch {
			/* opaque origin */
		}
	}
	useLayoutEffect(() => {
		const picker = nav.current!;
		function move() {
			const el = picker.querySelector<HTMLElement>("[data-active]")!;
			const highlight = picker.firstElementChild as HTMLElement;
			highlight.style.width = `${el.offsetWidth}px`;
			highlight.style.transform = `translateX(${el.offsetLeft}px)`;
		}
		move();
		window.addEventListener("resize", move);
		requestAnimationFrame(() =>
			requestAnimationFrame(() => picker.setAttribute("data-ready", "")),
		);
		function key(e: KeyboardEvent) {
			const t = e.target as HTMLElement;
			if (
				e.metaKey ||
				e.ctrlKey ||
				e.altKey ||
				t.isContentEditable ||
				/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)
			)
				return;
			if (/^[123]$/.test(e.key)) choose(Number(e.key) - 1);
			else if (e.key === "ArrowRight") choose((mode + 1) % 3);
			else if (e.key === "ArrowLeft") choose((mode + 2) % 3);
			else if (e.key.toLowerCase() === "r") choose(mode);
		}
		document.addEventListener("keydown", key);
		return () => {
			window.removeEventListener("resize", move);
			document.removeEventListener("keydown", key);
		};
	}, [mode]);
	return (
		<>
			<Round key={version} mode={mode} />
			<nav ref={nav} className="proto-picker" aria-label="Prototype variants">
				<span className="proto-picker-highlight" aria-hidden="true" />
				{names.map((name, i) => (
					<button
						key={name}
						className="proto-picker-item"
						data-active={mode === i ? "" : undefined}
						aria-current={mode === i ? "true" : undefined}
						onClick={() => choose(i)}
					>
						{name}
					</button>
				))}
			</nav>
		</>
	);
}
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
createRoot(document.getElementById("root")!).render(<App />);
