import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { clockTime } from "../app/integrations";
import {
  type MicrosoftConnection,
  MicrosoftError,
  type MicrosoftProblem,
  type MicrosoftSwitch,
  type MicrosoftView,
  microsoftProblem,
  microsoftProtected,
  microsoftSignInLocation,
} from "../app/microsoftProtected";
import { useText } from "../i18n";
import { fullStop, sentences } from "../i18n/facts";
import { microsoftProtectedText } from "../text/microsoftProtected";
import { siteRulesText } from "../text/siteRules";
import { Callout } from "./Callout";
import { ControlButton } from "./ControlElements";
import { Icon, type IconName } from "./Icon";
import { ProviderMark } from "./Integrations";
import { Checkbox, RadioGroup } from "./Primitives";
import { ServiceFailureRow } from "./ServiceFailureRow";
import { Surface } from "./Surface";
import "./Integrations.css";
import "./MicrosoftProtected.css";

type Text = ReturnType<typeof useText<typeof microsoftProtectedText.fi>>;
type Service = keyof Text["service"];
type Bundle = keyof Text["bundle"];

/** What the companion enforces today, by bundle (Nipuittain) and service. An
 * operation without a switch here is not on the page at all. `needs` is the
 * switch one makes no sense without; the host refuses the pair otherwise. */
const switches: readonly {
  id: MicrosoftSwitch;
  bundle: Bundle;
  service: Service;
  needs?: MicrosoftSwitch;
}[] = [
  { id: "files_read", bundle: "read", service: "files" },
  {
    id: "files_content",
    bundle: "read",
    service: "files",
    needs: "files_read",
  },
  { id: "mail_read", bundle: "read", service: "mail" },
  { id: "mail_drafts", bundle: "change", service: "mail", needs: "mail_read" },
  { id: "calendar_read", bundle: "read", service: "calendar" },
];
const bundles: readonly { id: Bundle; icon: IconName }[] = [
  { id: "read", icon: "eye" },
  { id: "change", icon: "pencil" },
];
const services: readonly { id: Service; icon: IconName }[] = [
  { id: "files", icon: "folder" },
  { id: "mail", icon: "mail" },
  { id: "calendar", icon: "calendar" },
];

/** The whole choice after turning some switches on or off: on brings what
 * they need, off takes what needed them. */
export function chosen(
  c: Pick<MicrosoftConnection, "allowed" | "granted">,
  ids: readonly MicrosoftSwitch[],
  on: boolean,
): MicrosoftSwitch[] {
  const next = new Set(c.allowed);
  for (const id of ids) {
    if (on) {
      next.add(id);
      const needs = switches.find((s) => s.id === id)?.needs;
      if (needs) next.add(needs);
    } else {
      next.delete(id);
      for (const s of switches) if (s.needs === id) next.delete(s.id);
    }
  }
  return switches
    .map((s) => s.id)
    .filter((id) => next.has(id) && c.granted.includes(id));
}

type Mark = keyof Text["serviceState"];
const marks: Record<Mark, IconName> = {
  allowed: "check",
  blocked: "slash",
  notGranted: "lock",
  problem: "warning",
};

/** Settings › Data for agents: the protected connections (Merkit), the
 * choice of what the agent may do (Nipuittain), and every state in between
 * with the one thing to do about it. Only the host's confirmed state shows. */
