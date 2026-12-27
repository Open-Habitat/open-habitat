// The phone preview inside one page, without a frame: the view may not embed
// pages, so the media rules that ask about width or touch are answered as a
// 390 px touch screen would. On a real phone none of this runs.

let WIDTH = 390;
const HEIGHT = 844;
const YES = "(min-width: 0px)";
const NO = "(max-width: 0px)";
const px = (n: string, unit: string) => Number(n) * (unit === "px" ? 1 : 16);

export function asPhone(query: string) {
	return query
		.replace(
			/\((max|min)-(width|height):\s*([\d.]+)(px|rem|em)\)/g,
			(_, side, axis, n, unit) => {
				const size = axis === "width" ? WIDTH : HEIGHT;
				return (side === "max" ? size <= px(n, unit) : size >= px(n, unit))
					? YES
					: NO;
			},
		)
		.replace(
			/\(width\s*(<=|>=|<|>)\s*([\d.]+)(px|rem|em)\)/g,
			(_, op, n, unit) => {
				const at = px(n, unit);
				return (
					op === "<="
						? WIDTH <= at
						: op === ">="
							? WIDTH >= at
							: op === "<"
								? WIDTH < at
								: WIDTH > at
				)
					? YES
					: NO;
			},
		)
		.replace(/\((any-)?hover:\s*(hover|none)\)/g, (_, __, v) =>
			(v === "none") === (WIDTH === 390) ? YES : NO,
		)
		.replace(/\((any-)?pointer:\s*(fine|coarse)\)/g, (_, __, v) =>
			(v === "coarse") === (WIDTH === 390) ? YES : NO,
		);
}

const kept = new Map<CSSMediaRule, string>();
const real = window.matchMedia.bind(window);

function each(rules: CSSRuleList, visit: (rule: CSSMediaRule) => void) {
	for (const rule of rules) {
		if (rule instanceof CSSMediaRule) visit(rule);
		if ("cssRules" in rule) each((rule as CSSGroupingRule).cssRules, visit);
	}
}

export function previewWidth(moment: number) {
	for (const [rule, text] of kept) rule.media.mediaText = text;
	kept.clear();
	window.matchMedia = real;
	if (moment !== 9 && moment !== 10) return;
	WIDTH = moment === 9 ? 900 : 390;
	for (const sheet of document.styleSheets)
		each(sheet.cssRules, (rule) => {
			const text = rule.media.mediaText;
			const next = asPhone(text);
			if (next === text || kept.has(rule)) return;
			kept.set(rule, text);
			rule.media.mediaText = next;
		});
	window.matchMedia = (query) => real(asPhone(query));
}
