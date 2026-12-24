# components/ServerAccess.tsx

Generated from web/src/components/ServerAccess.tsx; do not edit.

```tsx
import { type ReactNode, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import {
  type AccessEntry,
  type AccessTeam,
  type AccessView,
  accessRefusal,
  confirmsLogin,
  type GitHubAccount,
  type LookupResult,
  loginShape,
  type OnboardingReceipt,
  splitLogins,
  teamInput,
} from "../app/serverAccess";
import { ControlButton, Segmented } from "./ControlElements";
import { Icon, type IconName } from "./Icon";
import { Checkbox, RadioGroup, TextField } from "./Primitives";
import { SectionCard, SectionSubhead } from "./ServerSection";
import { ServiceFailureRow } from "./ServiceFailureRow";
import { InlineNotice, StatusMark } from "./Status";
import "./ServerAccess.css";
import { formatDate, liveText } from "../i18n";
import { factSeparator, listComma } from "../i18n/facts";
import { serverAccessText } from "../text/serverAccess";
import { isImeKey } from "./ime";

const txt = liveText(serverAccessText);

// Asetukset › Käyttäjät ja pääsy: one row per GitHub account whose state is
// its stage (proto-admin-server-onboarding round 6, Yksi lista). The broker
// decides; a change shows as waiting until its reply, and as uncertain when
// no definite reply came. A GitHub team is added in the same field
// (proto-org-admission, Syy riveillä): rows then show their reasons as
// chips, and someone the latest sign-in found gone from the team is raised
// as a notice above the list. With many people (users-access-page-layout
// round 1, Rivit) a row is the login and one status line, equally low for
// everyone; its details and actions open in place, so nothing stacks in a
// narrow column and the right edge stays even, and removal is one Poista…
// that asks what goes.

/** A change the browser sent and the host has not settled. login and name
 * come from the lookup, for a row the list does not have yet. */
export type PendingChange = {
  kind:
    | "add"
    | "restore"
    | "remove"
    | "forget"
    | "grant"
    | "revoke"
    | "remove-person"
    | "cancel-removal"
    | "uncertain";
  login?: string;
  name?: string;
};

type Row = AccessEntry & { pending?: PendingChange; name?: string };
type Filter = "all" | "joined" | "allowed" | "withdrawn";

const day = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear() === new Date().getFullYear();
  return formatDate(d, {
    day: "numeric",
    month: "numeric",
    ...(year ? {} : { year: "numeric" }),
  });
};

/** Withdrawn, a deny with no admission behind it, a designation whose
 * admission is gone, or a team row the latest sign-in did not confirm: the
 * person cannot sign in and the row is no longer an open admission. */
const closed = (e: AccessEntry) =>
  e.state === "withdrawn" ||
  e.state === "denied" ||
  e.state === "unlisted" ||
  e.state === "left" ||
  e.state === "unconfirmed";
/** A team row whose latest sign-in found the person in no listed team. */
const leaver = (e: AccessEntry) =>
  e.source === "team" && e.state === "left" && !e.denied;
/** A deny on a row that still admits means a withdrawal was not confirmed. */
const unfinished = (e: AccessEntry) => e.denied && !closed(e);

const stage = (e: AccessEntry): Exclude<Filter, "all"> =>
  closed(e) ? "withdrawn" : e.state === "joined" ? "joined" : "allowed";

/** The person as one phrase, for a dialog or an action's name. */
const isLocal = (r: Row) =>
  r.id.startsWith("local:") || r.id.startsWith("oidc:");
const who = (r: Row) =>
  isLocal(r)
    ? r.display_name ||
      r.username ||
      (r.id.startsWith("oidc:") ? txt.organisationPerson : txt.localPerson)
    : r.login_hint
      ? `@${r.login_hint}`
      : txt.githubId(r.id);

// The login names the person. The numeric id only tells two rows apart:
// a tooltip on a named row, and a fact beside an unnamed one (a login the
// gateway could not resolve from GitHub just now).
function Who({ r }: { r: Row }) {
  if (isLocal(r))
    return (
      <span className="sa-login" data-testid={`access-login-${r.id}`}>
        {who(r)}
      </span>
    );
  return r.login_hint ? (
    <span
      className="sa-login"
      data-testid={`access-login-${r.id}`}
      title={txt.githubId(r.id)}
    >
      @{r.login_hint}
    </span>
  ) : (
    <span
      className="sa-login"
      data-testid={`access-login-${r.id}`}
      data-unnamed=""
    >
      {txt.noLogin}
    </span>
  );
}

function StateMark({ r }: { r: Row }) {
  const id = `access-state-${r.id}`;
  if (r.pending?.kind === "uncertain")
    return <StatusMark data-testid={id} tone="warning" label={txt.uncertain} />;
  if (r.pending)
    return (
      <StatusMark
        data-testid={id}
        tone="info"
        animated="running"
        label={txt.pending[r.pending.kind]}
      />
    );
  if (r.removal?.reason)
    return <StatusMark data-testid={id} tone="danger" label={txt.removing} />;
  if (r.removal?.stage === "removing")
    return (
      <StatusMark
        data-testid={id}
        tone="info"
        animated="running"
        label={txt.runningMark}
      />
    );
  if (r.removal)
    return (
      <StatusMark
        data-testid={id}
        tone="warning"
        label={txt.scheduledMark(day(r.removal.due))}
      />
    );
  if (unfinished(r))
    return <StatusMark data-testid={id} tone="warning" label={txt.removing} />;
  if (r.state === "unlisted")
    return <StatusMark data-testid={id} tone="warning" label={txt.noAccess} />;
  if (r.state === "left")
    return <StatusMark data-testid={id} tone="warning" label={txt.leftMark} />;
  if (r.state === "unconfirmed")
    return (
      <StatusMark data-testid={id} tone="warning" label={txt.unconfirmedMark} />
    );
  if (closed(r))
    return <StatusMark data-testid={id} tone="warning" label={txt.removed} />;
  if (r.state === "allowed")
    return (
      <StatusMark
        data-testid={id}
        tone="neutral"
        label={r.administrator_role ? txt.adminFromFirst : txt.notSignedIn}
      />
    );
  return (
    <StatusMark
      data-testid={id}
      tone="success"
      label={r.administrator ? txt.admin : txt.user}
    />
  );
}

// Why the person may sign in, one chip per reason: the server's settings,
// one by one, and each team the latest sign-in confirmed (or found them
// gone from).
function Reasons({ r }: { r: Row }) {
  const chips: [string, IconName, string, string][] = [];
  if (r.source === "operator")
    chips.push(["server", "server", "server", txt.chipServer]);
  if (r.source === "oidc")
    chips.push(["organisation", "user", "individual", txt.organisationPerson]);
  if (r.source === "site_admin")
    chips.push([
      "individual",
      "user",
      r.state === "withdrawn" ? "removed" : "individual",
      r.state === "withdrawn" ? txt.chipIndividualRemoved : txt.chipIndividual,
    ]);
  for (const name of r.teams ?? [])
    chips.push(
      r.team_state === "member"
        ? [`team-${name}`, "github", "team", name]
        : r.team_state === "left"
          ? [`left-${name}`, "github", "left", txt.chipLeft(name)]
          : [
              `unconfirmed-${name}`,
              "github",
              "unconfirmed",
              txt.chipUnconfirmed(name),
            ],
    );
  if (!chips.length) return null;
  return (
    <span className="sa-chips" data-testid={`access-reasons-${r.id}`}>
      {chips.map(([key, icon, kind, words]) => (
        <span key={key} className="sa-chip" data-kind={kind}>
          <Icon name={icon} />
          {words}
        </span>
      ))}
    </span>
  );
}

// The sign-in receipt (ADR 0030): how many defaults went to the person's
// daemon, and the ones that did not as a count whose names open on demand,
// so a long list never stretches the row. A clone was handed over, not
// finished, so the words never say fetched.
const notHandedOver = (r: OnboardingReceipt) =>
  r.defaults.filter(
    (d) =>
      d.outcome === "no_access" ||
      d.outcome === "check_failed" ||
      d.outcome === "unknown",
  );
const aiKey = new Proxy(
  {} as Partial<Record<OnboardingReceipt["ai_key"], string>>,
  { get: (_target, key: string) => txt.aiKey[key] },
);

function Receipt({ id, r }: { id: string; r: OnboardingReceipt }) {
  const [open, setOpen] = useState(false);
  const parts: ReactNode[] = [day(r.at)];
  const total = r.defaults.length;
  if (total) {
    const preselected = r.mode === "preselected";
    const done = r.defaults.filter((d) =>
      preselected
        ? d.outcome === "preselected"
        : d.outcome === "queued" || d.outcome === "already_present",
    ).length;
    parts.push(txt.defaults(done, total, preselected));
  }
  const ai = aiKey[r.ai_key];
  if (ai) parts.push(<span data-outcome={`ai_${r.ai_key}`}>{ai}</span>);
  const missing = notHandedOver(r);
  const listId = `access-repos-${id}`;
  return (
    <div className="sa-receipt" data-testid={`access-onboarding-${id}`}>
      <span>
        {parts.map((p, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed sequence of facts.
          <span key={i}>
            {i > 0 && factSeparator()}
            {p}
          </span>
        ))}
      </span>
      {missing.length > 0 && (
        <button
          type="button"
          className="sa-repos-count"
          data-testid={`access-repos-count-${id}`}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name="warning" />
          {txt.missingRepos(missing.length)}
        </button>
      )}
      {open && (
        <div className="sa-repos" id={listId} data-testid={listId}>
          {(["no_access", "check_failed", "unknown"] as const).map(
            (outcome) => {
              const names = missing.filter((d) => d.outcome === outcome);
              return names.length ? (
                <div key={outcome} data-outcome={outcome}>
                  <span className="sa-muted">{txt.left[outcome]}</span>
                  <ul>
                    {names.map((d) => (
                      <li key={d.repository}>
                        <code>{d.repository}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null;
            },
          )}
        </div>
      )}
    </div>
  );
}

// What the details say about a scheduled removal: the services the person's
// daemon disconnected, and while a step is held, why and that the server
// tries again.
function RemovalFacts({ r }: { r: Row }) {
  const m = r.removal;
  if (!m || r.pending) return null;
  const sum = (k: "revoked" | "local_only" | "failed") =>
    (m.providers ?? []).reduce((n, p) => n + p[k], 0);
  return (
    <>
      {!m.reason && m.stage === "scheduled" && (
        <span className="sa-muted" data-testid={`access-removal-${r.id}`}>
          {txt.scheduledNote}
        </span>
      )}
      {m.disconnect === "done" && (m.providers ?? []).length > 0 && (
        <span className="sa-muted" data-testid={`access-services-${r.id}`}>
          {txt.servicesFact(sum("revoked"), sum("local_only"), sum("failed"))}
        </span>
      )}
      {m.disconnect === "not_reached" && (
        <span className="sa-muted" data-testid={`access-services-${r.id}`}>
          {txt.servicesNotReached}
        </span>
      )}
      {m.reason && (
        <span
          className="sa-bad"
          data-testid={`access-removal-reason-${r.id}`}
          data-reason={m.reason}
        >
          <Icon name="warning" />
          {txt.removalReasons[m.reason] ?? txt.removing} {txt.retryHourly}
        </span>
      )}
    </>
  );
}

/** The facts the row's one status line adds beside its state mark. */
function lineFacts(r: Row, self?: string): string[] {
  const out: string[] = [];
  if (r.id === self) out.push(txt.you);
  if (!r.login_hint && !isLocal(r)) out.push(txt.githubId(r.id));
  if (r.removal || r.pending) return out;
  if (r.state === "allowed" && r.at) out.push(txt.allowedOn(day(r.at)));
  else if (r.state === "withdrawn" && r.at) out.push(txt.removedOn(day(r.at)));
  else if (r.state === "left" && r.at) out.push(txt.leftOn(day(r.at)));
  else if (r.last_seen) out.push(txt.lastSeen(day(r.last_seen)));
  return out;
}

function roleText(r: Row): string | undefined {
  const role = r.administrator_role;
  if (role?.source === "operator") return txt.adminFromServer;
  if (role?.state === "pending")
    return role.at ? txt.namedOn(day(role.at)) : txt.adminFromFirst;
  if (role) return role.at ? txt.adminSince(day(role.at)) : txt.admin;
  if (r.administrator) return txt.admin;
  if (closed(r)) return undefined;
  return r.state === "allowed" ? txt.notSignedIn : txt.user;
}

/** How the person came to have access, when no reason chips say it. */
function accessText(r: Row): ReactNode {
  if (r.source === "operator") return txt.fromServer;
  if (r.state === "withdrawn" && r.at && !r.removal)
    return txt.removedOn(day(r.at));
  if (r.state === "left" && r.at) return txt.leftOn(day(r.at));
  if (r.state === "unconfirmed") return txt.unconfirmedFact;
  if (r.source === "site_admin" && r.at) return txt.allowedOn(day(r.at));
  return null;
}

/** Everything about the person as labelled rows, shown when the row is
 * opened. */
function Details({
  r,
  reasons,
  size,
}: {
  r: Row;
  reasons: boolean;
  size?: string;
}) {
  const rows: [string, string, ReactNode][] = [];
  if (r.name) rows.push(["name", txt.dName, r.name]);
  if (!isLocal(r))
    rows.push([
      "github",
      txt.dGithub,
      <>
        {r.login_hint && <>@{r.login_hint} </>}
        <span className="sa-muted">{txt.githubId(r.id)}</span>
      </>,
    ]);
  if (r.username)
    rows.push([
      "unix",
      txt.dUnix,
      r.state === "withdrawn" && !r.pending && !r.removal ? (
        txt.unixRemains(<code>{r.username}</code>)
      ) : (
        <code key="unix">{r.username}</code>
      ),
    ]);
  const role = roleText(r);
  if (role) rows.push(["role", txt.dRole, role]);
  const access = reasons ? <Reasons r={r} /> : accessText(r);
  if (access) rows.push(["access", txt.dAccess, access]);
  if (r.last_seen) rows.push(["seen", txt.dLastSeen, day(r.last_seen)]);
  if (r.onboarding)
    rows.push([
      "onboarding",
      txt.dOnboarding,
      <Receipt key="onboarding" id={r.id} r={r.onboarding} />,
    ]);
  if (r.site_key_copy)
    rows.push([
      "ai",
      txt.dAiKey,
      <span key="ai" data-testid={`access-ai-given-${r.id}`}>
        {txt.aiGiven(day(r.site_key_copy.at))}
        {!r.site_key_copy.current && txt.earlierKey}
      </span>,
    ]);
  if (size) rows.push(["home", txt.dHome, size]);
  return (
    <dl className="sa-details" data-testid={`access-details-${r.id}`}>
      {rows.map(([key, label, value]) => (
        <div key={key} data-detail={key}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What the one Poista… dialog may offer a row: withdrawing the admission
 * (Vain pääsy) and removing the person for good (Henkilö kokonaan). The
 * conditions are those of the earlier separate buttons, so the dialog
 * sends exactly the operations they did. */
function removals(
  r: Row,
  self: string | undefined,
  canRemovePerson: boolean,
): { access: boolean; person: boolean } {
  if (r.removal || r.pending?.kind === "uncertain" || r.id === self)
    return { access: false, person: false };
  const access =
    r.source !== "operator" &&
    r.source !== "none" &&
    r.state !== "withdrawn" &&
    r.state !== "left" &&
    r.state !== "unconfirmed";
  // Removing a person needs an account that exists, never someone
  // site.json admits or makes administrator.
  const person =
    canRemovePerson &&
    !!r.username &&
    r.source !== "operator" &&
    r.administrator_role?.source !== "operator" &&
    (r.state === "withdrawn" || (r.state === "joined" && r.source !== "none"));
  return { access, person };
}

/** The opened row's actions, in one order on every row: role, restore or
 * allow, undo a removal, and Poista… last. */
function RowActions({
  r,
  locked,
  open,
  addLocked,
  remove,
  onGrant,
  onRevoke,
  onRestore,
  onCancelRemoval,
  onRemove,
}: {
  r: Row;
  /** No session to write with. */
  locked: boolean;
  /** Open admission: nobody is added or removed here. */
  open: boolean;
  addLocked: boolean;
  remove: { access: boolean; person: boolean };
  onGrant?: (r: Row) => void;
  onRevoke?: (r: Row) => void;
  onRestore: (r: Row) => void;
  onCancelRemoval?: (r: Row) => void;
  onRemove: (r: Row) => void;
}) {
  // An uncertain row offers only Päivitä, on the row itself: nothing is
  // sent again until the list has been read.
  if (r.pending?.kind === "uncertain") return null;
  const busy = !!r.pending;
  const buttons: ReactNode[] = [];
  const role = r.administrator_role;
  // An administrator names an admitted person, signed in or not, and
  // revokes only a role named here; site.json's roles have none. Revoking
  // only subtracts, so it is offered whatever the row's state.
  if (!busy && onRevoke && role?.source === "site_admin")
    buttons.push(
      <ControlButton
        key="role"
        data-testid={`access-role-${r.id}`}
        size="row"
        variant="secondary"
        isDisabled={locked}
        aria-label={txt.revokeNamed(who(r))}
        onPress={() => onRevoke(r)}
      >
        <Icon name="user" />
        {txt.revoke}
      </ControlButton>,
    );
  else if (
    !busy &&
    onGrant &&
    !role &&
    !r.administrator &&
    !r.denied &&
    (r.state === "allowed" || r.state === "joined")
  )
    buttons.push(
      <ControlButton
        key="role"
        data-testid={`access-role-${r.id}`}
        size="row"
        variant="secondary"
        isDisabled={locked}
        aria-label={txt.grantNamed(who(r))}
        onPress={() => onGrant(r)}
      >
        <Icon name="shield" />
        {txt.grant}
      </ControlButton>,
    );
  if (r.removal) {
    if (r.removal.stage === "scheduled" && onCancelRemoval)
      buttons.push(
        <ControlButton
          key="cancel"
          data-testid={`access-cancel-removal-${r.id}`}
          size="row"
          variant="secondary"
          isDisabled={busy || open || locked}
          aria-label={txt.cancelRemovalNamed(who(r))}
          onPress={() => onCancelRemoval(r)}
        >
          <Icon name="restore" />
          {txt.cancelRemoval}
        </ControlButton>,
      );
  } else if (r.source !== "operator") {
    // A team row that no longer admits is let back in one by one.
    if (r.state === "left" || r.state === "unconfirmed")
      buttons.push(
        <ControlButton
          key="allow"
          data-testid={`access-allow-${r.id}`}
          size="row"
          variant="secondary"
          isDisabled={busy || open || locked || addLocked}
          onPress={() => onRestore(r)}
        >
          {txt.allowAsPerson}
        </ControlButton>,
      );
    else if (r.state === "withdrawn")
      buttons.push(
        <ControlButton
          key="restore"
          data-testid={`access-restore-${r.id}`}
          size="row"
          variant="secondary"
          isDisabled={busy || open || locked || addLocked}
          aria-label={txt.restoreNamed(who(r))}
          onPress={() => onRestore(r)}
        >
          <Icon name="restore" />
          {txt.restore}
        </ControlButton>,
      );
  }
  if (remove.access || remove.person)
    buttons.push(
      <span key="remove" className="sa-remove-slot">
        <ControlButton
          data-testid={`access-remove-${r.id}`}
          size="row"
          variant="secondary"
          className="sa-remove"
          isDisabled={busy || open || locked}
          aria-label={txt.removeNamed(who(r))}
          onPress={() => onRemove(r)}
        >
          <Icon name="trash" />
          {txt.removeEllipsis}
        </ControlButton>
      </span>,
    );
  if (!buttons.length) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of row actions, not a form fieldset.
    <div
      className="sa-actions"
      role="group"
      aria-label={txt.actionsNamed(who(r))}
      data-testid={`access-actions-${r.id}`}
    >
      {buttons}
    </div>
  );
}

type Check =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "invalid"; text: string }
  | LookupProblem
  | {
      kind: "found" | "restore" | "duplicate";
      user: GitHubAccount;
      text?: string;
    }
  | { kind: "batch"; items: BatchItem[]; sending: boolean }
  | { kind: "team" | "teamSending"; name: string };

/** What the host settled for one sent addition, in the administrator's words
 * when it was refused. */
export type AddOutcome =
  | { kind: "declined" }
  | { kind: "changed" }
  | { kind: "refused"; text: string }
  | { kind: "uncertain" };

/** One name of a several-name addition and where it stands. */
type BatchItem = { login: string } & (
  | { kind: "checking" | "invalid" }
  | LookupProblem
  | {
      kind:
        | "found"
        | "restore"
        | "duplicate"
        | "sending"
        | "added"
        | "restored"
        | "refused"
        | "uncertain";
      user: GitHubAccount;
      text?: string;
    }
);

// Each name is looked up and sent on its own, one at a time, so a long
// paste is bounded by what one administrator could reasonably mean.
const maxBatch = 100;

const shapeHint = () => txt.shapeHint;
type LookupProblem = {
  kind: "problem";
  text: string;
  serviceFailure?: boolean;
};
const lookupProblem = (
  result: Exclude<LookupResult, { kind: "found" }>,
): LookupProblem => ({
  kind: "problem",
  text:
    result.kind === "refused"
      ? accessRefusal(result.code)
      : txt.githubUnreachable,
  serviceFailure:
    result.kind === "unavailable" ||
    result.code === "github_lookup_unavailable",
});

function BatchLine({ item }: { item: BatchItem }) {
  const user = "user" in item ? item.user : undefined;
  const words = txt.batch;
  const bad =
    item.kind === "invalid" ||
    item.kind === "problem" ||
    item.kind === "refused" ||
    item.kind === "uncertain";
  return (
    <li
      className="sa-batch-item"
      data-testid="access-batch-item"
      data-login={item.login}
      data-kind={item.kind}
    >
      <span>
        <strong>@{user?.login || item.login}</strong>
        {user && (
          <span className="sa-muted">
            {" "}
            {user.name && `${user.name} · `}
            {txt.githubId(user.id)}
          </span>
        )}
      </span>
      {item.kind === "problem" && item.serviceFailure ? (
        <ServiceFailureRow status="info" message={item.text} />
      ) : (
        <span
          className={
            bad ? "sa-bad" : item.kind === "duplicate" ? "sa-dup" : "sa-muted"
          }
        >
          {bad && <Icon name="warning" />}
          {item.kind === "duplicate" && <Icon name="info" />}
          {("text" in item && item.text) || words[item.kind]}
        </span>
      )}
    </li>
  );
}

function AddLogin({
  rows,
  teams,
  disabled,
  reason,
  lookup,
  onAdd,
  onAddTeam,
}: {
  rows: Row[];
  teams: AccessTeam[];
  disabled: boolean;
  reason?: string;
  lookup: (login: string) => Promise<LookupResult>;
  onAdd: (user: GitHubAccount, restore: boolean) => Promise<AddOutcome>;
  onAddTeam?: (name: string) => Promise<AddOutcome>;
}) {
  const [raw, setRaw] = useState("");
  const [check, setCheck] = useState<Check>({ kind: "idle" });
  // Each lookup's number; an answer to an older one is dropped.
  const asked = useRef(0);
  const logins = splitLogins(raw);
  const login = logins.length === 1 ? logins[0] : "";
  const existing = (id: string) => rows.find((r) => r.id === id);
  const judge = (user: GitHubAccount): Check => {
    const r = existing(user.id);
    if (!r) return { kind: "found", user };
    if (r.pending)
      return { kind: "duplicate", user, text: txt.previousPending };
    if (r.state === "withdrawn") return { kind: "restore", user };
    if (r.state === "joined")
      return {
        kind: "duplicate",
        user,
        text: r.username ? txt.alreadyUserUnix(r.username) : txt.alreadyUser,
      };
    if (r.state === "allowed")
      return { kind: "duplicate", user, text: txt.alreadyAllowed };
    return { kind: "duplicate", user, text: txt.closedOnServer };
  };
  const batchReady =
    check.kind === "batch" &&
    !check.sending &&
    check.items.every((i) => i.kind !== "checking") &&
    check.items.some((i) => i.kind === "found" || i.kind === "restore");
  // Several names: each is checked on its own with the single-name rules,
  // then every one that can be allowed is sent, one at a time, and its
  // outcome shown beside its name.
  const checkMany = async () => {
    if (logins.length > maxBatch) {
      setCheck({
        kind: "invalid",
        text: txt.maxBatch(maxBatch),
      });
      return;
    }
    const n = ++asked.current;
    const items: BatchItem[] = logins.map((login) =>
      loginShape.test(login)
        ? { login, kind: "checking" }
        : { login, kind: "invalid" },
    );
    setCheck({ kind: "batch", items: [...items], sending: false });
    for (const [i, item] of items.entries()) {
      if (item.kind !== "checking") continue;
      const result = await lookup(item.login);
      if (n !== asked.current) return;
      if (result.kind !== "found")
        items[i] = {
          login: item.login,
          ...lookupProblem(result),
        };
      else {
        const earlier = items.find(
          (x, j) => j < i && "user" in x && x.user.id === result.user.id,
        );
        const judged = judge(result.user);
        items[i] = earlier
          ? {
              login: item.login,
              kind: "duplicate",
              user: result.user,
              text: txt.sameAccount(earlier.login),
            }
          : judged.kind === "found" ||
              judged.kind === "restore" ||
              judged.kind === "duplicate"
            ? { login: item.login, ...judged }
            : items[i];
      }
      setCheck({ kind: "batch", items: [...items], sending: false });
    }
  };
  const sendMany = async (items: BatchItem[]) => {
    const n = ++asked.current;
    const next = [...items];
    setCheck({ kind: "batch", items: [...next], sending: true });
    for (const [i, item] of next.entries()) {
      if (item.kind !== "found" && item.kind !== "restore") continue;
      const restore = item.kind === "restore";
      next[i] = { ...item, kind: "sending" };
      setCheck({ kind: "batch", items: [...next], sending: true });
      const outcome = await onAdd(item.user, restore);
      if (outcome.kind === "declined") {
        next[i] = item;
        break;
      }
      next[i] =
        outcome.kind === "changed"
          ? { ...item, kind: restore ? "restored" : "added" }
          : outcome.kind === "refused"
            ? { ...item, kind: "refused", text: outcome.text }
            : { ...item, kind: "uncertain" };
      setCheck({ kind: "batch", items: [...next], sending: true });
    }
    if (n !== asked.current) return;
    setRaw("");
    setCheck({ kind: "batch", items: next, sending: false });
  };
  // A name with a slash once a profile address is stripped is a team,
  // added on its own.
  const teamLike = logins.some((l) => l.includes("/"));
  const submitTeam = async () => {
    if (check.kind === "team") {
      if (!onAddTeam) return;
      const n = ++asked.current;
      setCheck({ kind: "teamSending", name: check.name });
      const outcome = await onAddTeam(check.name);
      if (n !== asked.current) return;
      if (outcome.kind === "changed" || outcome.kind === "declined") {
        setRaw("");
        setCheck({ kind: "idle" });
      } else
        setCheck({
          kind: "problem",
          text: outcome.kind === "refused" ? outcome.text : txt.teamUncertain,
        });
      return;
    }
    const team = teamInput(raw);
    if (logins.length > 1) setCheck({ kind: "invalid", text: txt.teamMixed });
    else if (!team || !onAddTeam)
      setCheck({ kind: "invalid", text: txt.teamShape });
    else if (
      teams.some(
        (t) => `${t.org}/${t.slug}`.toLowerCase() === team.toLowerCase(),
      )
    )
      setCheck({ kind: "invalid", text: txt.teamAlready });
    else setCheck({ kind: "team", name: team });
  };
  const submit = async () => {
    if (disabled || check.kind === "teamSending") return;
    if (check.kind === "team" || (teamLike && check.kind !== "batch"))
      return submitTeam();
    if (check.kind === "batch") {
      if (batchReady) await sendMany(check.items);
      return;
    }
    if (check.kind === "found" || check.kind === "restore") {
      void onAdd(check.user, check.kind === "restore");
      setRaw("");
      setCheck({ kind: "idle" });
      return;
    }
    if (logins.length > 1) return checkMany();
    if (!loginShape.test(login)) {
      setCheck({ kind: "invalid", text: shapeHint() });
      return;
    }
    const n = ++asked.current;
    setCheck({ kind: "checking" });
    const result = await lookup(login);
    if (n !== asked.current) return;
    setCheck(
      result.kind === "found" ? judge(result.user) : lookupProblem(result),
    );
  };
  const ready =
    check.kind === "found" ||
    check.kind === "restore" ||
    check.kind === "team" ||
    batchReady;
  const sending =
    (check.kind === "batch" && check.sending) || check.kind === "teamSending";
  const allowable =
    check.kind === "batch"
      ? check.items.filter((i) => i.kind === "found" || i.kind === "restore")
          .length
      : 0;
  return (
    <form
      className="sa-add"
      data-testid="access-add-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="sa-field">
        <strong>{txt.allowTitle}</strong>
        <span className="sa-inline">
          <textarea
            data-testid="access-login-input"
            value={raw}
            rows={Math.min(6, Math.max(1, raw.split("\n").length))}
            disabled={disabled || sending}
            autoComplete="off"
            spellCheck={false}
            placeholder={txt.placeholder}
            aria-describedby="access-check access-hint"
            onKeyDown={(e) => {
              // Enter checks and allows as in a one-line field; Shift+Enter
              // starts a new line for another name.
              if (e.key === "Enter" && !e.shiftKey && !isImeKey(e)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            onChange={(e) => {
              setRaw(e.target.value);
              asked.current++;
              setCheck({ kind: "idle" });
            }}
          />
          <ControlButton
            data-testid="access-add"
            size="row"
            type="submit"
            variant={ready ? "primary" : "secondary"}
            isDisabled={
              disabled ||
              sending ||
              (check.kind === "batch" ? !batchReady : !logins.length) ||
              check.kind === "checking" ||
              check.kind === "duplicate"
            }
          >
            {check.kind === "restore"
              ? txt.restore
              : check.kind === "team" || check.kind === "teamSending"
                ? txt.addTeam
                : check.kind === "batch" && allowable
                  ? txt.allowN(allowable)
                  : ready
                    ? txt.allow
                    : txt.check}
          </ControlButton>
        </span>
        <span id="access-hint" className="sa-muted">
          {txt.separators}
        </span>
      </label>
      <div
        id="access-check"
        className="sa-check"
        data-testid="access-check"
        data-kind={disabled ? "disabled" : check.kind}
        aria-live="polite"
      >
        {disabled ? (
          reason && <span className="sa-muted">{reason}</span>
        ) : check.kind === "batch" ? (
          <ul className="sa-batch" data-testid="access-batch">
            {check.items.map((item) => (
              <BatchLine key={item.login} item={item} />
            ))}
          </ul>
        ) : check.kind === "checking" ? (
          <span className="sa-muted">{txt.checkingGithub}</span>
        ) : check.kind === "team" || check.kind === "teamSending" ? (
          <span className="sa-found" data-testid="access-team-found">
            <span>
              <Icon name="github" /> <strong>{check.name}</strong>
            </span>
            <span className="sa-muted">{txt.teamFound(check.name)}</span>
          </span>
        ) : check.kind === "problem" && check.serviceFailure ? (
          <ServiceFailureRow status="info" message={check.text} />
        ) : check.kind === "invalid" || check.kind === "problem" ? (
          <span className="sa-bad">
            <Icon name="warning" />
            {check.text}
          </span>
        ) : !("user" in check) ? null : (
          <span className="sa-found">
            <span>
              <strong>{check.user.name || `@${check.user.login}`}</strong>{" "}
              <span className="sa-muted">
                @{check.user.login}
                {factSeparator()}
                {txt.githubId(check.user.id)}
              </span>
            </span>
            {check.kind === "duplicate" ? (
              <span className="sa-dup">
                <Icon name="info" />
                {check.text}
              </span>
            ) : check.kind === "restore" ? (
              <span className="sa-muted">{txt.sameUnix}</span>
            ) : null}
          </span>
        )}
      </div>
    </form>
  );
}

/** The removal's due day in 14 days, as the broker will set it. */
const graceDay = () => day(new Date(Date.now() + 14 * 864e5).toISOString());

// One Poista… for every row (users-access-page-layout round 1, Rivit): it
// asks whether only the access goes (the admission is withdrawn; the Unix
// account and files stay and access can be restored) or the whole person
// (ADR 0037: after a grace period or now, confirmed with their typed
// login). A row offers only what its state allows, and the default is the
// reversible one.
function RemoveDialog({
  r,
  access,
  person,
  size,
  onAccess,
  onPerson,
  onClose,
}: {
  r: Row;
  access: boolean;
  person: boolean;
  /** The home's size, as Levytila shows it; empty when unknown. */
  size: string;
  onAccess: (keepAccount: boolean) => void;
  onPerson: (when: "grace" | "now", login: string) => void;
  onClose: () => void;
}) {
  const [what, setWhat] = useState<"access" | "person">(
    access ? "access" : "person",
  );
  const [when, setWhen] = useState<"grace" | "now">("grace");
  const [typed, setTyped] = useState("");
  // Withdrawing access locks the Unix account unless the administrator
  // keeps it; only a joined person has one.
  const [keepAccount, setKeepAccount] = useState(false);
  const due = graceDay();
  const login = isLocal(r) ? r.username : r.login_hint;
  const choosing = access && person;
  const removingPerson = what === "person";
  const joined = r.state === "joined";
  const ready = removingPerson
    ? !!login && (isLocal(r) ? typed === login : confirmsLogin(typed, login))
    : true;
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className="ah-modal">
        <Dialog
          className="ah-dialog sa-dialog"
          data-testid="access-remove-dialog"
          data-what={what}
        >
          <Heading slot="title">
            {choosing
              ? txt.removeQuestion(who(r))
              : removingPerson
                ? txt.personQuestion(who(r))
                : r.username
                  ? txt.removeAccessQuestion(who(r))
                  : txt.removeAllowedQuestion(who(r))}
          </Heading>
          {choosing && (
            <div data-testid="access-remove-what">
              <RadioGroup
                label={txt.removeWhat}
                value={what}
                onChange={setWhat}
                options={[
                  {
                    value: "access",
                    label: txt.onlyAccess,
                    description: txt.onlyAccessDetail(r.username ?? ""),
                  },
                  {
                    value: "person",
                    label: txt.wholePerson,
                    description: txt.wholePersonDetail(size),
                  },
                ]}
              />
            </div>
          )}
          {!removingPerson && !choosing && (
            <ul className="sa-consequences">
              <li>
                <Icon name="cross" />
                <span>
                  {r.username ? txt.cannotSignIn : txt.notYetSignedIn}
                  {joined && txt.sessionsEnd}
                </span>
              </li>
              {joined && (
                <li>
                  <Icon name="terminal" />
                  <span>
                    {keepAccount
                      ? txt.unixStays(
                          r.username && (
                            <>
                              {" "}
                              <code>{r.username}</code>
                            </>
                          ),
                        )
                      : txt.unixLocked(
                          r.username && (
                            <>
                              {" "}
                              <code>{r.username}</code>
                            </>
                          ),
                        )}
                  </span>
                </li>
              )}
            </ul>
          )}
          {!removingPerson && joined && (
            <Checkbox
              data-testid="access-remove-keep-account"
              label={txt.keepAccount}
              hint={txt.keepAccountHint}
              checked={keepAccount}
              onChange={setKeepAccount}
            />
          )}
          {removingPerson && (
            <>
              <ul
                className="sa-consequences"
                data-testid="access-remove-person-consequences"
              >
                <li>
                  <Icon name="cross" />
                  <span>
                    {r.state === "withdrawn" ? txt.accessGone : txt.accessNow}
                  </span>
                </li>
                <li>
                  <Icon name="plug" />
                  <span>{txt.servicesNow}</span>
                </li>
                <li>
                  <Icon name="link" />
                  <span>{txt.linksNow}</span>
                </li>
                <li>
                  <Icon name="trash" />
                  <span data-testid="access-remove-person-home">
                    {when === "now" ? txt.homeNow(size) : txt.homeOn(due, size)}
                  </span>
                </li>
              </ul>
              <p className="sa-muted">{txt.tellThem}</p>
              <div data-testid="access-remove-when">
                <RadioGroup
                  label={txt.when}
                  value={when}
                  onChange={setWhen}
                  options={[
                    { value: "grace", label: txt.whenGrace(due) },
                    { value: "now", label: txt.whenNow },
                  ]}
                />
              </div>
              {login && (
                <TextField
                  data-testid="access-remove-person-login"
                  label={txt.typeLogin(login)}
                  value={typed}
                  onChange={setTyped}
                  mono
                />
              )}
            </>
          )}
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose}>
              {txt.cancel}
            </ControlButton>
            <ControlButton
              data-testid="access-remove-confirm"
              size="page"
              variant="danger"
              isDisabled={!ready}
              onPress={() => {
                if (removingPerson) {
                  if (!login || !confirmsLogin(typed, login)) return;
                  onPerson(when, login);
                } else onAccess(keepAccount);
                onClose();
              }}
            >
              {removingPerson
                ? when === "now"
                  ? txt.confirmNow
                  : txt.confirmOn(due)
                : r.username
                  ? txt.removeAccess
                  : txt.removeAllowed}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function GrantDialog({
  r,
  onConfirm,
  onClose,
}: {
  r: Row;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const waiting = r.state === "allowed";
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className="ah-modal">
        <Dialog
          className="ah-dialog sa-dialog"
          data-testid="access-grant-dialog"
        >
          <Heading slot="title">{txt.grantQuestion(who(r))}</Heading>
          <ul className="sa-consequences">
            <li>
              <Icon name="shield" />
              <span>{txt.grantEffect}</span>
            </li>
            {waiting && (
              <li>
                <Icon name="info" />
                <span>{txt.grantWaiting(r.id)}</span>
              </li>
            )}
          </ul>
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose}>
              {txt.cancel}
            </ControlButton>
            <ControlButton
              data-testid="access-grant-confirm"
              size="page"
              variant="primary"
              onPress={() => {
                onConfirm();
                onClose();
              }}
            >
              {txt.grant}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function DetachDialog({
  team,
  onConfirm,
  onClose,
}: {
  team: AccessTeam;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const name = `${team.org}/${team.slug}`;
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className="ah-modal">
        <Dialog
          className="ah-dialog sa-dialog"
          data-testid="access-detach-dialog"
        >
          <Heading slot="title">{txt.detachQuestion(name)}</Heading>
          <ul className="sa-consequences">
            <li>
              <Icon name="cross" />
              <span>{txt.detachEnds}</span>
            </li>
            <li>
              <Icon name="user" />
              <span>{txt.detachKeeps}</span>
            </li>
          </ul>
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose}>
              {txt.cancel}
            </ControlButton>
            <ControlButton
              data-testid="access-detach-confirm"
              size="page"
              variant="danger"
              onPress={() => {
                onConfirm();
                onClose();
              }}
            >
              {txt.detachConfirm}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** One listed team under the field: its members on this page, when it was
 * added, and whether GitHub answered the latest sign-in that asked. */
function TeamLine({
  team,
  members,
  busy,
  locked,
  onDetach,
}: {
  team: AccessTeam;
  members: number;
  busy?: "remove" | "uncertain";
  locked: boolean;
  onDetach: () => void;
}) {
  const name = `${team.org}/${team.slug}`;
  return (
    <div
      className="sa-team"
      data-testid={`access-team-${team.org_id}-${team.slug}`}
      data-pinned={team.pinned}
      data-unavailable={team.unavailable_at ? "" : undefined}
    >
      <span className="sa-team-line">
        <Icon name="github" />
        <span>
          {txt.teamLine(
            <code>{name}</code>,
            members,
            team.operator_owned ? undefined : day(team.at),
          )}
        </span>
        {team.operator_owned ? null : busy === "remove" ? (
          <StatusMark tone="info" animated="running" label={txt.detaching} />
        ) : busy === "uncertain" ? (
          <StatusMark tone="warning" label={txt.uncertain} />
        ) : (
          <ControlButton
            data-testid={`access-detach-${team.org_id}-${team.slug}`}
            size="inline"
            variant="quiet"
            isDisabled={locked}
            aria-label={txt.detachNamed(name)}
            onPress={onDetach}
          >
            {txt.detach}
          </ControlButton>
        )}
      </span>
      {!team.pinned && <span className="sa-muted">{txt.teamWaiting}</span>}
      {team.unavailable_at && (
        <span className="sa-bad" role="status">
          <Icon name="warning" />
          {txt.teamUnavailable(day(team.unavailable_at))}
        </span>
      )}
    </div>
  );
}

export function ServerAccess({
  githubSignIn = true,
  view,
  pending = {},
  problem,
  canWrite = true,
  lookup,
  onAdd,
  onRemove,
  onRole,
  onRefresh,
  onAddTeam,
  onRemoveTeam,
  onForget,
  onRemovePerson,
  onCancelRemoval,
  self,
  homeSize,
  teamPending = {},
  children,
}: {
  githubSignIn?: boolean;
  view: AccessView;
  pending?: Record<string, PendingChange>;
  /** A definite refusal of the last change, shown on its row. */
  problem?: { id: string; text: string };
  canWrite?: boolean;
  lookup: (login: string) => Promise<LookupResult>;
  onAdd: (user: GitHubAccount, restore: boolean) => Promise<AddOutcome>;
  /** Withdraw the person's access; keepAccount leaves their Unix account
   * usable (SSH, cron, user manager) instead of locking it. */
  onRemove: (entry: AccessEntry, keepAccount: boolean) => void;
  /** Designate the person as administrator, or revoke that designation. */
  onRole?: (entry: AccessEntry, administrator: boolean) => void;
  onRefresh: () => void;
  /** List organisation/team as an admission source. */
  onAddTeam?: (name: string) => Promise<AddOutcome>;
  onRemoveTeam?: (team: AccessTeam) => void;
  /** Dismiss a leaver's notice. */
  onForget?: (entry: AccessEntry) => void;
  /** Remove a person for good (ADR 0037): after the grace period or now,
   * confirmed with their typed login. */
  onRemovePerson?: (
    entry: AccessEntry,
    when: "grace" | "now",
    login: string,
  ) => void;
  onCancelRemoval?: (entry: AccessEntry) => void;
  /** The signed-in administrator's GitHub id. */
  self?: string;
  /** A person's home size as the storage view shows it, by GitHub id. */
  homeSize?: Record<string, string>;
  /** Team removals in flight, by org_id/slug. */
  teamPending?: Record<string, "remove" | "uncertain">;
  /** Further rows of the section's first card, such as shared links. */
  children?: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [opened, setOpened] = useState<string>();
  const [removing, setRemoving] = useState<Row>();
  const [granting, setGranting] = useState<Row>();
  const [detaching, setDetaching] = useState<AccessTeam>();
  const open = view.mode === "any";
  const rows: Row[] = view.entries.map((e) => ({
    ...e,
    pending: pending[e.id],
    name: pending[e.id]?.name,
  }));
  // A new id has no row until the broker confirms it; show what was asked.
  for (const [id, p] of Object.entries(pending))
    if (!rows.some((r) => r.id === id) && p.kind !== "remove")
      rows.push({
        id,
        source: "site_admin",
        state: "allowed",
        login_hint: p.login,
        name: p.name,
        administrator: false,
        denied: false,
        pending: p,
      });
  const count = (f: Filter) => rows.filter((r) => stage(r) === f).length;
  // A change in flight stays on screen whatever the filter, so its waiting
  // mark and an uncertain row's Päivitä are never hidden.
  const shown = rows.filter(
    (r) => r.pending || filter === "all" || stage(r) === filter,
  );
  const addReason = open
    ? undefined
    : !view.runtime_admission
      ? txt.addDisabled
      : undefined;
  // Reasons are worth a chip once more than one kind can exist.
  const reasons = view.teams.length > 0 || rows.some((r) => r.team_state);
  const leavers = rows.filter((r) => leaver(r) && !r.pending);
  const canAllow = githubSignIn && !open && canWrite && view.runtime_admission;
  const restore = (x: Row) =>
    void onAdd(
      { id: x.id, login: x.login_hint ?? "", name: x.name ?? "" },
      x.state === "withdrawn",
    );
  const removable = (r: Row) => removals(r, self, !!onRemovePerson);
  return (
    <div
      className="sa s-stack"
      data-testid="server-access"
      data-mode={view.mode}
    >
      <SectionCard>
        {leavers.length > 0 && (
          <div className="s-row sa-leavers">
            {leavers.map((r) => (
              <InlineNotice
                key={r.id}
                data-testid={`access-leaver-${r.id}`}
                tone="warning"
                title={txt.leaverTitle(
                  who(r),
                  (r.teams ?? []).join(listComma()),
                )}
                description={txt.leaverDetail(day(r.at))}
                actions={[
                  ...(canAllow
                    ? [
                        {
                          label: txt.allowAsPerson,
                          testId: `access-leaver-allow-${r.id}`,
                          onPress: () =>
                            void onAdd(
                              {
                                id: r.id,
                                login: r.login_hint ?? "",
                                name: r.name ?? "",
                              },
                              false,
                            ),
                        },
                      ]
                    : []),
                  ...(onForget && canWrite
                    ? [
                        {
                          label: txt.dismiss,
                          testId: `access-leaver-dismiss-${r.id}`,
                          onPress: () => onForget(r),
                        },
                      ]
                    : []),
                ]}
              />
            ))}
          </div>
        )}
        {githubSignIn &&
          (open ? (
            <p
              className="s-row sa-open"
              data-testid="access-open"
              data-settings-row="access-add"
              tabIndex={-1}
            >
              <Icon name="info" />
              {txt.open}
            </p>
          ) : (
            <div className="s-row" data-settings-row="access-add" tabIndex={-1}>
              <AddLogin
                rows={rows}
                teams={view.teams}
                disabled={!canWrite || !view.runtime_admission}
                reason={addReason}
                lookup={lookup}
                onAdd={onAdd}
                onAddTeam={onAddTeam}
              />
              {view.teams.map((t) => (
                <TeamLine
                  key={`${t.org_id}/${t.slug}`}
                  team={t}
                  members={
                    rows.filter(
                      (r) =>
                        r.team_state === "member" &&
                        r.teams?.includes(`${t.org}/${t.slug}`),
                    ).length
                  }
                  busy={teamPending[`${t.org_id}/${t.slug}`]}
                  locked={!canWrite || !onRemoveTeam}
                  onDetach={() => setDetaching(t)}
                />
              ))}
            </div>
          ))}
        {children}
      </SectionCard>
      <SectionSubhead
        aside={
          <Segmented
            data-testid="access-filter"
            label={txt.show}
            size="row"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: txt.all },
              { id: "joined", label: txt.joined(count("joined")) },
              { id: "allowed", label: txt.allowed(count("allowed")) },
              { id: "withdrawn", label: txt.withdrawn(count("withdrawn")) },
            ]}
          />
        }
      >
        {txt.people} <span className="s-count">{rows.length}</span>
      </SectionSubhead>
      <SectionCard>
        <ul
          className="sa-rows"
          data-testid="access-list"
          data-settings-row="access-people"
          tabIndex={-1}
        >
          {shown.map((r) => {
            const isOpen = opened === r.id;
            const facts = lineFacts(r, self);
            const missing = r.onboarding
              ? notHandedOver(r.onboarding).length
              : 0;
            const bodyId = `access-body-${r.id}`;
            return (
              <li
                key={r.id}
                className="sa-row"
                data-testid={`access-row-${r.id}`}
                data-state={unfinished(r) ? "unfinished" : stage(r)}
                data-pending={r.pending?.kind}
                data-admin={r.administrator_role?.state}
                data-self={r.id === self ? "" : undefined}
                data-open={isOpen ? "" : undefined}
              >
                <div className="sa-row-top">
                  <button
                    type="button"
                    className="sa-row-head"
                    data-testid={`access-open-${r.id}`}
                    aria-expanded={isOpen}
                    aria-controls={bodyId}
                    onClick={() => setOpened(isOpen ? undefined : r.id)}
                  >
                    <span className="sa-row-who">
                      <Who r={r} />
                      {r.name && <span className="sa-name">{r.name}</span>}
                    </span>
                    <span
                      className="sa-line"
                      data-testid={`access-line-${r.id}`}
                    >
                      <StateMark r={r} />
                      {facts.map((f) => (
                        <span key={f} className="sa-fact">
                          {factSeparator()}
                          {f}
                        </span>
                      ))}
                      {missing > 0 && (
                        <span className="sa-fact sa-warn">
                          {factSeparator()}
                          <Icon name="warning" />
                          {txt.missingRepos(missing)}
                        </span>
                      )}
                    </span>
                    <Icon
                      name="forward"
                      className={
                        isOpen ? "sa-chev ah-icon-expanded" : "sa-chev"
                      }
                    />
                  </button>
                  {r.pending?.kind === "uncertain" && (
                    <ControlButton
                      data-testid={`access-refresh-${r.id}`}
                      size="row"
                      variant="secondary"
                      onPress={onRefresh}
                    >
                      <Icon name="refresh" />
                      {txt.refresh}
                    </ControlButton>
                  )}
                </div>
                {problem?.id === r.id && !r.pending && (
                  <p className="sa-bad sa-row-problem" role="alert">
                    <Icon name="warning" />
                    {problem.text}
                  </p>
                )}
                {isOpen && (
                  <div className="sa-row-body" id={bodyId} data-testid={bodyId}>
                    <Details r={r} reasons={reasons} size={homeSize?.[r.id]} />
                    <RemovalFacts r={r} />
                    {r.id === self ? (
                      <p
                        className="sa-note"
                        data-testid={`access-note-${r.id}`}
                      >
                        {txt.selfNote}
                      </p>
                    ) : r.source === "operator" ? (
                      <p
                        className="sa-note"
                        data-testid={`access-note-${r.id}`}
                      >
                        {txt.operatorNote}
                      </p>
                    ) : null}
                    {r.id !== self && (
                      <RowActions
                        r={r}
                        locked={!canWrite}
                        open={open}
                        addLocked={
                          !view.runtime_admission && !r.id.startsWith("oidc:")
                        }
                        remove={removable(r)}
                        onGrant={onRole && setGranting}
                        onRevoke={onRole && ((x) => onRole(x, false))}
                        onRestore={restore}
                        onCancelRemoval={onCancelRemoval}
                        onRemove={setRemoving}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
          {!shown.length && <li className="sa-row sa-muted">{txt.nobody}</li>}
        </ul>
        {problem && !rows.some((r) => r.id === problem.id) && (
          <p className="s-row sa-bad" role="alert" data-testid="access-problem">
            <Icon name="warning" />
            {problem.text}
          </p>
        )}
      </SectionCard>
      {removing && (
        <RemoveDialog
          key={removing.id}
          r={removing}
          {...removable(removing)}
          size={homeSize?.[removing.id] ?? ""}
          onAccess={(keepAccount) => onRemove(removing, keepAccount)}
          onPerson={(when, login) => onRemovePerson?.(removing, when, login)}
          onClose={() => setRemoving(undefined)}
        />
      )}
      {detaching && onRemoveTeam && (
        <DetachDialog
          team={detaching}
          onConfirm={() => onRemoveTeam(detaching)}
          onClose={() => setDetaching(undefined)}
        />
      )}
      {granting && onRole && (
        <GrantDialog
          r={granting}
          onConfirm={() => onRole(granting, true)}
          onClose={() => setGranting(undefined)}
        />
      )}
    </div>
  );
}

```
