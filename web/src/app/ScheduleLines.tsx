import { createContext, useContext, useState } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { useNavigate } from "react-router";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { useText } from "../i18n";
import { fullStop, gapAfter } from "../i18n/facts";
import { schedulesText } from "../text/schedules";
import { useSession } from "./accountPreferences";
import { usePlaceNavigation } from "./placeNavigation";
import { type ScheduleAction, scheduleAction, useSchedules } from "./schedules";
import { cadenceInline, fullTime, ms, shortDay } from "./scheduleWords";
import "../components/Schedules.css";

// Habitat's lines about schedules in a conversation (scheduled-agent-runs):
// the first line of a run's conversation, which names its schedule, its run
// and the previous run; and the line under an agent's reply that made or
// changed a schedule, with the schedule's own controls. The first comes from
// the block the daemon wrote, the second from the command's printed result:
// an agent that hides that output leaves no line, and the place's Uusi mark
// and count still show the new schedule.

export type ScheduledRunFact = {
  schedule_id: string;
  name: string;
  run: number;
  due_at: string;
  started_at: string;
  trigger: "schedule" | "person" | "agent";
  previous?: {
    agent_id: string;
    state: "done" | "asks" | "failed" | "running";
    due_at: string;
  };
};
export type ScheduleChangeFact = {
  action: "created" | "updated" | "paused" | "resumed" | "deleted";
  schedule_id: string;
  name: string;
  workspace_id: string;
  every: "daily" | "weekdays" | "weekly" | "monthly";
  on?: ("mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun")[];
  day?: number;
  time: string;
  zone: string;
  next_run_at?: string;
};

/** A workspace's name by id, from the snapshot the app holds; the lines sit
 * deep in history, which knows only ids. */
export const WorkspaceNames = createContext<(id: string) => string | undefined>(
  () => undefined,
);

const lateAfter = 2 * 60e3;
const scheduleHref = (id: string, pane?: string) =>
  `/schedules?schedule=${id}${pane ? `&pane=${pane}` : ""}`;

/** The first line of a scheduled run's conversation. */
export function ScheduledRunLine({
  fact,
  entryKey,
}: {
  fact: ScheduledRunFact;
  entryKey?: string;
}) {
  const t = useText(schedulesText);
  const navigate = useNavigate();
  const openPlace = usePlaceNavigation();
  const state = useSchedules(true);
  const exists =
    state.kind !== "ready" ||
    state.list.schedules.some((s) => s.id === fact.schedule_id);
  const late = ms(fact.started_at) - ms(fact.due_at) > lateAfter;
  const sentence = late
    ? t.runLineLate(
        fact.name,
        fact.run,
        fullTime(fact.started_at),
        fullTime(fact.due_at),
      )
    : fact.trigger === "person"
      ? t.runLinePerson(fact.name, fact.run, fullTime(fact.started_at))
      : fact.trigger === "agent"
        ? t.runLineAgent(fact.name, fact.run, fullTime(fact.started_at))
        : t.runLine(fact.name, fact.run, fullTime(fact.due_at));
  return (
    <aside
      className="ah-wake-line ah-schedule-line"
      role="note"
      data-testid="schedule-run-line"
      data-reply-entry={entryKey}
      data-late={late ? "" : undefined}
    >
      <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
      <span className="ah-wake-line-who">{t.habitat}</span>{" "}
      <span>
        {sentence}
        {gapAfter(sentence)}
        {fact.previous ? (
          <>
            {t.previous}
            {gapAfter(t.previous)}
            <ControlButton
              size="inline"
              variant="quiet"
              data-testid="schedule-run-line-previous"
              onPress={() =>
                void navigate(`/agents/${fact.previous?.agent_id}`)
              }
            >
              {t.previousLink(
                shortDay(fact.previous.due_at),
                t.state[fact.previous.state].toLowerCase(),
              )}
            </ControlButton>
            {fullStop()}
          </>
        ) : (
          t.firstRun
        )}
        {gapAfter(fact.previous ? fullStop() : t.firstRun)}
        {exists ? (
          <ControlButton
            size="inline"
            variant="quiet"
            data-testid="schedule-run-line-open"
            onPress={() => openPlace(scheduleHref(fact.schedule_id, "runs"))}
          >
            {t.openSchedule}
          </ControlButton>
        ) : (
          t.scheduleGone
        )}
      </span>
    </aside>
  );
}

