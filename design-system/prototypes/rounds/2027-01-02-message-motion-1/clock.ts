// One clock for the stand-in agent and the movements, so that a quarter speed
// slows both and a check or the video can step it by hand.
type Job = { fn: () => void; left: number; began: number; timer: number };
let rate = 1;
const jobs = new Set<Job>();
function start(job: Job) {
	job.began = performance.now();
	job.timer = window.setTimeout(() => {
		jobs.delete(job);
		job.fn();
	}, Math.max(0, job.left / rate));
}
export function after(ms: number, fn: () => void) {
	const job = { fn, left: ms, began: 0, timer: 0 };
	jobs.add(job);
	start(job);
}
export const wait = (ms: number) => new Promise<void>((ok) => after(ms, ok));
export const speed = () => rate;
export function setSpeed(next: number) {
	const now = performance.now();
	for (const job of jobs) {
		clearTimeout(job.timer);
		job.left -= (now - job.began) * rate;
	}
	rate = next;
	jobs.forEach(start);
}
/** Forget what was going to happen. A promise left waiting never goes on. */
export function clear() {
	for (const job of jobs) clearTimeout(job.timer);
	jobs.clear();
}
