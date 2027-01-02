import { useState } from "react";
import { OpenQuestionsList } from "../../../../web/src/components/OpenQuestions";
import type { Props } from "./model";

/** The production list of open questions, in the panel beside the
 * conversation and in direction 3 also on the card. */
export function Questions({ s, act }: Props) {
	const [draft, change] = useState("");
	const [field, move] = useState<"ask" | "answer">();
	const q = s.q;
	if (!q) return null;
	return (
		<OpenQuestionsList
			key={q.id + q.text}
			questions={[
				{
					id: q.id,
					text: q.text,
					source: "agent",
					options: q.options,
					page: {
						details: q.details,
						effects: q.effects,
						draft,
						changeDraft: change,
						field,
						changeField: move,
						send: act.answer,
					},
				},
			]}
		/>
	);
}