/** The line under the reply of an agent that made or changed a schedule. */
export function ScheduleChangeLine({ fact }: { fact: ScheduleChangeFact }) {
  const t = useText(schedulesText);
  const openPlace = usePlaceNavigation();
  const { csrf } = useSession();
  const state = useSchedules(true);
  const nameOf = useContext(WorkspaceNames);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const workspace = nameOf(fact.workspace_id) ?? fact.workspace_id;
  const current =
    state.kind === "ready"
      ? state.list.schedules.find((s) => s.id === fact.schedule_id)
      : undefined;
  const gone = state.kind === "ready" && !current;
  const sentence =
    fact.action === "created" || fact.action === "updated"
      ? t.changeLine[fact.action](fact.name, cadenceInline(fact), workspace)
      : t.changeLine[fact.action](fact.name);
  const next =
    fact.action === "created" && fact.next_run_at
      ? t.firstAt(fullTime(fact.next_run_at))
      : (fact.action === "updated" || fact.action === "resumed") &&
          fact.next_run_at
        ? t.nextAt(fullTime(fact.next_run_at))
        : "";
  const act = async (action: ScheduleAction) => {
    if (!csrf || busy) return;
    setBusy(true);
    const outcome = await scheduleAction(csrf, fact.schedule_id, action);
    setRefusal(
      outcome.kind === "refused"
        ? outcome.code === "model_interactive_only" && outcome.model
          ? t.interactiveModel(outcome.model)
          : t.failed[outcome.code as keyof typeof t.failed]
        : undefined,
    );
    setBusy(false);
  };
  return (
    <aside
      className="ah-wake-line ah-schedule-line"
      role="note"
      data-testid="schedule-change-line"
      data-action={fact.action}
    >
      <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
      <span className="ah-wake-line-who">{t.habitat}</span>{" "}
      <span>
        {sentence}
        {next ? `${gapAfter(sentence)}${next}` : ""}
        {refusal ? <span role="status"> {refusal}</span> : null}
        {fact.action === "deleted" ? null : gone ? (
          `${gapAfter(next || sentence)}${t.scheduleGone}`
        ) : (
          <span className="ah-schedule-line-actions">
            <ControlButton
              size="inline"
              variant="quiet"
              data-testid="schedule-change-line-open"
              onPress={() => openPlace(scheduleHref(fact.schedule_id))}
            >
              {t.openSchedule}
            </ControlButton>
            {current ? (
              <>
                {current.state === "active" ? (
                  <ControlButton
                    size="inline"
                    variant="quiet"
                    data-testid="schedule-change-line-pause"
                    isDisabled={busy}
                    onPress={() => void act("pause")}
                  >
                    {t.pause}
                  </ControlButton>
                ) : (
                  <ControlButton
                    size="inline"
                    variant="quiet"
                    data-testid="schedule-change-line-resume"
                    isDisabled={busy}
                    onPress={() => void act("resume")}
                  >
                    {t.resume}
                  </ControlButton>
                )}
                <ControlButton
                  size="inline"
                  variant="quiet"
                  data-testid="schedule-change-line-delete"
                  isDisabled={busy}
                  onPress={() => setDeleting(true)}
                >
                  {t.remove}
                </ControlButton>
              </>
            ) : null}
          </span>
        )}
      </span>
      {deleting && current ? (
        <ScheduleDeleteDialog
          name={current.name}
          runs={(current.runs ?? []).filter((r) => r.agent_id).length}
          workspace={nameOf(current.workspace_id) ?? current.workspace_id}
          onKeep={() => setDeleting(false)}
          onDelete={() => {
            setDeleting(false);
            void act("delete");
          }}
        />
      ) : null}
    </aside>
  );
}

/** Asks once before a schedule goes; its runs stay as conversations. */
export function ScheduleDeleteDialog({
  name,
  runs,
  workspace,
  onKeep,
  onDelete,
}: {
  name: string;
  runs: number;
  workspace: string;
  onKeep: () => void;
  onDelete: () => void;
}) {
  const t = useText(schedulesText);
  return (
    <ModalOverlay
      className="ah-overlay"
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onKeep();
      }}
    >
      <Modal className="ah-modal">
        <AriaDialog
          className="ah-dialog"
          role="alertdialog"
          data-testid="schedule-delete-dialog"
          aria-label={t.deleteTitle(name)}
        >
          <Heading slot="title">{t.deleteTitle(name)}</Heading>
          <p>{t.deleteBody(runs, workspace)}</p>
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="schedule-delete-keep"
              size="page"
              variant="secondary"
              autoFocus
              onPress={onKeep}
            >
              {t.keep}
            </ControlButton>
            <ControlButton
              data-testid="schedule-delete-confirm"
              size="page"
              variant="danger"
              onPress={onDelete}
            >
              {t.confirmDelete}
            </ControlButton>
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
