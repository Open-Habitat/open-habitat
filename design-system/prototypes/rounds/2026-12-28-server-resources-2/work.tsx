import { Fragment, type ReactNode } from "react";
import {
	age,
	facts,
	num,
	program,
	readings,
	sequence,
	usage,
	type Props,
	type Proc,
	type Scene,
	type Sort,
} from "./model";

const own = (p: Proc) => p.account === "kajo";
const account = (p: Proc) =>
	own(p) ? "kajo · oma tili" : p.account === "system" ? "Palvelut" : p.account;
const reveal = (s: Scene, p: Proc) =>
	own(p) || p.account === "system" || (s.admin && s.privateInfo);
const command = (s: Scene, p: Proc) => (reveal(s, p) ? p.cmd : program(p));
const title = (s: Scene, p: Proc) =>
	reveal(s, p)
		? p.title
		: p.job === "video"
			? "Keskustelu A"
			: p.job === "archive"
				? "Keskustelu B"
				: "Ilman keskustelua";
const sorts = { memory: "Muisti", cpu: "Suoritin", io: "Levy", name: "Nimi" };
const canInspect = (s: Scene, p: Proc) => s.admin || own(p);
export function Spark({ values }: { values: number[] }) {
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
function by(rows: Proc[], key: keyof Proc) {
	const groups = new Map<string, Proc[]>();
	for (const p of rows) {
		const id = String(p[key]);
		if (!groups.has(id)) groups.set(id, []);
		groups.get(id)!.push(p);
	}
	return [...groups.values()];
}

export function Work({ s, set }: Props) {
	const m = facts(s),
		accounts = s.admin || s.people;
	const ownOnly = m.rows.filter(own);
	const showAccounts = accounts && s.group === "accounts";
	const visible = (s.admin ? m.rows : ownOnly).filter((p) =>
		[p.id, command(s, p), title(s, p), p.kind, account(p)]
			.join(" ")
			.toLowerCase()
			.includes(s.filter.trim().toLowerCase()),
	);
	// Freeze the ordering sample until an explicit sort, not the numbers or the button nodes.
	const base = readings(s, s.rank).rows;
	const samples = sequence(22).map(
		(i) => readings(s, (m.offline ? 0 : s.tick) - 21 + i).rows,
	);
	const members = (ps: Proc[], all: Proc[]) =>
		all.filter((p) => ps.some((item) => item.id === p.id));
	const sorted = (groups: Proc[][], key: Sort, label: (p: Proc) => string) =>
		groups.sort((a, b) => {
			const d =
				key === "name"
					? label(a[0]).localeCompare(label(b[0]), "fi")
					: usage(members(b, base))[key] - usage(members(a, base))[key];
			return s.asc ? -d : d;
		});
	const secondary = s.inner ?? s.sort;
	const toggle = (id: string) =>
		set({
			expanded: s.expanded.includes(id)
				? s.expanded.filter((n) => n !== id)
				: [...s.expanded, id],
		});
	const changeSort = (sort: Sort) =>
		set({ rank: s.tick, sort, asc: sort === s.sort ? !s.asc : false });
	function row(
		ps: Proc[],
		id: string,
		name: string,
		note: string,
		depth: number,
		kind: "account" | "job" | "process" | "rest",
		action?: () => void,
	) {
		const u = usage(ps),
			expanded = s.expanded.includes(id),
			leaf = kind === "process";
		const share = s.sort === "cpu" || s.sort === "io" ? s.sort : "memory";
		const p = ps[0];
		const summary = kind === "account" || kind === "rest";
		const label =
			kind === "rest" ? name : p.account === "system" ? "Palvelut" : p.account;
		const topic = summary
			? kind === "account" && own(p)
				? `Oma tili · ${note}`
				: note
			: title(s, p);
		const body = (
			<>
				{s.v === 3 && (
					<>
						<span className="wide account-name">
							{action && !leaf && (expanded ? "⌄ " : "› ")}
							{label}
						</span>
						<span className="wide topic" title={topic}>
							{leaf && p.parent ? "↳ " : ""}
							{topic}
						</span>
						<span className="wide program">
							{leaf ? program(p) : kind === "job" ? note : ""}
						</span>
						<span className="wide pid">{leaf && p.id}</span>
						<span className="wide elapsed">{leaf && age(p.age)}</span>
						<span className="wide relation">{leaf && p.kind}</span>
					</>
				)}
				<span className="identity">
					<span className="chev" aria-hidden="true">
						{action ? (leaf ? "›" : expanded ? "⌄" : "›") : ""}
					</span>
					<span className="who">
						<strong>{name}</strong>
						<span>{note}</span>
					</span>
				</span>
				<Spark values={samples.map((all) => usage(members(ps, all)).cpu)} />
				<span>{num(u.memory)}</span>
				<span>{num(u.cpu)}</span>
				<span>{num(u.io)}</span>
				{(kind === "account" || (s.v === 2 && !leaf)) && (
					<span className="share">
						<i style={{ width: `${(100 * u[share]) / m.total[share]}%` }} />
					</span>
				)}
			</>
		);
		const attrs = {
			className: `usage ${kind}`,
			"data-depth": depth,
			"data-row": id,
		};
		return action ? (
			<button
				{...attrs}
				onClick={action}
				aria-expanded={leaf ? undefined : expanded}
			>
				{body}
			</button>
		) : (
			<div {...attrs}>{body}</div>
		);
	}
	function processes(ps: Proc[], depth: number) {
		const groups = sorted(by(ps, "id"), secondary, program);
		const tree =
			s.v === 2 && s.group !== "processes" && !(showAccounts && s.direct);
		const nested = (p: Proc) =>
			tree && p.parent && ps.some((parent) => parent.id === p.parent);
		const ordered = tree
			? groups
					.filter(([p]) => !nested(p))
					.flatMap(([p]) => [
						[p],
						...groups.filter(([child]) => child.parent === p.id),
					])
			: groups;
		return ordered.map(([p]) => (
			<Fragment key={p.id}>
				{row(
					[p],
					String(p.id),
					s.v === 3 ? `${program(p)} · ${p.id}` : program(p),
					`${s.group === "processes" && accounts ? account(p) + " · " : ""}${p.kind} · ${age(p.age)}`,
					depth + (nested(p) ? 1 : 0),
					"process",
					() => set({ selected: p.id, confirm: undefined }),
				)}
			</Fragment>
		));
	}
	function jobs(ps: Proc[], depth: number): ReactNode {
		if (
			s.group === "processes" ||
			(showAccounts && s.direct) ||
			ps[0]?.account === "system"
		)
			return processes(ps, depth);
		return sorted(by(ps, "job"), secondary, (p) => title(s, p)).map((group) => {
			const p = group[0],
				active = group.reduce((a, b) => (a.memory > b.memory ? a : b));
			const note = `${accounts && !showAccounts ? account(p) + " · " : ""}${command(s, active)}`;
			return (
				<Fragment key={p.job}>
					{row(group, p.job, title(s, p), note, depth, "job", () =>
						toggle(p.job),
					)}
					{s.expanded.includes(p.job) && processes(group, depth + 1)}
				</Fragment>
			);
		});
	}
	const accountGroups = sorted(
		by(s.admin ? visible : s.filter ? visible : m.rows, "account"),
		s.sort,
		account,
	);
	const options = Object.entries(sorts).map(([id, name]) => (
		<option key={id} value={id}>
			{name}
		</option>
	));
	return (
		<div className="work">
			<div className="line controls">
				<select
					aria-label="Ryhmittely"
					value={s.group}
					onChange={(e) =>
						set({
							group: e.target.value as Scene["group"],
							rank: s.tick,
							filter: "",
						})
					}
				>
					{accounts && <option value="accounts">Tileittäin</option>}
					<option value="jobs">Keskustelut</option>
					<option value="processes">Prosessit</option>
				</select>
				<button id="sort" onClick={() => changeSort(s.sort)}>
					{sorts[s.sort]} {s.asc !== (s.sort === "name") ? "↑" : "↓"}
				</button>
				{showAccounts && (
					<button id="direct" onClick={() => set({ direct: !s.direct })}>
						{s.direct ? "Prosessit" : "Keskustelut"} ⇄
					</button>
				)}
				{showAccounts && (
					<label>
						Tilin sisällä{" "}
						<select
							aria-label="Tilin sisällä"
							value={s.inner ?? ""}
							onChange={(e) =>
								set({
									inner: (e.target.value as Sort) || undefined,
									rank: s.tick,
								})
							}
						>
							<option value="">Sama</option>
							{options}
						</select>
					</label>
				)}
				{s.v === 3 && (
					<input
						type="search"
						placeholder="Hae nimeä tai numeroa"
						aria-label="Suodata"
						value={s.filter}
						onChange={(e) => set({ filter: e.target.value })}
					/>
				)}
			</div>
			<div className="roster">
				<div className="usage heads">
					{s.v === 3 && (
						<>
							<span className="wide account-name">
								{showAccounts ? "" : "Tili"}
							</span>
							<span className="wide topic">
								{s.group === "jobs" ? "" : "Keskustelu"}
							</span>
							<span className="wide program">
								{s.group === "processes" ? "" : "Ohjelma"}
							</span>
							<span className="wide pid">Nro</span>
							<span className="wide elapsed">Ikä</span>
							<span className="wide relation">Työ</span>
							<span className="wide trend">Suoritin</span>
						</>
					)}
					{(["name", "memory", "cpu", "io"] as const).map((id, i) => (
						<button
							key={id}
							className={
								id === "name"
									? showAccounts
										? "by-account"
										: s.group === "jobs"
											? "by-topic"
											: "by-program"
									: id
							}
							aria-label={`Järjestä: ${id === "name" && showAccounts ? "Tili" : sorts[id]}`}
							aria-pressed={s.sort === id}
							onClick={() => changeSort(id)}
						>
							{
								[
									showAccounts
										? "Tili"
										: s.group === "jobs"
											? "Keskustelu"
											: "Ohjelma",
									"Gt",
									"Ytimiä",
									"Mt/s",
								][i]
							}
						</button>
					))}
				</div>
				{showAccounts
					? accountGroups.map((ps) => {
							const p = ps[0],
								inspect = canInspect(s, p);
							return (
								<Fragment key={p.account}>
									{row(
										ps,
										p.account,
										account(p),
										inspect
											? `${ps.length} ${ps.length === 1 ? "prosessi" : "prosessia"}`
											: "Vain yhteensä",
										0,
										"account",
										inspect ? () => toggle(p.account) : undefined,
									)}
									{inspect && s.expanded.includes(p.account) && jobs(ps, 1)}
								</Fragment>
							);
						})
					: jobs(visible, 0)}
				{!visible.length && s.filter && <p>Ei osumia.</p>}
				{!s.admin &&
					!showAccounts &&
					!s.filter &&
					row(
						m.rows.filter((p) => !own(p)),
						"rest",
						"Muu käyttö",
						"Yhteensä",
						0,
						"rest",
					)}
			</div>
			<div className="legend">
				Muisti · suorittimen ytimet · levyn luku ja kirjoitus. Käyrä näyttää
				suorittimen käytön.
				{showAccounts &&
					` Palkki: osuus ${s.sort === "cpu" ? "suorittimen käytöstä" : s.sort === "io" ? "levyn liikenteestä" : "käytetystä muistista"}.`}
			</div>
		</div>
	);
}

export function Process({ s, set, p }: Props & { p: Proc }) {
	const { offline, alert } = facts(s);
	const close = () => set({ confirm: undefined, selected: undefined });
	return (
		<section className="process-view">
			<button onClick={close}>‹ Takaisin</button>
			<h2>
				{program(p)} · {p.id}
			</h2>
			<p>
				{account(p)} · {title(s, p)} · {p.kind} · {age(p.age)}
			</p>
			<code>{command(s, p)}</code>
			<p>
				{num(p.memory)} Gt muistia · {num(p.cpu)} ydintä · levy {num(p.io)} Mt/s
			</p>
			{p.parent && <p>Emoprosessi {p.parent}</p>}
			{p.parent && s.v === 2 && (
				<button onClick={() => set({ selected: p.parent, confirm: undefined })}>
					Näytä emoprosessi
				</button>
			)}
			{!own(p) ? (
				<p>Voit pysäyttää vain omia töitäsi.</p>
			) : offline ? (
				<p>Odota yhteyden paluuta.</p>
			) : !p.loss ? (
				<p>Agenttia ohjataan keskustelussa.</p>
			) : s.confirm === p.id ? (
				<div className="decision">
					<strong>Pysäytetäänkö {program(p)}?</strong>
					<p>
						{p.loss} {p.parent && "Agentti saa tiedon pysäytyksestä."}
					</p>
					<div className="actions">
						<button
							data-testid="confirm"
							onClick={() =>
								set({
									stopped: [...s.stopped, p.id],
									since:
										alert &&
										(p.id === 5310 || (facts(s).free < 6 && s.at !== "other"))
											? s.tick
											: s.since,
									selected: undefined,
									confirm: undefined,
								})
							}
						>
							Pysäytä työ
						</button>
						<button onClick={() => set({ confirm: undefined })}>Peruuta</button>
					</div>
				</div>
			) : (
				<button data-testid="stop" onClick={() => set({ confirm: p.id })}>
					Pysäytä työ…
				</button>
			)}
		</section>
	);
}
