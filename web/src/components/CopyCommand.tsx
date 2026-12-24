import { useState } from "react";
import { liveText } from "../i18n";
import { trashText } from "../text/trash";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import "./CopyCommand.css";

const txt = liveText(trashText);

/** One command to run in a shell, with its own copy button. */
export function CopyCommand({ command }: { command: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="ah-copy-cmd">
      <code>{command}</code>
      <ControlButton
        variant="quiet"
        presentation="icon"
        size="row"
        aria-label={txt.copyCommand}
        title={done ? txt.copied : txt.copyCommand}
        isDisabled={!navigator.clipboard}
        onPress={() => {
          void navigator.clipboard.writeText(command).then(() => {
            setDone(true);
            window.setTimeout(() => setDone(false), 1200);
          });
        }}
      >
        <Icon name={done ? "check" : "copy"} />
      </ControlButton>
    </span>
  );
}
