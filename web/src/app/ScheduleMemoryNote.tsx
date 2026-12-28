import { useState } from "react";
import { Link, useLocation } from "react-router";
import schema from "../../../contracts/v1/schedule-memory.schema.json";
import { ControlButton, controlClassName } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { chosenModelName } from "../components/modelPresentation";
import { TextArea } from "../components/Primitives";
import { useText } from "../i18n";
import { scheduleMemoryText } from "../text/scheduleMemory";
import { CompactionFailed, wakeForCompaction } from "./compaction";
import type { HistoryEntry, ScheduleMemory } from "./history";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, writeOutcome } from "./mutations";
import { usePiModels } from "./PiModels";
import { shortDay } from "./scheduleWords";
import { jumpToEntry } from "./searchJump";
import "./ScheduleMemoryNote.css";

export type ScheduleMemoryControl = {
  csrf: string;
  workspace: string;
  stopped: boolean;
  busy: boolean;
  refresh: () => void;
};

export type ScheduleMemoryState = {
  control?: ScheduleMemoryControl;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const validResult = new LazyAjv({ strict: false }).compile<{
  schema_version: 1;
  checkpoint: string;
}>(schema);

async function revise(
  agentId: string,
  base: string,
  row: string,
  text: string | null,
  control: ScheduleMemoryControl,
): Promise<"saved" | "stale" | "busy" | "failed" | "uncertain"> {
  const write = async () => {
    const response = await jsonWrite(
      "conversation.schedule_memory",
      `/api/v1/conversations/${agentId.slice(3)}/schedule-memory`,
      { base_checkpoint: base, row, text },
      control.csrf,
    ).catch(() => undefined);
    return writeOutcome(response);
  };
  let result: Awaited<ReturnType<typeof write>>;
  try {
    if (control.stopped)
      await wakeForCompaction(agentId, control.workspace, control.csrf);
    result = await write();
  } catch (error) {
    return error instanceof CompactionFailed ? "busy" : "uncertain";
  }
  if (result.kind === "ok") {
    const reply: unknown = await result.response.json().catch(() => undefined);
    return validResult(reply) && reply.checkpoint !== base
      ? "saved"
      : "uncertain";
  }
  if (result.kind === "uncertain") return "uncertain";
  if (result.kind !== "refused") return "failed";
  if (result.code === "stale_checkpoint") return "stale";
  if (["busy", "turn_running", "resource_not_found"].includes(result.code))
    return "busy";
  return result.code === "control_uncertain" ? "uncertain" : "failed";
}

export function ScheduleMemoryNote({
  agentId,
  checkpoint,
  note,
  entries,
  state,
}: {
  agentId: string;
  checkpoint: string;
  note: ScheduleMemory;
  entries: readonly HistoryEntry[];
  state?: ScheduleMemoryState;
}) {
  const control = state?.control;
  const t = useText(scheduleMemoryText);
  const { data: models } = usePiModels();
  const limitingModel = note.limit.route
    ? chosenModelName(note.limit.route, models?.models)
    : undefined;
  const location = useLocation();
  const sourceHref = (entry: string) => {
    const query = new URLSearchParams(location.search);
    query.delete("message");
    query.set("entry", entry);
    return `${location.pathname}?${query}`;
  };
  const [editing, edit] = useState<{
    id: string;
    text: string;
    remove?: true;
  }>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<
    "saved" | "stale" | "busy" | "failed" | "uncertain"
  >();
  // A fresh history page can prove the same checkpoint still governs. The
  // pending-receipt guard applies only to the projection we submitted from.
  const [submittedNote, setSubmittedNote] = useState<ScheduleMemory>();
  const checked = submittedNote === note;
  const save = async () => {
    if (!editing || !control || saving || control.busy || checked) return;
    setSaving(true);
    const result = await revise(
      agentId,
      checkpoint,
      editing.id,
      editing.remove ? null : editing.text.trim(),
      control,
    );
    setSaving(false);
    setMessage(result);
    if (["saved", "stale", "uncertain"].includes(result)) {
      setSubmittedNote(note);
      if (result === "saved") edit(undefined);
      control.refresh();
    }
  };
  return (
    <details
      className="ah-schedule-memory"
      data-testid="schedule-memory"
      open={state?.open}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: summary is the native disclosure's interactive keyboard and pointer control. */}
      <summary
        data-testid="schedule-memory-open"
        onClick={
          state
            ? (event) => {
                event.preventDefault();
                state.setOpen(!state.open);
              }
            : undefined
        }
      >
        <span className="ah-schedule-memory-title">
          <Icon name="file" />
          {t.title}
        </span>
      </summary>
      <div className="ah-schedule-memory-body">
        <p>{t.lead}</p>
        {note.shortTail && (
          <p
            className="ah-schedule-memory-warning"
            data-testid="schedule-memory-short-tail"
          >
            {t.shortTail} {t.limit[note.limit.kind](limitingModel)}
          </p>
        )}
        {!note.shortTail &&
          note.reason === "cannot_make_room_for_ordinary_run" && (
            <p className="ah-schedule-memory-warning">{t.noRoom}</p>
          )}
        {!note.rows.length && <p>{t.empty}</p>}
        {note.rows.length > 0 && (
          <ul>
            {note.rows.map((row) => (
              <li key={row.id} data-testid="schedule-memory-row">
                <p>{row.text}</p>
                <div className="ah-schedule-memory-actions">
                  {row.origin === "owner" && <span>{t.corrected}</span>}
                  {row.sources.map((key, index) => {
                    const at = entries.find(
                      (entry) => entry.entry_key === key,
                    )?.timestamp;
                    return (
                      <Link
                        key={key}
                        to={sourceHref(key)}
                        state={location.state}
                        preventScrollReset
                        onClick={(event) => {
                          if (
                            event.defaultPrevented ||
                            event.button !== 0 ||
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.altKey
                          )
                            return;
                          event.preventDefault();
                          jumpToEntry(agentId, key);
                        }}
                        className={controlClassName({
                          size: "inline",
                          variant: "quiet",
                          text: true,
                        })}
                        data-testid="schedule-memory-source"
                      >
                        {t.source(index + 1, at ? shortDay(at) : undefined)}
                      </Link>
                    );
                  })}
                  {control && (
                    <>
                      <ControlButton
                        size="inline"
                        variant="quiet"
                        data-testid="schedule-memory-correct"
                        isDisabled={saving || checked || control.busy}
                        onPress={() => edit({ id: row.id, text: row.text })}
                      >
                        {t.correct}
                      </ControlButton>
                      <ControlButton
                        size="inline"
                        variant="quiet"
                        data-testid="schedule-memory-remove"
                        isDisabled={saving || checked || control.busy}
                        onPress={() =>
                          edit({ id: row.id, text: row.text, remove: true })
                        }
                      >
                        {t.remove}
                      </ControlButton>
                    </>
                  )}
                </div>
                {editing?.id === row.id && (
                  <div
                    className="ah-schedule-memory-edit"
                    data-testid="schedule-memory-edit"
                  >
                    {editing.remove ? (
                      <p>{t.removePrompt}</p>
                    ) : (
                      <TextArea
                        rows={3}
                        label={t.correctPrompt}
                        value={editing.text}
                        availability={
                          saving
                            ? { state: "read_only", reason: t.saving }
                            : undefined
                        }
                        onChange={(text) => edit({ id: row.id, text })}
                      />
                    )}
                    <div className="ah-schedule-memory-actions">
                      <ControlButton
                        size="inline"
                        variant="secondary"
                        data-testid="schedule-memory-save"
                        isDisabled={
                          saving ||
                          checked ||
                          control?.busy ||
                          (!editing.remove &&
                            (!editing.text.trim() ||
                              new TextEncoder().encode(editing.text.trim())
                                .length > 512))
                        }
                        onPress={() => void save()}
                      >
                        {editing.remove ? t.remove : t.save}
                      </ControlButton>
                      <ControlButton
                        size="inline"
                        variant="quiet"
                        data-testid="schedule-memory-cancel"
                        isDisabled={saving}
                        onPress={() => edit(undefined)}
                      >
                        {t.cancel}
                      </ControlButton>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {message && <p role="status">{t.result[message]}</p>}
      </div>
    </details>
  );
}
