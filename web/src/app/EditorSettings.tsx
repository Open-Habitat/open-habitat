import { useEffect, useState } from "react";
import { EditorSettingsControl } from "../components/EditorSettings";
import {
  chooseEditor,
  loadAccountPreferences,
  useEditorChoice,
} from "./accountPreferences";
import { readEditorStatus } from "./editor";

export function EditorSettings({
  identity,
  csrf,
}: {
  identity?: string;
  csrf?: string;
}) {
  const state = useEditorChoice(identity, csrf);
  const [server, setServer] =
    useState<Awaited<ReturnType<typeof readEditorStatus>>>();
  useEffect(() => {
    setServer(undefined);
    if (!identity || !csrf) return;
    const controller = new AbortController();
    let reading = false;
    const read = () => {
      if (reading || document.hidden) return;
      reading = true;
      void readEditorStatus(controller.signal)
        .then((status) => {
          if (!controller.signal.aborted) setServer(status);
        })
        .catch(() => undefined)
        .finally(() => {
          reading = false;
        });
    };
    read();
    const timer = window.setInterval(read, 8000);
    window.addEventListener("focus", read);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", read);
    };
  }, [identity, csrf]);
  return (
    <EditorSettingsControl
      choice={state.engine}
      disabled={!identity || !csrf || state.busy}
      error={state.error}
      server={server?.state}
      builtinExtensions={server?.builtinExtensions}
      onChange={(engine) => {
        if (identity && csrf) void chooseEditor(identity, engine, csrf);
      }}
      onReload={
        identity && csrf
          ? () => void loadAccountPreferences(identity, csrf)
          : undefined
      }
    />
  );
}
