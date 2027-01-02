import { useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { type Letter, whole } from "./model";

type What = "message" | "link";
/** A text made to be sent elsewhere, the same in the sign-in dialog and in a
 * reply of the agent. What is copied is what is shown, its long link whole. */
export function LetterBox({
	letter,
	copied,
	onCopy,
}: {
	letter: Letter;
	/** What was copied, when the place around the message says so too. */
	copied?: "" | What;
	onCopy?: (what: What) => void;
}) {
	const [own, mark] = useState<"" | What>("");
	const done = copied ?? own;
	const copy = (what: What) => {
		void navigator.clipboard.writeText(
			what === "link" ? (letter.url ?? "") : whole(letter),
		);
		mark(what);
		onCopy?.(what);
	};
	return (
		<div className="aa-message" data-testid="letter">
			<div className="aa-bar">
				<ControlButton
					data-testid="ask-copy"
					size="row"
					variant={onCopy ? "primary" : "secondary"}
					onPress={() => copy("message")}
				>
					<Icon name={done === "message" ? "check" : "copy"} />
					{done === "message" ? "Viesti kopioitu" : "Kopioi viesti"}
				</ControlButton>
				{letter.url ? (
					<ControlButton
						data-testid="ask-copy-link"
						size="row"
						variant="quiet"
						onPress={() => copy("link")}
					>
						<Icon name={done === "link" ? "check" : "copy"} />
						{done === "link" ? "Linkki kopioitu" : "Kopioi vain linkki"}
					</ControlButton>
				) : null}
			</div>
			<div className="aa-text" data-testid="ask-text">
				{letter.head}
				{letter.url ? <span className="aa-url">{letter.url}</span> : null}
				{letter.tail?.replace(/^\n/, "")}
			</div>
		</div>
	);
}
