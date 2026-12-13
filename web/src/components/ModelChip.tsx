import { ChatOnlyMark } from "./ChatOnlyMark";
import { controlClassName } from "./ControlElements";
import { ModelGlyph } from "./ModelGlyph";
import type { ModelChoice } from "./ModelPicker";
import { modelDisplayName, thinkingDisplayName } from "./modelPresentation";
import "./ModelPicker.css";
import { liveText } from "../i18n";
import { chatOnlyText } from "../text/chatOnly";
import { modelsText } from "../text/models";

const txt = liveText(modelsText);
const chat = liveText(chatOnlyText);

/** "Opus 5.5 · ajattelutaso Medium": the header chip's tooltip and the
 * words its accessible name and the ⋯ menu use for the hidden level. */
export function modelSummary(
  model?: string,
  thinking?: string,
  models?: ModelChoice[],
) {
  return txt.summary(
    modelDisplayName(model, models),
    thinkingDisplayName(thinking),
  );
}

/** The same native-setting readout, inert in an empty header or a disclosure
 * trigger. The conversation header draws it `compact`: the model's short
 * name only, the thinking level in its tooltip, its name and its layer
 * (proto-conversation-header round 2); the composer's picker, where the
 * level is chosen, keeps both. */
export function ModelChip({
  as: Element = "span",
  model,
  thinking,
  models,
  chatOnly = false,
  compact = false,
  className = "",
  "data-testid": testId,
  "aria-label": label,
}: {
  as?: "span" | "summary";
  model?: string;
  thinking?: string;
  models?: ModelChoice[];
  chatOnly?: boolean;
  compact?: boolean;
  className?: string;
  "data-testid"?: string;
  "aria-label"?: string;
}) {
  const marked = (text: string) => (chatOnly ? chat.modelWithMark(text) : text);
  const summary = compact
    ? marked(modelSummary(model, thinking, models))
    : undefined;
  return (
    <Element
      data-testid={testId}
      data-model={model}
      data-thinking={thinking}
      data-menu-summary={summary}
      className={`ah-set-chip${compact ? " ah-set-compact" : ""} ${controlClassName({ size: "inline", presentation: "pill" })} ${className}`}
      aria-label={label && marked(label)}
      title={summary}
    >
      <ModelGlyph
        model={model}
        models={models}
        thinking={thinking ?? "off"}
        size={16}
      />
      <span className="ah-set-model">{modelDisplayName(model, models)}</span>
      {chatOnly && <ChatOnlyMark />}
      {compact ? (
        <span className="ah-visually-hidden">
          {" "}
          {txt.thinkingLevelHidden} {thinkingDisplayName(thinking)}
        </span>
      ) : (
        <>
          {" "}
          <span className="ah-set-thinking">
            {thinkingDisplayName(thinking)}
          </span>
        </>
      )}
    </Element>
  );
}
