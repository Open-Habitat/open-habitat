import {
  Fragment,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Dialog as AriaDialog,
  RadioGroup as AriaRadioGroup,
  Heading,
  Modal,
  ModalOverlay,
  Radio,
} from "react-aria-components";
import { Callout } from "./Callout";
import {
  ServiceFailureRow,
  type ServiceFailureStatus,
} from "./ServiceFailureRow";
import { Surface } from "./Surface";
import "./Integrations.css";
import type { GiteaCheck, GiteaConnection } from "../app/gitea";
import type { GitLabAPI, GitLabConnection } from "../app/gitlab";
import {
  type Access,
  type Account,
  type AppleService,
  accountKey,
  appleGroups,
  appleServiceOf,
  appleServices,
  type CloudLimit,
  clockTime,
  connectionRow,
  type Folder,
  type Grant,
  gigabytes,
  type IntegrationList,
  type Level,
  type LoginView,
  listedProvider,
  type MicrosoftApproval,
  type MicrosoftLimit,
  minutesLeft,
  needsSignIn,
  type Organisation,
  type PasswordAccount,
  type Provider,
  type ProviderId,
  providerStop,
  redirectMatches,
  type Service,
  type ServiceId,
  type ServiceState,
  type SyncFailure,
  type SyncProgress,
  safeHttps,
  selectedBytes,
  syncedTime,
} from "../app/integrations";
import { microsoftLevels } from "../app/siteRules";
import { formatDate, liveText } from "../i18n";
import {
  factSeparator,
  fullStop,
  gapAfter,
  listComma,
  sentences,
} from "../i18n/facts";
import { askAdminText } from "../text/askAdmin";
import { atlassianText } from "../text/atlassian";
import { integrationsText } from "../text/integrations";
import { iprallyText } from "../text/iprally";
import { microsoftLevelsText } from "../text/microsoftLevels";
import { siteRulesText } from "../text/siteRules";
import { trelloText } from "../text/trello";
import { zoomText } from "../text/zoom";
import { ControlButton, controlClassName, Segmented } from "./ControlElements";
import { type CopyMessage, CopyMessageBox } from "./CopyMessageBox";
import { GiteaCard } from "./GiteaConnection";
import { GitLabCard, type GitLabTokenView } from "./GitLabConnection";
import {
  GoogleNote,
  GoogleWaitHelp,
  GrantSummary,
  googleStopText,
} from "./GoogleConnectHelp";
import { Icon, type IconName } from "./Icon";
import { MicrosoftPin } from "./MicrosoftPin";
import { Checkbox, TextField } from "./Primitives";

const txt = liveText(integrationsText);
const ask = liveText(askAdminText);
const microsoftText = liveText(microsoftLevelsText);
const rules = liveText(siteRulesText);
const microsoftSitePaused = (a: Account) =>
  a.services.some(
    (s) => s.state === "paused" && s.failure === "microsoft_site_rule",
  );
const cloudSitePaused = (a: Account) =>
  a.services.some(
    (s) => s.state === "paused" && s.failure === "cloud_site_rule",
  );

/** Microsoft serves several organisations here, so the person chooses one
 * and every connection names its own. With one, nothing changes. */
export const severalOrganisations = (provider?: Provider) =>
  (provider?.organisations?.length ?? 0) > 1;

/** An organisation's name as people see it: the allowed list's label. */
export function organisationLabel(
  tenant: string | undefined,
  provider?: Provider,
  listed?: string,
): string {
  const org = provider?.organisations?.find((o) => o.tenant_id === tenant);
  if (listed) return listed;
  if (org?.label) return org.label;
  if (org?.own) return txt.org.server;
  return txt.org.unnamed((tenant ?? "").slice(0, 8));
}

/** A Microsoft connection without a mailbox in its organisation (a guest's,
 * usually) has only its files: the card says the rest is not there. */
const filesOnly = (account: Account) =>
  account.provider === "microsoft" &&
  !account.services.some((s) =>
    ["mail", "calendar", "contacts"].includes(s.id),
  );

// Asetukset › Tiedot agenteille (formerly Integraatiot) in the accepted "Tili" direction (ADR 0026,
// proto-integrations): one card per provider account with its services
// inside, sign-in in a dialog whose steps each take their own row, and the
// agent-exposure warning both before sign-in and beside the accounts. These
// components draw what the app layer hands them and return intents.

type Copy = {
  name: string;
  mark: string;
  tone: 1 | 2 | 3;
  /** Where the person signs in, as a sentence subject: "Google". */
  site: string;
  /** Genitive: "Googlen". */
  gen: string;
  /** Illative: "Googleen". */
  ill: string;
};

const providerMarks: Record<ProviderId, Pick<Copy, "mark" | "tone">> = {
  google: { mark: "G", tone: 1 },
  microsoft: { mark: "M", tone: 2 },
  imap: { mark: "@", tone: 3 },
  caldav: { mark: "C", tone: 3 },
  carddav: { mark: "C", tone: 3 },
  dropbox: { mark: "D", tone: 3 },
  apple: { mark: "iC", tone: 3 },
  gitea: { mark: "Gt", tone: 3 },
  gitlab: { mark: "GL", tone: 2 },
  atlassian: { mark: "A", tone: 2 },
  trello: { mark: "T", tone: 1 },
  iprally: { mark: "IP", tone: 2 },
  zoom: { mark: "Z", tone: 2 },
};

/** Each provider's names in the current language, with its letter tile. */
export const providerCopy = new Proxy({} as Record<ProviderId, Copy>, {
  get: (_target, id: ProviderId) =>
    providerMarks[id] && { ...providerMarks[id], ...txt.providers[id] },
});

const serviceIcons: Record<ServiceId, IconName> = {
  mail: "mail",
  calendar: "calendar",
  contacts: "contacts",
  drive: "folder",
  onedrive: "folder",
  sharepoint: "folder",
  dropbox: "folder",
  git: "branch",
  jira: "branch",
  confluence: "folder",
  trello: "grid",
  teams: "message",
  patents: "search",
  meetings: "calendar",
};

const fileServices: ServiceId[] = [
  "drive",
  "onedrive",
  "sharepoint",
  "dropbox",
];

export function serviceName(provider: ProviderId, id: ServiceId): string {
  return txt.services[provider]?.[id] ?? id;
}

function CloudFolderHint() {
  return <p className="ig-meta">{txt.cloudFolder}</p>;
}

/** What a narrower grant lets agents do with a service, in the person's
 * terms; the full level is described by what the agent gets. */
function narrower(service: Service): string | null {
  const file = fileServices.includes(service.id);
  if (service.id === "teams")
    return service.access === "none"
      ? txt.teamsNotGranted
      : service.access === "read"
        ? txt.teamsRead
        : null;
  switch (service.access) {
    case "none":
      return txt.notGranted;
    case "drafts":
      return txt.drafts;
    case "read":
      return file
        ? txt.readFiles
        : service.id === "mail"
          ? txt.readMail
          : service.id === "calendar"
            ? txt.readCalendar
            : txt.readOnly;
  }
  return null;
}

// ---------- Account levels ----------

type LevelCopy = { name: string; sum: string };

/** The levels of the providers that offer a choice, as the person reads
 * them: each is a boundary the provider itself enforces. */
const levelCopy = new Proxy(
  {} as Partial<Record<ProviderId, Partial<Record<Level, LevelCopy>>>>,
  {
    get: (_target, provider: string) => txt.levels[provider],
    ownKeys: () => Object.keys(txt.levels),
    getOwnPropertyDescriptor: (_target, provider: string) =>
      provider in txt.levels
        ? { enumerable: true, configurable: true, value: txt.levels[provider] }
        : undefined,
  },
);

export const levelName = (provider: ProviderId, level: Level) =>
  levelCopy[provider]?.[level]?.name ?? level;

/** What a level promises a service: nosend is full but for sending
 * messages (mail and Teams), and drafts sends nothing, so everything but
 * mail is read only. */
function levelAccess(level: Level, service: ServiceId): Access {
  if (level === "full" || level === "app_folder") return "full";
  if (service === "teams") return "read";
  if ((level === "drafts" || level === "nosend") && service === "mail")
    return "drafts";
  if (level === "nosend") return "full";
  return "read";
}

/** What agents may do with a service at a level, before signing in. */
function levelAbility(
  provider: ProviderId,
  level: Level,
  service: ServiceId,
): string {
  const access = levelAccess(level, service);
  // Microsoft's files are searched and fetched, never synced at connection.
  if (provider === "microsoft" && fileServices.includes(service))
    return access === "full" ? txt.onDemandFilesWrite : txt.onDemandFiles;
  if (fileServices.includes(service)) {
    if (level === "app_folder") return txt.appFolder;
    return access === "full" ? txt.syncBoth : txt.mirror;
  }
  if (access === "full")
    return service === "mail"
      ? txt.mailFull
      : service === "calendar"
        ? txt.calendarFull
        : service === "teams"
          ? txt.teamsFull
          : txt.full;
  return narrower({ id: service, state: "ok", access }) ?? txt.readOnly;
}

/** The level the grant amounts to. A limited grant leaves out whole services;
 * the grant notice has the details. Null when the grant cannot be read. */
export function accountLevel(
  account: Account,
): { text: string; full: boolean } | null {
  if (!levelCopy[account.provider]) return null;
  if (account.services.some((s) => s.access === "none"))
    return { text: txt.limited, full: false };
  if (account.level)
    return {
      text: levelName(account.provider, account.level),
      full: account.level === "full",
    };
  const shown = account.services.filter((s) => s.access);
  if (!shown.length) return null;
  const levels = Object.keys(levelCopy[account.provider] ?? {}) as Level[];
  const match = levels.find(
    (l) =>
      l !== "app_folder" &&
      shown.every((s) => s.access === levelAccess(l, s.id)),
  );
  return match
    ? { text: levelName(account.provider, match), full: match === "full" }
    : { text: txt.custom, full: false };
}

/** The account's level as a pill: a full grant in the warning tone, a
 * narrower one in the accent. */
function LevelPill({ account }: { account: Account }) {
  const level = accountLevel(account);
  if (!level) return null;
  return (
    <span
      className={`ig-lv ${level.full ? "full" : "narrow"}`}
      data-testid="integration-account-level"
      data-level={account.level ?? "custom"}
    >
      <Icon className="ig-lv-icon" name={level.full ? "key" : "lock"} />
      {level.text}
    </span>
  );
}

/** What a narrower grant leaves out of a service, as a phrase. */
function missingOf({ service, name }: AccountServiceRow): string | null {
  switch (service.access) {
    case "none":
      return name;
    case "drafts":
      return txt.missingSend(name);
    case "read":
      return txt.missingEdit(name);
  }
  return null;
}

/** A scope as the provider's documentation names it: Google's without its
 * common address prefix. */
