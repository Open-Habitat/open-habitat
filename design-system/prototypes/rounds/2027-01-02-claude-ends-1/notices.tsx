import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { PageNotice } from "../../../../web/src/components/PageNotice";
import type { StatusItem } from "../../../../web/src/components/StatusBell";
import { WarningBanner } from "../../../../web/src/components/WarningBanner";
import {
	ended,
	fix,
	focus,
	type Props,
	renewedLine,
	schedules,
	speaks,
	words,
} from "./model";

type Renew = Props & { renew: () => void };

/** 1. The bell's item. A heavier tone than "warning" writes the words beside
 * the bell; round.css keeps its colour a warning's until something breaks. */
export function bellItem({
	s,
	renew,
	phone,
}: Renew & { phone: boolean }): StatusItem | undefined {
	if (!speaks(s, "bell")) return undefined;
	const w = words(s);
	return {
		key: "claude-sign-in-ends",
		tone: s.stage !== "week" && s.use === "main" ? "danger" : "warning",
		icon: "clock",
		group: "own",
		short: phone ? "Kirjaudu" : w.bell,
		title: w.title,
		body: w.text,
		actions: [
			{ testId: "ends-renew", label: fix, primary: true, onPress: renew },
		],
	};
}

function Actions({ s, set, renew, away }: Renew & { away: string }) {
	return (
		<>
			<ControlButton
				data-testid="ends-renew"
				size="row"
				variant="primary"
				onPress={renew}
			>
				{fix}
			</ControlButton>
			<ControlButton
				data-testid="ends-later"
				size="row"
				variant="quiet"
				onPress={() => {
					set({ put: true });
					focus(".ah-composer textarea", "h2", "h1");
				}}
			>
				{away}
			</ControlButton>
		</>
	);
}

/** 2. Above the field, only where Claude answers. 1 tells the new period here
 * too: its bell is gone by then. */
export function FieldNotice(p: Renew) {
	const { s } = p;
	if (s.v === 3) return null;
	if (s.renewed && !s.told)
		return (
			<WarningBanner data-testid="ends-done" tone="success">
				{renewedLine(s)}
			</WarningBanner>
		);
	if (s.v === 1 || !speaks(s, "field")) return null;
	const w = words(s);
	const calm = s.stage === "week";
	return (
		<WarningBanner
			data-testid="ends-field"
			tone={calm ? "neutral" : "warning"}
			icon="clock"
			title={calm && !s.runs ? undefined : w.title}
			actions={<Actions {...p} away={w.later} />}
		>
			{calm && !s.runs ? w.title : w.text}
		</WarningBanner>
	);
}

/** 2. On the schedules whose next run comes after the last sure day. */
export function ScheduleNotice({ s, renew }: Renew) {
	const gone = ended(s);
	if (s.v !== 2) return null;
	if (s.renewed && !s.told)
		return (
			<WarningBanner data-testid="ends-done" tone="success">
				{renewedLine(s)}
			</WarningBanner>
		);
	if (!speaks(s, "schedule") && !(gone && s.runs)) return null;
	return (
		<>
			<PageNotice
				data-testid="ends-schedules"
				tone="warning"
				title={
					gone
						? "Kuukausikooste ei käynnisty ma 15.3."
						: "Kuukausikooste ei ehkä käynnisty ma 15.3."
				}
				description={
					gone ? "Claude-kirjautuminen on päättynyt." : `${words(s).title}.`
				}
				actions={[
					{
						label: fix,
						testId: "ends-renew",
						availability: { state: "enabled" },
						onPress: renew,
					},
				]}
			/>
			{schedules.slice(0, 2).map((x) => (
				<RowMark key={x.id} id={x.id}>
					{x.fallback_model
						? "Siirtyy varamalliin, jos Claude-kirjautuminen on päättynyt"
						: gone
							? "Ei käynnisty: Claude-kirjautuminen on päättynyt"
							: "Claude-kirjautuminen voi päättyä sitä ennen"}
				</RowMark>
			))}
		</>
	);
}
/** A line at the end of the production list row. */
function RowMark({ id, children }: { id: string; children: string }) {
	const [box, put] = useState<HTMLElement>();
	useLayoutEffect(() => {
		const own = document.createElement("span");
		own.className = "ce-row-mark";
		const place = () => {
			const row = document.querySelector(
				`.product [data-testid="schedule-open-${id}"]`,
			);
			if (row && own.parentElement !== row) row.append(own);
		};
		place();
		put(own);
		const watch = new MutationObserver(place);
		watch.observe(document.querySelector(".product") ?? document.body, {
			childList: true,
			subtree: true,
		});
		return () => {
			watch.disconnect();
			own.remove();
		};
	}, [id]);
	return box ? createPortal(children, box) : null;
}

/** 3. One line over the whole site, in the upgrade notice's place. */
export function SiteNotice(p: Renew) {
	const { s, set } = p;
	if (s.v !== 3) return null;
	if (s.renewed && !s.told)
		return (
			<WarningBanner
				data-testid="ends-done"
				tone="success"
				placement="page"
				actions={
					<ControlButton
						data-testid="ends-close"
						size="row"
						variant="quiet"
						onPress={() => {
							set({ told: true });
							focus(".ah-composer textarea", "h2", "h1");
						}}
					>
						Sulje
					</ControlButton>
				}
			>
				{renewedLine(s)}
			</WarningBanner>
		);
	if (!speaks(s, "site") || s.other === "many") return null;
	const w = words(s);
	const aside = s.use === "side";
	return (
		<WarningBanner
			data-testid="ends-site"
			tone={s.stage === "week" || aside ? "neutral" : "warning"}
			icon="clock"
			placement="page"
			title={w.title}
			actions={
				<Actions {...p} away={aside ? "Älä muistuta enää" : w.later} />
			}
		>
			{w.text}
		</WarningBanner>
	);
}
