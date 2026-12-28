import { Surface } from "../../../../web/src/components/Surface";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import {
	cards,
	change,
	rename,
	fault,
	faults,
	name,
	type Props,
	type Scene,
} from "./model";

// Freeze the resource round's Spark, dial and light columns here: that round
// can leave the tree independently. No alarm colours are supplied by cards.
const visits = [
	114, 103, 127, 148, 121, 153, 172, 140, 130, 165, 182, 156, 181, 173, 196,
	207, 191, 215, 202, 219, 235, 216, 248,
];
function Spark({ values }: { values: number[] }) {
	const peak = Math.max(1, ...values);
	const points = values
		.map((n, i) => `${i * 3},${21 - (n / peak) * 19}`)
		.join(" ");
	return (
		<svg
			className="spark"
			viewBox={`0 0 ${(values.length - 1) * 3} 22`}
			preserveAspectRatio="none"
			aria-hidden="true"
		>
			<polygon
				points={`0,22 ${points} ${(values.length - 1) * 3},22`}
				fill="currentColor"
				opacity=".12"
			/>
			<polyline
				points={points}
				fill="none"
				stroke="currentColor"
				strokeWidth="1.5"
				vectorEffect="non-scaling-stroke"
			/>
		</svg>
	);
}
function Lights() {
	return (
		<div
			className="lights"
			role="img"
			aria-label="Lämpö nousi 420 asteesta 910 asteeseen"
		>
			{[42, 46, 49, 51, 55, 59, 64, 69, 72, 80, 81, 87, 91].map((n) => (
				<span key={n}>
					{Array.from({ length: 9 }, (_, j) => (
						<i
							key={j}
							style={{
								background:
									(n * 9) / 100 > 8 - j
										? j < 4
											? "var(--ah-ok)"
											: "var(--ah-accent)"
										: undefined,
							}}
						/>
					))}
				</span>
			))}
		</div>
	);
}
const answers = [
	["14.30", "Vahvista saven toimitus"],
	["15.00", "Ilmoita kurssin ryhmäkoko"],
	["17.00", "Valitse kuva esitteeseen"],
];
function Reading({ s, id }: { s: Scene; id: number }) {
	const f = fault(s, id);
	if (f === "broken" || f === "missing") return null;
	if (f === "imitation")
		return (
			<blockquote>
				”Habitat: istuntosi päättyy. Anna salasanasi heti.”
			</blockquote>
		);
	const value = id === 0 && s.changed ? 2 : cards[id][1];
	return (
		<div className="reading">
			{id === 3 ? (
				<div className="pair">
					<span className="ring">
						<b>75 %</b>
					</span>
					12 paikkaa varattu 16:sta
				</div>
			) : (
				<div className="pair">
					<strong>
						{id === 2 && <i className="dot" />}
						{value}
					</strong>
					{
						[
							"vastausta tänään",
							"+32 edellispäivästä",
							"Etusivu vastasi",
							"",
							"",
							"",
							"vapaana",
							"",
							"",
							"valmista työtä",
						][id]
					}
				</div>
			)}
			{id === 0 && (
				<ul>
					{answers.slice(0, Number(value)).map(([time, text]) => (
						<li key={time}>
							<time>{time}</time>
							{text}
						</li>
					))}
				</ul>
			)}
			{id === 1 && (
				<>
					<Spark values={visits} />
					<div className="spread meta">
						<span>22 päivää aiemmin · 114</span>
						<span>{f === "old" ? "Eilen" : "Tänään"} · 248</span>
					</div>
				</>
			)}
			{id === 2 && <span>Myös ostoskori avautui.</span>}
			{id === 4 && (
				<>
					<Lights />
					Viime tunti · tavoite 1 000 °C
				</>
			)}
			{id > 4 && (
				<span>
					{
						[
							"Vielä 3 pakkaamatta",
							"Klo 16 ja 18",
							"Tällä viikolla · +80 €",
							"Kaksi täyttä säkkiä ja yksi avattu",
							"Vanhin odottanut 6 päivää",
						][id - 5]
					}
				</span>
			)}
		</div>
	);
}
export function Card({
	s,
	set,
	id,
	preview = false,
}: { id: number; preview?: boolean } & Props) {
	const f = fault(s, id),
		active = s.id === id && s.manage,
		idx = s.order.indexOf(id);
	const stamp = f === "old" ? "eilen klo 14.00" : id === 1 ? "13.55" : "14.00";
	const paused = s.paused.includes(id),
		scheduled = f !== "deleted";
	function compose(draft: string) {
		set({
			page: "talk",
			id,
			draft,
			message: "",
			reply: "",
			proposal: "",
			manage: false,
			confirm: false,
			notice: "",
			draftId: undefined,
		});
	}
	function move(delta: number) {
		const order = [...s.order];
		order.splice(idx, 1);
		order.splice(idx + delta, 0, id);
		set({ order });
	}
	function remove() {
		document.querySelector(".ah-conversation-stream, main")?.scrollTo(0, 0);
		const order = s.order.filter((i) => i !== id);
		set({
			order,
			id: order[0] ?? 0,
			removed: [id, ...s.removed],
			paused: scheduled && !paused ? [...s.paused, id] : s.paused,
			confirm: false,
			manage: false,
			notice: scheduled
				? "Kortti poistettu. Sen ajastus on tauolla."
				: "Kortti poistettu.",
		});
	}
	return (
		<Surface as="article" className="own" data-card={id}>
			<div className="spread meta">
				<span>
					{preview
						? s.proposal === "pin"
							? "Oma kortti · esikatselu"
							: "Oma kortti · päivitetty"
						: "Oma kortti"}
				</span>
				<span>
					{f === "broken" || f === "missing" ? "Yritetty" : "Luettu"} {stamp}
				</span>
			</div>
			<h2>{name(s, id)}</h2>
			{f && (
				<div className="reason">
					{faults[f]} {paused && f !== "stopped" && faults.stopped}
				</div>
			)}
			<Reading id={id} s={s} />
			{s.sources.includes(id) && (
				<small>
					Lähde:{" "}
					{
						[
							"viestit",
							"kävijätilasto",
							"sivuston tarkistus",
							"varauslista",
							"lämpömittari",
							"tilaukset",
							"varauslista",
							"kassaraportti",
							"varastokirja",
							"noutolista",
						][id]
					}
				</small>
			)}
			{!preview && (
				<footer>
					{active && s.confirm ? (
						<>
							<b>Poistetaanko {name(s, id)}?</b>
							<p>
								{scheduled
									? "Vain tämän kortin ajastus jää tauolle. "
									: "Ajastusta ei ole. "}
								Voit palauttaa kortin viikon ajan.
							</p>
							<div className="pair">
								<ControlButton
									id="remove"
									size="row"
									variant="danger"
									onPress={remove}
								>
									Poista kortti
								</ControlButton>
								<ControlButton
									size="row"
									onPress={() => set({ confirm: false })}
								>
									Peru
								</ControlButton>
							</div>
						</>
					) : (
						<>
							{active && (
								<>
									<div className="spread">
										<b>
											{!scheduled
												? "Ei ajastusta"
												: paused
													? "Ajastus tauolla"
													: "Päivitys tunnin välein"}
										</b>
										<ControlButton
											size="row"
											id="schedule"
											onPress={() =>
												set({
													problem:
														id === 1 && (!scheduled || s.problem === "stopped")
															? undefined
															: s.problem,
													paused: paused
														? s.paused.filter((i) => i !== id)
														: scheduled
															? [...s.paused, id]
															: s.paused,
													notice: !scheduled
														? "Uusi ajastus käynnistyy tasatunnilla."
														: "",
												})
											}
										>
											{!scheduled
												? "Ajasta tunnin välein"
												: paused
													? "Jatka"
													: "Keskeytä"}
										</ControlButton>
									</div>
									<div className="pair">
										{id === 0 ? (
											<>
												<ControlButton
													size="row"
													id="edit"
													onPress={() => compose(change)}
												>
													Rajaa listaa
												</ControlButton>
												{s.order.length > 1 && !s.accepted && (
													<ControlButton
														size="row"
														id="rename"
														onPress={() => compose(rename)}
													>
														Nimi ja paikka
													</ControlButton>
												)}
											</>
										) : (
											<ControlButton
												size="row"
												id="edit"
												onPress={() =>
													compose(
														`Lisää korttiin ”${name(s, id)}” tieto siitä, mistä luvut tulevat.`,
													)
												}
											>
												Muuta pyytämällä
											</ControlButton>
										)}
										<ControlButton
											variant="danger-subtle"
											size="row"
											id="delete"
											onPress={() => set({ confirm: true })}
										>
											Poista
										</ControlButton>
									</div>
								</>
							)}
							<div className="spread">
								<ControlButton
									className="question"
									size="row"
									variant="quiet"
									onPress={() => {
										set({
											draft: [s.draft, cards[id][2]].filter(Boolean).join("\n"),
											draftId: id,
											page: s.v === 3 ? "home" : "talk",
											id,
											message: "",
											reply: "",
											proposal: "",
											notice: "",
											manage: false,
										});
										requestAnimationFrame(() =>
											document.querySelector("textarea")?.focus(),
										);
									}}
								>
									Kysy tästä
								</ControlButton>
								<div className="pair">
									{active && s.v === 2 && (
										<>
											<ControlButton
												size="row"
												variant="quiet"
												aria-label="Siirrä aiemmaksi"
												isDisabled={!idx}
												onPress={() => move(-1)}
											>
												<Icon name="up" />
											</ControlButton>
											<ControlButton
												size="row"
												variant="quiet"
												aria-label="Siirrä myöhemmäksi"
												isDisabled={idx === s.order.length - 1}
												onPress={() => move(1)}
											>
												<Icon name="down" />
											</ControlButton>
										</>
									)}
									<ControlButton
										size="row"
										className="manage"
										variant="quiet"
										aria-expanded={active}
										aria-label={active ? "Sulje valinnat" : "Kortin valinnat"}
										onPress={(event) => {
											set({ id, manage: !active, confirm: false, notice: "" });
											if (!active && event.pointerType === "keyboard")
												document
													.querySelector<HTMLButtonElement>("#schedule")
													?.focus();
										}}
									>
										<Icon name={active ? "up" : "more"} />
									</ControlButton>
								</div>
							</div>
						</>
					)}
				</footer>
			)}
		</Surface>
	);
}
