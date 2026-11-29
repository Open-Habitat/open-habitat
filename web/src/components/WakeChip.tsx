import { useEffect, useState } from "react";
import { Dialog, DialogTrigger, Heading, Popover } from "react-aria-components";
import { useText } from "../i18n";
import { scheduledWakeText } from "../text/scheduledWake";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { useProcessView } from "./ProcessTray";
import { PendingWakeBar, type PendingWakeModel } from "./ScheduledWake";
import { wakeFull, wakeShort } from "./wakeTime";
import "./WakeChip.css";

/** Time and +N stay quiet until the host removes the wake. The same host
 * commands serve each card; opening the list never moves the conversation. */
export function WakeChip({
  wakes,
  busy,
  problem,
  onMove,
  onCancel,
}: {
  wakes: PendingWakeModel[];
  busy?: boolean;
  problem?: string;
  onMove: (id: string, at: Date) => void;
  onCancel: (id: string) => void;
}) {
  const t = useText(scheduledWakeText);
  const [open, setOpen] = useState(false);
  const process = useProcessView();
  const panel = process?.panel;
  useEffect(() => {
    if (panel) setOpen(false);
  }, [panel]);
  const next = wakes[0];
  if (!next) return null;
  return (
    <DialogTrigger
      isOpen={open}
      onOpenChange={(value) => {
        if (value) process?.setPanel(null);
        setOpen(value);
      }}
    >
      <ControlButton
        data-testid="wake-chip"
        size="inline"
        presentation="pill"
        className="ah-bg-badge ah-wake-chip"
        aria-label={t.chip(wakeFull(next.at), wakes.length)}
      >
        <Icon name="clock" className="ah-bg-kind-ic" />
        <time
          data-testid="wake-chip-time"
          dateTime={new Date(next.at).toISOString()}
        >
          {wakeShort(next.at, Date.now())}
        </time>
        {wakes.length > 1 ? (
          <span className="ah-bg-n" data-testid="wake-chip-more">
            {t.extra(wakes.length - 1)}
          </span>
        ) : null}
      </ControlButton>
      <Popover
        placement="top start"
        className="ah-popover ah-wake-pop"
        offset={6}
      >
        <Dialog data-testid="wake-list" aria-label={t.title}>
          {({ close }) => (
            <>
              <header className="ah-wake-pop-head">
                <Heading slot="title">
                  {t.title} <span className="ah-bg-tab-n">{wakes.length}</span>
                </Heading>
                <ControlButton
                  size="inline"
                  variant="quiet"
                  data-testid="wake-close"
                  aria-label={t.close}
                  onPress={close}
                >
                  <Icon name="cross" />
                </ControlButton>
              </header>
              <ul className="ah-wake-cards">
                {wakes.map((wake) => (
                  <li
                    key={wake.id}
                    data-testid="wake-card"
                    data-wake-id={wake.id}
                  >
                    <PendingWakeBar
                      compact
                      wakes={[wake]}
                      busy={busy}
                      onMove={onMove}
                      onCancel={onCancel}
                    />
                  </li>
                ))}
              </ul>
              {problem ? (
                <p
                  role="alert"
                  className="ah-wake-problem"
                  data-testid="wake-problem"
                >
                  {problem}
                </p>
              ) : null}
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
