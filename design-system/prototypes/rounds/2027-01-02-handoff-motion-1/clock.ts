// One clock for the stand-in server and the movements. Live it follows the
// wall; held, step(ms) draws any moment the same way every time.
type Job = { at: number; fn: () => void };
let jobs: Job[] = [];
let now = 0,
	rate = 1,
	held = false,
	mark = performance.now(),
	timer = 0;
const read = () => (held ? now : now + (performance.now() - mark) * rate);
function sync() {
	now = read();
	mark = performance.now();
}
function arm() {
	clearTimeout(timer);
	if (held || !jobs.length) return;
	const next = Math.min(...jobs.map((j) => j.at));
	timer = window.setTimeout(run, Math.max(0, (next - read()) / rate));
}
function run() {
	sync();
	for (;;) {
		const job = jobs.filter((j) => j.at <= now + 0.5).sort((a, b) => a.at - b.at)[0];
		if (!job) break;
		jobs = jobs.filter((j) => j !== job);
		job.fn();
	}
	arm();
}
export function after(ms: number, fn: () => void) {
	jobs.push({ at: read() + ms, fn });
	arm();
}
export function clear() {
	jobs = [];
	arm();
}
export const speed = () => rate;
/** New movements take the clock's speed, or wait for step() when it is held. */
export function tend(list: Animation[] = document.getAnimations()) {
	for (const a of list) {
		if (held) {
			if (a.playState === "running") a.pause();
		} else if (a.playbackRate !== rate) a.updatePlaybackRate(rate);
	}
}
export function setSpeed(r: number) {
	sync();
	rate = r;
	tend();
	arm();
}
export function hold(on = true) {
	sync();
	held = on;
	tend();
	if (!on) for (const a of document.getAnimations()) if (a.playState === "paused") a.play();
	arm();
}
export const isHeld = () => held;
function advance(ms: number) {
	for (const a of document.getAnimations()) {
		const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
		const t = Number(a.currentTime ?? 0) + ms;
		if (Number.isFinite(end) && t >= end) a.finish();
		else a.currentTime = t;
	}
}
export function step(ms: number) {
	const target = now + ms;
	tend();
	for (;;) {
		const job = jobs.filter((j) => j.at <= target).sort((a, b) => a.at - b.at)[0];
		if (!job) break;
		advance(Math.max(0, job.at - now));
		now = Math.max(now, job.at);
		jobs = jobs.filter((j) => j !== job);
		job.fn();
		tend();
	}
	advance(Math.max(0, target - now));
	now = target;
}
