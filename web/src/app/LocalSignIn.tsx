import { type ReactNode, useEffect, useRef, useState } from "react";
import { LoginCard } from "../components/LoginCard";
import frame from "../components/OnboardingFrame.module.css";
import { Button, TextField } from "../components/Primitives";
import { InlineNotice } from "../components/Status";
import { formatDate, setPersonalLanguage, useText } from "../i18n";
import { localSignInText } from "../text/localSignIn";
import {
  assertPasskey,
  beginSetup,
  type NameCheck,
  passkeyErrorCode,
  passkeyPost,
  passkeysSupported,
  readSignInSite,
  type SetupDescription,
} from "./passkeys";
import "./LocalSignIn.css";
import { CensusDisclosure } from "./CensusDisclosure";
import { isLinkRoute, keepConversationLinkForSignIn } from "./conversationLink";
import { receivedShareRoute, signInReturn } from "./signInReturn";

export function LocalFrame({ children }: { children: ReactNode }) {
  return (
    <div
      className={`ah-onboarding-frame ${frame.frame}`}
      data-testid="local-sign-in"
    >
      <div className={frame.identity}>
        <strong>Open Habitat</strong>
        <span aria-hidden="true" className={frame.divider} />
        <span className={frame.host}>{window.location.host}</span>
      </div>
      <div className="local-sign-in-map">
        <div className={frame.card}>{children}</div>
      </div>
    </div>
  );
}
export function PasskeyProblem({ code }: { code: string }) {
  const t = useText(localSignInText);
  const title =
    code === "sign_in_link_revoked"
      ? t.revoked
      : code === "runtime_admission_disabled"
        ? t.invitesDisabled
        : code === "cancelled"
          ? t.cancelled
          : ["passkey_rejected", "passkey_challenge_unavailable"].includes(code)
            ? t.rejected
            : code === "sign_in_link_expired"
              ? t.expired
              : code === "sign_in_link_used"
                ? t.used
                : code === "sign_in_link_invalid"
                  ? t.invalid
                  : code === "last_passkey"
                    ? t.last
                    : code === "account_name_unavailable"
                      ? t.taken
                      : code === "account_name_invalid"
                        ? t.invalidName
                        : t.unavailable;
  return (
    <div data-testid="passkey-error" data-code={code}>
      <InlineNotice tone="warning" title={title} />
    </div>
  );
}
export function PasskeySignIn({
  onSignedIn,
  signedOut = false,
  notice,
  organisation = false,
}: {
  onSignedIn: () => void;
  signedOut?: boolean;
  notice?: ReactNode;
  organisation?: boolean;
}) {
  const t = useText(localSignInText);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef(new AbortController());
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    return () => c.abort();
  }, []);
  const supported = passkeysSupported();
  return (
    <LocalFrame>
      <section className="ah-login-card">
        <header>
          <p className="eyebrow">Open Habitat</p>
          <h1 data-testid="login-heading">
            {!organisation && !supported
              ? t.unsupported
              : signedOut
                ? t.signedOut
                : t.welcome}
          </h1>
        </header>
        <p>
          {organisation
            ? t.organisationIntro
            : !supported
              ? t.unsupportedHint
              : signedOut
                ? t.signedOutHint
                : t.signInIntro(window.location.host)}
        </p>
        {organisation && (
          <Button
            data-testid="oidc-sign-in"
            size="page"
            label={t.organisationSignIn}
            onPress={() => {
              const path = window.location.pathname;
              keepConversationLinkForSignIn(path);
              window.location.assign(
                `/auth/oidc/start?${new URLSearchParams({ return_to: signInReturn(window.location) })}`,
              );
            }}
          />
        )}
        {error && <PasskeyProblem code={error} />}
        <Button
          data-testid="passkey-sign-in"
          size="page"
          variant={organisation ? "secondary" : "primary"}
          label={organisation ? t.ownerSignIn : t.signIn}
          pending={busy}
          availability={
            !supported
              ? { state: "unsupported", reason: t.unsupported }
              : undefined
          }
          onPress={() => {
            setBusy(true);
            setError("");
            void assertPasskey("sign-in", undefined, controller.current.signal)
              .then(onSignedIn)
              .catch((e) => {
                if (!controller.current.signal.aborted)
                  setError(passkeyErrorCode(e));
              })
              .finally(() => setBusy(false));
          }}
        />
        <p className="muted">
          {(organisation ? t.ownerRecovery : t.recoveryHelp)(
            <code>sudo open-habitat host sign-in-link</code>,
          )}
        </p>
        {notice}
      </section>
    </LocalFrame>
  );
}
/** Do not guess GitHub while the site's source is unknown. */
export function SiteLoginCard(props: {
  onLogin: () => void;
  notice?: ReactNode;
}) {
  const [source, setSource] = useState<"github" | "local" | "oidc" | undefined>(
    import.meta.env.VITE_SYNTHETIC_DEMO === "true" ? "github" : undefined,
  );
  const [census, setCensus] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const t = useText(localSignInText);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt is an explicit retry of this read.
  useEffect(() => {
    if (import.meta.env.VITE_SYNTHETIC_DEMO === "true") return;
    const c = new AbortController();
    setError(false);
    void readSignInSite(c.signal)
      .then((site) => {
        if (!c.signal.aborted) {
          setCensus(site.server_census === true);
          setSource(site.source);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, [attempt]);
  const notice = census ? (
    <>
      {props.notice}
      <CensusDisclosure enabled />
    </>
  ) : (
    props.notice
  );
  if (source === "github") return <LoginCard {...props} notice={notice} />;
  if (source === "local" || source === "oidc")
    return (
      <PasskeySignIn
        organisation={source === "oidc"}
        notice={notice}
        signedOut={new URLSearchParams(location.search).has("passkey_removed")}
        onSignedIn={() => {
          const path = window.location.pathname;
          keepConversationLinkForSignIn(path);
          window.location.replace(
            receivedShareRoute(window.location) ??
              (isLinkRoute(path) ? "/workspaces" : path),
          );
        }}
      />
    );
  return (
    <LocalFrame>
      <h1>{t.welcome}</h1>
      {error ? (
        <>
          <PasskeyProblem code="unavailable" />
          <Button
            size="page"
            label={t.retry}
            onPress={() => setAttempt((n) => n + 1)}
          />
        </>
      ) : (
        <p role="status">{t.loading}</p>
      )}
    </LocalFrame>
  );
}
export function takeSetupSecret(): string {
  const secret = window.location.hash.slice(1);
  window.history.replaceState(null, "", "/setup");
  return /^[A-Za-z0-9_-]{43}$/.test(secret) ? secret : "";
}
export function SetupEntry({ secret: initialSecret }: { secret: string }) {
  const [secret, setSecret] = useState(initialSecret);
  useEffect(() => {
    const receive = () => setSecret(takeSetupSecret());
    window.addEventListener("hashchange", receive);
    return () => window.removeEventListener("hashchange", receive);
  }, []);
  return <SetupPage key={secret} secret={secret} />;
}
export function SetupPage({ secret }: { secret: string }) {
  const t = useText(localSignInText);
  const [description, setDescription] = useState<SetupDescription>();
  const [account, setAccount] = useState("");
  const [display, setDisplay] = useState("");
  const [check, setCheck] = useState<NameCheck>();
  const [error, setError] = useState(secret ? "" : "sign_in_link_invalid");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] =
    useState<Awaited<ReturnType<typeof beginSetup>>>();
  const [remove, setRemove] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const controller = useRef(new AbortController());
  useEffect(() => {
    setPersonalLanguage(undefined);
    const c = new AbortController();
    controller.current = c;
    if (secret)
      void passkeyPost<SetupDescription>(
        "/auth/setup/describe",
        { secret },
        "description",
        undefined,
        c.signal,
      )
        .then((d) => {
          if (c.signal.aborted) return;
          setDescription(d);
          setAccount(
            d.kind === "recovery"
              ? d.account
              : d.kind === "setup"
                ? (d.suggested_account ?? "")
                : "",
          );
          if (d.kind === "setup") setDisplay(d.suggested_account ?? "");
          if (d.kind === "recovery") {
            setDisplay(d.display_name);
            setRemove(d.passkeys.map((k) => k.id));
          }
        })
        .catch((e) => {
          if (!c.signal.aborted) setError(passkeyErrorCode(e));
        });
    return () => c.abort();
  }, [secret]);
  useEffect(() => {
    setCheck(undefined);
    if (!description || description.kind === "recovery" || !account) return;
    const c = new AbortController();
    const timer = window.setTimeout(() => {
      void passkeyPost<NameCheck>(
        "/auth/setup/name",
        { secret, account },
        "nameReply",
        undefined,
        c.signal,
      )
        .then((value) => {
          if (!c.signal.aborted) setCheck(value);
        })
        .catch((e) => {
          if (!c.signal.aborted) setError(passkeyErrorCode(e));
        });
    }, 200);
    return () => {
      c.abort();
      clearTimeout(timer);
    };
  }, [account, description, secret]);
  const finish = async (
    credential: Awaited<ReturnType<typeof beginSetup>>,
    removed: string[],
  ) => {
    const result = await passkeyPost<{ signed_in: boolean }>(
      "/auth/setup/finish",
      {
        ...credential,
        ...(description?.kind === "recovery" ? { remove: removed } : {}),
      },
      "setupFinishReply",
      undefined,
      controller.current.signal,
    );
    setAnswer(undefined);
    if (result.signed_in) window.location.replace("/");
    else setSaved(true);
  };
  const perform = (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    void work()
      .catch((e) => {
        if (!controller.current.signal.aborted) {
          const code = passkeyErrorCode(e);
          // Finish consumes its ceremony even when it refuses. A new
          // registration can still use the grant while it remains live.
          setAnswer(undefined);
          setError(code);
        }
      })
      .finally(() => setBusy(false));
  };
  if (saved)
    return (
      <main className="local-setup-page">
        <PasskeySignIn
          notice={
            <>
              <p role="status">{t.saved}</p>
              <CensusDisclosure />
            </>
          }
          onSignedIn={() => window.location.replace("/")}
        />
      </main>
    );
  const supported = passkeysSupported();
  const recovery = description?.kind === "recovery";
  const invite = description?.kind === "invite";
  const ended = [
    "sign_in_link_revoked",
    "sign_in_link_used",
    "sign_in_link_expired",
    "sign_in_link_invalid",
    "runtime_admission_disabled",
  ].includes(error);
  return (
    <main className="local-setup-page">
      <LocalFrame>
        <section className="local-setup" data-testid="setup-page">
          <header>
            <p className="eyebrow">
              {recovery ? t.recovery : invite ? t.invite : t.setup}
            </p>
            <h1>
              {!supported
                ? t.unsupported
                : answer
                  ? t.oldTitle
                  : recovery
                    ? t.recoveryTitle
                    : invite
                      ? t.inviteTitle
                      : ended
                        ? t.signInLinkTitle
                        : t.setupTitle}
            </h1>
          </header>
          <CensusDisclosure />
          {error && <PasskeyProblem code={error} />}
          {!supported ? (
            <p>{t.unsupportedHint}</p>
          ) : description && !ended ? (
            answer && recovery ? (
              <>
                <p>{t.oldHint}</p>
                <ul className="local-recovery-keys">
                  {description.passkeys.map((k) => (
                    <li key={k.id}>
                      <label>
                        <input
                          type="checkbox"
                          data-testid="recovery-remove"
                          checked={remove.includes(k.id)}
                          disabled={busy}
                          onChange={(e) =>
                            setRemove((old) =>
                              e.target.checked
                                ? [...old, k.id]
                                : old.filter((id) => id !== k.id),
                            )
                          }
                        />
                        {k.name || t.unnamed}
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="local-actions">
                  <Button
                    data-testid="recovery-finish"
                    size="page"
                    label={remove.length ? t.finish : t.continue}
                    pending={busy}
                    onPress={() => perform(() => finish(answer, remove))}
                  />
                  <Button
                    data-testid="recovery-keep"
                    size="page"
                    label={t.keep}
                    variant="secondary"
                    pending={busy}
                    onPress={() => perform(() => finish(answer, []))}
                  />
                </div>
              </>
            ) : (
              <>
                <p>
                  {recovery ? (
                    <>
                      <code>{description.account}</code>
                      {description.display_name &&
                        ` · ${description.display_name}`}
                    </>
                  ) : invite ? (
                    t.inviteIntro(window.location.host, description.invited_by)
                  ) : (
                    t.setupIntro(window.location.host)
                  )}
                </p>
                {(!recovery || !description.display_name) && (
                  <TextField
                    data-testid="setup-display"
                    label={t.display}
                    hint={t.displayHint}
                    value={display}
                    onChange={setDisplay}
                  />
                )}
                {!recovery && (
                  <>
                    <TextField
                      data-testid="setup-account"
                      label={t.account}
                      mono
                      value={account}
                      onChange={(value) => {
                        setCheck(undefined);
                        setAccount(value);
                      }}
                      error={
                        check?.state === "taken"
                          ? t.taken
                          : check?.state === "invalid"
                            ? t.invalidName
                            : undefined
                      }
                    />
                    {check?.state === "taken" && (
                      <div data-testid="name-taken">
                        {description.kind === "setup" &&
                          account === description.suggested_account && (
                            <p>{t.ssh}</p>
                          )}
                        <div className="local-actions">
                          {check.alternatives.map((name) => (
                            <Button
                              key={name}
                              data-testid="name-alternative"
                              size="row"
                              label={name}
                              variant="secondary"
                              onPress={() => {
                                setCheck(undefined);
                                setAccount(name);
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
                <p className="muted">{t.sync}</p>
                <Button
                  data-testid="create-passkey"
                  size="page"
                  label={recovery ? t.recoverCreate : t.create}
                  pending={busy}
                  availability={
                    !display.trim() || (!recovery && check?.state !== "free")
                      ? {
                          state: "unsupported",
                          reason: !display.trim() ? t.nameFirst : t.freeFirst,
                        }
                      : undefined
                  }
                  onPress={() =>
                    perform(async () => {
                      const credential = await beginSetup(
                        {
                          secret,
                          ...(!recovery
                            ? { account, display_name: display.trim() }
                            : !description.display_name
                              ? { display_name: display.trim() }
                              : {}),
                        },
                        controller.current.signal,
                      );
                      if (recovery) setAnswer(credential);
                      else await finish(credential, []);
                    })
                  }
                />
                <p className="muted">
                  {recovery
                    ? t.oldNext
                    : t.expires(
                        formatDate(new Date(description.expires_at), {
                          ...(invite
                            ? ({ month: "short", day: "numeric" } as const)
                            : {}),
                          hour: "numeric",
                          minute: "2-digit",
                        }),
                      )}
                </p>
              </>
            )
          ) : (
            !error && <p role="status">{t.loading}</p>
          )}
          {error.startsWith("sign_in_link_") && (
            <p>
              {t.recoveryHelp(<code>sudo open-habitat host sign-in-link</code>)}
            </p>
          )}
        </section>
      </LocalFrame>
    </main>
  );
}
