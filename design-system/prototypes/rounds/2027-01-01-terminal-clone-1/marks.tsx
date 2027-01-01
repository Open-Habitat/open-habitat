import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
	ControlButton,
	IconButton,
	LinkRow,
} from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Menu } from "../../../../web/src/components/Overlays";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { begin, focus, icon, type Props } from "./model";

/** 1. In a new conversation, under the person's own buttons, which keep
 * their places. With room among them (five or fewer) the button itself is
 * marked. Drawn into the production component's own group. */
export function InNewConversation(p: Props & { quick: string[] }) {
	const { s, quick } = p;
	const [five, setFive] = useState<HTMLElement | null>(null);
	const [hosts, setHosts] = useState<Record<string, HTMLElement>>({});
	const names = s.fresh.join();
	// biome-ignore lint/correctness/useExhaustiveDependencies: the group is redrawn with the workspace.
	useLayoutEffect(() => {
		const group = document.querySelector<HTMLElement>(".ncp-five");
		setFive(group);
		const found: Record<string, HTMLElement> = {};
		for (const name of s.fresh) {
			const b = group?.querySelector<HTMLElement>(
				`[data-testid="place-${name}"]`,
			);
			if (b) found[name] = b;
		}
		setHosts(found);
		// Muut lists the new ones right after the buttons' own rows.
		const root = document.querySelector(".ncp-tools");
		if (!root) return;
		const mark = () => {
			for (const row of root.querySelectorAll<HTMLElement>(".ncp-row"))
				row.toggleAttribute(
					"data-new",
					s.fresh.includes(
						row.querySelector(":scope > span:nth-child(2)")?.textContent ?? "",
					),
				);
		};
		mark();
		const watch = new MutationObserver(mark);
		watch.observe(root, { childList: true, subtree: true });
		return () => watch.disconnect();
	}, [names, s.space, quick.join()]);
	const rest = s.fresh.filter((n) => !quick.includes(n));
	// The one being chosen stays in its place, so pressing it moves nothing.
	const shown = rest.includes(s.space) ? s.space : rest[0];
	return (
		<>
			{Object.entries(hosts).map(([name, host]) =>
				createPortal(<small className="tc-new">uusi</small>, host, name),
			)}
			{five && shown
				? createPortal(
						<div className="tc-place" data-alone={rest.length < 2 || undefined}>
							<ControlButton
								size="inline"
								variant="secondary"
								className="ncp-go"
								data-testid="new-place"
								aria-pressed={s.space === shown}
								aria-label={`${shown}, uusi työtila`}
								onPress={() => s.space !== shown && begin(p, shown)}
							>
								<WorkspaceIcon icon={icon(shown)} />
								<span className="ncp-btn-name">{shown}</span>
								<small className="tc-new">uusi</small>
							</ControlButton>
							{rest.length > 1 ? (
								<ControlButton
									size="inline"
									variant="secondary"
									className="ncp-go ncp-more"
									data-testid="new-places-more"
									aria-haspopup="dialog"
									onPress={() =>
										document
											.querySelector<HTMLElement>('[data-testid="place-more"]')
											?.click()
									}
								>
									{rest.length - 1} muuta uutta…
								</ControlButton>
							) : null}
						</div>,
						five,
					)
				: null}
		</>
	);
}

/** 2. One line between the terminal's tabs and its screen. */
export function BesideTerminal(p: Props) {
	const { s, set } = p;
	const names = s.fresh.filter((n) => !s.dismissed.includes(n));
	const [name, ...rest] = names;
	if (!name) return null;
	return (
		<div className="tc-line" data-testid="terminal-new-workspace">
			<WorkspaceIcon icon={icon(name)} size="m" />
			<p role="status">
				<b>{name}</b>
				<span> on valmis</span>
			</p>
			<ControlButton
				size="row"
				variant="secondary"
				data-testid="terminal-start"
				aria-label={`Aloita keskustelu, ${name}`}
				onPress={() => begin(p, name)}
			>
				<span className="tc-long">Aloita keskustelu</span>
				<span className="tc-short">Aloita</span>
			</ControlButton>
			{rest.length ? (
				<Menu
					label="Muut uudet työtilat"
					triggerLabel={`${rest.length} muuta uutta työtilaa`}
					triggerTestId="terminal-others"
					triggerClassName="tc-others"
					popoverClassName="tc-menu"
					trigger={<span>{rest.length} muuta</span>}
					heading="Aloita keskustelu"
					placement="bottom end"
					items={rest.map((id) => ({
						id,
						label: id,
						icon: <WorkspaceIcon icon={icon(id)} />,
					}))}
					onAction={(id) => begin(p, id)}
				/>
			) : null}
			<IconButton
				size="row"
				variant="quiet"
				data-testid="terminal-dismiss"
				aria-label="Sulje"
				onPress={() => {
					set({ dismissed: [...s.dismissed, ...names] });
					focus(".ah-terminal-surface textarea");
				}}
			>
				<Icon name="cross" />
			</IconButton>
		</div>
	);
}

/** 3. In the sidebar, where its first conversation will be. */
export function InSidebar(p: Props & { collapsed: boolean }) {
	const { s, set, collapsed } = p;
	if (!s.fresh.length) return null;
	const at = s.page === "new" ? s.space : "";
	if (collapsed)
		return (
			<div className="ah-now-dots tc-dots">
				<ul aria-label="Uudet työtilat">
					<li>
						<LinkRow
							kind="nav"
							href={`/begin/${s.fresh[0]}`}
							className="ah-now-dot"
							title={`Aloita keskustelu, ${s.fresh[0]}`}
							data-testid="rail-new-workspace"
							current={at === s.fresh[0]}
						>
							<WorkspaceIcon icon={icon(s.fresh[0])} size="m" />
							<span className="tc-dot-plus" aria-hidden="true">
								<Icon name="plus" />
							</span>
							<span className="ah-visually-hidden">
								Aloita keskustelu, {s.fresh[0]}
							</span>
						</LinkRow>
					</li>
				</ul>
				<hr />
			</div>
		);
	const one = s.fresh.includes(at) ? at : s.fresh[0];
	const shown = s.unfolded ? s.fresh : [one];
	return (
		<section
			className="ah-now tc-rail"
			data-testid="rail-new"
			aria-labelledby="tc-rail-title"
		>
			<h2 className="ah-rail-section-head">
				<span id="tc-rail-title">Uudet työtilat</span>
				{s.fresh.length > 1 ? (
					<span className="ah-rail-count">{s.fresh.length}</span>
				) : null}
			</h2>
			<ul>
				{shown.map((name) => (
					<li key={name} className="tc-rail-row">
						<LinkRow
							kind="nav"
							href={`/begin/${name}`}
							className="tc-rail-link"
							current={name === at}
							data-testid="rail-new-workspace"
							aria-label={`Aloita keskustelu, ${name}`}
						>
							<span className="tc-rail-plus">
								<Icon name="plus" />
							</span>
							<WorkspaceIcon icon={icon(name)} />
							<span className="tc-rail-name">{name}</span>
							<span className="tc-rail-do">Aloita</span>
						</LinkRow>
					</li>
				))}
			</ul>
			{s.fresh.length > 1 ? (
				<button
					type="button"
					className="tc-rail-more"
					data-testid="rail-new-more"
					aria-expanded={s.unfolded}
					onClick={() => set({ unfolded: !s.unfolded })}
				>
					<Icon name={s.unfolded ? "down" : "forward"} />
					{s.unfolded ? "Näytä vain yksi" : `${s.fresh.length - 1} muuta`}
				</button>
			) : null}
		</section>
	);
}
