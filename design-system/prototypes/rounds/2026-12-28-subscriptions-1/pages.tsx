import {
	accounts,
	back,
	remaining,
	resetTime,
	titles,
	openSpace,
	type Props,
} from "./model";
import { ModelChip } from "../../../../web/src/components/ModelChip";

export function Pages({ s, set }: Props) {
	const {
		page: p,
		v,
		index: i,
		spaces,
		owners,
		names,
		step,
		proposed,
		target,
	} = s;
	const ids = s.many ? [0, 1, 2, 3] : [0, 1];
	const owner = owners[i],
		ws = spaces[i];
	const go = (page: typeof p) => set({ page });
	const home = () => go(back(s));
	const info = (id: number, usage = true) =>
		id < 0 ? (
			<small>Aiempi tilaus ei ole tiedossa.</small>
		) : (
			<div className="identity">
				<strong>{names[id]}</strong>
				<span>ChatGPT · {accounts[id]}</span>
				{usage && (
					<>
						<div className="meter">
							<i
								style={{
									width:
										remaining(s, id) === "Ei tietoa"
											? "0"
											: remaining(s, id).replace(" ", ""),
								}}
							/>
						</div>
						<span>
							{id === 1 && s.fault === "expired"
								? "Kirjautuminen vanheni. Käyttöä jäljellä: ei tietoa."
								: `Jäljellä ${remaining(s, id)} · uusiutuu klo ${resetTime(id)} · tarkistettu 13.05`}
						</span>
					</>
				)}
			</div>
		);
	const add = p === "add";
	const list = p === "many" || p === "ai";
	const setup = p === "assign";
	const create = p === "create" || p === "clone";
	const task = p === "worker" || p === "schedule";
	const chooser = (choice: number, onPick: (id: number) => void) => (
		<div className="choices">
			{ids.map((id) => (
				<button
					key={id}
					data-id={id}
					aria-pressed={choice === id}
					onClick={() => onPick(id)}
				>
					{info(id, false)}
					<span>{choice === id ? "✓" : ""}</span>
				</button>
			))}
		</div>
	);
	const change = (index: number, id: number) =>
		set({ index, target: id, page: "confirm" });
	const move = (index: number, id: number) =>
		set({ proposed: proposed.map((a, j) => (index === j ? id : a)) });
	const cards = (edit: boolean) => (
		<div className="cards">
			{ids.map((id) => (
				<section className="paper" key={id}>
					{info(id)}
					<h3>Työtilat</h3>
					{spaces.map(
						(name, j) =>
							(edit ? proposed : owners)[j] === id && (
								<div className="pair" key={name}>
									<code>{name}</code>
									{edit ? (
										<button data-move={j} onClick={() => move(j, 1 - id)}>
											Siirrä → {names[1 - id]}
										</button>
									) : (
										<button
											data-edit={j}
											onClick={() =>
												set({ page: "change", index: j, target: id })
											}
										>
											Vaihda
										</button>
									)}
								</div>
							),
					)}
					{!(edit ? proposed : owners).includes(id) && (
						<small>Ei työtiloja</small>
					)}
				</section>
			))}
		</div>
	);
	const limit = (
		<aside>
			<b>Mitä valinta koskee?</b> Habitat käyttää valittua tilausta myös
			ajastuksiin ja työntekijöihin. Päätteessä itse käynnistämäsi ohjelma voi
			käyttää toista tiliä. Tiedostot ovat yhteisiä. Jos sopimus vaatii
			erottelua, käytä asiakkaalle erillistä Habitat-tiliä ja omia kopioita
			tiedostoista.
		</aside>
	);
	const consequences = (
		<>
			<p>
				Habitat pysäyttää työn ja poistaa jonossa olevat pyynnöt. Ajastukset ja
				herätykset jäävät tauolle.
			</p>
			<p>
				Vanhat keskustelut jäävät luettaviksi. Aloita uusi keskustelu ja hyväksy
				ajastukset uudelleen. Aiemmat viestit ja muisti eivät siirry.
			</p>
		</>
	);
	const jobs = (
		<ul>
			<li>Keskustelu: Perhelipun hinta</li>
			<li>Ajastus: Päivän myynti klo 18</li>
			<li>Työntekijä: Hintojen tarkistus</li>
		</ul>
	);
	const invalid = !s.name.trim() || s.name.trim().toLowerCase() === "oma";
	const returnTo =
		p === "confirm"
			? "change"
			: p === "wrong"
				? "renew"
				: p === "review"
					? "assign"
					: p === "login"
						? "ai"
						: p === "choose"
							? s.clone
								? "clone"
								: "create"
							: p === "resume"
								? "schedule"
								: setup
									? "add"
									: back(s);
	return (
		<div className="sheet" key={`${p}-${step}`}>
			<div className="leaf">
				<div className="pair">
					<button className="quiet" id="back" onClick={() => go(returnTo)}>
						← Takaisin
					</button>
					<small>
						{add ||
						list ||
						p === "login" ||
						p === "renew" ||
						p === "wrong" ||
						(v === 2 && (setup || p === "change"))
							? "Asetukset › Tekoäly"
							: task || p === "resume"
								? `Työtilat › ${ws}`
								: p === "model"
									? "Keskustelu"
									: "Työtilat"}
					</small>
				</div>
				{add && (
					<>
						<h1>Lisää ChatGPT-tilaus</h1>
						<p>
							{
								[
									"Valitse seuraavaksi kullekin työtilalle yksi tilaus.",
									"Siirrä seuraavaksi työtilat sille tilaukselle, jota ne käyttävät.",
									`Habitat kysyy seuraavaksi ${spaces.length} työtilasta, yhden kerrallaan.`,
								][v - 1]
							}
						</p>
						<div className={v === 2 ? "cards" : "choices"}>
							{v === 2 && (
								<section className="paper">
									{info(0)}
									<h3>Työtilat</h3>
									{spaces.map((name) => (
										<code key={name}>{name}</code>
									))}
								</section>
							)}
							<section className="paper">
								<small>ChatGPT ilmoittaa</small>
								<h2>{accounts[1]}</h2>
								<label>
									Nimi Habitatissa
									<input
										maxLength={24}
										id="name"
										value={s.name}
										onChange={(e) => set({ name: e.target.value })}
									/>
								</label>
								<small>
									{invalid
										? "Anna eri nimi kuin Oma."
										: "Vain sinä näet tämän nimen."}
								</small>
							</section>
							{v !== 2 && (
								<div className="pair">
									<span>Nykyinen tilaus</span>
									<strong>{accounts[0]}</strong>
								</div>
							)}
						</div>
						<button
							className="primary"
							disabled={invalid}
							id="next"
							onClick={() =>
								set({
									page: "assign",
									names: ["Oma", s.name.trim()],
									step: 0,
									proposed: spaces.map(() => 0),
								})
							}
						>
							{
								[
									"Valitse työtiloille tilaus",
									"Jaa työtilat tilausten kesken",
									"Käy työtilat läpi",
								][v - 1]
							}{" "}
							→
						</button>
						{limit}
					</>
				)}
				{list && (
					<>
						<h1>Tilaukset</h1>
						{s.single ? (
							<>
								<section className="paper">
									<h2>ChatGPT</h2>
									<span>verso@example.org · Jäljellä 74 %</span>
								</section>
								<button
									id="add"
									className="primary"
									onClick={() => go("login")}
								>
									Lisää tilaus…
								</button>
							</>
						) : v === 2 || s.many ? (
							cards(false)
						) : (
							<>
								{ids.map((id) => (
									<section key={id} className="paper">
										{info(id)}
									</section>
								))}
								<button onClick={() => go("spaces")}>Työtilat</button>
							</>
						)}
					</>
				)}
				{p === "login" && (
					<>
						<h1>Kirjaudu ChatGPT:hen</h1>
						<p>
							Käytä asiakkaalta saamaasi omaa paikkaa. Älä käytä toisen
							tunnusta.
						</p>
						<button id="signin" className="primary" onClick={() => go("add")}>
							Kirjaudu · Kuutamolava
						</button>
					</>
				)}
				{setup && (
					<>
						<h1>
							{v === 1
								? "Työtilojen asetukset"
								: v === 2
									? "Mille tilaukselle työ kuuluu?"
									: `Työtila ${step + 1}/${spaces.length}`}
						</h1>
						{v === 1 ? (
							<>
								{spaces.map((name, j) => (
									<section className="paper" key={name}>
										<h2>
											<code>{name}</code>
										</h2>
										<label>
											Käytä vain tätä
											<select
												data-space={j}
												value={proposed[j]}
												onChange={(e) => move(j, +e.target.value)}
											>
												{ids.map((id) => (
													<option key={id} value={id}>
														{names[id]} · {accounts[id]}
													</option>
												))}
											</select>
										</label>
									</section>
								))}
							</>
						) : v === 2 ? (
							cards(true)
						) : (
							<>
								<h2>
									<code>{spaces[step]}</code>
								</h2>
								<p>Kenen tilauksella työ tehdään?</p>
								{chooser(-1, (id) => {
									move(step, id);
									set(
										step + 1 === spaces.length
											? { page: "review" }
											: { step: step + 1 },
									);
								})}
								{step > 0 && (
									<button onClick={() => set({ step: step - 1 })}>
										Edellinen työtila
									</button>
								)}
							</>
						)}
						{v !== 3 && (
							<button
								className="primary"
								id="review"
								onClick={() => go("review")}
							>
								Tarkista valinnat →
							</button>
						)}
					</>
				)}
				{p === "review" && (
					<>
						<h1>Tarkista työtilat</h1>
						{ids.map((id) => (
							<section className="paper" key={id}>
								{info(id, false)}
								<code>
									{spaces.filter((_, j) => proposed[j] === id).join(", ") ||
										"Ei työtiloja"}
								</code>
							</section>
						))}
						<h2>Ensimmäinen valinta katkaisee vanhat keskustelut</h2>
						<p>
							Niihin ei ole merkitty tilausta. Tämä koskee myös omia
							työtilojasi.
						</p>
						{jobs}
						{consequences}
						<button
							className="primary"
							id="save"
							onClick={() =>
								set({
									owners: proposed,
									single: false,
									archivedMessages: { ...s.threads, [i]: s.sent },
									index: 0,
									archives: Object.fromEntries(spaces.map((_, j) => [j, -1])),
									page: "fresh",
									draft: "",
									sent: [],
									threads: {},
									drafts: {},
									paused: true,
									stopped: true,
								})
							}
						>
							Vahvista ja aloita alusta
						</button>
					</>
				)}
				{p === "spaces" && (
					<>
						<h1>Työtilat</h1>
						{spaces.map((name, j) => (
							<section className="paper" key={name}>
								<div className="pair">
									<button onClick={() => set(openSpace(s, j))}>
										<code>{name}</code>
									</button>
									{!s.single && v === 1 && (
										<button
											data-edit={j}
											onClick={() =>
												set({ page: "change", index: j, target: owners[j] })
											}
										>
											Käytä vain tätä · {names[owners[j]]}
										</button>
									)}
								</div>
								{j in s.archives && (
									<button onClick={() => set({ page: "archive", index: j })}>
										Lue aiempi keskustelu
									</button>
								)}
							</section>
						))}
						<div className="pair">
							<button
								onClick={() =>
									set({ page: "create", clone: false, newName: "kesäkiertue" })
								}
							>
								Uusi työtila
							</button>
							<button
								onClick={() =>
									set({
										page: "clone",
										clone: true,
										newName: "lipunmyynti-kopio",
									})
								}
							>
								Kloonaa lipunmyynti
							</button>
						</div>
					</>
				)}
				{(p === "model" || p === "detail") && (
					<>
						<h1>
							{p === "model" ? "Valitse malli" : "Tilaus"} · <code>{ws}</code>
						</h1>
						{!s.single && (
							<section className="paper">
								{info(owner)}
								{!s.fault && (
									<button
										id="manage"
										onClick={() =>
											v === 2
												? go("ai")
												: set({ page: "change", target: owner })
										}
									>
										{
											[
												"Työtilan asetukset",
												"Kaikki tilaukset",
												"Vaihda työtilan tilausta",
											][v - 1]
										}
									</button>
								)}
							</section>
						)}
						{p === "model" &&
							["gpt-5-codex", "gpt-5"].map((model) => (
								<button
									key={model}
									aria-pressed={model === s.model}
									onClick={() => set({ model, page: back(s) })}
								>
									<ModelChip compact model={"openai-codex/" + model} />
								</button>
							))}
						{s.single && (
							<button onClick={() => go("ai")}>Lisää tilaus tai avain</button>
						)}
					</>
				)}
				{p === "change" && (
					<>
						<h1>
							<code>{ws}</code> ·{" "}
							{v === 1 ? "Työtilan asetukset" : "Vaihda tilausta"}
						</h1>
						{v === 1 && (
							<div className="pair">
								<span>Malli</span>
								<ModelChip compact model="openai-codex/gpt-5-codex" />
							</div>
						)}
						<h2>Käytä vain tätä</h2>
						{chooser(target, (id) => set({ target: id }))}
						<button
							className="primary"
							id="preview"
							disabled={owner === target}
							onClick={() => change(i, target)}
						>
							Tarkista vaikutukset →
						</button>
					</>
				)}
				{p === "confirm" && (
					<>
						<h1>
							Vaihda tilausta · <code>{ws}</code>
						</h1>
						<section className="paper">
							{info(owner, false)}
							<span>↓ Uusi tilaus</span>
							{info(target, false)}
						</section>
						<h2>Mikä pysähtyy?</h2>
						{i === 0 && !s.stopped ? (
							jobs
						) : (
							<p>
								{back(s) === "fresh" ? "Uusi keskustelu" : titles[i]} jää
								luettavaksi.
							</p>
						)}
						{consequences}
						<div className="pair">
							<button onClick={home}>Peruuta</button>
							<button
								id="approve"
								className="primary"
								onClick={() =>
									set({
										page: "archive",
										archives: { ...s.archives, [i]: owner },
										archivedMessages: { ...s.archivedMessages, [i]: s.sent },
										archivedFresh: {
											...s.archivedFresh,
											[i]: back(s) === "fresh",
										},
										owners: owners.map((a, j) => (i === j ? target : a)),
										paused: i === 0 || s.paused,
										stopped: i === 0 || s.stopped,
										sent: [],
										draft: "",
									})
								}
							>
								Pysäytä ja vaihda
							</button>
						</div>
					</>
				)}
				{task && (
					<>
						<h1>{p === "worker" ? "Työntekijä" : "Ajastus"}</h1>
						<section className="paper">
							<h2>{p === "worker" ? "Hintojen tarkistus" : "Päivän myynti"}</h2>
							<p>
								{p === "worker"
									? s.stopped
										? "Työ pysähtyi."
										: "Työskentelee · Vertaa kassaa hinnastoon."
									: `Joka päivä klo 18 · ${s.paused ? "Tauolla" : "Seuraava ajo tänään"}`}
							</p>
							<div className="pair">
								<code>{ws}</code>
								<ModelChip compact model="openai-codex/gpt-5-codex" />
							</div>
							{!s.single && info(p === "worker" ? s.workerOwner : owner)}
							{s.fault && owner === 1 && (
								<p>
									{s.fault === "quota"
										? "Käyttö loppui. Voit jatkaa klo 15.20."
										: "Kirjautuminen vanheni."}{" "}
									Työ ei jatku itsestään.
								</p>
							)}
							{p === "schedule" && s.paused && !s.fault && (
								<button id="resume" onClick={() => go("resume")}>
									Tarkista ennen jatkamista
								</button>
							)}
						</section>
						<button onClick={home}>Avaa keskustelu</button>
					</>
				)}
				{p === "resume" && (
					<>
						<h1>Jatka ajastusta?</h1>
						{info(owner, false)}
						<p>
							Joka päivä klo 18: Laske päivän lipputulot. Ajastus aloittaa uuden
							keskustelun ilman aiempaa muistia.
						</p>
						<button
							id="restart"
							className="primary"
							onClick={() => set({ paused: false, page: "schedule" })}
						>
							Hyväksy ja jatka
						</button>
					</>
				)}
				{(p === "renew" || p === "wrong") && (
					<>
						<h1>Kirjaudu uudelleen</h1>
						{info(1, false)}
						{p === "wrong" && (
							<aside role="alert">
								<b>Väärä tili</b>
								<p>
									ChatGPT palautti tilin {accounts[0]}. Se ei kuulu
									organisaatioon Kuutamolava. Tilaus ei vaihtunut. Viestisi on
									tallessa.
								</p>
							</aside>
						)}
						<p>Valitse ChatGPT:ssä sama tili kuin aiemmin.</p>
						{p === "renew" && (
							<button id="wrong" onClick={() => go("wrong")}>
								Kirjaudu · Oma tili
							</button>
						)}
						<button
							id="right"
							className="primary"
							onClick={() => set({ fault: "", page: back(s) })}
						>
							Kirjaudu · Kuutamolava
						</button>
					</>
				)}
				{create && (
					<>
						<h1>{s.clone ? "Kloonaa työtila" : "Uusi työtila"}</h1>
						{s.clone && <code>lava.example/lipunmyynti</code>}
						<label>
							Työtilan nimi
							<input
								value={s.newName}
								onChange={(e) => set({ newName: e.target.value })}
							/>
						</label>
						{!s.single && (
							<p>
								{s.clone ? "Kopio ei peri alkuperäisen tilausta. " : ""}Valitse
								tilaus ennen kuin Habitat aloittaa työn.
							</p>
						)}
						<button
							id="create"
							disabled={!s.newName.trim() || spaces.includes(s.newName.trim())}
							className="primary"
							onClick={() =>
								s.single ? finish(0) : set({ page: "choose", target: -1 })
							}
						>
							{s.single
								? s.clone
									? "Kloonaa"
									: "Luo työtila"
								: "Valitse tilaus →"}
						</button>
					</>
				)}
				{p === "choose" && (
					<>
						<h1>
							<code>{s.newName}</code>
						</h1>
						<h2>
							{
								[
									"Työtilan asetukset · Käytä vain tätä",
									"Lisää tilaukseen",
									"Kenen tilauksella työ tehdään?",
								][v - 1]
							}
						</h2>
						{v === 2 ? (
							<div className="cards">
								{ids.map((id) => (
									<section className="paper" key={id}>
										{info(id)}
										<code>
											{spaces.filter((_, j) => owners[j] === id).join(", ") ||
												"Ei työtiloja"}
										</code>
										<button
											data-id={id}
											aria-pressed={target === id}
											onClick={() => set({ target: id })}
										>
											Lisää tähän
										</button>
									</section>
								))}
							</div>
						) : (
							chooser(target, (id) => set({ target: id }))
						)}
						<button
							className="primary"
							id="finish"
							disabled={target < 0}
							onClick={() => finish(target)}
						>
							{s.clone ? "Kloonaa" : "Luo työtila"}
						</button>
					</>
				)}
			</div>
		</div>
	);
	function finish(id: number) {
		set({
			page: "fresh",
			spaces: [...spaces, s.newName.trim()],
			index: spaces.length,
			owners: [...owners, id],
		});
	}
}
