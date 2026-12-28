import {
	SectionCard,
	ServerSection,
} from "../../../../web/src/components/ServerSection";
import { clock, facts, type Props, type Scene } from "./model";
export function RecordOfContact({ admin }: { admin: boolean }) {
	return (
		<ol className="log">
			<li>
				<time>13.31</time>Muisti kävi vähiin.
				{admin && " Käytettävissä 5,6 Gt (14 %)."}
			</li>
			<li>
				<time>13.45.50</time>Viimeinen vastaus ennen katkoa.
				{admin && " Muistia 0,3 Gt, odotusta 18 %."}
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
	const current = facts(s);
	const { end, offline, past, stamp } = current;
	const read = offline ? 825 : end;
	const start = end - (s.day ? 1440 : 60);
	const t = Math.max(start, s.cursor ?? read);
	const readings = Array.from({ length: end - start + 1 }, (_, i) =>
		sample(s, start + i, current),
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
				Muistin varoitusraja on 15 %. Muistipaine kertoo, kuinka suuren osan
				ajasta työ odotti muistia.
				{(past || offline || s.at === "missing") &&
					" Katkos viivassa tarkoittaa puuttuvaa tietoa."}
			</small>
			{past && <RecordOfContact admin={s.admin} />}
		</ServerSection>
	);
}
function sample(s: Scene, t: number, current: ReturnType<typeof facts>) {
	const { offline, past, free, cpu, disk, end } = current;
	if ((past || offline) && t > 825 && t < 829) return [null, null, null, null];
	const ramp =
		(past || offline || ["own", "other", "low"].includes(s.at)) &&
		t >= 765 &&
		t <= 825;
	const wave = (Math.sin(t / 19) + Math.sin(t / 7)) / 2;
	return [
		s.at === "missing" && t >= end - 3
			? null
			: t === end
				? free
				: ramp
					? 5.6 + (811 - t) * 0.38
					: 20 + wave * 3,
		t === end ? cpu : Math.round(ramp ? 77 + wave * 12 : 29 + wave * 20),
		Math.min(130, disk + (end - t) * 2),
		ramp && t > 816 ? (t - 816) * 2 : 0.1,
	];
}
export const metrics = [
	"Käytettävissä oleva muisti",
	"Suorittimen käyttö",
	"Vapaa levytila",
	"Muistia odotettu · 10 s",
];
export const max = [40, 100, 200, 100];
export function figure(n: number | null, i: number) {
	if (n === null) return "Ei lukemaa";
	const value = Number(n.toFixed(1)).toLocaleString("fi");
	return i === 0
		? `${value} / 40 Gt · ${Math.round(n * 2.5)} %`
		: i === 2
			? `${value} / 200 Gt`
			: `${value} %`;
}