export function MicrosoftProtected({
  csrf,
  paused = false,
  leave = (location) => window.location.assign(location),
}: {
  csrf: string;
  /** A site rule has paused these connections. */
  paused?: boolean;
  /** Takes this browser to Microsoft's sign-in page. */
  leave?: (location: string) => void;
}) {
  const t = useText(microsoftProtectedText);
  const rules = useText(siteRulesText).microsoft;
  const [view, setView] = useState<MicrosoftView>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ message: string; on?: string }>();
  /** The last check found the state it already showed: when, and where the
   * check was asked for. */
  const [same, setSame] = useState<{ at: string; on?: string }>();
  const [open, setOpen] = useState<
    | { dialog: "connect" }
    | { dialog: "agent" | "disconnect"; connection: string }
  >();
  const scope = useRef<AbortController | null>(null);
  const work = useRef(false);

  const read = useCallback(async () => {
    const signal = scope.current?.signal;
    if (!signal) return undefined;
    try {
      const next = await microsoftProtected({ op: "status" }, csrf, signal);
      if (signal.aborted) return undefined;
      setView(next);
      setFailed(false);
      return next;
    } catch {
      if (!signal.aborted) setFailed(true);
      return undefined;
    }
  }, [csrf]);
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    void read();
    return () => controller.abort();
  }, [read]);

  /** After a change whose fate is unknown: the state as it is now, or, when
   * even that cannot be read, nothing but the offer to read it again. */
  const settle = async () => {
    const now = await read();
    if (!now && !scope.current?.signal.aborted) {
      setView(undefined);
      setOpen(undefined);
    }
    return now;
  };

  /** One change at a time; `act` returns the words for what went wrong. */
  async function run(
    on: string | undefined,
    act: (signal: AbortSignal) => Promise<string | undefined>,
  ) {
    const signal = scope.current?.signal;
    if (!signal || signal.aborted || work.current) return;
    work.current = true;
    setBusy(true);
    setNote(undefined);
    setSame(undefined);
    const message = await act(signal);
    if (signal.aborted) return;
    work.current = false;
    setBusy(false);
    if (message) setNote({ message, on });
  }

  /** Reads the state again because the person asked. What changed shows by
   * itself; when nothing did, the page says that it checked. */
  const check = (on?: string) =>
    run(on, async () => {
      const next = await read();
      if (next && view && stateOf(next) === stateOf(view))
        setSame({ at: clockTime(new Date().toISOString()), on });
      return undefined;
    });
  const signIn = (tenant: string, on?: string) =>
    run(on, async (signal) => {
      try {
        const location = await microsoftSignInLocation(tenant, csrf, signal);
        if (!signal.aborted) leave(location);
        return undefined;
      } catch {
        return t.connectFailed;
      }
    });
  const allow = (c: MicrosoftConnection, allowed: MicrosoftSwitch[]) =>
    run(c.id, async (signal) => {
      try {
        const body = { connection: c.id, generation: c.generation ?? "" };
        setView(
          await microsoftProtected(
            { op: "allow", body: { ...body, allowed } },
            csrf,
            signal,
          ),
        );
        return undefined;
      } catch (e) {
        // Whatever happened, only a fresh read says what is in force now.
        if (!(await settle())) return undefined;
        return e instanceof MicrosoftError && e.status === 409
          ? t.changedElsewhere
          : t.changeFailed;
      }
    });
  const disconnect = (c: MicrosoftConnection) =>
    run(c.id, async (signal) => {
      const body = { connection: c.id };
      try {
        setView(
          await microsoftProtected({ op: "disconnect", body }, csrf, signal),
        );
      } catch {
        const now = await settle();
        if (!now) return undefined;
        if (now.connections.some((x) => x.id === c.id))
          return t.disconnectFailed;
      }
      setOpen(undefined);
      return undefined;
    });
  const show = (next: typeof open) => {
    setNote(undefined);
    setOpen(next);
  };

  const outcome = view?.sign_in;
  const failure = outcome && outcome !== "connected" ? outcome : undefined;
  // "Another" organisation means one that is not here yet. Trying a failed
  // sign-in again may be about one that is.
  const missing = (view?.organisations ?? []).filter(
    (o) => !view?.connections.some((c) => c.tenant_id === o.tenant_id),
  );
  const shown =
    open && open.dialog !== "connect"
      ? view?.connections.find((c) => c.id === open.connection)
      : undefined;
  const canConnect =
    !!view?.available && !paused && view.microsoft_max_level !== "off";
  const connectButton = (label: string, testId: string) => (
    <ControlButton
      size="row"
      variant="secondary"
      data-testid={testId}
      onPress={() => show({ dialog: "connect" })}
    >
      {label}
    </ControlButton>
  );
  return (
    <section
      className="ig mp"
      data-testid="microsoft-protected"
      data-settings-row="protected-microsoft"
      tabIndex={-1}
      aria-label={t.title}
      aria-busy={(!view && !failed) || busy || undefined}
    >
      <h2>{t.title}</h2>
      <p className="ig-intro">{t.intro}</p>
      {paused ? (
        <Callout tone="info" data-testid="microsoft-protected-paused">
          <p>{t.pausedByRule}</p>
        </Callout>
      ) : null}
      {view?.microsoft_max_level && (
        <Callout tone="info" data-testid="microsoft-protected-limit">
          <p>{rules.protected(rules[view.microsoft_max_level])}</p>
        </Callout>
      )}
      {!view && !failed ? (
        <p className="ig-meta" role="status">
          {t.loading}
        </p>
      ) : null}
      {failed ? (
        <ServiceFailureRow
          status="info"
          announce="status"
          data-testid="microsoft-protected-unread"
          message={t.statusFailed}
          action={
            <ControlButton
              size="row"
              data-testid="microsoft-protected-retry"
              onPress={() =>
                void run(undefined, async () => void (await read()))
              }
            >
              {t.retry}
            </ControlButton>
          }
        />
      ) : null}
      {view && failure ? (
        <ServiceFailureRow
          status="waiting"
          announce="status"
          data-testid="microsoft-protected-sign-in"
          data-outcome={failure}
          message={t.signIn[failure]}
          action={
            canConnect
              ? connectButton(t.retry, "microsoft-protected-sign-in-retry")
              : undefined
          }
        />
      ) : null}
      {view?.connections.map((c) => (
        <ConnectionCard
          key={c.id}
          view={view}
          paused={paused}
          connection={c}
          busy={busy}
          note={!open && note?.on === c.id ? note.message : undefined}
          justConnected={outcome === "connected"}
          onAgent={() => show({ dialog: "agent", connection: c.id })}
          onDisconnect={() => show({ dialog: "disconnect", connection: c.id })}
          onSignIn={() => void signIn(c.tenant_id ?? "", c.id)}
          unchanged={same?.on === c.id ? same.at : undefined}
          onRefresh={() => void check(c.id)}
        />
      ))}
      {view &&
      !view.available &&
      !view.connections.length &&
      view.microsoft_max_level !== "off" ? (
        <ServiceFailureRow
          status="info"
          data-testid="microsoft-protected-no-application"
          message={t.noApplication}
          action={
            <ControlButton
              size="row"
              isPending={busy}
              data-testid="microsoft-protected-check"
              onPress={() => void check()}
            >
              {t.refresh}
            </ControlButton>
          }
        />
      ) : null}
      {same && !same.on ? <Unchanged at={same.at} /> : null}
      {canConnect && missing.length && !failure ? (
        <div className="mp-connect">
          {connectButton(
            view?.connections.length ? t.connectAnother : t.connect,
            "microsoft-protected-connect",
          )}
        </div>
      ) : null}
      {open?.dialog === "connect" && view && canConnect ? (
        <ConnectDialog
          organisations={failure ? view.organisations : missing}
          busy={busy}
          error={note?.message}
          onContinue={(tenant) => void signIn(tenant)}
          onClose={() => show(undefined)}
        />
      ) : null}
      {open?.dialog === "agent" &&
      shown &&
      !paused &&
      view?.microsoft_max_level !== "off" ? (
        <AgentWindow
          connection={shown}
          readOnly={view?.microsoft_max_level === "read"}
          busy={busy}
          error={note?.message}
          onSignIn={() => void signIn(shown.tenant_id ?? "", shown.id)}
          onChange={(allowed) => void allow(shown, allowed)}
          onClose={() => show(undefined)}
        />
      ) : null}
      {open?.dialog === "disconnect" && shown ? (
        <DisconnectDialog
          address={shown.address ?? t.unknownAccount}
          busy={busy}
          error={note?.message}
          onConfirm={() => void disconnect(shown)}
          onClose={() => show(undefined)}
        />
      ) : null}
    </section>
  );
}

