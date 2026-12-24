import { type ReactNode, useState } from "react";
import {
  type ItemFollow,
  type ShareVersion,
  ShareVersionError,
} from "../app/internalShares";
import { formatDate, useText } from "../i18n";
import { shareFollowText } from "../text/shareFollow";
import { ControlButton } from "./ControlElements";
import { Icon, type IconName } from "./Icon";
import "./ShareFollow.css";

/** A moment inside a sentence (`at`) and as a version's name (`from`): the
 * time today, with the day otherwise. */
export function useShareMoment() {
  const t = useText(shareFollowText);
  return (iso: string) => {
    const date = new Date(iso);
    const time = formatDate(date, { hour: "numeric", minute: "2-digit" });
    if (date.toDateString() === new Date().toDateString())
      return { at: t.at(time), from: t.from(time) };
    const day = formatDate(date, { day: "numeric", month: "numeric" });
    return { at: t.atDay(day, time), from: t.fromDay(day, time) };
  };
}

function useShareAction() {
  const t = useText(shareFollowText);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem("");
    void action()
      .catch((error: unknown) => {
        const code = error instanceof ShareVersionError ? error.code : "";
        setProblem(
          code === "view_version_gone"
            ? t.versionGone
            : code === "view_output_unknown"
              ? t.notFollowable
              : code === "view_output_followed"
                ? t.alreadyFollowed
                : t.failed,
        );
      })
      .finally(() => setBusy(false));
  };
  return { busy, problem, run };
}

function Line({
  icon,
  tone,
  children,
  action,
}: {
  icon: IconName;
  tone?: "ok" | "wait";
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <span className="ah-share-line" data-tone={tone}>
      <span>
        <Icon name={icon} />
        <span>{children}</span>
      </span>
      {action ? <span className="ah-share-line-acts">{action}</span> : null}
    </span>
  );
}

/** What the owner is told about this one version of a shared output, and the
 * one thing to do about it. */
export function ShareFollowLines({ follow }: { follow?: ItemFollow }) {
  const t = useText(shareFollowText);
  const moment = useShareMoment();
  const { busy, problem, run } = useShareAction();
  if (!follow) return null;
  const act = (
    label: string,
    testId: string,
    action: () => Promise<void>,
    icon?: IconName,
  ) => (
    <ControlButton
      size="row"
      variant="secondary"
      data-testid={testId}
      isDisabled={busy}
      onPress={() => run(action)}
    >
      {icon ? <Icon name={icon} /> : null}
      {label}
    </ControlButton>
  );
  const lines: ReactNode[] = [];
  if (follow.kind === "ended")
    lines.push(
      <Line key="share" icon="lock">
        {(follow.isPublic ? t.endedPublic : t.ended)(moment(follow.at).at)}
      </Line>,
    );
  else if (follow.kind === "frozen")
    lines.push(
      <Line
        key="share"
        icon="eye"
        action={act(t.start, "share-follow-start", follow.start)}
      >
        {t.frozen}
      </Line>,
    );
  else {
    const { version, newest, current, previous, share, show } = follow;
    const resume = () => show(version.item_id, true);
    const changed = moment(share.changed_at).at;
    const others = moment(current.created_at).from;
    if (version.state === "current") {
      const paused = share.state === "paused";
      const ruled = share.state === "rule_paused";
      lines.push(
        <Line
          key="share"
          icon={
            paused && share.stepped_back
              ? "restore"
              : previous
                ? "check"
                : "eye"
          }
          tone="ok"
          action={
            paused
              ? newest
                ? act(t.resumeHere, "share-resume", resume)
                : null
              : previous
                ? act(
                    t.goBack(moment(previous.created_at).from),
                    "share-go-back",
                    () => show(previous.item_id, false),
                    "restore",
                  )
                : null
          }
        >
          {ruled
            ? t.ruled
            : paused
              ? share.stepped_back
                ? t.wentBack(changed)
                : t.held
              : previous
                ? t.went(changed)
                : t.follows}
        </Line>,
      );
    } else if (
      newest &&
      !(version.state === "taken_back" && share.state !== "paused")
    )
      lines.push(
        <Line
          key="share"
          icon="clock"
          tone="wait"
          action={
            share.state === "paused"
              ? act(t.resume, "share-resume", resume)
              : share.state === "delayed"
                ? act(t.retry, "share-resume", resume)
                : null
          }
        >
          {(share.state === "paused"
            ? follow.link?.left
              ? t.waitingLinked
              : t.waiting
            : share.state === "rule_paused"
              ? t.ruledWaiting
              : share.state === "delayed"
                ? t.delayed
                : t.going)(others)}
        </Line>,
      );
    else
      lines.push(
        <Line
          key="share"
          icon={
            version.state === "taken_back"
              ? "restore"
              : version.state === "unshared"
                ? "eyeOff"
                : "clock"
          }
          action={newest ? act(t.resume, "share-resume", resume) : null}
        >
          {version.state === "taken_back"
            ? t.takenBack
            : version.state === "unshared"
              ? t.unshared
              : t.earlier}
        </Line>,
      );
    if (follow.link)
      lines.push(
        <Line
          key="link"
          icon="globe"
          tone={follow.link.left ? "wait" : undefined}
          action={
            follow.link.left ? (
              <>
                {act(
                  t.withdrawLink,
                  "share-withdraw-link",
                  follow.link.left.withdraw,
                )}
                {follow.link.left.move
                  ? act(
                      t.moveLinkTo(others),
                      "share-withdrawn-move-link",
                      follow.link.left.move,
                    )
                  : null}
              </>
            ) : follow.link.move ? (
              act(t.moveLink, "share-move-link", follow.link.move)
            ) : null
          }
        >
          {follow.link.left
            ? t.linkLeft
            : follow.link.move
              ? t.linkOld(moment(follow.link.created_at).from)
              : t.linkHere}
        </Line>,
      );
  }
  return (
    <span
      className="ah-share-lines"
      data-testid="share-follow"
      data-share-state={
        follow.kind === "version" ? follow.version.state : follow.kind
      }
      data-share-updates={
        follow.kind === "version" ? follow.share.state : undefined
      }
      data-share-link={
        follow.kind === "version" && follow.link?.left ? "open" : undefined
      }
    >
      {lines}
      {problem ? <span role="alert">{problem}</span> : null}
    </span>
  );
}

