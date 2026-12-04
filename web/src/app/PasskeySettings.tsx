import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { TextField } from "../components/Primitives";
import { InlineNotice } from "../components/Status";
import { Surface } from "../components/Surface";
import { formatDate, useText } from "../i18n";
import { localSignInText } from "../text/localSignIn";
import { PasskeyProblem } from "./LocalSignIn";
import {
  addPasskey,
  assertPasskey,
  type Passkey,
  type PasskeyList,
  passkeyErrorCode,
  passkeyPost,
  readPasskeys,
} from "./passkeys";

type Flow =
  | { action: "add" }
  | { action: "revoke"; key: Passkey }
  | { action: "rename"; key: Passkey };
export function PasskeySettings({ csrf }: { csrf: string }) {
  const t = useText(localSignInText);
  const [list, setList] = useState<PasskeyList>();
  const [flow, setFlow] = useState<Flow>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const controller = useRef(new AbortController());
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const value = await readPasskeys(signal);
    if (!signal?.aborted) {
      setList(value);
      setExpired(false);
    }
    return value;
  }, []);
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    void refresh(c.signal).catch((e) => {
      if (!c.signal.aborted) setError(passkeyErrorCode(e));
    });
    return () => c.abort();
  }, [refresh]);
  useEffect(() => {
    if (!list?.verified_until) return;
    const timer = window.setTimeout(
      () => setExpired(true),
      Math.max(0, Date.parse(list.verified_until) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [list]);
  const linked = list?.change === "sign_in_required";
  const verify = expired || list?.change === "verification_required";
  const work = (fn: () => Promise<void>) => {
    if (busy || !csrf) return;
    setBusy(true);
    setError("");
    void fn()
      .catch(async (e) => {
        if (controller.current.signal.aborted) return;
        const code = passkeyErrorCode(e);
        if (code === "login") {
          window.location.replace("/");
          return;
        }
        if (code === "passkey_verification_required") setExpired(true);
        else setError(code);
        if (
          [
            "passkey_not_found",
            "last_passkey",
            "passkey_sign_in_required",
          ].includes(code)
        )
          setFlow(undefined);
        // A refused or lost reply never implies a successful write. Re-read
        // the list, but leave the person's choice open for explicit retry.
        try {
          await refresh(controller.current.signal);
        } catch {
          /* keep failure */
        }
      })
      .finally(() => setBusy(false));
  };
  const change = async (choice: Flow, needsVerify: boolean) => {
    const signal = controller.current.signal;
    if (needsVerify && choice.action !== "rename") {
      await assertPasskey("verify", csrf, signal);
      await refresh(signal);
    }
    if (choice.action === "add") await addPasskey(csrf, signal);
    else if (choice.action === "rename")
      await passkeyPost(
        "/auth/passkeys/rename",
        { id: choice.key.id, name: name.trim() },
        undefined,
        csrf,
        signal,
      );
    else {
      const result = await passkeyPost<{ signed_out: boolean }>(
        "/auth/passkeys/revoke",
        { id: choice.key.id },
        "revokeReply",
        csrf,
        signal,
      );
      if (result.signed_out) {
        window.location.replace("/?passkey_removed=1");
        return;
      }
    }
    await refresh(signal);
    setFlow(undefined);
  };
  const focusConfirmation = useCallback((element: HTMLElement | null) => {
    element?.focus();
    element?.scrollIntoView({ block: "nearest" });
  }, []);
  const confirmation = (choice: Flow) => (
    <section
      className="s-row local-confirm"
      data-testid="passkey-confirm"
      ref={focusConfirmation}
      tabIndex={-1}
      aria-label={
        choice.action === "rename"
          ? t.rename
          : choice.action === "add"
            ? verify
              ? t.verifyTitle
              : t.create
            : t.removeTitle(choice.key.name || t.unnamed)
      }
    >
      {choice.action === "rename" ? (
        <TextField
          data-testid="passkey-name"
          label={t.keyName}
          value={name}
          onChange={setName}
        />
      ) : (
        <>
          <p>
            <strong>
              {choice.action === "add"
                ? verify
                  ? t.verifyTitle
                  : t.create
                : t.removeTitle(choice.key.name || t.unnamed)}
            </strong>
          </p>
          {choice.action === "revoke" && (
            <>
              <p>{t.removeHint}</p>
              {choice.key.current && <p>{t.removeSelf}</p>}
              {list?.passkeys.length === 2 && (
                <p>
                  <strong>{t.oneLeft}</strong>
                </p>
              )}
            </>
          )}
          {verify && <p data-testid="passkey-verify-reason">{t.why}</p>}
          {choice.action === "add" && verify && (
            <ol>
              <li>{t.verifyStep}</li>
              <li>{t.createStep}</li>
            </ol>
          )}
        </>
      )}
      <div className="local-actions">
        <ControlButton
          size="row"
          data-testid="passkey-confirm-cancel"
          variant="secondary"
          isDisabled={busy}
          onPress={() => {
            setFlow(undefined);
            setError("");
          }}
        >
          {t.cancel}
        </ControlButton>
        <ControlButton
          size="row"
          data-testid="passkey-confirm-go"
          variant={choice.action === "revoke" ? "danger" : "primary"}
          isDisabled={busy || (choice.action === "rename" && !name.trim())}
          onPress={() => work(() => change(choice, !!verify))}
        >
          {choice.action === "rename"
            ? t.save
            : choice.action === "add"
              ? verify
                ? t.verify
                : t.retry
              : verify
                ? t.verifyRemove
                : t.remove}
        </ControlButton>
      </div>
    </section>
  );
  const date = (value: string) =>
    formatDate(new Date(value), { dateStyle: "short", timeStyle: "short" });
  return (
    <section data-settings-row="sign-in" data-testid="passkey-settings">
      <h3 className="s-h3">{t.title}</h3>
      <Surface pad="none" divided className="s-card">
        <div className="s-row">
          <div className="s-lbl">
            <strong>{t.keys}</strong>
            <span className="s-desc">{t.sync}</span>
          </div>
          <div className="s-val">
            <ControlButton
              data-testid="passkey-add"
              size="row"
              variant="secondary"
              isDisabled={!list || !csrf || busy || linked || !!flow}
              onPress={() => {
                const choice: Flow = { action: "add" };
                setFlow(choice);
                if (!verify) work(() => change(choice, false));
              }}
            >
              {t.add}
            </ControlButton>
          </div>
        </div>
        {error && (
          <div className="s-row">
            <PasskeyProblem code={error} />
            <ControlButton
              size="row"
              data-testid="passkeys-refresh"
              variant="secondary"
              isDisabled={busy}
              onPress={() =>
                work(async () => {
                  await refresh(controller.current.signal);
                  setFlow(undefined);
                })
              }
            >
              {t.retry}
            </ControlButton>
          </div>
        )}
        {!list && !error && (
          <div className="s-row" role="status">
            {t.loading}
          </div>
        )}
        {linked && (
          <div className="s-row">
            <InlineNotice
              title={t.linkTitle}
              description={t.linkHint}
              actions={[
                {
                  label: t.signIn,
                  testId: "passkey-link-sign-in",
                  onPress: () =>
                    work(async () => {
                      await assertPasskey(
                        "sign-in",
                        undefined,
                        controller.current.signal,
                      );
                      window.location.reload();
                    }),
                },
              ]}
            />
          </div>
        )}
        {flow?.action === "add" && !busy && confirmation(flow)}
        {list?.passkeys.map((key) => (
          <Fragment key={key.id}>
            <div
              className="s-row local-passkey"
              data-testid="passkey-row"
              data-current={key.current}
            >
              <strong>
                {key.name || t.unnamed}
                {key.current && (
                  <span className="local-current">
                    {list.session_method === "link" ? t.currentLink : t.current}
                  </span>
                )}
              </strong>
              <span className="s-desc">
                {key.synced ? t.synced : t.deviceBound}
              </span>
              <span className="s-desc">
                {t.dates(
                  date(key.created_at),
                  key.last_used_at ? date(key.last_used_at) : t.never,
                )}
              </span>
              <div className="local-actions">
                <ControlButton
                  data-testid="passkey-rename"
                  size="row"
                  variant="quiet"
                  isDisabled={busy || !!flow}
                  onPress={() => {
                    setFlow({ action: "rename", key });
                    setName(key.name);
                    setError("");
                  }}
                >
                  {t.rename}
                </ControlButton>
                <ControlButton
                  data-testid="passkey-revoke"
                  size="row"
                  variant="quiet"
                  isDisabled={
                    busy || !!flow || linked || list.passkeys.length === 1
                  }
                  onPress={() => {
                    setFlow({ action: "revoke", key });
                    setError("");
                  }}
                >
                  {t.remove}
                </ControlButton>
              </div>
            </div>
            {flow &&
              flow.action !== "add" &&
              flow.key.id === key.id &&
              confirmation(flow)}
          </Fragment>
        ))}
        {list?.passkeys.length === 1 && (
          <div className="s-row">
            <p className="s-desc" data-testid="passkey-last">
              {t.last}
            </p>
          </div>
        )}
      </Surface>
    </section>
  );
}
