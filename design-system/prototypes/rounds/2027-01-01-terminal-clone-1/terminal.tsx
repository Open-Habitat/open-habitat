import { useEffect, useRef, useState } from "react";
import {
	type TerminalHandle,
	TerminalSurface,
} from "../../../../web/src/components/Terminal";
import { TerminalPanel } from "../../../../web/src/components/TerminalPanel";
import { BesideTerminal } from "./marks";
import type { Props } from "./model";

const prompt =
	"\x1b[1;32mkajo@paja\x1b[0m:\x1b[1;34m~/src/savipaja\x1b[0m$ ";
const command = (name: string) =>
	`git clone https://git.example/paja/${name}.git ~/src/${name}`;
const begun = (name: string) =>
	`Cloning into '/home/kajo/src/${name}'...\r\nremote: Counting objects: 100% (214/214), done.\r\n`;
const part = (n: number) =>
	`\rReceiving objects: ${String(n).padStart(3)}% (${Math.round(2.14 * n)}/214)`;
const ended = ", done.\r\nResolving deltas: 100% (61/61), done.\r\n";
const whole = (name: string) =>
	command(name) + "\r\n" + begun(name) + part(100) + ended + prompt;

/** The production panel and xterm over a few lines of a pretended shell. It
 * knows one command, so a clone can also be typed by hand. */
export function CloneTerminal({
	s,
	set,
	onCloned,
	typing,
}: Props & {
	onCloned: (name: string) => void;
	/** A clone to play: its name and a number that changes with each play. */
	typing?: { name: string; id: number };
}) {
	const term = useRef<TerminalHandle>(null);
	const [height, setHeight] = useState(250);
	const [max, setMax] = useState(false);
	const line = useRef("");
	const run = useRef(0);
	const done = useRef(onCloned);
	done.current = onCloned;
	const shown = useRef(s);
	shown.current = s;
	const ready = useRef(false);
	const phone = (s.w || innerWidth) <= 760;

	async function clone(name: string, typed = false) {
		const id = ++run.current;
		const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
		const say = (text: string) => {
			if (id === run.current) term.current?.write(text);
		};
		if (!typed) for (const c of command(name)) {
			say(c);
			await wait(9);
		}
		say("\r\n");
		set({ cloning: name });
		await wait(160);
		say(begun(name));
		for (const n of [8, 27, 49, 66, 83, 100]) {
			await wait(130);
			say(part(n));
		}
		await wait(160);
		if (id !== run.current) return;
		say(ended + prompt);
		done.current(name);
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: each play has its own number.
	useEffect(() => {
		if (!typing) return;
		const t = setInterval(() => {
			if (!ready.current) return;
			clearInterval(t);
			line.current = "";
			void clone(typing.name);
		}, 20);
		return () => clearInterval(t);
	}, [typing?.id]);
	useEffect(
		() => () => {
			run.current++;
		},
		[],
	);
	function data(text: string) {
		if (shown.current.cloning) return;
		for (const c of text) {
			if (c === "\r") {
				const typed = line.current.trim();
				line.current = "";
				const name = /^git clone\s+(?:\S*[/:])?([\p{L}\d_-]+?)(?:\.git)?\/?(?:\s+\S+)?$/u.exec(
					typed,
				)?.[1];
				if (name) {
					void clone(name, true);
					return;
				}
				term.current?.write(
					`\r\n${typed ? "Kokeilussa toimii vain git clone.\r\n" : ""}${prompt}`,
				);
			} else if (c === "\x7f") {
				if (!line.current) continue;
				line.current = line.current.slice(0, -1);
				term.current?.write("\b \b");
			} else if (c >= " ") {
				line.current += c;
				term.current?.write(c);
			}
		}
	}
	const line2 = !s.now && s.v === 2 && s.fresh.some((n) => !s.dismissed.includes(n));
	return (
		<TerminalPanel
			workspaceLabel="savipaja"
			tabs={[
				{
					key: "s:1",
					name: "bash",
					busy: !!s.cloning,
					command: s.cloning ? "git" : undefined,
				},
			]}
			activeKey="s:1"
			// The line gets its own room: the terminal's rows stay where they are.
			height={height + (line2 && !max ? 42 : 0)}
			maximized={max}
			feedback={line2 ? <BesideTerminal s={s} set={set} /> : null}
			onSelectTab={() => {}}
			onCloseTab={() => set({ term: false })}
			onNew={() =>
				set({ hint: "Kokeilussa on yksi pääte." })
			}
			onAttach={() => {}}
			onToggleMax={() => setMax(!max)}
			onHide={() => set({ term: false })}
			onResize={(h) => setHeight(Math.max(160, Math.min(480, h)))}
			onKey={(key) => key.length === 1 && data(key)}
			onClipboardPaste={() =>
				set({ hint: "Kokeilu ei lue leikepöytää." })
			}
			onPasteAnswer={() => {}}
			onCopySelection={() => {}}
			onFocusTerminal={() => term.current?.focus()}
		>
			<TerminalSurface
				ref={term}
				key={phone ? "phone" : "wide"}
				label="Pääte bash"
				onOpen={() => {
					const { cloned, cloning } = shown.current;
					term.current?.write(
						prompt +
							cloned.map(whole).join("") +
							(cloning
								? command(cloning) + "\r\n" + begun(cloning) + part(49)
								: ""),
					);
					ready.current = true;
				}}
				onData={data}
				onResize={() => {}}
				onSelection={() => {}}
				onPasteRequest={data}
			/>
		</TerminalPanel>
	);
}
