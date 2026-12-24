import { useEffect, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { Callout } from "../components/Callout";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import frame from "../components/OnboardingFrame.module.css";
import { StatusMark } from "../components/Status";
import { useText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { adminConfirmationText } from "../text/adminConfirmation";
import {
  type ConfirmOutcome,
  type ConfirmReturn,
  type ConfirmSignIn,
  hostConfirmations,
  type PendingWrite,
  providerConfirmationURL,
  type ReturnedWrite,
  rememberForReturn,
  settleWaiting,
  signInDeclined,
  takeConfirmationReturn,
  useWaitingWrite,
} from "./adminConfirmation";
import {
  type MutationCommand,
  mutationClasses,
  mutationFetch,
} from "./mutations";
import { confirmWithPasskey, passkeyErrorCode } from "./passkeys";
import type { AccountProfile } from "./pi";
import "./AdminConfirmation.css";

type Note = "" | ConfirmOutcome | "no_passkey";

/** The shared sign-in an administrator change waits for: a compact copy of
 * the sign-in card over whatever the person was doing, a bottom sheet on a
 * phone. Mounted once for a signed-in person. */
export function AdminConfirmation({
  identity,
  csrf,
  profile,
}: {
  identity: string;
  csrf: string;
  profile?: AccountProfile;
}) {
  useEffect(() => hostConfirmations(), []);
  const waiting = useWaitingWrite();
  const [returned, setReturned] = useState<ConfirmReturn>();
  useEffect(() => {
    const r = takeConfirmationReturn(identity);
    if (r) setReturned(r);
  }, [identity]);
  const leaveForProvider = (write: PendingWrite) => {
    if (write.signIn === "passkey") return;
    rememberForReturn(write, identity);
    window.location.assign(providerConfirmationURL(write.signIn));
  };
  if (waiting)
    return (
      <SignInSheet
        signIn={waiting.signIn}
        purpose={waiting.purpose}
        profile={profile}
        csrf={csrf}
        onConfirmed={() => settleWaiting("confirmed")}
        onCancel={() => settleWaiting("declined")}
        onProvider={() => leaveForProvider(waiting)}
      />
    );
  // Only a return this tab started shows anything: an address typed or
  // sent by someone else cannot raise the sign-in sheet on demand.
  const write = returned?.write;
  if (!returned || !write) return null;
  if (returned.outcome === "confirmed")
    return (
      <ReturnedChange
        write={write}
        csrf={csrf}
        onClose={() => setReturned(undefined)}
      />
    );
  return (
    <SignInSheet
      signIn={returned.signIn ?? "github"}
      purpose={write.purpose}
      profile={profile}
      csrf={csrf}
      initialNote={returned.outcome}
      otherAccount={returned.account}
      onCancel={() => setReturned(undefined)}
      onProvider={() =>
        leaveForProvider({
          signIn: returned.signIn ?? "github",
          purpose: write.purpose,
          command: write.command,
          url: write.url,
          init: { method: write.method, body: write.body },
        })
      }
    />
  );
}

function useChangeName(purpose?: string) {
  const t = useText(adminConfirmationText);
  return (purpose && t.changes[purpose]) || t.change;
}

function NoteBox({
  note,
  signIn,
  other,
}: {
  note: Note;
  signIn: ConfirmSignIn;
  other?: string;
}) {
  const t = useText(adminConfirmationText);
  if (!note || note === "confirmed") return null;
  const [tone, title, detail] =
    note === "cancelled"
      ? ([
          "neutral",
          signIn === "passkey"
            ? t.cancelledPasskey
            : signIn === "oidc"
              ? t.cancelledOrganisation
              : t.cancelledGitHub,
          t.nothing,
        ] as const)
      : note === "no_passkey"
        ? (["warning", t.noPasskey, t.noPasskeyDetail] as const)
        : note === "wrong_account"
          ? (["danger", t.wrongAccount(other), t.wrongAccountDetail] as const)
          : note === "expired"
            ? (["warning", t.expired, t.expiredDetail] as const)
            : (["danger", t.failed, t.failedDetail] as const);
  return (
    <Callout
      tone={tone}
      title={title}
      data-testid="confirm-note"
      data-state={note}
    >
      {detail}
    </Callout>
  );
}

function Account({ profile }: { profile?: AccountProfile }) {
  const name = profile?.name ?? "";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div className="ah-confirm-account" data-testid="confirm-account">
      {profile?.avatar_url ? (
        <img className="ah-confirm-avatar" src={profile.avatar_url} alt="" />
      ) : (
        <span className="ah-confirm-avatar" aria-hidden="true">
          {initials || <Icon name="user" width={14} height={14} />}
        </span>
      )}
      <span className="ah-confirm-who">
        <strong>{name}</strong>
        {profile?.email ? <span>{profile.email}</span> : null}
      </span>
    </div>
  );
}

function SignInSheet({
  signIn,
  purpose,
  profile,
  csrf,
  initialNote = "",
  otherAccount,
  onConfirmed,
  onCancel,
  onProvider,
}: {
  signIn: ConfirmSignIn;
  purpose?: string;
  profile?: AccountProfile;
  csrf: string;
  initialNote?: Note;
  otherAccount?: string;
  onConfirmed?: () => void;
  onCancel: () => void;
  onProvider: () => void;
}) {
  const t = useText(adminConfirmationText);
  const change = useChangeName(purpose);
  const [note, setNote] = useState<Note>(initialNote);
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  const passkey = () => {
    if (!purpose) return;
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    setNote("");
    void confirmWithPasskey(purpose, csrf, c.signal)
      .then(() => {
        if (!c.signal.aborted) onConfirmed?.();
      })
      .catch((e) => {
        if (c.signal.aborted) return;
        const code = passkeyErrorCode(e);
        setNote(
          code === "cancelled"
            ? "cancelled"
            : code === "passkey_rejected"
              ? "no_passkey"
              : code === "passkey_challenge_unavailable"
                ? "expired"
                : "failed",
        );
      })
      .finally(() => {
        if (!c.signal.aborted) setBusy(false);
      });
  };
  return (
    <ModalOverlay
      className="ah-overlay ah-confirm-overlay"
      isOpen
      isDismissable={!busy}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Modal className="ah-confirm-sheet">
        <Dialog
          aria-labelledby="ah-confirm-title"
          data-testid="confirm-sheet"
          data-sign-in={signIn}
        >
          <div className={frame.identity}>
            <strong>Open Habitat</strong>
            <span aria-hidden="true" className={frame.divider} />
            <span className={frame.host}>{window.location.host}</span>
          </div>
          <section className="ah-login-card ah-confirm-card">
            <header>
              <p className="eyebrow">{t.eyebrow}</p>
              <Heading slot="title" level={1} id="ah-confirm-title">
                {t.title}
              </Heading>
            </header>
            <p>
              {t.waiting}
              {gapAfter(t.waiting)}
              <b data-testid="confirm-change" data-purpose={purpose}>
                {change}
              </b>
            </p>
            <Account profile={profile} />
            <NoteBox note={note} signIn={signIn} other={otherAccount} />
            <div className="ah-confirm-actions">
              {signIn === "passkey" ? (
                <ControlButton
                  data-testid="confirm-passkey"
                  size="page"
                  variant="primary"
                  isDisabled={busy || !purpose}
                  onPress={passkey}
                >
                  <Icon name="key" />
                  {t.passkey}
                </ControlButton>
              ) : (
                <ControlButton
                  data-testid={
                    signIn === "oidc" ? "confirm-oidc" : "confirm-github"
                  }
                  size="page"
                  variant="primary"
                  onPress={onProvider}
                >
                  <Icon name={signIn === "oidc" ? "key" : "github"} />
                  {signIn === "oidc" ? t.organisation : t.github}
                </ControlButton>
              )}
              {signIn === "github" ? (
                <p className="muted ah-confirm-hint">{t.githubReturn}</p>
              ) : null}
              <ControlButton
                data-testid="confirm-back"
                size="page"
                variant="quiet"
                isDisabled={busy}
                onPress={onCancel}
              >
                {t.back}
              </ControlButton>
            </div>
          </section>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Back from GitHub: the change the person was making, ready for the one
 * press that makes it. The write goes through the ordinary mutation layer
 * with this session's token, and the gateway checks the sign-in again. */
function ReturnedChange({
  write,
  csrf,
  onClose,
}: {
  write: ReturnedWrite;
  csrf: string;
  onClose: () => void;
}) {
  const t = useText(adminConfirmationText);
  const change = useChangeName(write.purpose);
  const [busy, setBusy] = useState(false);
  // Once the write has left, it is not offered again: a 4xx refused it,
  // anything else (a 5xx, a lost reply) may have changed part of it, and
  // the page read again is what says.
  const [failed, setFailed] = useState<"" | "refused" | "uncertain">("");
  const resumable =
    write.body !== undefined && write.command in mutationClasses;
  const make = () => {
    setBusy(true);
    void mutationFetch(write.command as MutationCommand, write.url, {
      method:
        write.method === "PUT"
          ? "PUT"
          : write.method === "DELETE"
            ? "DELETE"
            : "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-Agent-Host-CSRF": csrf,
      },
      body: write.body,
    })
      .then((response) => {
        if (signInDeclined(response)) return onClose();
        if (response.ok) {
          // The page shows the change as it reads it again.
          window.location.reload();
          return;
        }
        setFailed(
          response.status >= 400 && response.status < 500
            ? "refused"
            : "uncertain",
        );
        setBusy(false);
      })
      .catch(() => {
        setFailed("uncertain");
        setBusy(false);
      });
  };
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable={!busy}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="ah-modal ah-confirm-returned">
        <Dialog
          className="ah-dialog ah-confirm-returned-dialog"
          data-testid="confirm-returned"
        >
          <Heading slot="title">{change}</Heading>
          <StatusMark
            kind="success"
            tone="success"
            label={t.returned}
            data-testid="confirm-returned-note"
          />
          {resumable ? null : <p>{t.reopen}</p>}
          {failed ? (
            <Callout
              tone={failed === "refused" ? "danger" : "warning"}
              title={failed === "refused" ? t.replayFailed : t.replayUncertain}
              data-testid="confirm-replay-failed"
              data-state={failed}
            >
              {failed === "refused"
                ? t.replayFailedDetail
                : t.replayUncertainDetail}
            </Callout>
          ) : null}
          <div className="ah-dialog-actions">
            {resumable && !failed ? (
              <>
                <ControlButton
                  data-testid="confirm-cancel"
                  size="page"
                  isDisabled={busy}
                  onPress={onClose}
                >
                  {t.cancel}
                </ControlButton>
                <ControlButton
                  data-testid="confirm-make"
                  size="page"
                  variant="primary"
                  isDisabled={busy}
                  onPress={make}
                >
                  {t.make}
                </ControlButton>
              </>
            ) : (
              <ControlButton
                data-testid="confirm-done"
                size="page"
                variant="primary"
                onPress={() => (failed ? window.location.reload() : onClose())}
              >
                {t.done}
              </ControlButton>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