/** What a check can find changed: everything but how a sign-in ended, which
 * the host tells once. */
const stateOf = ({ sign_in: _, ...state }: MicrosoftView) =>
  JSON.stringify(state);

function Unchanged({ at }: { at: string }) {
  const t = useText(microsoftProtectedText);
  return (
    <p
      className="ig-meta"
      role="status"
      data-testid="microsoft-protected-unchanged"
    >
      {t.unchanged(at)}
    </p>
  );
}

const choices = (c: MicrosoftConnection) =>
  switches.filter((s) => c.granted.includes(s.id));

function ConnectionCard({
  view,
  paused,
  connection: c,
  busy,
  note,
  unchanged,
  justConnected,
  onAgent,
  onDisconnect,
  onSignIn,
  onRefresh,
}: {
  view: MicrosoftView;
  paused: boolean;
  connection: MicrosoftConnection;
  busy: boolean;
  note?: string;
  /** When a check found nothing changed. */
  unchanged?: string;
  justConnected: boolean;
  onAgent: () => void;
  onDisconnect: () => void;
  onSignIn: () => void;
  onRefresh: () => void;
}) {
  const t = useText(microsoftProtectedText);
  const [detail, setDetail] = useState<Service>();
  const siteOff = paused || view.microsoft_max_level === "off";
  const problem = siteOff ? undefined : microsoftProblem(view, c);
  const organisation = view.organisations.find(
    (o) => o.tenant_id === c.tenant_id,
  )?.label;
  const granted = choices(c);
  const effective = (id: MicrosoftSwitch) =>
    !siteOff &&
    !(id === "mail_drafts" && view.microsoft_max_level === "read") &&
    c.allowed.includes(id);
  const on = granted.filter((s) => effective(s.id)).length;
  const markOf = (service: Service): Mark => {
    if (problem) return "problem";
    const own = switches.filter((s) => s.service === service);
    if (!own.some((s) => c.granted.includes(s.id))) return "notGranted";
    return own.some((s) => effective(s.id)) ? "allowed" : "blocked";
  };
  const markOfSwitch = (id: MicrosoftSwitch): Mark =>
    problem
      ? "problem"
      : !c.granted.includes(id)
        ? "notGranted"
        : effective(id)
          ? "allowed"
          : "blocked";
  const actions: Record<MicrosoftProblem, ReactNode> = {
    sign_in: <SignIn label={t.signInAgain} busy={busy} onPress={onSignIn} />,
    application: (
      <SignIn label={t.signInAgain} busy={busy} onPress={onSignIn} />
    ),
    unsaved: (
      <ControlButton
        size="row"
        variant="primary"
        data-testid="microsoft-protected-choose-again"
        onPress={onAgent}
      >
        {t.choose}
      </ControlButton>
    ),
    withdrawn: <Disconnect label={t.disconnect} onPress={onDisconnect} />,
    unreadable: <Disconnect label={t.disconnect} onPress={onDisconnect} />,
  };
  // A problem whose only answer is to disconnect has the button beside it.
  const headDisconnect = problem !== "withdrawn" && problem !== "unreadable";
  return (
    <Surface
      as="article"
      pad="none"
      className="ig-card mp-card"
      data-testid="microsoft-protected-card"
      data-state={siteOff ? "paused" : (problem ?? "ready")}
      aria-label={c.address ?? t.unknownAccount}
    >
      <div className="ig-acc">
        <ProviderMark provider="microsoft" />
        <div>
          <span className="ig-rn">Microsoft 365</span>
          <span className="ig-meta">{c.address ?? t.unknownAccount}</span>
          {organisation ? (
            <span className="ig-meta ig-cardorg">{organisation}</span>
          ) : null}
        </div>
        <ControlButton
          size="row"
          variant="quiet"
          presentation="icon"
          aria-label={t.refresh}
          isPending={busy}
          data-testid="microsoft-protected-refresh"
          onPress={onRefresh}
        >
          <Icon name="refresh" />
        </ControlButton>
        {headDisconnect ? (
          <Disconnect label={t.disconnect} onPress={onDisconnect} />
        ) : null}
      </div>
      {problem || note || unchanged || (!siteOff && justConnected && !on) ? (
        <div className="mp-note">
          {problem ? (
            <ServiceFailureRow
              status="waiting"
              data-testid="microsoft-protected-problem"
              message={t.problem[problem]}
              action={actions[problem]}
            />
          ) : !siteOff && justConnected && !on && granted.length ? (
            <ServiceFailureRow
              status="waiting"
              announce="status"
              data-testid="microsoft-protected-connected"
              message={t.connected}
              action={
                <ControlButton
                  size="row"
                  variant="primary"
                  data-testid="microsoft-protected-choose"
                  onPress={onAgent}
                >
                  {t.choose}
                </ControlButton>
              }
            />
          ) : null}
          {note ? (
            <p role="alert" data-testid="microsoft-protected-note">
              {note}
            </p>
          ) : null}
          {unchanged ? <Unchanged at={unchanged} /> : null}
        </div>
      ) : null}
      {problem === "unreadable" ? null : (
        <>
          <fieldset className="mp-chips" aria-label={t.services}>
            {services.map((s) => {
              const mark = markOf(s.id);
              return (
                <ControlButton
                  key={s.id}
                  size="row"
                  presentation="pill"
                  className="mp-chip"
                  data-mark={mark}
                  data-testid={`microsoft-protected-service-${s.id}`}
                  aria-expanded={detail === s.id}
                  onPress={() => setDetail(detail === s.id ? undefined : s.id)}
                >
                  <Icon name={s.icon} />
                  {t.service[s.id]}
                  <Icon
                    name={marks[mark]}
                    className="mp-mark"
                    aria-label={t.serviceState[mark]}
                  />
                </ControlButton>
              );
            })}
            {!siteOff && (
              <>
                <span className="mp-sep" aria-hidden="true" />
                <ControlButton
                  size="row"
                  presentation="pill"
                  className="mp-chip"
                  data-testid="microsoft-protected-agent"
                  aria-label={t.agentCount(on, granted.length)}
                  onPress={onAgent}
                >
                  <Icon name="agent" />
                  {t.agent}
                  <span className="mp-count">
                    {on}/{granted.length}
                  </span>
                  {c.new.length ? (
                    <span className="mp-new">{t.newBadge}</span>
                  ) : null}
                </ControlButton>
              </>
            )}
          </fieldset>
          {detail ? (
            <Surface
              level="sunken"
              pad="row"
              className="mp-detail"
              data-testid="microsoft-protected-detail"
            >
              <strong>{t.service[detail]}</strong>
              <ul>
                {switches
                  .filter((x) => x.service === detail)
                  .map((x) => (
                    <li key={x.id}>
                      <span className="ig-rn">{t.switch[x.id].name}</span>{" "}
                      <span className="mp-state" data-mark={markOfSwitch(x.id)}>
                        <Icon
                          name={marks[markOfSwitch(x.id)]}
                          aria-hidden="true"
                        />
                        {t.serviceState[markOfSwitch(x.id)]}
                      </span>
                      <span className="ig-meta">{t.switch[x.id].detail}</span>
                    </li>
                  ))}
              </ul>
            </Surface>
          ) : null}
        </>
      )}
    </Surface>
  );
}

