import {
	PeopleList,
	PeopleRow,
	SectionCard,
	SectionSubhead,
	ServerSection,
} from "../../../../web/src/components/ServerSection";
import {
	clock,
	facts,
	figure,
	max,
	metrics,
	sample,
	type Scene,
} from "./model";
export type Props = { s: Scene; set: (change: Partial<Scene>) => void };

export function RecordOfContact({ admin }: { admin: boolean }) {
	return (
		<ol className="log">
			<li>
				<time>13.31</time>Muisti kävi vähiin.
				{admin && " Käytettävissä 5,6 Gt (14 %)."}
			</li>
			<li>
				<time>13.45.50</time>Viimeinen vastaus ennen katkoa.
				{admin && " Muistia 0,3 Gt, PSI 18 %."}
			</li>
			<li>
				<time>13.46.05</time>Vastausta ei tullut 15 sekuntiin. Katkon syy ei ole
				tiedossa.
			</li>
			<li>
				<time>13.49</time>Yhteys palasi. Kuvien käsittely jatkui.
			</li>
		</ol>
	);
}

function Plot({
	values,
	metric,
	index,
}: {
	values: (number | null)[];
	metric: number;
	index: number;
}) {
	let path = "";
	const x = (i: number) => (i * 600) / (values.length - 1);
	const y = (n: number) => 53 - (n * 50) / max[metric];
	values.forEach((value, i) => {
		if (value !== null)
			path += `${values[i - 1] == null ? "M" : "L"}${x(i)},${y(value)} `;
	});
	return (
		<svg viewBox="0 0 600 56" preserveAspectRatio="none" aria-hidden="true">
			{metric === 0 && (
				<rect
					y={y(6)}
					width="600"
					height={53 - y(6)}
					fill="var(--ah-warn-soft)"
				/>
			)}
			<path d="M0 53H600" stroke="var(--ah-line)" />
			<path
				d={path}
				fill="none"
				stroke="var(--ah-accent)"
				strokeWidth="2"
				vectorEffect="non-scaling-stroke"
			/>
			<path
				d={`M${x(index)} 0V56`}
				stroke="var(--ah-muted)"
				strokeDasharray="3 3"
			/>
		</svg>
	);
}

export function Monitor({ s, set }: Props) {
	const { end, read, offline, past, stamp, own, alert } = facts(s);
	const start = end - (s.day ? 1440 : 60);
	const t = s.cursor ?? read;
	const readings = Array.from({ length: end - start + 1 }, (_, i) =>
		sample(s, start + i),
	);
	const label = t === read ? stamp : clock(t);
	return (
		<ServerSection>
			<div className="line">
				<div className="switch">
					{["Tunti", "Vuorokausi"].map((name, i) => (
						<button
							key={name}
							id={i ? "day" : "hour"}
							aria-pressed={s.day === !!i}
							onClick={() => set({ day: !!i, cursor: undefined })}
						>
							{name}
						</button>
					))}
				</div>
				<strong>
					{t === read ? (offline ? "Viimeksi" : "Nyt") : "Klo"} {label}
					{t < 0 ? " eilen" : ""}
				</strong>
			</div>
			<SectionCard>
				<div className="plots">
					{metrics.map((name, i) => (
						<section key={name}>
							<div className="line">
								<span>{name}</span>
								<b>{figure(readings[t - start][i], i)}</b>
							</div>
							<Plot
								metric={i}
								index={t - start}
								values={readings.map((row) => row[i])}
							/>
						</section>
					))}
				</div>
				<div className="scrub">
					<input
						aria-label="Mittausaika"
						aria-valuetext={label}
						type="range"
						min={start}
						max={end}
						value={t}
						onChange={(e) => set({ cursor: +e.target.value })}
					/>
					<div className="line">
						<span>
							{s.day ? "Eilen " : ""}
							{clock(start)}
						</span>
						{past && (
							<button id="gap" onClick={() => set({ cursor: 826, day: false })}>
								Katko 13.46–13.49
							</button>
						)}
						<button onClick={() => set({ cursor: undefined })}>
							{offline ? "Viimeisin lukema" : "Nyt"} {stamp}
						</button>
					</div>
				</div>
			</SectionCard>
			<small>
				Muistin varoitusraja on 15 %. PSI kertoo, kuinka suuren osan ajasta työ
				odotti muistia.
				{(past || offline || s.at === "missing") &&
					" Katkos viivassa tarkoittaa puuttuvaa tietoa."}
			</small>
			<SectionSubhead>Käyttö klo {stamp}</SectionSubhead>
			<SectionCard>
				{s.people ? (
					<PeopleList columns={["Tili", "Muisti", "Suoritin"]}>
						<PeopleRow
							name="Kajo"
							detail="Oma tili"
							cells={[
								own
									? "18 Gt"
									: s.stopped || s.at === "limit"
										? "0,2 Gt"
										: "0,8 Gt",
								own ? "46 %" : "3 %",
							]}
						/>
						<PeopleRow
							name="Havu"
							cells={[
								own ? "8 Gt" : alert || offline ? "26 Gt" : "6 Gt",
								(alert && !own) || offline ? "52 %" : "4 %",
							]}
						/>
					</PeopleList>
				) : (
					<div className="explain">
						Vain koko palvelimen luvut. Niistä ei näe, kenen työ vie muistia.
					</div>
				)}
			</SectionCard>
			{s.people && (
				<small>
					Luvut kattavat tilin kaikki työt. Ne eivät kerro, mitä kukaan tekee.
					Järjestelmän oma käyttö ei ole mukana.
				</small>
			)}
		</ServerSection>
	);
}
