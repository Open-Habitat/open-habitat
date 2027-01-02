import { Fragment, useLayoutEffect, useRef, useState } from "react";
import {
	type NewShellPlace,
	NewShellPlaces,
	placeIcon,
} from "../../../../web/src/components/NewShellPlaces";
import { browserRailWords } from "../../../../web/src/components/ServerBrowser";
import { newShellText } from "../../../../web/src/text/newShell";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { serverResourcesText } from "../../../../web/src/text/serverResources";
import "../../../../web/src/text/locales/ja/newShell";
import "../../../../web/src/text/locales/ja/serverBrowser";
import "../../../../web/src/text/locales/ja/serverResources";
import "../../../../web/src/text/locales/zh-CN/newShell";
import "../../../../web/src/text/locales/zh-CN/serverBrowser";
import "../../../../web/src/text/locales/zh-CN/serverResources";
import "../../../../web/src/text/locales/zh-TW/newShell";
import "../../../../web/src/text/locales/zh-TW/serverBrowser";
import "../../../../web/src/text/locales/zh-TW/serverResources";
import { MarkSlots, WindowMark } from "./icon";
import { type Lang, langs, railDot, railKind, type Scene } from "./model";
import { paceOf } from "./pace";

/** What one key press brings. An alphabet comes letter by letter. Japanese and
 * Chinese are composed first and land in the text a word at a time, and a
 * place's name is one such word. */
function pressed(text: string, lang: Lang, name = false) {
	if (/^(ja|zh)/.test(lang))
		return name
			? [text]
			: [...new Intl.Segmenter(lang, { granularity: "word" }).segment(text)].map(
					(part) => part.segment,
				);
	return Array.from(text);
}
/** The whole text is laid out from the start and its letters are only unseen,
 * so nothing slides under the eye as it is typed. A caret stands ready at every
 * stop; being out of the flow, it takes no room and needs no measuring. */
function Typed({ keys }: { keys: string[] }) {
	return (
		<span className="w">
			<i className="caret" />
			{keys.map((c, i) => (
				<Fragment key={i}>
					<span className="letter">{c}</span>
					<i className="caret" />
				</Fragment>
			))}
		</span>
	);
}

/** Every catalog's waiting label begins with the place's ordinary name, so the
 * name can stay where it is and only the rest arrives. */
export function waitLabel(lang: Lang) {
	const name = newShellText[lang].places.browser,
		flag = serverBrowserText[lang].waitFlag;
	return { name, rest: flag.startsWith(name) ? flag.slice(name.length).trim() : "", flag };
}

export function stripPlaces(
	s: Scene,
	lang: Lang,
	rows: boolean,
	onBrowser: () => void,
	onOther: () => void,
): NewShellPlace[] {
	const shell = newShellText[lang].places,
		browser = serverBrowserText[lang],
		kind = railKind(s);
	const words = browserRailWords(
		browser,
		{ kind },
		2,
	);
	const pace = paceOf(s),
		{ name, rest, flag } = waitLabel(lang);
	// Round 5's word comes in whole, but it stands on the same letters.
	const whole =
		rows || !rest ? [...pressed(name, lang, true), ...(rest ? pressed(flag.slice(name.length), lang) : [])] : [];
	const label = whole.length ? (
		<span className="wait-word">
			<Typed keys={whole} />
		</span>
	) : (
		<>
			<span className="wait-name">
				<Typed keys={pressed(name, lang, true)} />
			</span>
			<span className="wait-word">
				<Typed keys={pressed(rest, lang)} />
			</span>
		</>
	);
	const other = (
		id: string,
		label: string,
		extra: Partial<NewShellPlace> = {},
	): NewShellPlace => ({
		id,
		label,
		shortLabel: label,
		testId: `place-${id}`,
		icon: placeIcon(id),
		said: label,
		onOpen: onOther,
		...extra,
	});
	return [
		other("spaces", shell.spaces),
		other("shares", shell.shares, { count: "3" }),
		other("schedules", shell.schedules, { count: "1" }),
		other("browser", browser.ownBrowser, {
			shortLabel: shell.browser,
			said: words.said,
			state: kind,
			stateText: kind === "ask" ? label : words.shown,
			onOpen: onBrowser,
			icon: <WindowMark pace={pace} waiting={false} dot={railDot(s)} />,
		}),
		other("resources", shell.resources),
		other("search", shell.search),
		other("server", serverResourcesText[lang].place, { alert: " " }),
	];
}

/** The strip's own component, alone: large, at its true size, and in every
 * other language of the catalog. All of them move together. */
export function Samples({
	s,
	phone,
	open,
	explain,
}: {
	s: Scene;
	phone: boolean;
	open: () => void;
	explain: () => void;
}) {
	const box = useRef<HTMLElement>(null);
	const [[width, height], measure] = useState([0, 0]);
	useLayoutEffect(() => {
		const el = box.current!;
		const read = () => measure([el.clientWidth, el.clientHeight]);
		read();
		const watch = new ResizeObserver(read);
		watch.observe(el);
		return () => watch.disconnect();
	}, []);
	const narrow = width < 700;
	const [w, h] = phone ? [296, 142] : [76, 217];
	const z = phone
		? Math.min(2.2, (width - 24) / w)
		: Math.min(
				3.6,
				Math.max(1.8, (height - (narrow ? 250 : 64)) / h),
				narrow ? (width - 130) / w : 9,
			);
	const strip = (lang: Lang, ids: string[], scale = 1) => (
		<div
			className="strip-box"
			style={{ width: w * scale, height: (ids.length * (phone ? 46 : 50.4) + (phone ? 0 : 15)) * scale }}
		>
			<div
				className="strip-sample"
				lang={lang}
				style={{ width: w, transform: scale === 1 ? undefined : `scale(${scale})` }}
			>
				<NewShellPlaces
					layout={phone ? "rows" : "strip"}
					places={stripPlaces(s, lang, phone, open, explain).filter((p) =>
						ids.includes(p.id),
					)}
				/>
			</div>
		</div>
	);
	const four = phone
		? ["schedules", "browser", "resources"]
		: ["schedules", "browser", "resources", "search"];
	return (
		<section
			className="samples"
			data-phone={phone || undefined}
			data-narrow={narrow || undefined}
			aria-label="Selaimen painike"
			ref={box}
		>
			<MarkSlots s={s} dot={railDot(s)} pace={paceOf(s)} />
			{width > 0 && (
				<>
					{/* A phone's own drawer row has no room to be larger. */}
					{z >= 1.3 && (
						<figure className="large">
							{strip(s.lang, four, z)}
							<figcaption>Suurennos</figcaption>
						</figure>
					)}
					<figure>
						{strip(s.lang, four)}
						<figcaption>Oikea koko</figcaption>
					</figure>
					<div className="tongues">
						{(Object.keys(langs) as Lang[])
							.filter((l) => l !== s.lang)
							.map((l) => (
								<figure key={l}>
									{strip(
										l,
										phone ? ["browser"] : ["schedules", "browser", "resources"],
									)}
									<figcaption>{langs[l]}</figcaption>
								</figure>
							))}
					</div>
				</>
			)}
		</section>
	);
}
