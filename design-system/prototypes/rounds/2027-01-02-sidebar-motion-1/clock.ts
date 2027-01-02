// One clock for the stand-in agent, the hand's pauses and the movements, so a
// quarter speed slows them all and a check or the video can step it by hand.
type Job = { fn: () => void; left: number; began: number; timer: number };
let rate = 1,
	manual = false;
const jobs = new Set<Job>();
function start(job: Job) {
	if (manual) return;
	job.began = performance.now();
	job.timer = window.setTimeout(() => {
		jobs.delete(job);
		job.fn();
	}, Math.max(0, job.left / rate));
}
function pause() {
	if (manual) return;
	const now = performance.now();
	for (const job of jobs) {
		clearTimeout(job.timer);
		job.left -= (now - job.began) * rate;
	}
}
/** Returns what forgets it. */
export function after(ms: number, fn: () => void) {
	const job = { fn, left: ms, began: 0, timer: 0 };
	jobs.add(job);
	start(job);
	return () => {
		clearTimeout(job.timer);
		jobs.delete(job);
	};
}
export const wait = (ms: number) => new Promise<void>((ok) => after(ms, ok));
export const speed = () => rate;
export function setSpeed(next: number) {
	pause();
	rate = next;
	jobs.forEach(start);
}
export function byHand(on: boolean) {
	if (on === manual) return;
	pause();
	manual = on;
	jobs.forEach(start);
}
/** Runs what falls due in the next ms, in its order. */
export function tick(ms: number) {
	let left = ms * rate;
	for (;;) {
		const next = [...jobs].sort((a, b) => a.left - b.left)[0];
		if (!next || next.left > left) break;
		const by = Math.max(0, next.left);
		for (const job of jobs) job.left -= by;
		left -= by;
		jobs.delete(next);
		next.fn();
	}
	for (const job of jobs) job.left -= left;
}
/** Forget what was going to happen. A promise left waiting never goes on. */
export function clear() {
	for (const job of jobs) clearTimeout(job.timer);
	jobs.clear();
}