/** Above the opened output: every known version, and any of them back. */
export function ShareVersions({
  follow,
  onOpen,
}: {
  follow?: ItemFollow;
  /** Opens a version beside the conversation; undefined when it cannot. */
  onOpen: (itemId: string) => (() => void) | undefined;
}) {
  const t = useText(shareFollowText);
  const moment = useShareMoment();
  const { busy, problem, run } = useShareAction();
  if (follow?.kind !== "version" || follow.share.versions.length < 2)
    return null;
  const { versions } = follow.share;
  const note = (v: ShareVersion, index: number) =>
    v.change ?? (index === versions.length - 1 ? t.firstVersion : t.noNote);
  return (
    <div className="ah-share-strip" data-testid="share-versions">
      <strong>{follow.share.state === "paused" ? t.paused : t.updating}</strong>
      <ul aria-label={t.versions}>
        {versions.map((v, index) => {
          const from = moment(v.created_at).from;
          const open = onOpen(v.item_id);
          const here = v.item_id === follow.version.item_id;
          const text = (
            <>
              <strong>{from}</strong>
              <span>{note(v, index)}</span>
            </>
          );
          return (
            <li key={v.item_id} data-share-state={v.state}>
              {open && !here ? (
                <button type="button" onClick={open}>
                  {text}
                </button>
              ) : (
                <span aria-current={here || undefined}>{text}</span>
              )}
              {v.state === "current" ? (
                <span className="ah-share-now">
                  <Icon name="eye" /> {t.visible}
                </span>
              ) : (
                <ControlButton
                  size="row"
                  variant="quiet"
                  data-testid="share-show-version"
                  data-item={v.item_id}
                  aria-label={
                    index === 0 ? t.resumeVersion(from) : t.restoreVersion(from)
                  }
                  isDisabled={busy}
                  onPress={() => run(() => follow.show(v.item_id, index === 0))}
                >
                  {index === 0 ? t.resume : t.restore}
                </ControlButton>
              )}
            </li>
          );
        })}
      </ul>
      {problem ? <span role="alert">{problem}</span> : null}
    </div>
  );
}