const scopeName = (scope: string) =>
  scope.replace(/^https:\/\/www\.googleapis\.com\/auth\//, "");

/** Which half of Teams a read or full grant leaves out: Chat.Read reads
 * chats, ChannelMessage.Read.All channel messages. */
function teamsHalf(grant?: Account["grant"]): string | null {
  if (!grant) return null;
  const chats = grant.granted.includes("Chat.Read");
  const channels = grant.granted.includes("ChannelMessage.Read.All");
  if (chats && !channels) return txt.teamsChatsOnly;
  if (channels && !chats) return txt.teamsChannelsOnly;
  return null;
}

/** What the agent gets from a service, in a sentence. */
function gets(
  provider: ProviderId,
  service: Service,
  grant?: Account["grant"],
): ReactNode {
  if (service.state === "paused")
    return service.directory
      ? txt.folder(<code>{service.directory}</code>)
      : null;
  if (
    provider === "microsoft" &&
    service.access === "none" &&
    service.id !== "teams"
  )
    return null; // The row already says "Not in use"; do not guess why.
  if (service.id === "teams" && service.access && service.access !== "none") {
    const half = teamsHalf(grant);
    const what = service.access === "full" ? txt.teamsFull : txt.teamsRead;
    return half ? `${what} ${half}` : what;
  }
  if (service.access === "read" && service.directory)
    return txt.readFolder(<code>{service.directory}</code>);
  // Microsoft files that no earlier sync keeps here are reached on demand.
  if (
    provider === "microsoft" &&
    fileServices.includes(service.id) &&
    !service.directory &&
    service.access !== "none"
  )
    return service.access === "full"
      ? txt.onDemandFilesWrite
      : txt.onDemandFiles;
  const limited = narrower(service);
  if (limited) return limited;
  if (service.directory) return txt.folder(<code>{service.directory}</code>);
  if (provider === "imap" || (provider === "apple" && service.id === "mail"))
    return txt.himalaya(<code>himalaya</code>);
  return txt.skill;
}

export function ProviderMark({
  provider,
  small,
}: {
  provider: ProviderId;
  small?: boolean;
}) {
  const copy = providerCopy[provider];
  return <LetterMark mark={copy.mark} tone={copy.tone} small={small} />;
}

/** The settings page a provider's accounts are on, as a person reads it
 * (Asetukset › …). */
export const settingsPlace = (provider: ProviderId) =>
  provider === "gitea" || provider === "gitlab"
    ? txt.codeHosts
    : txt.dataForAgents;

/** A service's letter tile, shared by every settings page that lists
 * outside accounts (GitHub, AI subscriptions and keys, data sources). Tone 0
 * is the neutral tile. */
export function LetterMark({
  mark,
  tone,
  small,
}: {
  mark: string;
  tone: 0 | 1 | 2 | 3;
  small?: boolean;
}) {
  return (
    <span
      className={`ig-mark ig-tone-${tone}${small ? " sm" : ""}`}
      aria-hidden="true"
    >
      {mark}
    </span>
  );
}

/** The page's warning: what agents can do with what the services granted,
 * and what the grant, the only real limit, does not prevent. */
export function GrantLimits() {
  return (
    <Callout
      tone="warning"
      icon="shield"
      role="note"
      className="ig-warn"
      data-testid="integration-limits"
      title={txt.limitsLead}
    >
      <p>{txt.limitsBody}</p>
      <ul>
        <li>{txt.limitHome}</li>
        <li>{txt.limitTell}</li>
        <li>{txt.limitModes}</li>
      </ul>
    </Callout>
  );
}

type AccountServiceRow = { service: Service; name: string };

function accountServiceRows(account: Account): AccountServiceRow[] {
  const oneDrive =
    account.provider === "microsoft" &&
    account.services.find((s) => s.id === "onedrive");
  const sharePoint =
    oneDrive && account.services.find((s) => s.id === "sharepoint");
  // One on-demand file tool serves both. Keep distinct rows when an old sync
  // or a different status gives the person something separate to act on.
  const merged =
    oneDrive &&
    sharePoint &&
    oneDrive.access === sharePoint.access &&
    oneDrive.state === sharePoint.state &&
    ![oneDrive, sharePoint].some(
      (s) => s.directory || s.progress || s.last_synced_at || s.failure,
    );
  return account.services
    .filter((s) => !merged || s.id !== "sharepoint")
    .map((service) => ({
      service,
      name:
        service === oneDrive && sharePoint && !merged
          ? txt.oneDrive
          : serviceName(account.provider, service.id),
    }));
}

const microsoftScopeFamilies: Partial<Record<ServiceId, string[]>> = {
  onedrive: ["Files.", "Sites."],
  sharepoint: ["Files.", "Sites."],
  mail: ["Mail."],
  calendar: ["Calendars."],
  contacts: ["Contacts."],
  teams: ["Chat.", "ChatMessage.", "ChannelMessage."],
};

/** Which permissions are unavailable and what the person can do next. */
function GrantNotice({
  account,
  rows,
  canReconnect,
}: {
  account: Account;
  rows: AccountServiceRow[];
  canReconnect: boolean;
}) {
  const scopes = account.grant?.not_granted;
  if (!scopes?.length) return null;
  const microsoft = account.provider === "microsoft";
  const missing = rows
    .filter(
      ({ service }) =>
        !microsoft ||
        scopes.some((scope) =>
          (microsoftScopeFamilies[service.id] ?? []).some((prefix) =>
            scope.startsWith(prefix),
          ),
        ),
    )
    .map(missingOf)
    .filter((m): m is string => !!m);
  if (missing.length === 0 && !microsoft) return null;
  return (
    <p
      className="ig-notice"
      role="status"
      data-testid="integration-account-narrowed"
    >
      <Icon name="info" />
      <span>
        {microsoft
          ? txt.narrowedMicrosoft(missing.join(listComma()), canReconnect)
          : txt.narrowedSelf(missing.join(listComma()))}
      </span>
    </p>
  );
}

/** The grant in the provider's own names, for IT and for checking. */
function GrantList({ grant, microsoft }: { grant: Grant; microsoft: boolean }) {
  return (
    <details className="ig-grant" data-testid="integration-grant">
      <summary>{txt.granted(grant.granted.length)}</summary>
      <ul>
        {grant.granted.map((s) => (
          <li key={s}>
            <Icon name="check" />
            <code title={s}>{scopeName(s)}</code>
          </li>
        ))}
        {grant.not_granted.map((s) => (
          <li key={s} className="miss" data-testid="integration-not-granted">
            <span aria-hidden="true">–</span>
            <code title={s}>{scopeName(s)}</code>
            <span>
              {microsoft ? txt.permissionUnavailable : txt.askedNotGranted}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The agent-exposure warning: it informs, it is not a permission system. */
export function AgentWarning() {
  return (
    <Callout
      tone="warning"
      icon="shield"
      role="note"
      className="ig-warn"
      title={txt.warnLead}
    >
      <p>{txt.warnBody}</p>
    </Callout>
  );
}

const stateText = new Proxy({} as Record<ServiceState, string>, {
  get: (_target, state: string) => txt.state[state],
});

const failureText = new Proxy({} as Record<SyncFailure, string>, {
  get: (_target, failure: string) => txt.failure[failure],
});

// Why an account could not follow the server's current application. Every
// service carries the same reason; the card says it once.
const alignmentHelp: Partial<Record<SyncFailure, (name: string) => string>> = {
  app_changed: (name) => txt.appChanged(name),
  tenant_removed: (name) => txt.tenantRemoved(name),
  outside_tenant: (name) => txt.outsideTenant(name),
};

// What a failed ordinary pass asks of the person. Retried failures need
// nothing; the two native safeguards wait for someone to look.
const failureHelp = new Proxy({} as Partial<Record<SyncFailure, string>>, {
  get: (_target, failure: string) =>
    ({
      not_chosen: txt.notChosenHelp,
      delete_limit: txt.deleteLimitHelp,
      needs_resync: txt.resyncHelp,
    })[failure],
});

function SyncProgressStatus({ progress: p }: { progress: SyncProgress }) {
  return (
    <span
      data-testid="integration-sync-progress"
      className="ig-sync-progress"
      role="status"
    >
      {txt.batch}
      {gapAfter(txt.batch)}
      {p.phase === "inventory"
        ? txt.inventory
        : p.phase === "preparing"
          ? txt.preparing
          : txt.copying}
      {factSeparator()}
      {txt.elapsed(minutesLeft(p.elapsed_seconds))}
      {p.total_bytes > 0 && (
        <>
          {" "}
          · {gigabytes(p.bytes)} / {gigabytes(p.total_bytes)}
        </>
      )}
      {p.total_files > 0 && (
        <>
          {factSeparator()}
          {txt.files(p.files, p.total_files)}
        </>
      )}
      {p.total_bytes > 0 && (
        <span className="ig-bar" aria-hidden="true">
          <span
            style={{
              width: `${Math.min(100, (100 * p.bytes) / p.total_bytes)}%`,
            }}
          />
        </span>
      )}
    </span>
  );
}

function serviceFailureStatus(
  service: Service,
  checking: boolean,
): ServiceFailureStatus | undefined {
  if (checking || service.access === "none") return;
  if (
    service.failure &&
    (alignmentHelp[service.failure] ||
      failureHelp[service.failure] ||
      service.failure === "quota_insufficient" ||
      service.failure === "all_changed")
  )
    return;
  switch (service.state) {
    case "sync_restarting":
      return "handling";
    case "sync_failed":
      if (
        service.failure === "remote_unreachable" ||
        service.failure === "pass_failed"
      )
        return "handling";
      if (
        !service.failure ||
        service.failure === "initial_sync_incomplete" ||
        service.failure === "initial_sync_resume_failed" ||
        service.failure === "quota_unavailable"
      )
        return "waiting";
      return;
    case "login_expired":
    case "credentials_rejected":
      return "waiting";
    case "unreachable":
      return "info";
  }
}

function ServiceStatus({
  service,
  checking,
  renewsOnUse = false,
}: {
  service: Service;
  checking: boolean;
  /** A native Pi MCP access that ended with a refresh token held: the
   * state is unverified because nothing refreshed it yet, not unknown. */
  renewsOnUse?: boolean;
}) {
  if (checking)
    return (
      <span className="ig-st">
        <span className="ig-spin" aria-hidden="true" />
        {txt.checking}
      </span>
    );
  if (service.access === "none")
    return (
      <span
        data-testid="integration-service-state"
        data-state={service.state}
        data-access="none"
        className="ig-st"
      >
        <Icon name="cross" />
        {txt.notInUse}
      </span>
    );
  // Files the person left out are a choice, not a fault.
  const bad =
    [
      "credentials_rejected",
      "login_expired",
      "quota_full",
      "sync_failed",
    ].includes(service.state) && service.failure !== "not_chosen";
  const renewing = renewsOnUse && service.state === "unknown";
  const warn =
    !renewing &&
    ["unreachable", "sync_restarting", "unknown"].includes(service.state);
  // An ok file service with a pass running is syncing right now.
  const passing = service.state === "ok" && !!service.progress;
  const text =
    service.failure === "quota_insufficient" &&
    service.needed_bytes !== undefined &&
    service.free_bytes !== undefined
      ? txt.quotaNeeded(
          gigabytes(service.needed_bytes),
          gigabytes(service.free_bytes),
        )
      : service.failure
        ? failureText[service.failure]
        : passing
          ? txt.syncingNow
          : service.state === "ok" && service.directory
            ? txt.syncingAlways
            : renewing
              ? txt.signIn.renewsState
              : stateText[service.state];
  const status = serviceFailureStatus(service, checking);
  if (status) {
    return (
      <ServiceFailureRow
        data-testid="integration-service-state"
        data-state={service.state}
        data-failure={service.failure}
        status={status}
        message={text}
        detail={
          service.state === "sync_failed"
            ? service.failure === "initial_sync_incomplete" ||
              service.failure === "initial_sync_resume_failed"
              ? txt.initialHelp
              : service.failure === "quota_unavailable"
                ? txt.quotaRetry
                : !service.failure
                  ? txt.retryHelp
                  : failureHelp[service.failure]
            : undefined
        }
      />
    );
  }
  return (
    <span
      data-testid="integration-service-state"
      data-state={service.state}
      data-failure={service.failure}
      className={`ig-st${bad ? " bad" : warn ? " warn" : service.state === "ok" ? " ok" : ""}`}
    >
      <Icon
        name={
          bad || warn
            ? "warning"
            : service.failure === "not_chosen"
              ? "info"
              : service.state === "pending_first_sync"
                ? "clock"
                : service.state === "syncing" || passing || renewing
                  ? "refresh"
                  : "check"
        }
      />
      {text}
    </span>
  );
}

/** When the stored access ends, as a date and time in the person's
 * language. */
function signInTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return formatDate(d, {
    day: "numeric",
    month: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function signInEnded(account: Account, now = Date.now()): boolean {
  const end = account.sign_in && Date.parse(account.sign_in.expires_at);
  return !!end && end <= now;
}

/** An ended access Pi holds a refresh token for. */
function renewsOnUse(account: Account): boolean {
  return !!account.sign_in?.renews && signInEnded(account);
}

/** A native Pi MCP connection's stored access: until when it holds and
 * whether it renews by itself, read without refreshing it. An access that
 * ended without a refresh token is already a sign-in to renew. */
function SignInLine({ account }: { account: Account }) {
  const s = account.sign_in;
  if (!s) return null;
  const when = signInTime(s.expires_at);
  if (!when) return null;
  const ended = signInEnded(account);
  if (ended && !s.renews) return null;
  return (
    <p
      className="ig-meta ig-signin"
      data-testid="integration-sign-in"
      data-renews={s.renews}
      data-ended={ended}
    >
      {s.renews
        ? ended
          ? txt.signIn.renewsEnded(when, providerCopy[account.provider].site)
          : txt.signIn.renewsUntil(when)
        : txt.signIn.endsAt(when)}
    </p>
  );
}

export function AccountCard({
  account,
  checking,
  onCheck,
  onSignInAgain,
  onSending,
  onChangeLevel,
  onStopSync,
  onRemove,
  unavailable,
  organisation,
  pinCSRF,
  pinPaused,
  microsoftLimit,
  cloudLimit,
}: {
  account: Account;
  microsoftLimit?: MicrosoftLimit;
  cloudLimit?: CloudLimit;
  pinCSRF?: string;
  /** A site rule has paused folder sync. */
  pinPaused?: boolean;
  /** The connection's organisation, where the server serves several. */
  organisation?: string;
  /** Signs the account in again at another level. */
  onChangeLevel?: () => void;
  /** Why the provider is out of use on this server; the account's own
   * native login is kept, but nothing reaches or refreshes it meanwhile. */
  unavailable?: Provider["unavailable_reason"];
  checking: boolean;
  onCheck: () => void;
  onSignInAgain?: () => void;
  onSending?: () => void;
  onStopSync?: () => void;
  onRemove: () => void;
}) {
  const copy = providerCopy[account.provider];
  const rows = accountServiceRows(account);
  const pin =
    pinCSRF && account.provider === "microsoft" && account.tenant_id
      ? rows.some(({ service }) => service.id === "sharepoint")
        ? "sharepoint"
        : "onedrive"
      : undefined;
  const row = connectionRow(
    account.provider,
    account.address,
    ...(account.tenant_id ? [account.tenant_id] : []),
  );
  return (
    <Surface
      as="article"
      pad="none"
      id={row}
      data-settings-row={row}
      tabIndex={-1}
      data-testid={`integration-account-${account.provider}`}
      className="ig-card"
      data-tenant={account.tenant_id}
      aria-label={[copy.name, accountTitle(account), organisation]
        .filter(Boolean)
        .join(factSeparator())}
    >
      <div className="ig-acc">
        <ProviderMark provider={account.provider} />
        <div>
          <span className="ig-rn">{copy.name}</span>
          <span className="ig-meta">{accountTitle(account)}</span>
          {organisation ? (
            <span
              className="ig-meta ig-cardorg"
              data-testid="integration-account-organisation"
            >
              {organisation}
            </span>
          ) : null}
        </div>
        <LevelPill account={account} />
        {(account.provider === "imap" ||
          needsSignIn(account) ||
          // An ended native MCP access can be renewed now instead of at the
          // next use; the sign-in refreshes it without a browser step when
          // the provider still accepts the refresh token.
          renewsOnUse(account) ||
          // A new sign-in can request permissions missing from this connection.
          ((account.provider === "google" ||
            account.provider === "microsoft") &&
            !!account.grant?.not_granted.length)) &&
        onSignInAgain &&
        !account.identity_pending ? (
          <ControlButton
            data-testid="integration-reauth"
            size="row"
            variant={
              account.provider === "imap" && !needsSignIn(account)
                ? "quiet"
                : "primary"
            }
            onPress={onSignInAgain}
          >
            {account.provider === "imap" ? txt.changePassword : txt.signInAgain}
          </ControlButton>
        ) : null}
        {onSending && (
          <ControlButton
            data-testid="integration-sending-open"
            size="row"
            variant="quiet"
            onPress={onSending}
          >
            {txt.sendingSettings}
          </ControlButton>
        )}
        {onChangeLevel && !account.identity_pending ? (
          <ControlButton
            data-testid="integration-change-level"
            size="row"
            variant="secondary"
            onPress={onChangeLevel}
          >
            {txt.changeLevel}
          </ControlButton>
        ) : null}
        <ControlButton
          data-testid="integration-recheck"
          size="row"
          variant="quiet"
          isDisabled={checking}
          onPress={onCheck}
        >
          <Icon name="refresh" />
          {txt.check}
        </ControlButton>
        <ControlButton
          data-testid="integration-remove-open"
          size="row"
          variant="quiet"
          onPress={onRemove}
        >
          {txt.remove}
        </ControlButton>
      </div>
      {cloudLimit && cloudSitePaused(account) ? (
        <ServiceFailureRow
          className="ig-service-notice"
          announce="status"
          data-testid="integration-cloud-paused"
          status="info"
          message={rules.cloud.paused(rules.cloud[cloudLimit])}
        />
      ) : microsoftLimit && microsoftSitePaused(account) ? (
        <ServiceFailureRow
          className="ig-service-notice"
          announce="status"
          data-testid="integration-microsoft-paused"
          status="info"
          message={rules.microsoft.paused(rules.microsoft[microsoftLimit])}
        />
      ) : unavailable ? (
        <ServiceFailureRow
          className="ig-service-notice"
          announce="status"
          data-testid="integration-account-unavailable"
          status="info"
          message={
            unavailable === "app_credentials_required"
              ? txt.appCredentialsMissing(copy.name)
              : unavailable === "site_rule"
                ? txt.rulePausesAccount
                : txt.toolMissing(copy.name)
          }
        />
      ) : null}
      {(() => {
        const reason = account.services.find(
          (s) =>
            s.state === "login_expired" &&
            s.failure &&
            alignmentHelp[s.failure],
        )?.failure;
        return reason ? (
          <p
            className="ig-notice"
            role="status"
            data-testid="integration-account-alignment"
            data-reason={reason}
          >
            <Icon name="warning" />
            <span>{alignmentHelp[reason]?.(copy.name)}</span>
          </p>
        ) : null;
      })()}
      {account.identity_pending && (
        <p
          className="ig-notice"
          role="status"
          data-testid="integration-identity-pending"
        >
          {txt.dropboxIdentityPending}
        </p>
      )}
      {!cloudSitePaused(account) && !microsoftSitePaused(account) && (
        <GrantNotice
          account={account}
          rows={rows}
          canReconnect={!!onSignInAgain}
        />
      )}
      <SignInLine account={account} />
      {rows.map(({ service: s, name }) => (
        <Fragment key={s.id}>
          <div
            data-testid={`integration-service-${s.id}`}
            data-access={s.access}
            className={
              serviceFailureStatus(s, checking)
                ? "ig-svc ig-svc-failure"
                : "ig-svc"
            }
          >
            <span className="ig-ic sm">
              <Icon name={serviceIcons[s.id]} />
            </span>
            <div>
              <span className="ig-rn">{name}</span>
              <span className="ig-meta">
                {gets(account.provider, s, account.grant)}
              </span>
              {s.progress &&
                !(
                  s.state === "sync_failed" && s.progress.phase === "inventory"
                ) && <SyncProgressStatus progress={s.progress} />}
              {s.state === "syncing" && onStopSync && (
                <ControlButton
                  data-testid="integration-sync-stop"
                  size="row"
                  variant="quiet"
                  onPress={onStopSync}
                >
                  {txt.stopSync}
                </ControlButton>
              )}
              {!serviceFailureStatus(s, checking) &&
                (s.state === "sync_restarting" || s.state === "sync_failed") &&
                s.failure &&
                failureHelp[s.failure] && (
                  <span className="ig-meta">{failureHelp[s.failure]}</span>
                )}
              {!serviceFailureStatus(s, checking) &&
                s.state === "sync_failed" &&
                !failureHelp[s.failure ?? "pass_failed"] && (
                  <span className="ig-meta">
                    {s.failure === "initial_sync_incomplete" ||
                    s.failure === "initial_sync_resume_failed"
                      ? txt.initialHelp
                      : s.failure
                        ? txt.quotaHelp
                        : txt.retryHelp}
                  </span>
                )}
            </div>
            <div className="ig-sv">
              <ServiceStatus
                service={s}
                checking={checking}
                renewsOnUse={renewsOnUse(account)}
              />
              {checking || s.access === "none" ? null : s.directory ? (
                // A file service's moving clock is its last successful pass,
                // not the status check: only that says the files sync.
                <span data-testid="integration-last-synced" className="ig-meta">
                  {s.last_synced_at && syncedTime(s.last_synced_at) ? (
                    <>
                      {txt.synced}{" "}
                      <time dateTime={s.last_synced_at}>
                        {syncedTime(s.last_synced_at)}
                      </time>
                    </>
                  ) : (
                    txt.notSynced
                  )}
                </span>
              ) : // Not checked now: a check time would say it was.
              s.state !== "pending_first_sync" &&
                s.state !== "paused" &&
                clockTime(account.checked_at) ? (
                <span data-testid="integration-checked-at" className="ig-meta">
                  {txt.checkedAt(clockTime(account.checked_at) ?? "")}
                </span>
              ) : null}
            </div>
          </div>
          {pin === s.id && pinCSRF && (
            <MicrosoftPin
              key={pinCSRF}
              account={`${account.address}~${account.tenant_id}`}
              csrf={pinCSRF}
              paused={pinPaused || microsoftSitePaused(account)}
              onSignInAgain={onSignInAgain}
              canAdd={
                !unavailable &&
                !microsoftSitePaused(account) &&
                !needsSignIn(account) &&
                account.services.some(
                  (service) =>
                    (service.id === "onedrive" ||
                      service.id === "sharepoint") &&
                    service.access !== "none",
                )
              }
            />
          )}
        </Fragment>
      ))}
      {filesOnly(account) ? (
        <p className="ig-meta ig-offnote" data-testid="integration-files-only">
          {account.services.some((s) => s.id === "teams")
            ? txt.org.guestOff
            : txt.org.guestOffTeams}
        </p>
      ) : null}
      {account.grant ? (
        <GrantList
          grant={account.grant}
          microsoft={account.provider === "microsoft"}
        />
      ) : null}
    </Surface>
  );
}

/** One Apple ID's card: the iCloud services its ordinary imap, caldav and
 * carddav accounts give, one renewal for the one app-specific password,
 * and the services not yet connected. */
export function AppleCard({
  appleId,
  accounts,
  checking,
  onCheck,
  onRenew,
  onAdd,
  onRemove,
}: {
  appleId: string;
  accounts: Account[];
  checking: boolean;
  onCheck: () => void;
  onRenew?: () => void;
  onAdd?: (missing: AppleService[]) => void;
  onRemove: () => void;
}) {
  const missing = appleServices.filter(
    (s) => !accounts.some((a) => appleServiceOf(a) === s),
  );
  const rejected = accounts.some(needsSignIn);
  const row = connectionRow("apple", appleId);
  return (
    <Surface
      as="article"
      pad="none"
      id={row}
      data-settings-row={row}
      tabIndex={-1}
      data-testid="integration-apple-card"
      className="ig-card"
      aria-label={`${providerCopy.apple.name} · ${appleId}`}
    >
      <div className="ig-acc">
        <ProviderMark provider="apple" />
        <div>
          <span className="ig-rn">{providerCopy.apple.name}</span>
          <span className="ig-meta">{appleId}</span>
        </div>
        {rejected && onRenew ? (
          <ControlButton
            data-testid="integration-apple-renew"
            size="row"
            variant="primary"
            onPress={onRenew}
          >
            {txt.newPassword}
          </ControlButton>
        ) : null}
        <ControlButton
          data-testid="integration-recheck"
          size="row"
          variant="quiet"
          isDisabled={checking}
          onPress={onCheck}
        >
          <Icon name="refresh" />
          {txt.check}
        </ControlButton>
        <ControlButton
          data-testid="integration-remove-open"
          size="row"
          variant="quiet"
          onPress={onRemove}
        >
          {txt.remove}
        </ControlButton>
      </div>
      {accounts.some((a) => a.services[0]?.state === "paused") ? (
        <ServiceFailureRow
          className="ig-service-notice"
          announce="status"
          data-testid="integration-account-unavailable"
          status="info"
          message={txt.rulePausesAccount}
        />
      ) : null}
      {rejected && !checking ? (
        <p className="ig-why" data-testid="integration-apple-why">
          {txt.appleWhy}
        </p>
      ) : null}
      {accounts.map((a) => {
        const service = appleServiceOf(a);
        const s = a.services[0];
        if (!service || !s) return null;
        return (
          <div
            data-testid={`integration-service-${service}`}
            className={
              serviceFailureStatus(s, checking)
                ? "ig-svc ig-svc-failure"
                : "ig-svc"
            }
            key={`${a.provider}:${a.address}`}
          >
            <span className="ig-ic sm">
              <Icon name={serviceIcons[s.id]} />
            </span>
            <div>
              <span className="ig-rn">{serviceName("apple", service)}</span>
              <span className="ig-meta">
                {service === "mail" && a.address !== appleId ? (
                  <>
                    {a.address}
                    {factSeparator()}
                  </>
                ) : null}
                {gets("apple", s)}
              </span>
            </div>
            <div className="ig-sv">
              <ServiceStatus service={s} checking={checking} />
              {!checking && clockTime(a.checked_at) ? (
                <span data-testid="integration-checked-at" className="ig-meta">
                  {txt.checkedAt(clockTime(a.checked_at) ?? "")}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
      {missing.length && onAdd ? (
        <div
          className="ig-svc ig-missing"
          data-testid="integration-apple-missing"
        >
          <span className="ig-ic sm">
            <Icon name="plus" />
          </span>
          <div>
            <span className="ig-meta">
              {txt.notConnected(
                missing.map((m) => serviceName("apple", m)).join(listComma()),
              )}
            </span>
          </div>
          <ControlButton
            data-testid="integration-apple-add"
            size="row"
            variant="secondary"
            onPress={() => onAdd(missing)}
          >
            {txt.addService}
          </ControlButton>
        </div>
      ) : null}
    </Surface>
  );
}

/** Where each tool keeps the files the daemon lists its accounts from. */
const unreadableDirectory: Partial<Record<ProviderId, string>> = {
  google: "~/.config/rclone",
  microsoft: "~/.config/rclone",
  dropbox: "~/.config/rclone",
  imap: "~/.config/himalaya",
  caldav: "~/.config/curl",
  carddav: "~/.config/curl",
};

const skillNotice = new Proxy(
  {} as Partial<Record<IntegrationList["skill"], string>>,
  {
    get: (_target, skill: string) =>
      skill === "blocked"
        ? txt.skillBlocked
        : skill === "failed"
          ? txt.skillFailed
          : undefined,
  },
);

/** What the Apple card asks of the page: a guide for one Apple ID. */
export type AppleIntent =
  | { kind: "add"; appleId: string; missing: AppleService[] }
  | { kind: "renew"; appleId: string; services: AppleService[] }
  | { kind: "remove"; appleId: string; services: AppleService[] };

/** What a Gitea card asks of the page. */
export type GiteaIntent = {
  kind: "check" | "replace" | "repair" | "disconnect";
  connection: GiteaConnection;
};

/** What a GitLab card asks of the page. */
export type GitLabIntent = {
  kind: "check" | "replace" | "repair" | "disconnect";
  connection: GitLabConnection;
};

/** The generic app-password forms, for providers other than Apple. */
const genericProviders: ProviderId[] = ["imap", "caldav", "carddav"];

/** The section's body: the accounts the tools hold and the providers. */
export function IntegrationsOverview({
  list,
  checking,
  onCheck,
  onConnect,
  onSignInAgain,
  onChangeLevel,
  onStopSync,
  onRemove,
  onApple,
  onGitea,
  giteaChecks = {},
  giteaBusy,
  onGitLab,
  gitlabChecks = {},
  gitlabTokens = {},
  gitlabBusy,
  now = Date.now(),
  compact = false,
  webSearch,
  pinCSRF,
  pinPaused,
}: {
  list: IntegrationList;
  pinCSRF?: string;
  /** A site rule has paused folder sync. */
  pinPaused?: boolean;
  /** The web search key, drawn by the app: its card goes after the
   * connected accounts and its tiles among those to add, as a newly
   * connected service would; extra (its dialog or a problem) after them. */
  webSearch?: { card?: ReactNode; tiles?: ReactNode; extra?: ReactNode };
  /** Inside onboarding: the step says what the integration is for and the
   * connect dialog carries the agent warning, so the page's own lead,
   * headings and closing note are left out. */
  compact?: boolean;
  /** Accounts whose check is under way; "all" for the whole page. */
  checking: Set<string> | "all";
  onCheck: (account?: Account) => void;
  /** tenant is the organisation chosen on the page (Microsoft with several);
   * without it a provider with several asks for one first. */
  onConnect: (provider: Provider, tenant?: string) => void;
  onSignInAgain: (account: Account, sending?: boolean) => void;
  /** Opens the level choice for an account of a provider with levels. */
  onChangeLevel?: (account: Account) => void;
  onStopSync?: (account: Account) => void;
  onRemove: (account: Account) => void;
  onApple?: (intent: AppleIntent) => void;
  onGitea?: (intent: GiteaIntent) => void;
  /** Each Gitea connection's latest explicit check. */
  giteaChecks?: Record<string, GiteaCheck>;
  /** A Gitea write is on its way. */
  giteaBusy?: boolean;
  onGitLab?: (intent: GitLabIntent) => void;
  /** Each GitLab connection's latest explicit check. */
  gitlabChecks?: Record<string, GitLabAPI>;
  /** What GitLab says about each connection's token now. */
  gitlabTokens?: Record<string, GitLabTokenView>;
  /** A GitLab write is on its way. */
  gitlabBusy?: boolean;
  /** The clock a token's expiry is counted from. */
  now?: number;
}) {
  const [opening, startOpening] = useTransition();
  const [openingTenant, setOpeningTenant] = useState<string>();
  const connect = (p: Provider, tenant?: string) => {
    const open = () => (tenant ? onConnect(p, tenant) : onConnect(p));
    if (p.id !== "microsoft") return open();
    if (opening) return;
    setOpeningTenant(tenant);
    startOpening(open);
  };
  const isOpening = (p: Provider, tenant?: string) =>
    p.id === "microsoft" && opening && openingTenant === tenant;
  const key = accountKey;
  const isChecking = (a: Account) => checking === "all" || checking.has(key(a));
  const giteaConnections = list.gitea?.connections ?? [];
  const gitlabConnections = list.gitlab?.connections ?? [];
  const shown = (p: Provider) =>
    p.accounts_unreadable ||
    (p.id === "gitea"
      ? giteaConnections.length > 0 || list.gitea?.state === "unavailable"
      : p.id === "gitlab"
        ? gitlabConnections.length > 0 || list.gitlab?.state === "unavailable"
        : list.accounts.some((a) => listedProvider(a) === p.id));
  const unreadable = list.providers.some((p) => p.accounts_unreadable);
  const connected = list.providers.filter(shown);
  // Gitea and GitLab are offered only where the installation ships the
  // qualified tea and glab; until then their tiles are not shown at all.
  const rest = list.providers.filter(
    (p) =>
      !shown(p) && ((p.id !== "gitea" && p.id !== "gitlab") || p.available),
  );
  const primary = rest.filter((p) => !genericProviders.includes(p.id));
  const others = rest.filter((p) => genericProviders.includes(p.id));
  const servicesOf = (accounts: Account[]) =>
    appleServices.filter((s) => accounts.some((a) => appleServiceOf(a) === s));
  const tile = (p: Provider) => (
    <div
      data-testid={`integration-tile-${p.id}`}
      className="ig-tile"
      data-settings-row={p.id}
      tabIndex={-1}
      key={p.id}
    >
      <ProviderMark provider={p.id} />
      <div>
        <span className="ig-rn">{providerCopy[p.id].name}</span>
        {p.available ? (
          <span className="ig-meta">
            {[
              ...p.services.map((s) => serviceName(p.id, s)),
              ...(p.id === "zoom" ? [liveText(zoomText).experiment] : []),
            ].join(factSeparator())}
          </span>
        ) : null}
      </div>
      {p.unavailable_reason !== "site_rule" && (
        <ControlButton
          data-testid="integration-connect-open"
          size="row"
          variant="secondary"
          isDisabled={!p.available}
          isPending={isOpening(p)}
          onPress={() => connect(p)}
        >
          {isOpening(p) ? microsoftText.opening : txt.connect}
        </ControlButton>
      )}
      {!p.available ? (
        <ServiceFailureRow
          className="ig-tile-failure"
          status="info"
          data-testid="integration-provider-unavailable"
          message={
            p.unavailable_reason === "app_credentials_required"
              ? txt.waitingAdmin
              : p.unavailable_reason === "site_rule"
                ? (p.microsoft_max_level && p.microsoft_max_level !== "off") ||
                  (p.cloud_max_level && p.cloud_max_level !== "off")
                  ? txt.ruleNoRegisteredLevel
                  : txt.ruleOffersNone
                : txt.unavailableHere
          }
        />
      ) : null}
    </div>
  );
  return (
    <div className="ig-main">
      {compact ? null : (
        <>
          <p className="ig-intro">{txt.intro}</p>
          <CloudFolderHint />
          <p className="ig-meta">{txt.firstSyncBackups}</p>
          <GrantLimits />
        </>
      )}
      {/* The personal-data skill maps mail, calendars and files, not Gitea. */}
      {skillNotice[list.skill] &&
      list.providers.some((p) => p.id !== "gitea") ? (
        <p className="ig-notice" role="status">
          <Icon name="warning" />
          <span>{unreadable ? txt.skillWaits : skillNotice[list.skill]}</span>
        </p>
      ) : null}
      {(connected.length > 0 || webSearch?.card) && (
        <>
          {compact ? null : <h3 className="ig-h3">{txt.connected}</h3>}
          {connected.map((p) => (
            <section
              className="ig-provider"
              key={p.id}
              data-settings-row={p.id}
              tabIndex={-1}
              aria-label={providerCopy[p.id].name}
            >
              {p.id === "apple"
                ? appleGroups(list.accounts).map((g) => (
                    <AppleCard
                      key={g.appleId}
                      appleId={g.appleId}
                      accounts={g.accounts}
                      checking={g.accounts.some(isChecking)}
                      onCheck={() => onCheck(g.accounts[0])}
                      // A partial inventory cannot say which services are
                      // missing, and the daemon refuses Apple writes then.
                      onRenew={
                        p.available && !p.accounts_unreadable && onApple
                          ? () =>
                              onApple({
                                kind: "renew",
                                appleId: g.appleId,
                                services: servicesOf(g.accounts),
                              })
                          : undefined
                      }
                      onAdd={
                        p.available && !p.accounts_unreadable && onApple
                          ? (missing) =>
                              onApple({
                                kind: "add",
                                appleId: g.appleId,
                                missing,
                              })
                          : undefined
                      }
                      onRemove={() =>
                        onApple?.({
                          kind: "remove",
                          appleId: g.appleId,
                          services: servicesOf(g.accounts),
                        })
                      }
                    />
                  ))
                : null}
              {p.accounts_unreadable ? (
                <ServiceFailureRow
                  status="info"
                  announce="status"
                  data-testid={`integration-unreadable-${p.id}`}
                  message={txt.unreadable(
                    providerCopy[p.id].gen,
                    unreadableDirectory[p.id],
                  )}
                />
              ) : null}
              {p.id === "gitea" ? (
                <>
                  {list.gitea?.state === "unavailable" ? (
                    <ServiceFailureRow
                      status="info"
                      announce="status"
                      data-testid="gitea-unavailable"
                      message={txt.teaUnreadable}
                    />
                  ) : null}
                  {giteaConnections.map((c) => (
                    <GiteaCard
                      key={c.id}
                      connection={c}
                      check={giteaChecks[c.id]}
                      busy={giteaBusy || !p.available}
                      onCheck={() =>
                        onGitea?.({ kind: "check", connection: c })
                      }
                      onReplace={() =>
                        onGitea?.({ kind: "replace", connection: c })
                      }
                      onRepair={() =>
                        onGitea?.({ kind: "repair", connection: c })
                      }
                      onDisconnect={() =>
                        onGitea?.({ kind: "disconnect", connection: c })
                      }
                    />
                  ))}
                </>
              ) : null}
              {p.id === "gitlab" ? (
                <>
                  {list.gitlab?.state === "unavailable" ? (
                    <ServiceFailureRow
                      status="info"
                      announce="status"
                      data-testid="gitlab-unavailable"
                      message={txt.glabUnreadable}
                    />
                  ) : null}
                  {gitlabConnections.map((c) => (
                    <GitLabCard
                      key={c.id}
                      connection={c}
                      token={gitlabTokens[c.id]}
                      check={gitlabChecks[c.id]}
                      busy={gitlabBusy || !p.available}
                      now={now}
                      onCheck={() =>
                        onGitLab?.({ kind: "check", connection: c })
                      }
                      onReplace={() =>
                        onGitLab?.({ kind: "replace", connection: c })
                      }
                      onRepair={() =>
                        onGitLab?.({ kind: "repair", connection: c })
                      }
                      onDisconnect={() =>
                        onGitLab?.({ kind: "disconnect", connection: c })
                      }
                    />
                  ))}
                </>
              ) : null}
              {(() => {
                const accounts = list.accounts.filter(
                  (a) => p.id !== "apple" && listedProvider(a) === p.id,
                );
                const several = severalOrganisations(p);
                const card = (a: Account) => {
                  // An application registered elsewhere cannot renew this
                  // connection or change the level in its organisation.
                  const levels =
                    a.tenant_id && p.organisations
                      ? (p.organisations.find(
                          (org) => org.tenant_id === a.tenant_id,
                        )?.levels ?? [])
                      : p.levels;
                  const allowed = levels?.filter((level) => level.available);
                  return (
                    <AccountCard
                      key={key(a)}
                      account={a}
                      pinCSRF={pinCSRF}
                      pinPaused={pinPaused}
                      microsoftLimit={p.microsoft_max_level}
                      cloudLimit={p.cloud_max_level}
                      organisation={
                        several && a.tenant_id
                          ? organisationLabel(a.tenant_id, p, a.organisation)
                          : undefined
                      }
                      unavailable={
                        p.available
                          ? undefined
                          : (p.unavailable_reason ?? "tool_unavailable")
                      }
                      checking={isChecking(a)}
                      onCheck={() => onCheck(a)}
                      onSignInAgain={
                        p.available &&
                        !microsoftSitePaused(a) &&
                        !cloudSitePaused(a) &&
                        (!allowed ||
                          (a.level && a.provider !== "microsoft"
                            ? allowed.some((level) => level.id === a.level)
                            : allowed.length > 0))
                          ? () => onSignInAgain(a)
                          : undefined
                      }
                      onSending={
                        p.available && a.provider === "imap"
                          ? () => onSignInAgain(a, true)
                          : undefined
                      }
                      onChangeLevel={
                        p.available &&
                        onChangeLevel &&
                        allowed?.some(
                          (level) => level.id !== a.level || cloudSitePaused(a),
                        )
                          ? () => onChangeLevel(a)
                          : undefined
                      }
                      onStopSync={onStopSync ? () => onStopSync(a) : undefined}
                      onRemove={() => onRemove(a)}
                    />
                  );
                };
                if (!several) return accounts.map(card);
                // One place per organisation the server serves, its own
                // first (prototype round 2): its connections, or an offer to
                // connect it. A connection of an organisation no longer
                // served keeps its card after them.
                const orgs = p.organisations ?? [];
                return (
                  <>
                    {orgs.map((o) => {
                      const mine = accounts.filter(
                        (a) => a.tenant_id === o.tenant_id,
                      );
                      if (mine.length) return mine.map(card);
                      const label = organisationLabel(o.tenant_id, p);
                      return (
                        <Surface
                          as="article"
                          pad="none"
                          key={o.tenant_id}
                          className="ig-card"
                          data-testid={`integration-org-${o.tenant_id}`}
                          aria-label={`${providerCopy[p.id].name} · ${label}`}
                        >
                          <div className="ig-acc">
                            <ProviderMark provider={p.id} />
                            <div>
                              <span className="ig-rn">
                                {providerCopy[p.id].name}
                              </span>
                              <span className="ig-meta ig-cardorg">
                                {label}
                              </span>
                            </div>
                            <span className="ig-meta">{txt.org.rowNot}</span>
                            <ControlButton
                              data-testid="integration-org-connect"
                              size="row"
                              variant="secondary"
                              aria-label={
                                isOpening(p, o.tenant_id)
                                  ? microsoftText.opening
                                  : txt.org.connectName(label)
                              }
                              isPending={isOpening(p, o.tenant_id)}
                              onPress={() => connect(p, o.tenant_id)}
                            >
                              {isOpening(p, o.tenant_id)
                                ? microsoftText.opening
                                : txt.org.connect}
                            </ControlButton>
                          </div>
                        </Surface>
                      );
                    })}
                    {accounts
                      .filter(
                        (a) => !orgs.some((o) => o.tenant_id === a.tenant_id),
                      )
                      .map(card)}
                  </>
                );
              })()}
              {p.available &&
              // These providers support one account per person.
              !(
                (p.id === "iprally" || p.id === "zoom") &&
                list.accounts.some((a) => listedProvider(a) === p.id)
              ) ? (
                <div className="ig-another">
                  <ControlButton
                    data-testid={`integration-add-${p.id}`}
                    size="row"
                    variant="quiet"
                    isPending={isOpening(p)}
                    onPress={() => connect(p)}
                  >
                    <Icon name="plus" />
                    {isOpening(p)
                      ? microsoftText.opening
                      : txt.addAnother(p.id, providerCopy[p.id].name)}
                  </ControlButton>
                </div>
              ) : null}
            </section>
          ))}
          {webSearch?.card}
        </>
      )}
      {(rest.length > 0 || webSearch?.tiles) && (
        <>
          {compact ? null : <h3 className="ig-h3">{txt.addAccount}</h3>}
          {primary.length || webSearch?.tiles ? (
            <div className="ig-tiles">
              {primary.map(tile)}
              {webSearch?.tiles}
            </div>
          ) : null}
          {others.length ? (
            <>
              {compact || !primary.length ? null : (
                <>
                  <h4 className="ig-h4">{txt.otherServices}</h4>
                  <p className="ig-meta ig-others">{txt.othersNote}</p>
                </>
              )}
              <div className="ig-tiles">{others.map(tile)}</div>
            </>
          ) : null}
        </>
      )}
      {webSearch?.extra}
      {compact ? null : <p className="ig-foot">{txt.foot}</p>}
    </div>
  );
}

// ---------- The connect dialog ----------

export type ConnectStage =
  /** Microsoft with several organisations: which one, before the level. */
  | { stage: "organisation" }
  /** account is set when the person changes an existing account's level. */
  | { stage: "intro"; account?: Account }
  | {
      stage: "password";
      relogin?: string;
      sending?: Account;
      error?: string;
      unreachable?: boolean;
      busy?: boolean;
    }
  | {
      stage: "login";
      view: LoginView;
      error?: string;
      iprallyPasteError?: "attempt_not_found" | "redirect_invalid";
      busy?: boolean;
    }
  | {
      stage: "connected";
      address: string;
      relogin?: boolean;
      sending?: boolean;
    }
  | { stage: "uncertain" };

function Steps({ provider, view }: { provider: Provider; view: LoginView }) {
  const files = provider.services.find((s) => fileServices.includes(s));
  // Microsoft has no folder step: its files are searched, not chosen.
  if (!files || view.relogin || provider.id === "microsoft") return null;
  const steps = [
    { id: "login", label: txt.stepLogin(providerCopy[provider.id].name) },
    {
      id: "folders",
      label: txt.stepFolders(serviceName(provider.id, files)),
    },
  ];
  const at =
    view.state === "completed"
      ? 2
      : view.state === "choose_folders" ||
          (view.state === "completing" && Boolean(view.address))
        ? 1
        : 0;
  // Each step has its own row (Jari, 2026-10-18).
  return (
    <ol
      data-testid="integration-steps"
      className="ig-steps"
      aria-label={txt.steps}
    >
      {steps.map((s, i) => (
        <li
          key={s.id}
          className={i < at ? "done" : i === at ? "now" : ""}
          aria-current={i === at ? "step" : undefined}
        >
          {i < at ? <Icon name="check" /> : <span>{i + 1}</span>}
          <span>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

function CopyButton({
  value,
  label,
  feedback,
}: {
  value: string;
  label: string;
  feedback?: { copied: string; testId: string };
}) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <ControlButton
        data-testid={feedback?.testId}
        size="row"
        variant="secondary"
        aria-label={feedback ? undefined : txt.copyNamed(label)}
        onPress={() => {
          void navigator.clipboard?.writeText(value).then(
            () => setCopied(true),
            () => {},
          );
        }}
      >
        <Icon name={copied ? "check" : "copy"} />
        {feedback ? label : copied ? txt.copied : txt.copy}
      </ControlButton>
      {feedback && <span role="status">{copied ? feedback.copied : ""}</span>}
    </>
  );
}

/** Seconds until an ISO time, refreshed every second while shown. */
function useSecondsLeft(iso?: string): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [iso]);
  return iso ? Math.max(0, (Date.parse(iso) - now) / 1000) : 0;
}

function ExternalButton({
  href,
  children,
  onOpen,
}: {
  href: string;
  children: ReactNode;
  onOpen?: () => void;
}) {
  return (
    <a
      data-testid="integration-provider-link"
      className={`${controlClassName({ variant: "primary", size: "page", text: true })} ig-open`}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      onClick={onOpen}
    >
      <Icon name="external" />
      {children}
    </a>
  );
}

type ReadyMessage = CopyMessage & { url: string };

/** The ready message from the same approval facts as the agent's command;
 * its link and app ID are used whole, never reconstructed by the browser. */
function readyMessage(approval: MicrosoftApproval): ReadyMessage | undefined {
  const url = safeHttps(approval.consent_url);
  if (!approval.possible || !url || !approval.client_id) return undefined;
  const t = liveText(askAdminText);
  return {
    head: `${t.messageIntro}\n\n`,
    url,
    tail: `\n\n${t.messageLevel(levelName("microsoft", approval.level))}\n\n${t.allows[approval.level]}\n\n${t.unverified}\n${t.messageAppId(approval.client_id)}\n\n${t.messageThanks}`,
  };
}

function ApprovalLine({
  failed,
  approval,
  sentence,
  busy,
  testId = "integration-approval-line",
  onTake,
  onShow,
}: {
  failed: boolean;
  approval?: MicrosoftApproval;
  sentence?: string;
  busy?: boolean;
  testId?: string;
  onTake?: () => void;
  onShow?: () => void;
}) {
  const t = liveText(askAdminText);
  const reason =
    approval && !approval.possible
      ? t.cannotApprove[approval.reason ?? "tool_unavailable"]
      : undefined;
  if (reason)
    return (
      <div className="ig-approval-line" data-testid={testId} data-approval-line>
        <p
          className="ig-fine"
          role="status"
          data-testid="integration-approval-reason"
        >
          {reason}
        </p>
      </div>
    );
  const canShow =
    !!onShow &&
    !!approval?.possible &&
    !!approval.client_id &&
    !!approval.consent_url;
  if (!onTake && !canShow && !sentence) return null;
  return (
    <div className="ig-approval-line" data-testid={testId} data-approval-line>
      <p className="ig-fine">{sentence ?? t.line(failed)}</p>
      {onTake || canShow ? (
        <div className="ig-approval-choice">
          {onTake ? (
            <ControlButton
              data-testid="integration-agent-take"
              size="row"
              variant="secondary"
              isPending={busy}
              isDisabled={busy}
              onPress={onTake}
            >
              <Icon name="message" />
              {t.take}
            </ControlButton>
          ) : null}
          {canShow ? (
            <ControlButton
              data-testid="integration-show-message"
              size="inline"
              variant="quiet"
              onPress={onShow}
            >
              {t.showMessage}
            </ControlButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ApprovalMessagePanel({
  approval,
  message,
  copied,
  onCopy,
  onBack,
  onClose,
  failed,
}: {
  approval: MicrosoftApproval;
  message: ReadyMessage;
  copied: "" | "message" | "link";
  onCopy: (what: "message" | "link") => void;
  onBack: () => void;
  onClose: () => void;
  failed: boolean;
}) {
  const t = liveText(askAdminText);
  return (
    <div
      className="ig-approval-panel"
      data-testid="integration-approval-message"
    >
      <p className="ig-h ig-approval-title">
        <span>{t.messageTitle}</span>
        <span
          className={`ig-lv ${approval.level === "full" ? "full" : "narrow"}`}
        >
          {levelName("microsoft", approval.level)}
        </span>
      </p>
      <CopyMessageBox message={message} copied={copied} onCopy={onCopy} />
      <p
        className="ig-p"
        role="status"
        data-testid="integration-approval-status"
      >
        {copied ? t.afterCopied : t.notSent}
      </p>
      <p className="ig-p ig-approval-admin">
        <span>{t.adminQuestion}</span>
        <a
          className="ig-link"
          data-testid="integration-approval-admin"
          href={message.url}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          {t.adminLink}
        </a>
      </p>
      <div className="ig-row">
        <ControlButton
          data-testid="integration-approval-back"
          size="page"
          variant="secondary"
          onPress={onBack}
        >
          {failed ? t.restart : t.backToCode}
        </ControlButton>
        <ControlButton
          data-testid="integration-approval-close"
          size="page"
          variant={copied ? "primary" : "secondary"}
          onPress={onClose}
        >
          {copied ? t.done : t.close}
        </ControlButton>
      </div>
    </div>
  );
}

function DeviceCodeStep({
  view,
  level,
  onCancel,
  approval,
  handoverBusy,
  onAgentTake,
  onShowMessage,
}: {
  view: LoginView;
  level?: Level;
  onCancel: () => void;
  approval?: MicrosoftApproval;
  handoverBusy?: boolean;
  onAgentTake?: (level: Level, levelName: string) => void;
  onShowMessage?: () => void;
}) {
  const left = useSecondsLeft(view.expires_at);
  const uri = safeHttps(view.verification_uri);
  const code = view.user_code ?? "";
  const host = uri
    ? new URL(uri).host + new URL(uri).pathname.replace(/\/$/, "")
    : "";
  const takeLevel = approval?.level ?? level;
  const take =
    onAgentTake && takeLevel
      ? () => onAgentTake(takeLevel, levelName("microsoft", takeLevel))
      : undefined;
  if (!uri) return <p role="alert">{txt.badLoginAddress}</p>;
  return (
    <>
      <p
        className="ig-h"
        data-testid="integration-device-stage"
        data-login-phase={view.login_phase}
      >
        {txt.signInWithCode(providerCopy[view.provider ?? "microsoft"].ill)}
      </p>
      <p className="ig-p">
        {view.provider === "microsoft" ? txt.oneCode : txt.codeTool}
      </p>
      <div className="ig-code">
        <span
          data-testid="integration-device-code"
          className="ig-code-v"
          aria-hidden="true"
        >
          {code}
        </span>
        <span className="ig-sr">
          {txt.codeSpelled(code.split("").join(" "))}
        </span>
        <CopyButton value={code} label={txt.codeLabel} />
      </div>
      <div className="ig-row start">
        <ExternalButton href={uri}>{txt.open(host)}</ExternalButton>
      </div>
      <p className="ig-wait" role="status">
        <span className="ig-spin" aria-hidden="true" />
        <span>
          {txt.waitingCode} <b>{minutesLeft(left)}</b>
        </span>
      </p>
      <p className="ig-fine">
        {txt.onlyHere(providerCopy[view.provider ?? "microsoft"].gen)}
      </p>
      {view.provider === "microsoft" && (
        <ApprovalLine
          failed={false}
          approval={approval}
          busy={handoverBusy}
          testId="integration-work-account-approval"
          onTake={take}
          onShow={onShowMessage}
        />
      )}
      <div className="ig-row">
        <ControlButton
          data-testid="cancel"
          size="page"
          variant="secondary"
          onPress={onCancel}
        >
          {txt.cancel}
        </ControlButton>
      </div>
    </>
  );
}

/** The providers Pi signs in through its own remote MCP OAuth. Their
 * administrator request, refusal and re-consent copy is their own. */
const mcpText = {
  atlassian: atlassianText,
  trello: trelloText,
  iprally: iprallyText,
} as const;
type MCPProvider = keyof typeof mcpText;
const isMCP = (p?: ProviderId): p is MCPProvider =>
  p === "atlassian" || p === "trello" || p === "iprally";

type ApprovalProvider = Exclude<MCPProvider, "iprally">;
const hasApprovalHelp = (p?: ProviderId): p is ApprovalProvider =>
  p === "atlassian" || p === "trello";

function ApprovalHelp({ provider }: { provider: ApprovalProvider }) {
  const text = liveText(mcpText[provider]);
  return (
    <SignInDisclosure
      label={text.approval}
      testId={`${provider}-approval-help`}
    >
      <section data-testid={`${provider}-approval-request`}>
        <p className="ig-p" data-testid={`${provider}-approval-text`}>
          {text.request}
        </p>
        <p className="ig-p">{text.help}</p>
        <CopyButton
          value={text.request}
          label={text.copy}
          feedback={{ testId: `${provider}-copy-request`, copied: txt.copied }}
        />
      </section>
    </SignInDisclosure>
  );
}

function SignInDisclosure({
  label,
  testId,
  children,
}: {
  label: string;
  testId: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="ig-link" data-testid={testId}>
        {label}
      </summary>
      {open && children}
    </details>
  );
}

function IPRallyRequest({ guidance }: { guidance: string }) {
  const text = liveText(iprallyText);
  return (
    <section className="ig-iprally-help" data-testid="iprally-approval-request">
      <p className="ig-p">{guidance}</p>
      <p className="ig-p">{text.help}</p>
      <SignInDisclosure label={text.show} testId="iprally-show-request">
        <p className="ig-p" data-testid="iprally-approval-text">
          {text.request}
        </p>
      </SignInDisclosure>
      <div>
        <CopyButton
          value={text.request}
          label={text.copy}
          feedback={{ testId: "iprally-copy-request", copied: text.copied }}
        />
      </div>
    </section>
  );
}

function IPRallyHelp({ refused = false }: { refused?: boolean }) {
  const text = liveText(iprallyText);
  return (
    <SignInDisclosure label={text.trouble} testId="iprally-trouble">
      <div className="ig-iprally-help">
        <SignInDisclosure
          label={text.cancelled}
          testId="iprally-cancelled-help"
        >
          <p className="ig-p">{refused ? text.retryHelp : text.reopen}</p>
        </SignInDisclosure>
        <SignInDisclosure label={text.access} testId="iprally-access-help">
          <IPRallyRequest guidance={text.accessHelp} />
        </SignInDisclosure>
        <SignInDisclosure label={text.company} testId="iprally-company-help">
          <IPRallyRequest guidance={text.companyHelp} />
        </SignInDisclosure>
      </div>
    </SignInDisclosure>
  );
}

function PasteStep({
  view,
  error,
  iprallyPasteError,
  busy,
  onPaste,
  onCancel,
  onRestart,
}: {
  view: LoginView;
  error?: string;
  iprallyPasteError?: "attempt_not_found" | "redirect_invalid";
  busy?: boolean;
  onPaste: (url: string) => void;
  onCancel: () => void;
  onRestart: () => void;
}) {
  const [opened, setOpened] = useState(false);
  const [value, setValue] = useState("");
  const [local, setLocal] = useState("");
  const [stopped, setStopped] = useState("");
  const left = useSecondsLeft(view.expires_at);
  const copy = providerCopy[view.provider ?? "google"];
  const href = safeHttps(view.authorization_url);
  const prefix = view.redirect_prefix ?? "";
  const iprally = view.provider === "iprally" ? liveText(iprallyText) : null;
  if (!href) return <p role="alert">{txt.badLoginAddress}</p>;
  if (
    iprally &&
    !busy &&
    (iprallyPasteError === "attempt_not_found" ||
      (view.expires_at && left === 0))
  )
    return (
      <>
        <p className="ig-err" role="alert">
          <Icon name="warning" />
          <span>{iprally.expired}</span>
        </p>
        <div className="ig-row">
          <ControlButton
            data-testid="cancel"
            size="page"
            variant="secondary"
            onPress={onCancel}
          >
            {txt.cancel}
          </ControlButton>
          <ControlButton
            data-testid="iprally-restart"
            size="page"
            variant="primary"
            onPress={onRestart}
          >
            {txt.restart}
          </ControlButton>
        </div>
      </>
    );
  if (!opened)
    return (
      <>
        {iprally ? (
          <p className="ig-p">{iprally.approve}</p>
        ) : (
          <>
            <p className="ig-h">{txt.signInAt(copy.site)}</p>
            <p className="ig-p">{txt.siteAsks(copy.site)}</p>
          </>
        )}
        {view.provider === "google" && (
          <GoogleNote authorizationUrl={href} host={window.location.host} />
        )}
        {iprally ? (
          <div
            className="ig-expect"
            role="note"
            data-testid="integration-redirect-expected"
          >
            <Icon name="info" />
            <span>{iprally.expected}</span>
          </div>
        ) : (
          <RedirectExpected site={copy.site} prefix={prefix} />
        )}
        <div className="ig-row start">
          <ExternalButton href={href} onOpen={() => setOpened(true)}>
            {txt.open(copy.site)}
          </ExternalButton>
        </div>
        {hasApprovalHelp(view.provider) && (
          <ApprovalHelp provider={view.provider} />
        )}
        {iprally && <IPRallyHelp />}
        <div className="ig-row">
          <ControlButton
            data-testid="cancel"
            size="page"
            variant="secondary"
            onPress={onCancel}
          >
            {txt.cancel}
          </ControlButton>
        </div>
      </>
    );
  const submit = () => {
    const v = value.trim();
    if (!v) return setLocal(iprally?.correctAddress ?? txt.pasteFirst);
    if (!redirectMatches(prefix, v))
      return setLocal(iprally?.correctAddress ?? txt.notThatAddress(prefix));
    // Google's own error on this sign-in's address: the person stopped at
    // Google. The sign-in stays open, so Google can be opened again; the
    // daemon would end it as cancelled.
    const stop = view.provider === "google" ? providerStop(href, v) : null;
    if (stop) {
      setValue("");
      setLocal("");
      return setStopped(googleStopText(stop));
    }
    setLocal("");
    setStopped("");
    setValue("");
    onPaste(v);
  };
  const fieldError =
    iprally &&
    (local ||
      (!value &&
        iprallyPasteError === "redirect_invalid" &&
        iprally.correctAddress));
  const shown = iprally ? !fieldError && error : local || error;
  return (
    <form
      className="ig-flow-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {!iprally && (
        <>
          <p className="ig-h">{txt.pasteWhere(copy.site)}</p>
          <RedirectExpected site={copy.site} prefix={prefix} />
          <ol className="ig-how">
            <li>{txt.approveTab}</li>
            <li>{txt.copyAddress}</li>
          </ol>
          {view.provider === "google" && (
            <GoogleWaitHelp authorizationUrl={href} />
          )}
        </>
      )}
      <TextField
        data-testid="integration-redirect-input"
        label={txt.returnAddress}
        hint={iprally?.paste}
        autoFocus={Boolean(iprally)}
        error={
          fieldError ? (
            <span className="ig-err" role="alert">
              <Icon name="warning" />
              {fieldError}
            </span>
          ) : undefined
        }
        value={value}
        onChange={(v) => {
          setValue(v);
          setLocal("");
        }}
        mono
      />
      {stopped && !shown ? (
        <p
          className="ig-notice"
          role="status"
          data-testid="integration-stopped-at-provider"
        >
          <Icon name="info" />
          <span>{stopped}</span>
        </p>
      ) : null}
      {shown ? (
        <p className="ig-err" role="alert">
          <Icon name="warning" />
          <span>{shown}</span>
        </p>
      ) : null}
      {hasApprovalHelp(view.provider) && (
        <ApprovalHelp provider={view.provider} />
      )}
      {iprally && <IPRallyHelp />}
      <p className="ig-wait quiet">
        <Icon name="clock" />
        <span>
          {txt.validFor} <b>{minutesLeft(left)}</b>
          {fullStop()}
          {gapAfter(fullStop())}
          <a
            className="ig-link"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
          >
            {txt.openAgain(copy.site)}
          </a>
        </span>
      </p>
      <div className="ig-row">
        <ControlButton
          data-testid="cancel"
          size="page"
          variant="secondary"
          onPress={onCancel}
        >
          {txt.cancel}
        </ControlButton>
        <ControlButton
          data-testid="integration-connect"
          size="page"
          variant="primary"
          type="submit"
          isPending={busy}
        >
          {txt.connectSubmit}
        </ControlButton>
      </div>
    </form>
  );
}

/** The pasted-redirect sign-in ends on a page that does not load. Said
 * before the person leaves for the provider and again on return, so that
 * the error page reads as the expected last step, not as a failure. */
function RedirectExpected({ site, prefix }: { site: string; prefix: string }) {
  return (
    <div
      className="ig-expect"
      role="note"
      data-testid="integration-redirect-expected"
    >
      <Icon name="info" />
      <div>
        <strong>{txt.errorPageLead}</strong>
        {gapAfter(txt.errorPageLead)}
        {txt.errorPageBody(site, <code>{prefix}</code>)}
      </div>
    </div>
  );
}

/** A folder's size as the person reads it before choosing. */
function folderSize(f: Folder): string {
  if (f.bytes !== undefined)
    return f.estimated ? txt.about(gigabytes(f.bytes)) : gigabytes(f.bytes);
  return f.measuring ? txt.measuring : txt.sizeLater;
}

function FolderStep({
  view,
  provider,
  busy,
  error,
  onChoose,
  onSkip,
  onCancel,
}: {
  view: LoginView;
  provider: Provider;
  busy?: boolean;
  error?: string;
  onChoose: (ids: string[]) => void;
  /** Present when the login serves other services than files. */
  onSkip?: () => void;
  onCancel: () => void;
}) {
  const folders: Folder[] = view.folders ?? [];
  const [selected, setSelected] = useState(() =>
    folders.filter((f) => f.suggested).map((f) => f.id),
  );
  const total = selectedBytes(folders, selected);
  const free = view.free_bytes ?? 0;
  const quota = view.quota_bytes;
  const chosen = folders.filter((f) => selected.includes(f.id));
  const unknown =
    view.free_bytes === undefined || chosen.some((f) => f.bytes === undefined);
  const estimated = chosen.some((f) => f.estimated);
  const over = !unknown && total > free;
  const files = provider.services.find((s) => fileServices.includes(s));
  // The whole drive does not fit: say so before the list, so the choice of
  // folders (or none) is the obvious next step.
  const whole = folders.find((f) => f.whole);
  const wholeOver =
    whole?.bytes !== undefined &&
    view.free_bytes !== undefined &&
    whole.bytes > free;
  const toggle = (f: Folder, on: boolean) =>
    setSelected((s) => {
      if (!on) return s.filter((x) => x !== f.id);
      // The whole drive holds every folder; it is chosen alone.
      if (f.whole) return [f.id];
      return [
        ...s.filter((x) => !folders.find((g) => g.id === x)?.whole),
        f.id,
      ];
    });
  return (
    <>
      <p data-testid="integration-folder-choice" className="ig-h">
        {txt.whichFolders(<code>{view.directory}</code>)}
      </p>
      <p className="ig-p">{txt.foldersStay}</p>
      {wholeOver && whole?.bytes !== undefined ? (
        <p
          className="ig-notice"
          role="status"
          data-testid="integration-folders-too-big"
        >
          <Icon name="warning" />
          <span>
            {txt.wholeOver(
              whole.name,
              !!whole.estimated,
              gigabytes(whole.bytes),
              gigabytes(free),
              folders.length > 1,
              !!onSkip,
            )}
          </span>
        </p>
      ) : null}
      <fieldset className="ig-folders">
        <legend className="ig-sr">
          {files ? serviceName(provider.id, files) : txt.folders}
        </legend>
        {folders.map((f) => (
          <div
            className={`ig-folder${f.whole ? " whole" : ""}`}
            key={f.id}
            data-testid={`integration-folder-row-${f.id}`}
            data-measuring={f.measuring === true}
            data-known={f.bytes !== undefined}
          >
            <Checkbox
              data-testid={`integration-folder-${f.id}`}
              label={f.name}
              checked={selected.includes(f.id)}
              onChange={(on) => toggle(f, on)}
            />
            <span className="ig-meta">{folderSize(f)}</span>
          </div>
        ))}
      </fieldset>
      <div
        data-testid="integration-capacity"
        data-known={!unknown}
        data-over={over}
        className={`ig-room${over ? " over" : ""}`}
      >
        {quota && !unknown ? (
          <span className="ig-quota" aria-hidden="true">
            <span
              className="u"
              style={{ width: `${(100 * (quota - free)) / quota}%` }}
            />
            <span
              className="n"
              style={{ width: `${(100 * Math.min(total, free)) / quota}%` }}
            />
          </span>
        ) : null}
        <span role="status">
          {selected.length === 0 ? (
            <span>
              {txt.nothingChosen}
              {gapAfter(txt.nothingChosen)}
              {view.free_bytes !== undefined ? txt.free(gigabytes(free)) : null}
            </span>
          ) : unknown ? (
            <span>
              {txt.measuringChosen}
              {gapAfter(txt.measuringChosen)}
              {view.free_bytes !== undefined
                ? txt.free(gigabytes(free))
                : txt.freeUnknown}
            </span>
          ) : over ? (
            <>
              <Icon name="warning" />
              <span>
                {txt.over(estimated, gigabytes(total), gigabytes(free))}
              </span>
            </>
          ) : (
            <span>
              {txt.chosen(
                estimated,
                gigabytes(total),
                gigabytes(free),
                quota ? gigabytes(quota) : undefined,
              )}
            </span>
          )}
        </span>
      </div>
      {error ? (
        <p role="alert" className="ig-err">
          {error}
        </p>
      ) : null}
      <div className="ig-row">
        <ControlButton
          data-testid="cancel"
          size="page"
          variant="secondary"
          onPress={onCancel}
        >
          {txt.cancel}
        </ControlButton>
        {onSkip ? (
          <ControlButton
            data-testid="integration-sync-skip"
            size="page"
            variant="secondary"
            isDisabled={busy}
            onPress={onSkip}
          >
            {txt.skipFiles}
          </ControlButton>
        ) : null}
        <ControlButton
          size="page"
          variant="primary"
          isDisabled={(over && !estimated) || selected.length === 0}
          isPending={busy}
          data-testid="integration-sync-start"
          onPress={() => onChoose(selected)}
        >
          <Icon name="refresh" />
          {txt.startSync}
        </ControlButton>
      </div>
    </>
  );
}

/** Copies a ready request for another organisation's administrator. */
function AskButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <ControlButton
      data-testid="integration-org-ask"
      size="row"
      variant="secondary"
      onPress={() => {
        void navigator.clipboard?.writeText(value).then(
          () => setCopied(true),
          () => {},
        );
      }}
    >
      <Icon name={copied ? "check" : "copy"} />
      {copied ? txt.copied : txt.org.copyAsk}
    </ControlButton>
  );
}

/** A refusal of a sign-in in an organisation the server serves among
 * several, in prototype round 2's short words: what happened in that
 * organisation and who can change it. */
function OrganisationRefusal({
  lead,
  body,
  extra,
  ask,
  restart,
}: {
  lead: string;
  body: string;
  extra?: string;
  ask?: string;
  restart: ReactNode;
}) {
  return (
    <>
      <p
        className="ig-result bad"
        role="alert"
        data-testid="integration-org-refusal"
      >
        <Icon name="warning" />
        <span>{lead}</span>
      </p>
      <p className="ig-p">{body}</p>
      {extra ? <p className="ig-p ig-meta">{extra}</p> : null}
      {ask ? (
        <div className="ig-row start">
          <AskButton value={ask} />
        </div>
      ) : null}
      {restart}
    </>
  );
}

function FailedStep({
  view,
  error,
  others,
  organisation,
  level,
  approval,
  handoverBusy,
  onAgentTake,
  onShowMessage,
  onRestart,
  onClose,
}: {
  view: LoginView;
  /** Why the host refused to start the sign-in; replaces the generic text. */
  error?: string;
  /** The login also serves other services than files. */
  others: boolean;
  /** The organisation signed in at, where the server serves several. */
  organisation?: { label: string; own: boolean };
  /** The level asked for, when the person chose one. */
  level?: Level;
  approval?: MicrosoftApproval;
  handoverBusy?: boolean;
  onAgentTake?: (level: Level, levelName: string) => void;
  onShowMessage?: () => void;
  onRestart: () => void;
  onClose: () => void;
}) {
  const copy = providerCopy[view.provider ?? "google"];
  const consent = safeHttps(view.consent_url);
  const ask = liveText(askAdminText);
  const takeLevel = approval?.level ?? level;
  const take =
    onAgentTake && takeLevel
      ? () => onAgentTake(takeLevel, levelName("microsoft", takeLevel))
      : undefined;
  const line =
    view.provider === "microsoft" ? (
      <ApprovalLine
        failed
        approval={approval}
        busy={handoverBusy}
        onTake={take}
        onShow={onShowMessage}
      />
    ) : null;
  const consentLine =
    view.provider === "microsoft" ? (
      <ApprovalLine
        failed={false}
        sentence={ask.consentRequired}
        approval={approval}
        busy={handoverBusy}
        onTake={take}
        onShow={onShowMessage}
      />
    ) : null;
  const buttons = (
    <div className="ig-row">
      <ControlButton
        data-testid="dialog-close"
        size="page"
        variant="secondary"
        onPress={onClose}
      >
        {txt.close}
      </ControlButton>
      <ControlButton size="page" variant="primary" onPress={onRestart}>
        {txt.restart}
      </ControlButton>
    </div>
  );
  const restart = buttons;
  if (view.provider === "iprally" && view.failure === "permission_refused") {
    const text = liveText(iprallyText);
    return (
      <>
        <p className="ig-err" role="alert">
          <Icon name="warning" />
          <span>{text.refused}</span>
        </p>
        <IPRallyHelp refused />
        <div className="ig-row">
          <ControlButton size="page" variant="secondary" onPress={onClose}>
            {txt.close}
          </ControlButton>
          <ControlButton
            data-testid="iprally-restart"
            size="page"
            variant="primary"
            onPress={onRestart}
          >
            {text.retry}
          </ControlButton>
        </div>
      </>
    );
  }
  if (organisation) {
    const o = organisation.label;
    const named = level ? levelName("microsoft", level) : undefined;
    switch (view.failure) {
      case "consent_required":
        if (named) return <>{consentLine}</>;
        break;
      case "not_in_organisation":
        return (
          <OrganisationRefusal
            lead={txt.org.notInLead(o)}
            body={txt.org.notInBody}
            restart={buttons}
          />
        );
      case "device_code_blocked":
        return (
          <OrganisationRefusal
            lead={txt.org.blockedLead(o)}
            body={txt.org.blockedBody}
            restart={buttons}
          />
        );
      case "expired":
        // Where an organisation asks for an administrator's approval, the
        // person sees it only on Microsoft's page and the code expires.
        return (
          <OrganisationRefusal
            lead={txt.org.expiredLead}
            body={txt.org.expiredBody}
            extra={organisation.own ? undefined : txt.org.expiredClient}
            ask={
              organisation.own || !named
                ? undefined
                : txt.org.ask(o, named, consent)
            }
            restart={
              <>
                {line}
                {buttons}
              </>
            }
          />
        );
    }
  }
  switch (view.failure) {
    case "not_in_organisation":
      return (
        <>
          <p
            className="ig-result bad"
            role="alert"
            data-testid="integration-org-refusal"
          >
            <Icon name="warning" />
            <span>{txt.org.notInHere}</span>
          </p>
          <p className="ig-p">{txt.org.notInBody}</p>
          {buttons}
        </>
      );
    case "quota_unavailable":
      return (
        <ServiceFailureRow
          status="waiting"
          announce="alert"
          data-testid="integration-quota-refusal"
          message={txt.quotaUnknown}
          detail={txt.quotaCheckFailed(others)}
          action={buttons}
        />
      );
    case "quota_insufficient":
      return (
        <>
          <p
            className="ig-result bad"
            role="alert"
            data-testid="integration-quota-refusal"
          >
            <Icon name="warning" />
            <span>{sentences(txt.quotaInsufficient, txt.nothingCopied)}</span>
          </p>
          <p className="ig-p">
            {sentences(others ? txt.keptOthers : txt.kept, txt.moreSpace)}
          </p>
          {buttons}
        </>
      );

    case "consent_required":
      return <>{consentLine}</>;
    case "nothing_granted":
      return (
        <>
          <p
            className="ig-result bad"
            role="alert"
            data-testid="integration-nothing-granted"
          >
            <Icon name="stop" />
            <span>
              <b>{txt.nothingGrantedLead}</b>
              {gapAfter(txt.nothingGrantedLead)}
              {txt.nothingGrantedBody(copy.site)}
            </span>
          </p>
          <p className="ig-p">{txt.grantOne}</p>
          {buttons}
        </>
      );
    case "cloud_site_rule":
      return (
        <ServiceFailureRow
          announce="alert"
          status="info"
          message={rules.cloud.denied}
        />
      );
    case "microsoft_site_rule":
      return (
        <ServiceFailureRow
          announce="alert"
          status="info"
          message={rules.microsoft.above}
        />
      );
    case "final_sync_failed":
      return (
        <ServiceFailureRow
          announce="alert"
          data-testid="integration-final-sync-failed"
          status="info"
          message={txt.levelNotChanged}
          detail={
            <>
              {txt.finalSyncFailed(view.provider === "google")}
              {gapAfter(txt.finalSyncFailed(view.provider === "google"))}
              {txt.checkFiles}
            </>
          }
          action={buttons}
        />
      );
    case "permission_refused":
      if (hasApprovalHelp(view.provider))
        return (
          <>
            <p className="ig-err" role="alert">
              <Icon name="warning" />
              <span>{liveText(mcpText[view.provider]).refused}</span>
            </p>
            <ApprovalHelp provider={view.provider} />
            {buttons}
          </>
        );
      return (
        <p className="ig-err" role="alert">
          {
            liveText<{ refused: string }>(
              mcpText[isMCP(view.provider) ? view.provider : "atlassian"],
            ).refused
          }
        </p>
      );
    case "already_connected":
      return (
        <>
          <p
            className="ig-result bad"
            role="alert"
            data-testid="integration-already-connected"
          >
            <Icon name="warning" />
            <span>
              {view.provider === "dropbox" || view.provider === "google"
                ? rules.cloud.alreadyConnected
                : txt.alreadyConnected()}
            </span>
          </p>
          {buttons}
        </>
      );
    case "revoke_failed":
      return (
        <ServiceFailureRow
          announce="alert"
          data-testid="integration-revoke-failed"
          status="info"
          message={txt.revokeFailed(copy.gen)}
          detail={txt.tryLater}
          action={buttons}
        />
      );
    case "device_code_blocked":
      return (
        <>
          <p className="ig-result bad" role="alert">
            <Icon name="stop" />
            <span>{txt.deviceBlocked(copy.site)}</span>
          </p>
          <p className="ig-p">{txt.allowDevice}</p>
          <div className="ig-row">
            <ControlButton
              data-testid="dialog-close"
              size="page"
              variant="primary"
              onPress={onClose}
            >
              {txt.close}
            </ControlButton>
          </div>
        </>
      );
    case "expired":
      return (
        <>
          <p className="ig-result" role="alert">
            <Icon name="clock" />
            <span>{txt.expired}</span>
          </p>
          {line}
          {buttons}
        </>
      );
    case "microsoft_setup_failed":
    case "microsoft_identity_permission_missing": {
      const permission =
        view.failure === "microsoft_identity_permission_missing";
      return (
        <ServiceFailureRow
          announce="alert"
          data-testid="integration-microsoft-setup-failed"
          status="waiting"
          message={
            permission
              ? txt.microsoftIdentityPermissionMissing
              : txt.microsoftSetupFailed
          }
          detail={
            permission
              ? txt.microsoftIdentityPermissionNext
              : txt.microsoftSetupNext
          }
          action={buttons}
        />
      );
    }
    case "authorization_unavailable":
      return (
        <ServiceFailureRow
          announce="alert"
          data-testid="integration-authorization-unavailable"
          status="waiting"
          message={txt.authorizationUnavailable(copy.gen)}
          action={buttons}
        />
      );
    case "redirect_rejected":
      return (
        <>
          <p className="ig-result bad" role="alert">
            <Icon name="warning" />
            <span>{txt.redirectRejected(copy.site)}</span>
          </p>
          {buttons}
        </>
      );
    case "account_mismatch":
      return (
        <>
          <p className="ig-result bad" role="alert">
            <Icon name="warning" />
            <span>{txt.accountMismatch(view.email ?? view.address ?? "")}</span>
          </p>
          {buttons}
        </>
      );
    case "cancelled":
      return (
        <>
          <p className="ig-result">
            <Icon name="cross" />
            <span>{txt.cancelled}</span>
          </p>
          {buttons}
        </>
      );
    case "tool_failed":
      return (
        <>
          <p
            className="ig-result bad"
            role="alert"
            data-testid="integration-login-failed"
          >
            <Icon name="warning" />
            <span>{error ?? txt.failed}</span>
          </p>
          {line}
          {buttons}
        </>
      );
    default:
      return (
        <>
          <p
            className="ig-result bad"
            role="alert"
            data-testid="integration-login-failed"
          >
            <Icon name="warning" />
            <span>{error ?? txt.failed}</span>
          </p>
          {line}
          {restart}
        </>
      );
  }
}

const emptyAccount = (address = ""): PasswordAccount => ({
  address,
  server: "",
  port: 993,
  security: "tls",
  username: "",
  password: "",
});

function PasswordForm({
  provider,
  relogin,
  sending,
  error,
  unreachable,
  busy,
  onSubmit,
  onCancel,
}: {
  provider: ProviderId;
  relogin?: string;
  sending?: Account;
  error?: string;
  unreachable?: boolean;
  busy?: boolean;
  onSubmit: (account: PasswordAccount) => void;
  onCancel: () => void;
}) {
  const dav = provider === "caldav" || provider === "carddav";
  const [a, setA] = useState(() => ({
    ...emptyAccount(relogin),
    ...sending?.smtp,
  }));
  const [separate, setSeparate] = useState(false);
  const [touchedServer, setTouchedServer] = useState(false);
  const [touchedUser, setTouchedUser] = useState(false);
  const set = (patch: Partial<PasswordAccount>) =>
    setA((x) => ({ ...x, ...patch }));
  const address = a.address.trim().toLowerCase();
  const validAddress =
    /^[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$/.test(address);
  const server = a.server.trim().toLowerCase();
  const smtpReady =
    !!a.smtp_server &&
    !!a.smtp_port &&
    a.smtp_port > 0 &&
    a.smtp_port < 65536 &&
    (!separate || (!!a.smtp_username?.trim() && !!a.smtp_password));
  const ready = sending
    ? smtpReady
    : relogin
      ? a.password.length > 0
      : validAddress &&
        (dav
          ? !!a.url && safeHttps(a.url) !== undefined
          : /^[a-z0-9.-]{1,253}$/.test(server) &&
            a.port > 0 &&
            a.port < 65536) &&
        (!a.smtp_server || smtpReady) &&
        a.username.trim() !== "" &&
        a.password !== "";
  return (
    <form
      className="ig-flow-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || busy) return;
        onSubmit({
          ...a,
          address,
          server,
          username: a.username.trim(),
          smtp_username:
            separate && a.smtp_server ? a.smtp_username?.trim() : undefined,
          smtp_password:
            separate && a.smtp_server ? a.smtp_password : undefined,
          ...(dav ? { url: safeHttps(a.url) } : {}),
        });
        set({ password: "", smtp_password: undefined });
      }}
    >
      {sending ? (
        <p className="ig-p">{txt.sendingIntro(sending.address)}</p>
      ) : relogin ? (
        <p className="ig-p">{txt.newAppPassword(relogin)}</p>
      ) : (
        <p className="ig-p">{txt.passwordIntro(dav)}</p>
      )}
      {!relogin && (
        <>
          <TextField
            data-testid="integration-address"
            label={txt.email}
            autoComplete="email"
            value={a.address}
            onChange={(v) => {
              const lower = v.trim().toLowerCase();
              const domain = lower.includes("@") ? lower.split("@")[1] : "";
              set({
                address: v,
                ...(touchedServer
                  ? {}
                  : { server: domain ? `imap.${domain}` : "" }),
                ...(touchedUser ? {} : { username: lower }),
              });
            }}
          />
          {dav ? (
            <TextField
              data-testid="integration-dav-url"
              label={txt.davAddress}
              value={a.url ?? ""}
              onChange={(v) => set({ url: v })}
            />
          ) : (
            <>
              <div className="ig-pair">
                <TextField
                  data-testid="integration-imap-host"
                  label={txt.imapServer}
                  mono
                  value={a.server}
                  onChange={(v) => {
                    setTouchedServer(true);
                    set({ server: v });
                  }}
                />
                <TextField
                  label={txt.port}
                  mono
                  value={String(a.port || "")}
                  onChange={(v) =>
                    set({ port: Number(v.replace(/\D/g, "")) || 0 })
                  }
                />
              </div>
              <Segmented
                label={txt.security}
                options={[
                  { id: "tls", label: "TLS" },
                  { id: "starttls", label: "STARTTLS" },
                ]}
                value={a.security}
                onChange={(v) =>
                  set({ security: v, port: v === "tls" ? 993 : 143 })
                }
              />
            </>
          )}
          <TextField
            data-testid="integration-username"
            label={txt.username}
            value={a.username}
            onChange={(v) => {
              setTouchedUser(true);
              set({ username: v });
            }}
          />
        </>
      )}
      {!sending && (
        <PasswordField
          value={a.password}
          onChange={(v) => set({ password: v })}
        />
      )}
      {!dav && (!relogin || sending) && (
        <>
          <TextField
            data-testid="integration-smtp-host"
            label={sending ? txt.sendingServer : txt.smtpServer}
            value={a.smtp_server ?? ""}
            onChange={(v) => {
              const host = v.trim().toLowerCase();
              if (!host) setSeparate(false);
              set(
                host
                  ? {
                      smtp_server: host,
                      smtp_port: a.smtp_port ?? 465,
                      smtp_security: a.smtp_security ?? "tls",
                    }
                  : {
                      smtp_server: undefined,
                      smtp_port: undefined,
                      smtp_security: undefined,
                      smtp_username: undefined,
                      smtp_password: undefined,
                    },
              );
            }}
          />
          {a.smtp_server ? (
            <>
              <TextField
                data-testid="integration-smtp-port"
                label={txt.smtpPort}
                value={String(a.smtp_port ?? "")}
                onChange={(v) =>
                  set({ smtp_port: Number(v.replace(/\D/g, "")) || 0 })
                }
              />
              <Segmented
                label={txt.smtpSecurity}
                options={[
                  { id: "tls", label: "TLS" },
                  { id: "starttls", label: "STARTTLS" },
                ]}
                value={a.smtp_security ?? "tls"}
                onChange={(v) =>
                  set({
                    smtp_security: v,
                    smtp_port: v === "tls" ? 465 : 587,
                  })
                }
              />
            </>
          ) : null}
          {a.smtp_server && (
            <>
              <Checkbox
                data-testid="integration-smtp-separate"
                label={sending ? txt.smtpReplace : txt.smtpSeparate}
                hint={sending?.smtp ? txt.smtpKeep : undefined}
                checked={separate}
                onChange={(v) => {
                  setSeparate(v);
                  if (!v)
                    set({ smtp_username: undefined, smtp_password: undefined });
                }}
              />
              {separate && (
                <>
                  <TextField
                    data-testid="integration-smtp-username"
                    label={txt.smtpUsername}
                    value={a.smtp_username ?? ""}
                    onChange={(v) => set({ smtp_username: v })}
                  />
                  <PasswordField
                    sending
                    value={a.smtp_password ?? ""}
                    onChange={(v) => set({ smtp_password: v })}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
      {error && unreachable ? (
        <ServiceFailureRow status="waiting" announce="alert" message={error} />
      ) : error ? (
        <p className="ig-err" role="alert">
          <Icon name="warning" />
          <span>{error}</span>
        </p>
      ) : null}
      <div className="ig-row">
        <ControlButton
          data-testid="cancel"
          size="page"
          variant="secondary"
          onPress={onCancel}
        >
          {txt.cancel}
        </ControlButton>
        <ControlButton
          data-testid={
            sending
              ? "integration-sending-save"
              : relogin
                ? "integration-password-save"
                : "integration-connect"
          }
          size="page"
          variant="primary"
          type="submit"
          isDisabled={!ready}
          isPending={busy}
        >
          {sending
            ? txt.sendingSave
            : relogin
              ? txt.changePassword
              : txt.connectSubmit}
        </ControlButton>
      </div>
    </form>
  );
}

function PasswordField({
  value,
  onChange,
  sending,
}: {
  value: string;
  onChange: (v: string) => void;
  sending?: boolean;
}) {
  return (
    <label className="s-field ig-password">
      <span>{sending ? txt.smtpPassword : txt.appPassword}</span>
      <input
        type="password"
        data-testid={
          sending ? "integration-smtp-password" : "integration-password"
        }
        autoComplete="new-password"
        value={value}
        maxLength={1024}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/** Why the provider has no boundary for a level, honestly. */
function notOffered(provider: ProviderId, level: Level): string {
  const copy = providerCopy[provider];
  if (provider === "google" && level === "drafts") return txt.googleNoDrafts;
  return txt.notOffered(copy.site);
}

/** The level cards: each level the provider offers, one chosen. A level
 * the server lacks the application for is shown and says who adds it; the
 * chosen card lists what agents get in each service. */
function LevelChoice({
  provider,
  level,
  onChange,
}: {
  provider: Provider;
  level?: Level;
  onChange: (level: Level) => void;
}) {
  const copy = providerCopy[provider.id];
  const blocked = (l: NonNullable<Provider["levels"]>[number]) => {
    const microsoftOrder: readonly string[] = microsoftLevels;
    const level = microsoftOrder.indexOf(l.id);
    return (
      l.reason === "site_rule" ||
      (!!provider.microsoft_max_level &&
        level >= 0 &&
        level < microsoftOrder.indexOf(provider.microsoft_max_level))
    );
  };
  const levels = provider.levels ?? [];
  return (
    <AriaRadioGroup
      className="ig-levels"
      aria-label={txt.level}
      value={level ?? null}
      onChange={(v) => onChange(v as Level)}
    >
      {levels.some(blocked) && (
        <p className="ig-meta" data-testid="integration-level-limit">
          {txt.ruleLevelChoices}
        </p>
      )}
      {levels
        .filter((l) => !blocked(l))
        .map((l) => {
          const text = levelCopy[provider.id]?.[l.id];
          return (
            <Radio
              key={l.id}
              value={l.id}
              isDisabled={!l.available}
              className="ig-level"
              data-testid={`integration-level-${l.id}`}
            >
              <span className="ig-level-dot" aria-hidden="true" />
              <span className="ig-level-body">
                <b className="ig-level-name">{text?.name ?? l.id}</b>
                <span className="ig-meta">
                  {l.available
                    ? text?.sum
                    : l.reason === "not_offered"
                      ? notOffered(provider.id, l.id)
                      : txt.levelNeedsApp(copy.name)}
                </span>
                {l.available && level === l.id ? (
                  <ul className="ig-level-svc">
                    {provider.services
                      .filter((s) => s !== "sharepoint")
                      .map((s) => (
                        <li key={s}>
                          <b className="ig-level-svc-name">
                            {serviceName(provider.id, s)}
                          </b>
                          <span className="ig-level-svc-text">
                            {levelAbility(provider.id, l.id, s)}
                          </span>
                        </li>
                      ))}
                  </ul>
                ) : null}
              </span>
            </Radio>
          );
        })}
    </AriaRadioGroup>
  );
}

/** What changing an account's level does, before the person signs in. */
function LevelChange({
  provider,
  account,
  level,
}: {
  provider: Provider;
  account: Account;
  level: Level;
}) {
  const copy = providerCopy[provider.id];
  const current = accountLevel(account);
  const file = provider.services.find((s) => fileServices.includes(s));
  const before = account.services.find((s) => s.id === file)?.access;
  const appFolder = (l?: Level) => l === "app_folder";
  // Microsoft syncs only what an earlier release chose; without such a
  // folder its files are searched at every level and nothing changes.
  const microsoft = provider.id === "microsoft";
  const synced = account.services.some(
    (s) => fileServices.includes(s.id) && !!s.directory,
  );
  const items: [IconName, string][] = [
    ["external", txt.signInAgainAt(copy.gen)],
    [
      "lock",
      isMCP(provider.id)
        ? liveText<{ reauthorize: string }>(mcpText[provider.id]).reauthorize
        : provider.id === "dropbox"
          ? txt.dropboxRevokes
          : provider.id === "google"
            ? txt.googleRevokes
            : txt.oldRemoved(copy.site, copy.gen),
    ],
  ];
  if (file && (!microsoft || synced)) {
    const name = serviceName(provider.id, file);
    const after = levelAccess(level, file);
    const rootChanges = appFolder(account.level) !== appFolder(level);
    const cloudPaused = cloudSitePaused(account);
    if (cloudPaused && synced) items.push(["refresh", rules.cloud.noFinal]);
    else if (
      !cloudPaused &&
      before === "full" &&
      (after !== "full" || rootChanges)
    )
      items.push(["refresh", txt.finalSync(name)]);
    if (
      cloudPaused &&
      synced &&
      account.level === "app_folder" &&
      level === "app_folder"
    )
      items.push(["folder", rules.cloud.replacementFolder]);
    if (rootChanges)
      items.push([
        "folder",
        appFolder(level) ? txt.toAppFolder : txt.fromAppFolder,
      ]);
    if (after === "read" && before !== "read")
      items.push([
        "folder",
        microsoft && microsoftSitePaused(account)
          ? rules.microsoft.mirror
          : microsoft
            ? txt.becomesMirrorKept(name)
            : txt.becomesMirror(name),
      ]);
    if (after === "read" && cloudPaused && synced && before !== "read")
      items.push(["folder", rules.cloud.mirrorBackup]);
    if (after === "full" && before === "read" && !rootChanges)
      items.push([
        "folder",
        microsoft ? txt.syncsAgainKept(name) : txt.syncsAgain(name),
      ]);
  }
  return (
    <>
      <p className="ig-fromto" data-testid="integration-level-change">
        {current ? (
          <span className={`ig-lv ${current.full ? "full" : "narrow"}`}>
            {current.text}
          </span>
        ) : null}
        <span aria-hidden="true">→</span>
        <span className={`ig-lv ${level === "full" ? "full" : "narrow"}`}>
          {levelName(provider.id, level)}
        </span>
      </p>
      <ul className="ig-change">
        {items.map(([icon, text]) => (
          <li key={text}>
            <Icon className="ig-change-icon" name={icon} />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The dialog's warning follows the chosen level: what agents can do with
 * it, or that a narrower level still lets them pass on what they read. */
function LevelWarning({
  provider,
  level,
}: {
  provider: Provider;
  level: Level;
}) {
  if (isMCP(provider.id))
    return (
      <Callout
        tone="warning"
        role="note"
        className="ig-warn"
        data-testid="integration-level-warning"
      >
        {levelCopy[provider.id]?.[level]?.sum}
      </Callout>
    );
  const can: string[] = [];
  const services = provider.services;
  if (services.includes("mail") && levelAccess(level, "mail") === "full")
    can.push(txt.canSendMail);
  if (
    services.includes("calendar") &&
    levelAccess(level, "calendar") === "full"
  )
    can.push(txt.canCalendar);
  const file = services.find((s) => fileServices.includes(s));
  if (file && level === "app_folder") can.push(txt.canAppFolder);
  else if (file && levelAccess(level, file) === "full") can.push(txt.canFiles);
  const first = can.length
    ? txt.agentsCan(can)
    : level === "drafts"
      ? txt.draftsWarning
      : txt.readWarning;
  return (
    <Callout
      tone="warning"
      icon="shield"
      role="note"
      className="ig-warn"
      data-testid="integration-level-warning"
      title={first}
    >
      {isMicrosoftOrGoogle(provider) ? (
        <span data-testid="integration-requested-access">
          {txt.requestedAccess(providerCopy[provider.id].site)}
        </span>
      ) : (
        txt.levelWarningRest(providerCopy[provider.id].site)
      )}
    </Callout>
  );
}

function isMicrosoftOrGoogle(provider: Provider) {
  return provider.id === "microsoft" || provider.id === "google";
}

function Intro({
  provider,
  account,
  onContinue,
  onCancel,
}: {
  provider: Provider;
  /** The account whose level changes; absent when connecting a new one. */
  account?: Account;
  onContinue: (level?: Level) => void;
  onCancel: () => void;
}) {
  const copy = providerCopy[provider.id];
  const offered = provider.levels?.filter((l) => l.available) ?? [];
  const current = account?.level;
  const [level, setLevel] = useState<Level | undefined>(() =>
    current && offered.some((l) => l.id === current) ? current : offered[0]?.id,
  );
  const how =
    provider.login === "device_code"
      ? txt.howDevice(copy.gen)
      : provider.login === "pasted_redirect"
        ? txt.howPaste(copy.site)
        : txt.howPassword;
  const continueButton = (
    <ControlButton
      data-testid="integration-continue"
      size="page"
      variant="primary"
      isDisabled={
        provider.levels !== undefined &&
        (!offered.some((l) => l.id === level) ||
          (account !== undefined &&
            level === current &&
            !cloudSitePaused(account)))
      }
      onPress={() => onContinue(level)}
    >
      {provider.login === "app_password" || provider.id === "iprally" ? null : (
        <Icon name="external" />
      )}
      {provider.id === "iprally"
        ? liveText(iprallyText).signIn
        : txt.continueTo(
            provider.login === "app_password" ? undefined : copy.site,
          )}
    </ControlButton>
  );
  const buttons = (
    <div className="ig-row">
      <ControlButton
        data-testid="cancel"
        size="page"
        variant="secondary"
        onPress={onCancel}
      >
        {txt.cancel}
      </ControlButton>
      {continueButton}
    </div>
  );
  if (provider.id === "iprally")
    return (
      <>
        <p className="ig-p" data-testid="iprally-scope">
          {liveText(iprallyText).scope}
        </p>
        {buttons}
      </>
    );
  if (provider.levels)
    return (
      <>
        {account ||
        isMicrosoftOrGoogle(provider) ||
        isMCP(provider.id) ? null : (
          <CloudFolderHint />
        )}
        <p className="ig-lead">{txt.whatMay}</p>
        <LevelChoice provider={provider} level={level} onChange={setLevel} />
        {account && level ? (
          <LevelChange provider={provider} account={account} level={level} />
        ) : isMicrosoftOrGoogle(provider) ||
          hasApprovalHelp(provider.id) ? null : (
          <p className="ig-p">
            {how} {txt.levelAsked(copy.gen, copy.site)}
          </p>
        )}
        {/* The MCP level picker already shows the same summary. */}
        {level && !hasApprovalHelp(provider.id) ? (
          <LevelWarning provider={provider} level={level} />
        ) : null}
        {provider.id === "trello" && (
          <p className="ig-p" data-testid="trello-workspaces">
            {liveText(trelloText).workspaces}
          </p>
        )}
        {buttons}
      </>
    );
  return (
    <>
      {provider.id === "dropbox" && <CloudFolderHint />}
      <p className="ig-lead">{txt.agentsGet}</p>
      <ul className="ig-picks">
        {provider.services.map((s) => (
          <li className="ig-pick" key={s}>
            <span className="ig-ic sm">
              <Icon name={serviceIcons[s]} />
            </span>
            <span>
              <b>{serviceName(provider.id, s)}</b>
              <span className="ig-meta">
                {fileServices.includes(s)
                  ? txt.pickFiles
                  : s === "mail"
                    ? txt.pickMail
                    : s === "patents"
                      ? txt.pickSearch
                      : txt.pickOther}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="ig-p">{how}</p>
      <AgentWarning />
      {buttons}
    </>
  );
}

/** Which organisation's data a new Microsoft connection reaches, asked
 * only where the server serves several: its own first, then the others. */
function OrganisationStep({
  provider,
  onChoose,
  onCancel,
}: {
  provider: Provider;
  onChoose: (tenant: string) => void;
  onCancel: () => void;
}) {
  const orgs = provider.organisations ?? [];
  const [tenant, setTenant] = useState<string | undefined>(orgs[0]?.tenant_id);
  return (
    <>
      <p className="ig-lead" id="integration-org-lead">
        {txt.org.stepLead}
      </p>
      <AriaRadioGroup
        className="ig-levels"
        aria-labelledby="integration-org-lead"
        value={tenant ?? null}
        onChange={setTenant}
        data-testid="integration-organisations"
      >
        {orgs.map((o) => (
          <Radio
            key={o.tenant_id}
            value={o.tenant_id}
            className="ig-level"
            data-testid={`integration-organisation-${o.tenant_id}`}
          >
            <span className="ig-level-dot" aria-hidden="true" />
            <span className="ig-level-body">
              <b className="ig-level-name">
                {organisationLabel(o.tenant_id, provider)}
              </b>
            </span>
          </Radio>
        ))}
      </AriaRadioGroup>
      {orgs.some((o) => !o.own) ? (
        <p className="ig-meta">{txt.org.guestHint}</p>
      ) : null}
      <div className="ig-row">
        <ControlButton
          data-testid="cancel"
          size="page"
          variant="secondary"
          onPress={onCancel}
        >
          {txt.cancel}
        </ControlButton>
        <ControlButton
          data-testid="integration-organisation-continue"
          size="page"
          variant="primary"
          isDisabled={!tenant}
          onPress={() => tenant && onChoose(tenant)}
        >
          {txt.org.continue}
        </ControlButton>
      </div>
    </>
  );
}

/** The chosen organisation at the top of the sign-in, and for another
 * organisation than the server's own, how a guest signs in. */
function OrganisationLine({ label, guest }: { label: string; guest: boolean }) {
  return (
    <p className="ig-orgline" data-testid="integration-orgline">
      <Icon className="ig-orgline-icon" name="users" />
      <strong>{label}</strong>
      {guest ? <span className="ig-meta">{txt.org.guestLine}</span> : null}
    </p>
  );
}

/** The sign-in dialog. The app decides the stage from the host's replies. */
export function ConnectDialog({
  provider,
  stage,
  onContinue,
  onPassword,
  onPaste,
  onFolders,
  onSkipFolders,
  onRestart,
  onClose,
  onOrganisation,
  organisation,
  level,
  accounts = [],
  handoverBusy,
  handoverError,
  handoverConversation,
  onAgentTake,
}: {
  provider?: Provider;
  stage: ConnectStage;
  handoverBusy?: boolean;
  handoverError?: string;
  handoverConversation?: { workspace: string; agent: string };
  onAgentTake?: (level: Level, levelName: string) => void;
  /** Chooses the organisation of a new Microsoft connection. */
  onOrganisation?: (tenant: string) => void;
  /** The connection's organisation, where the server serves several: the
   * dialog names it and its refusals speak of it. */
  organisation?: Organisation;
  /** The level the person chose, for a refusal that names it. */
  level?: Level;
  /** The integration list's accounts, for the services a new grant reaches. */
  accounts?: Account[];
  /** Starts the sign-in, at the chosen level for a provider with levels. */
  onContinue: (level?: Level) => void;
  onPassword: (account: PasswordAccount) => void;
  onPaste: (url: string) => void;
  onFolders: (ids: string[]) => void;
  /** Completes the sign-in without files, for a provider with other services. */
  onSkipFolders?: () => void;
  onRestart: () => void;
  /** Closing an initial sync leaves the daemon working in the background. */
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const loginView = stage.stage === "login" ? stage.view : undefined;
  const approval =
    loginView?.provider === "microsoft" ? loginView.approval : undefined;
  const message = approval ? readyMessage(approval) : undefined;
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageCopied, setMessageCopied] = useState<"" | "message" | "link">(
    "",
  );
  const approvalKey = approval
    ? `${approval.level}:${approval.client_id ?? ""}:${approval.consent_url ?? ""}`
    : "";
  const failureKey =
    loginView?.state === "failed" ? (loginView.failure ?? "") : "";
  useEffect(() => {
    void stage.stage;
    heading.current?.focus();
  }, [stage.stage]);
  useEffect(() => {
    void stage.stage;
    void loginView?.attempt_id;
    void approvalKey;
    void failureKey;
    void loginView?.state;
    setMessageOpen(false);
    setMessageCopied("");
  }, [
    stage.stage,
    loginView?.attempt_id,
    approvalKey,
    failureKey,
    loginView?.state,
  ]);
  if (!provider) return null;
  const copy = providerCopy[provider.id];
  // Google lets a person leave services out at its consent screen; the
  // connected view says at once what the agents got (Jari 21.11.2026).
  const granted = (address?: string) => {
    const a =
      provider.id === "google" &&
      accounts.find((x) => x.provider === "google" && x.address === address);
    return a ? (
      <GrantSummary account={a} name={(id) => serviceName("google", id)} />
    ) : null;
  };
  const activeLogin =
    stage.stage === "login" &&
    !["none", "completed", "failed"].includes(stage.view.state) &&
    !(stage.view.state === "completing" && stage.view.address);
  const relogin =
    (stage.stage === "password" && stage.relogin) ||
    (stage.stage === "login" && stage.view.relogin) ||
    (stage.stage === "connected" && stage.relogin);
  const title =
    (stage.stage === "password" || stage.stage === "connected") && stage.sending
      ? txt.sendingSettings
      : stage.stage === "intro" && stage.account
        ? txt.titleLevel(copy.name)
        : relogin
          ? txt.titleRelogin(copy.name)
          : txt.titleConnect(copy.name);
  const orgLabel = organisation
    ? organisationLabel(organisation.tenant_id, provider)
    : undefined;
  const showMessage = message
    ? () => {
        setMessageCopied("");
        setMessageOpen(true);
      }
    : undefined;
  let body: ReactNode = null;
  switch (stage.stage) {
    case "organisation":
      body = (
        <OrganisationStep
          provider={provider}
          onChoose={(t) => onOrganisation?.(t)}
          onCancel={onClose}
        />
      );
      break;
    case "intro":
      body = (
        <Intro
          provider={provider}
          account={stage.account}
          onContinue={onContinue}
          onCancel={onClose}
        />
      );
      break;
    case "password":
      body = (
        <PasswordForm
          provider={provider.id}
          relogin={stage.relogin}
          sending={stage.sending}
          error={stage.error}
          unreachable={stage.unreachable}
          busy={stage.busy}
          onSubmit={onPassword}
          onCancel={onClose}
        />
      );
      break;
    case "uncertain":
      body = (
        <ServiceFailureRow
          status="uncertain"
          announce="alert"
          message={txt.uncertain}
          action={
            <ControlButton
              data-testid="dialog-close"
              size="page"
              variant="primary"
              onPress={onClose}
            >
              {txt.close}
            </ControlButton>
          }
        />
      );
      break;
    case "connected": {
      body = (
        <>
          <p
            data-testid="integration-connected"
            className="ig-result ok"
            role="status"
          >
            <Icon name="check" />
            <span>
              {stage.sending
                ? txt.sendingSaved
                : stage.relogin
                  ? txt.reloggedIn(stage.address)
                  : txt.connectedTo(stage.address)}
            </span>
          </p>
          {granted(stage.address)}
          <div className="ig-row">
            <ControlButton
              data-testid="integration-done"
              size="page"
              variant="primary"
              onPress={onClose}
            >
              {txt.done}
            </ControlButton>
          </div>
        </>
      );
      break;
    }
    case "login": {
      const v = stage.view;
      const steps = <Steps provider={provider} view={v} />;
      if (
        v.state === "starting" ||
        v.state === "completing" ||
        v.state === "none"
      )
        body = (
          <>
            {steps}
            <p
              data-testid={
                v.state === "completing" && v.address
                  ? "integration-initial-sync"
                  : "integration-login-wait"
              }
              className="ig-wait"
              role="status"
            >
              <span className="ig-spin" aria-hidden="true" />
              {v.state === "completing" && v.address
                ? txt.initialSync
                : v.state === "completing"
                  ? v.login_phase === "files_discovery"
                    ? txt.filesDiscovery
                    : v.login_phase === "outlook_finishing"
                      ? txt.outlookFinishing
                      : txt.finishing
                  : txt.starting}
            </p>
            {v.state === "completing" && v.address && (
              <>
                {v.progress && <SyncProgressStatus progress={v.progress} />}
                <p className="ig-p">{txt.closeAnytime}</p>
                <ControlButton
                  data-testid="integration-sync-background"
                  size="page"
                  variant="secondary"
                  onPress={onClose}
                >
                  {txt.background}
                </ControlButton>
              </>
            )}
          </>
        );
      else if (v.state === "device_code")
        body = (
          <>
            {steps}
            <DeviceCodeStep
              key={`${v.login_phase}:${v.user_code}`}
              view={v}
              level={level}
              approval={v.approval}
              handoverBusy={handoverBusy}
              onAgentTake={onAgentTake}
              onShowMessage={showMessage}
              onCancel={onClose}
            />
          </>
        );
      else if (v.state === "open_url")
        body = (
          <>
            {steps}
            <PasteStep
              key={v.provider === "iprally" ? v.attempt_id : undefined}
              view={v}
              error={stage.error}
              iprallyPasteError={stage.iprallyPasteError}
              busy={stage.busy}
              onPaste={onPaste}
              onCancel={onClose}
              onRestart={onRestart}
            />
          </>
        );
      else if (v.state === "choose_folders")
        body = (
          <>
            {steps}
            <FolderStep
              view={v}
              provider={provider}
              busy={stage.busy}
              error={stage.error}
              onChoose={onFolders}
              onSkip={
                // A renewal's folder step chooses again among files that may
                // already sync; leaving them out is not offered there.
                onSkipFolders &&
                !v.relogin &&
                provider.services.some((s) => !fileServices.includes(s))
                  ? onSkipFolders
                  : undefined
              }
              onCancel={onClose}
            />
          </>
        );
      else if (v.state === "failed")
        body = (
          <FailedStep
            view={v}
            error={stage.error}
            others={provider.services.some((s) => !fileServices.includes(s))}
            organisation={
              organisation && orgLabel
                ? { label: orgLabel, own: organisation.own }
                : undefined
            }
            level={level}
            approval={v.approval}
            handoverBusy={handoverBusy}
            onAgentTake={onAgentTake}
            onShowMessage={showMessage}
            onRestart={onRestart}
            onClose={onClose}
          />
        );
      else {
        const dir =
          v.relogin || provider.id === "microsoft"
            ? undefined
            : provider.services.some((s) => fileServices.includes(s));
        body = (
          <>
            <p
              data-testid="integration-connected"
              className="ig-result ok"
              role="status"
            >
              <Icon name="check" />
              <span>
                {v.relogin
                  ? txt.reloggedIn(v.email ?? v.address ?? "")
                  : txt.connectedTo(v.email ?? v.address ?? "")}
              </span>
            </p>
            {granted(v.address)}
            {(() => {
              const a = accounts.find(
                (x) =>
                  x.provider === provider.id &&
                  x.address === v.address &&
                  (x.tenant_id ?? "") === (v.tenant_id ?? ""),
              );
              return a && filesOnly(a) ? (
                <p
                  className="ig-notice"
                  role="status"
                  data-testid="integration-guest-files"
                >
                  <Icon name="info" />
                  <span>{txt.org.guestFiles}</span>
                </p>
              ) : null;
            })()}
            {dir ? <p className="ig-p">{txt.foldersContinue}</p> : null}
            <div className="ig-row">
              <ControlButton
                data-testid="integration-done"
                size="page"
                variant="primary"
                onPress={onClose}
              >
                {txt.done}
              </ControlButton>
            </div>
          </>
        );
      }
      break;
    }
  }
  const panelShown =
    messageOpen && approval?.possible && message && loginView !== undefined;
  if (panelShown && approval && message && loginView)
    body = (
      <ApprovalMessagePanel
        approval={approval}
        message={message}
        copied={messageCopied}
        onCopy={setMessageCopied}
        failed={loginView.state === "failed"}
        onBack={() => {
          if (loginView.state === "device_code") {
            setMessageOpen(false);
          } else {
            setMessageOpen(false);
            onRestart();
          }
        }}
        onClose={onClose}
      />
    );
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable={!activeLogin}
      isKeyboardDismissDisabled={activeLogin}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="ah-modal ig-dlg">
        <AriaDialog
          data-testid="integration-dialog"
          data-provider={provider.id}
          data-stage={stage.stage}
          className="ah-dialog"
          aria-label={title}
        >
          <div className="ig-dh">
            <ProviderMark provider={provider.id} small />
            <Heading
              slot="title"
              ref={heading}
              data-testid="integration-title"
              tabIndex={-1}
            >
              {title}
            </Heading>
            <ControlButton
              data-testid="dialog-close"
              size="row"
              variant="quiet"
              presentation="icon"
              aria-label={txt.close}
              onPress={onClose}
            >
              <Icon name="cross" />
            </ControlButton>
          </div>
          <div className="ig-flow">
            {orgLabel &&
            organisation &&
            stage.stage !== "organisation" &&
            stage.stage !== "uncertain" ? (
              <OrganisationLine
                label={orgLabel}
                guest={
                  !organisation.own &&
                  (stage.stage === "intro" ||
                    (stage.stage === "login" &&
                      ["starting", "device_code"].includes(stage.view.state)))
                }
              />
            ) : null}
            {handoverError ? (
              <div
                className="ig-err ig-approval-error"
                role="alert"
                data-testid="integration-handover-error"
              >
                <Icon name="warning" />
                <span>{handoverError}</span>
                {handoverConversation ? (
                  <a
                    className="ig-link"
                    data-testid="integration-handover-conversation"
                    href={`/workspaces/${handoverConversation.workspace}?conversation=${encodeURIComponent(handoverConversation.agent)}`}
                  >
                    {ask.openConversation}
                  </a>
                ) : null}
              </div>
            ) : null}
            {body}
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

const accountTitle = (a: Account) =>
  a.email ??
  (a.provider === "zoom" ? liveText(zoomText).ownAccount : a.address);

/** Removal: the tool's login goes; synced folders stay unless asked, and
 * then go to the Trash. */
export function RemoveDialog({
  account,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  account?: Account;
  busy?: boolean;
  error?: string;
  onConfirm: (deleteDirectories: boolean) => void;
  onClose: () => void;
}) {
  const [trash, setTrash] = useState(false);
  if (!account) return null;
  const copy = providerCopy[account.provider];
  const dirs = account.services.filter((s) => s.directory);
  const tools = account.services.filter((s) => !s.directory);
  const lost = sentences(
    tools.length > 0 &&
      txt.lostTools(
        tools.map((s) => serviceName(account.provider, s.id)).join(txt.and),
      ),
    dirs.length > 0 && txt.lostSync(copy.ill),
  );
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className="ah-modal">
        <AriaDialog
          className="ah-dialog"
          role="alertdialog"
          data-provider={account.provider}
          aria-label={txt.removeQuestion(accountTitle(account))}
        >
          <Heading slot="title">
            {txt.removeTitle(copy.name, accountTitle(account))}
          </Heading>
          <p>
            {sentences(
              lost,
              txt.signInRemoved,
              ["imap", "caldav", "carddav"].includes(account.provider)
                ? txt.appPasswordStays(account.provider === "imap")
                : account.provider === "zoom"
                  ? liveText(zoomText).revoke
                  : txt.grantStays(copy.name),
            )}
          </p>
          {dirs.length ? (
            <Checkbox
              data-testid="integration-remove-files"
              label={txt.trashFolders(dirs.map((d) => d.directory ?? ""))}
              hint={txt.trashHint}
              checked={trash}
              onChange={setTrash}
            />
          ) : null}
          {error ? <p role="alert">{error}</p> : null}
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="cancel"
              size="page"
              variant="secondary"
              autoFocus
              onPress={onClose}
            >
              {txt.cancel}
            </ControlButton>
            <ControlButton
              data-testid="integration-remove-confirm"
              size="page"
              variant="danger"
              isPending={busy}
              onPress={() => onConfirm(trash)}
            >
              {txt.removeConfirm}
            </ControlButton>
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