const SignIn = (p: { label: string; busy: boolean; onPress: () => void }) => (
  <ControlButton
    size="row"
    variant="primary"
    isPending={p.busy}
    data-testid="microsoft-protected-sign-in-again"
    onPress={p.onPress}
  >
    {p.label}
  </ControlButton>
);
const Disconnect = (p: { label: string; onPress: () => void }) => (
  <ControlButton
    size="row"
    variant="quiet"
    data-testid="microsoft-protected-disconnect"
    onPress={p.onPress}
  >
    {p.label}
  </ControlButton>
);

function Frame({
  testId,
  title,
  alert,
  locked,
  onClose,
  children,
}: {
  testId: string;
  title: string;
  alert?: boolean;
  /** Set while a change is on its way: its answer belongs in this window. */
  locked?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useText(microsoftProtectedText);
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable={!locked}
      isKeyboardDismissDisabled={locked}
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className="ah-modal ig-dlg">
        <AriaDialog
          className="ah-dialog mp-dialog"
          data-testid={testId}
          role={alert ? "alertdialog" : "dialog"}
        >
          <div className="ig-dh">
            <ProviderMark provider="microsoft" small />
            <Heading slot="title">{title}</Heading>
            <ControlButton
              size="row"
              variant="quiet"
              presentation="icon"
              aria-label={t.close}
              isDisabled={locked}
              data-testid={`${testId}-close`}
              onPress={onClose}
            >
              <Icon name="cross" />
            </ControlButton>
          </div>
          <div className="ig-flow">{children}</div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

function ConnectDialog({
  organisations,
  busy,
  error,
  onContinue,
  onClose,
}: {
  organisations: MicrosoftView["organisations"];
  busy: boolean;
  error?: string;
  onContinue: (tenant: string) => void;
  onClose: () => void;
}) {
  const t = useText(microsoftProtectedText);
  const [tenant, setTenant] = useState(organisations[0]?.tenant_id ?? "");
  return (
    <Frame
      testId="microsoft-protected-connect-dialog"
      title={t.connectTitle}
      locked={busy}
      onClose={onClose}
    >
      <p>{t.connectLead}</p>
      {organisations.length > 1 ? (
        <RadioGroup
          label={t.organisation}
          value={tenant}
          disabled={busy}
          options={organisations.map((o) => ({
            value: o.tenant_id,
            label: o.label,
          }))}
          onChange={setTenant}
        />
      ) : (
        <p className="ig-rn">{organisations[0]?.label}</p>
      )}
      {error ? <p role="alert">{error}</p> : null}
      <div className="ig-row">
        <ControlButton size="page" isDisabled={busy} onPress={onClose}>
          {t.cancel}
        </ControlButton>
        <ControlButton
          size="page"
          variant="primary"
          isPending={busy}
          isDisabled={!tenant}
          data-testid="microsoft-protected-continue"
          onPress={() => onContinue(tenant)}
        >
          {t.continue}
        </ControlButton>
      </div>
    </Frame>
  );
}

function AgentWindow({
  connection: c,
  readOnly,
  busy,
  error,
  onSignIn,
  onChange,
  onClose,
}: {
  connection: MicrosoftConnection;
  readOnly: boolean;
  busy: boolean;
  error?: string;
  onSignIn: () => void;
  onChange: (allowed: MicrosoftSwitch[]) => void;
  onClose: () => void;
}) {
  const t = useText(microsoftProtectedText);
  const rules = useText(siteRulesText).microsoft;
  // The last choice was not stored. What the window shows, nothing allowed
  // included, is then a choice still to be made.
  const unsaved = c.state === "blocked";
  const set = (ids: MicrosoftSwitch[], on: boolean) =>
    onChange(chosen(c, ids, on));
  return (
    <Frame
      testId="microsoft-protected-window"
      title={t.windowTitle}
      locked={busy}
      onClose={onClose}
    >
      <p className="ig-meta">
        <strong className="mp-account">{c.address ?? t.unknownAccount}</strong>
        {t.windowLead}
      </p>
      {readOnly && <p className="ig-meta">{rules.protected(rules.read)}</p>}
      {bundles.map((b) => {
        const own = switches.filter(
          (s) => s.bundle === b.id && (!readOnly || s.id !== "mail_drafts"),
        );
        const granted = own.filter((s) => c.granted.includes(s.id));
        const on = granted.filter((s) => c.allowed.includes(s.id));
        const all = granted.length > 0 && on.length === granted.length;
        return (
          <div
            className="mp-bundle"
            key={b.id}
            data-testid={`microsoft-protected-bundle-${b.id}`}
          >
            <div className="mp-bhead">
              <span className="ig-ic sm">
                <Icon name={b.icon} />
              </span>
              <div>
                <span className="ig-rn">{t.bundle[b.id].name}</span>
                <span className="ig-meta">{t.bundle[b.id].detail}</span>
              </div>
              {granted.length ? (
                <Checkbox
                  data-testid={`microsoft-protected-allow-${b.id}`}
                  label={
                    all
                      ? t.allowed
                      : on.length
                        ? t.partial(on.length, granted.length)
                        : t.blocked
                  }
                  checked={all}
                  onChange={(next) =>
                    !busy &&
                    set(
                      granted.map((s) => s.id),
                      next,
                    )
                  }
                />
              ) : (
                <span className="mp-state" data-mark="notGranted">
                  <Icon name="lock" aria-hidden="true" />
                  {t.notGranted}
                </span>
              )}
            </div>
            <fieldset
              className="mp-switches"
              aria-label={t.bundleServices(t.bundle[b.id].name)}
            >
              {own.map((s) => {
                const can = c.granted.includes(s.id);
                const yes = can && c.allowed.includes(s.id);
                const mark: Mark = !can
                  ? "notGranted"
                  : yes
                    ? "allowed"
                    : "blocked";
                return (
                  <div key={s.id} className="mp-switch">
                    <ControlButton
                      size="row"
                      presentation="pill"
                      className="mp-chip"
                      data-mark={mark}
                      data-testid={`microsoft-protected-switch-${s.id}`}
                      aria-pressed={yes}
                      isDisabled={!can}
                      onPress={() => !busy && set([s.id], !yes)}
                    >
                      <Icon
                        name={marks[mark]}
                        className="mp-mark"
                        aria-hidden="true"
                      />
                      {t.switch[s.id].name}
                      {c.new.includes(s.id) ? (
                        <span
                          className="mp-new"
                          data-testid={`microsoft-protected-new-${s.id}`}
                        >
                          {t.newBadge}
                        </span>
                      ) : null}
                    </ControlButton>
                    <span className="ig-meta">
                      {sentences(
                        t.switch[s.id].detail,
                        !can && `${t.notGranted}${fullStop()}`,
                      )}
                    </span>
                  </div>
                );
              })}
            </fieldset>
          </div>
        );
      })}
      {switches.some((s) => !c.granted.includes(s.id)) ? (
        <div
          className="mp-ungranted"
          data-testid="microsoft-protected-ungranted"
        >
          {switches.some(
            (s) => s.id !== "calendar_read" && !c.granted.includes(s.id),
          ) && <p className="ig-meta">{t.notGrantedReason}</p>}
          {!c.granted.includes("calendar_read") && (
            <p className="ig-meta">{t.calendarNotGranted}</p>
          )}
          <ControlButton
            size="row"
            isDisabled={busy}
            data-testid="microsoft-protected-sign-in-grant"
            onPress={onSignIn}
          >
            {t.signInAgain}
          </ControlButton>
        </div>
      ) : null}
      {error ? (
        <p role="alert" data-testid="microsoft-protected-window-error">
          {error}
        </p>
      ) : null}
      <div className="ig-row">
        <ControlButton
          size="page"
          variant="primary"
          isPending={busy}
          data-testid="microsoft-protected-done"
          onPress={unsaved ? () => onChange(c.allowed) : onClose}
        >
          {unsaved ? t.save : t.done}
        </ControlButton>
      </div>
    </Frame>
  );
}

function DisconnectDialog({
  address,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  address: string;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useText(microsoftProtectedText);
  return (
    <Frame
      testId="microsoft-protected-disconnect-dialog"
      title={t.disconnectTitle(address)}
      alert
      locked={busy}
      onClose={onClose}
    >
      <p>{t.disconnectLead}</p>
      {error ? <p role="alert">{error}</p> : null}
      <div className="ig-row">
        <ControlButton
          size="page"
          autoFocus
          isDisabled={busy}
          onPress={onClose}
        >
          {t.cancel}
        </ControlButton>
        <ControlButton
          size="page"
          variant="danger"
          isPending={busy}
          data-testid="microsoft-protected-disconnect-confirm"
          onPress={onConfirm}
        >
          {t.disconnect}
        </ControlButton>
      </div>
    </Frame>
  );
}
