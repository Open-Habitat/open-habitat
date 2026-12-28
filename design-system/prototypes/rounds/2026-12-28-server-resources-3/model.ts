import {
	start as base,
	type Scene as Sample,
} from "../2026-12-28-server-resources-2/model";
export * from "../2026-12-28-server-resources-2/model";
export type Scene = Sample & { width: number };
export type Props = { s: Scene; set: (change: Partial<Scene>) => void };
export function start(change: Partial<Scene>): Scene {
	const { v = 1, at = "own", open = true } = change;
	const glance = v !== 1 && (change.glance ?? at !== "history");
	return {
		...base({ at, expanded: [], ...change, v: 3 }),
		width: change.width ?? 410,
		v,
		open,
		glance,
		people: false,
		privateInfo: false,
	};
}
export function address(s: Scene) {
	if (!s.open) return "/c/2";
	const path = s.v === 3 ? "/c/2?panel=server" : "/server";
	if (s.v === 1 || s.glance) return path;
	return s.v === 3 ? path + "&wide=1" : path + "/monitor";
}
