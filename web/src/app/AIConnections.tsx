import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import {
  accountRegionAndPlan,
  routeKeyFits,
  routeKeyPrefix,
  routePresentation,
  routeProviderLink,
} from "../components/aiRoutePresentation";
import { ChatOnlyMark, ChatOnlyUses } from "../components/ChatOnlyMark";
import { ChatOnlySubscriptionButton } from "../components/ChatOnlySubscriptionButton";
import { ControlButton, ExternalLink } from "../components/ControlElements";
import { LetterMark } from "../components/Integrations";
import { refused } from "../components/ModelPicker";
import type {
  RegisteredModelRoute,
  RouteGroup,
} from "../components/modelRoutes";
import { ProviderMark, RouteProviderMark } from "../components/ProviderMark";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { StatusMark } from "../components/Status";
import { Surface } from "../components/Surface";
import { WorkspaceSubscriptionSettings } from "../components/WorkspaceSubscriptions";
import { formatCalendarDate, liveText, useText } from "../i18n";
import { colon } from "../i18n/facts";
import { accountText } from "../text/account";
import { aiConnectionsText } from "../text/aiConnections";
import { aiSignInText } from "../text/aiSignIn";
import { claudeEndText } from "../text/claudeEnd";
import { piCredentialsText } from "../text/piCredentials";
import { serverAIText } from "../text/serverAI";
import { useAISignIn } from "./AISignIn";
import { AntigravitySignIn } from "./AntigravitySignIn";
import {
  canOffer,
  conflictingPlan,
  connectionPriority,
  groupOf,
  placement,
  regionFirst,
} from "./aiConnectionRoutes";
import { aiProvider, announceSignedIn } from "./aiSignIn";
import { ClaudeSignIn } from "./ClaudeSignIn";
import { claudeProvider } from "./claudeEnd";
import { claudeEndTitle } from "./claudeEndNotice";
import { GoogleSignIn } from "./GoogleSignIn";
import { writeOutcome } from "./mutations";
import { readSiteOnboarding, type SiteOnboarding } from "./onboardingConfig";
import { ModelChips, modelsLine } from "./PiCredentials";
import { usePiModels } from "./PiModels";
import {
  type Credentials,
  fetchCredentials,
  readCredentials,
  storedKey,
  writeCredential,
} from "./piCredentialStore";
import { readServerAI, type ServerAIView } from "./serverAI";

const t = liveText(aiConnectionsText);
const txt = liveText(piCredentialsText);
const account = liveText(accountText);
const aiText = liveText(serverAIText);
const repairText = liveText(aiSignInText);
const unavailable = (server: ServerAIView, route: RegisteredModelRoute) =>
  placement(server, route) === "unavailable";
/** Why a site rule pauses a stored connection. The site's own key is not a
 * personal one, so only a rule on the route itself pauses it. */
const pausedReason = (route: RegisteredModelRoute, site = false) =>
  route.rule_off && !(site && route.rule_off === "own_key")
    ? t.pausedRow[route.rule_off]
    : undefined;
const conflictReason = (route: RegisteredModelRoute) =>
  route.service === "qwen-token-plan" ? t.qwenConflict : t.conflict;
const mask = (
  route: RegisteredModelRoute,
  suffix: string | null | undefined,
) =>
  suffix
    ? `${route.provider === "google" ? "" : routeKeyPrefix(route)}…${suffix}`
    : undefined;
const givenDay = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : formatCalendarDate(date);
};

function Billing({
  route,
  siteKey = false,
}: {
  route: RegisteredModelRoute;
  siteKey?: boolean;
}) {
  const [name, , biller] = routePresentation(route);
  const href = routeProviderLink[route.provider];
  return (
    <div className="s-ai-billing s-desc">
      {!siteKey && <span>{t.bills(biller)}</span>}
      {href && (
        <ExternalLink
          data-testid="ai-provider-site"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t.serviceLink(name)}
        >
          {t.serviceSite}
        </ExternalLink>
      )}
    </div>
  );
}

function Offers({
  server,
  group,
  options,
  note,
}: {
  server: ServerAIView;
  group: RouteGroup;
  options: { route: RegisteredModelRoute; control: ReactNode }[];
  note?: ReactNode;
}) {
  const bucket = (where: ReturnType<typeof placement>) =>
    options
      .filter(({ route }) => placement(server, route) === where)
      .sort(
        (a, b) =>
          connectionPriority(server, a.route) -
          connectionPriority(server, b.route),
      );
  const here = bucket("here");
  const other = bucket("other");
  const away = bucket("unavailable");
  const controls = (entries: typeof options) => (
    <div className="s-ai-quicks">
      {entries.map(({ control, route }) => (
        <div key={route.service}>{control}</div>
      ))}
    </div>
  );
  return (
    <div className="s-ai-offers" data-testid={`ai-offers-${group}`}>
      {here.length > 0 && (
        <>
          <p className="s-desc">
            {group === "subscription"
              ? t.availableSubscriptions
              : t.availableKeys}
          </p>
          {controls(here)}
        </>
      )}
      {other.length > 0 && (
        <details data-testid={`ai-other-${group}`}>
          <summary data-testid="ai-world-fold">
            {server.world === "west" ? t.otherChinese : t.otherWestern}
          </summary>
          <p className="s-desc">{t.otherReason}</p>
          {controls(other)}
        </details>
      )}
      {away.length > 0 && (
        <details data-testid={`ai-unavailable-${group}`}>
          <summary data-testid="ai-world-fold">{t.unavailable}</summary>
          <p className="s-desc">{t.unavailableReason}</p>
          <ul>
            {away.map(({ route }) => (
              <li
                key={route.service}
                tabIndex={route.payment === "subscription" ? -1 : undefined}
                data-settings-row={
                  route.payment === "subscription" ? route.service : undefined
                }
              >
                {routePresentation(route)[0]}
              </li>
            ))}
          </ul>
        </details>
      )}
      {note}
    </div>
  );
}

type WorkspaceSignInSettings = Omit<
  ComponentProps<typeof WorkspaceSubscriptionSettings>,
  "personalSignIns"
>;

export function AIConnections({
  csrf,
  onPiSignIn,
  showMissingGoogle,
  antigravityEnabled,
  workspaceSignIns,
}: {
  csrf?: string;
  onPiSignIn?: () => void;
  showMissingGoogle?: boolean;
  antigravityEnabled?: boolean;
  workspaceSignIns?: WorkspaceSignInSettings;
}) {
  const [server, setServer] = useState<ServerAIView>();
  const [credentials, setCredentials] = useState<Credentials>();
  const [given, setGiven] = useState<SiteOnboarding["site_key_copy"]>();
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [credentialError, setCredentialError] = useState<"read" | "write">();
  const [revision, retry] = useState(0);
  const [editor, setEditor] = useState<{
    route: RegisteredModelRoute;
    choices: RegisteredModelRoute[];
  }>();
  const [confirm, setConfirm] = useState<RegisteredModelRoute>();
  const [busy, setBusy] = useState(false);
  const [savedRoute, focusSavedRoute] = useState<string>();
  const connections = useRef<HTMLDivElement>(null);
  const writing = useRef(false);
  const { data: catalog, refresh: refreshModels } = usePiModels();
  useEffect(() => {
    void revision;
    const controller = new AbortController();
    void readServerAI(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setServer(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalogFailed(true);
      });
    void fetchCredentials(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setCredentials(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCredentialError("read");
      });
    void readSiteOnboarding(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setGiven(value.site_key_copy);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!savedRoute) return;
    const frame = requestAnimationFrame(() => {
      connections.current
        ?.querySelector<HTMLElement>(
          `[data-testid="api-key-row-${CSS.escape(savedRoute)}"]`,
        )
        ?.focus();
      focusSavedRoute(undefined);
    });
    return () => cancelAnimationFrame(frame);
  }, [savedRoute]);

  const change = async (route: RegisteredModelRoute, key?: string) => {
    if (!csrf || writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      const outcome = await writeOutcome(
        await writeCredential(csrf, route.provider, key),
      );
      if (
        outcome.kind === "refused" &&
        outcome.status === 409 &&
        outcome.code === "provider_conflict"
      )
        return "conflict";
      if (outcome.kind !== "ok") throw Error("credential not confirmed");
      setCredentials(await readCredentials(outcome.response));
      const provider = aiProvider(route.provider);
      if (key !== undefined) {
        if (provider) announceSignedIn(provider);
        focusSavedRoute(route.provider);
      }
      refreshModels();
      setEditor(undefined);
    } catch {
      setEditor(undefined);
      setCredentials(undefined);
      setCredentialError("write");
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const aiRefused = useAISignIn().refused;
  const loading = (
    <section
      className="s-ai-connections"
      data-settings-row={server ? "api-keys" : undefined}
      tabIndex={server ? -1 : undefined}
    >
      {catalogFailed || credentialError ? (
        <ServiceFailureRow
          status={credentialError === "write" ? "uncertain" : "info"}
          announce="alert"
          message={
            credentialError === "write"
              ? txt.uncertain
              : catalogFailed
                ? t.catalogFailed
                : txt.readFailed
          }
          action={
            <ControlButton
              size="row"
              data-testid="ai-connections-retry"
              onPress={() => {
                setCatalogFailed(false);
                setCredentialError(undefined);
                retry((value) => value + 1);
              }}
            >
              {t.retry}
            </ControlButton>
          }
        />
      ) : (
        <p className="s-desc" role="status">
          {t.loading}
        </p>
      )}
    </section>
  );
  if (!server) return loading;

  const keyRoutes = server.routes.filter((r) => r.payment !== "subscription");
  const connected = keyRoutes
    .filter((r) => storedKey(credentials, r.provider)?.present)
    .sort(
      (a, b) => connectionPriority(server, a) - connectionPriority(server, b),
    );
  const offered = keyRoutes.filter((r) => canOffer(r) && !r.rule_off);
  const related = (route: RegisteredModelRoute) =>
    offered.filter(
      (r) => r.service === route.service && r.payment === route.payment,
    );
  const siteOf = (route: RegisteredModelRoute) =>
    given?.provider === route.provider &&
    given.suffix === storedKey(credentials, route.provider)?.suffix
      ? given
      : undefined;
  const open = (route: RegisteredModelRoute, choices: RegisteredModelRoute[]) =>
    setEditor({ route, choices });
  const keyOffers = (group: RouteGroup) => {
    const byService = new Map<string, RegisteredModelRoute[]>();
    for (const route of offered) {
      if (
        groupOf(route) !== group ||
        storedKey(credentials, route.provider)?.present
      )
        continue;
      const choices = byService.get(route.service) ?? [];
      byService.set(route.service, [...choices, route]);
    }
    return [...byService.values()].map((missing) => {
      const free = missing.filter((r) => !conflictingPlan(r, connected));
      const route = regionFirst(server, free.length ? free : missing);
      const [name, mark] = routePresentation(route);
      const providerMark = (
        <RouteProviderMark
          key={route.provider}
          route={route.provider}
          size={22}
          fallback={
            <LetterMark
              mark={mark}
              tone={group === "subscription" ? 2 : 3}
              small
            />
          }
        />
      );
      const connect = () => open(route, related(route));
      return {
        route,
        control:
          group === "subscription" && route.interactive_only ? (
            <ChatOnlySubscriptionButton
              service={route.service}
              name={name}
              mark={providerMark}
              isDisabled={busy || !csrf}
              onPress={connect}
            />
          ) : (
            <ControlButton
              className="s-ai-quick"
              size="row"
              data-testid={`ai-quick-${route.service}`}
              isDisabled={busy || !csrf}
              onPress={connect}
            >
              {providerMark}
              {name}
            </ControlButton>
          ),
      };
    });
  };
  const rows = (group: RouteGroup) =>
    connected
      .filter((r) => groupOf(r) === group)
      .map((route) => {
        const [name, mark] = routePresentation(route);
        const maskedKey = mask(
          route,
          storedKey(credentials, route.provider)?.suffix,
        );
        const site = siteOf(route);
        const models =
          catalog?.models.filter(
            (m) => m.provider === route.provider && !m.older,
          ) ?? [];
        const refusedAll = models.length > 0 && models.every((m) => refused(m));
        const away = unavailable(server, route);
        const paused = away ? undefined : pausedReason(route, !!site);
        const provider = aiProvider(route.provider);
        const repair =
          !paused && provider && aiRefused.includes(provider)
            ? repairText.services[provider]
            : undefined;
        const changeKey =
          !away && canOffer(route) && !route.rule_off ? (
            <ControlButton
              size="row"
              variant={refusedAll ? "primary" : "secondary"}
              isDisabled={busy || !csrf}
              onPress={() => open(route, [route])}
              data-testid="api-key-add"
            >
              {site ? txt.changeToOwn : txt.change}
            </ControlButton>
          ) : undefined;
        return (
          <div
            className="s-row s-marked"
            key={route.provider}
            tabIndex={-1}
            data-testid={`api-key-row-${route.provider}`}
            data-site={
              site ? (site.current ? "current" : "earlier") : undefined
            }
          >
            <RouteProviderMark
              route={route.provider}
              size={36}
              fallback={
                <LetterMark
                  mark={mark}
                  tone={group === "subscription" ? 2 : 3}
                />
              }
            />
            <div className="s-lbl">
              <strong className="s-key-name">
                {name}
                {route.payment === "subscription_key" && (
                  <StatusMark
                    kind="pill"
                    tone="neutral"
                    label={t.subscriptionKey}
                    data-testid="ai-subscription-key"
                  />
                )}
                {maskedKey ? (
                  <code data-testid="api-key-suffix">{maskedKey}</code>
                ) : (
                  <span className="s-desc">{txt.savedKey}</span>
                )}
                {site && (
                  <StatusMark
                    data-testid="api-key-site"
                    kind="pill"
                    tone={site.current ? "info" : "warning"}
                    label={txt.fromAdmin}
                  />
                )}
              </strong>
              <span className="s-desc">{accountRegionAndPlan(route)}</span>
              <span
                className={`s-desc${away || paused || (refusedAll && !repair) ? " s-bad" : ""}`}
                data-testid="api-key-desc"
                data-paused={paused ? route.rule_off : undefined}
              >
                {away
                  ? t.unavailableRow
                  : paused
                    ? paused
                    : refusedAll && !repair
                      ? txt.refusedAll(name)
                      : null}
                {site &&
                  (site.current
                    ? txt.givenCurrent(givenDay(site.at))
                    : txt.givenEarlier(givenDay(site.at)))}
              </span>
              {route.service === "qwen-token-plan" && route.exclusive_group && (
                <span className="s-desc" data-testid="ai-plan-limit">
                  {t.qwenLimit}
                </span>
              )}
              {route.interactive_only && <ChatOnlyMark />}
              <Billing route={route} siteKey={!!site} />
            </div>
            <div
              className="s-val"
              data-testid="api-key-state"
              data-present="true"
            >
              {paused && (
                <StatusMark kind="pill" tone="warning" label={t.paused} />
              )}
              {!away && refusedAll && !repair && (
                <StatusMark
                  tone="danger"
                  kind="error"
                  label={txt.notAnswering}
                />
              )}
              {!repair && changeKey}
              <ControlButton
                data-testid="api-key-remove-open"
                size="row"
                isDisabled={busy || !csrf}
                variant="quiet"
                onPress={() => setConfirm(route)}
              >
                {txt.remove}
              </ControlButton>
            </div>
            {repair && (
              <ServiceFailureRow
                className="s-service-failure"
                status="waiting"
                message={repair.title}
                action={changeKey}
              />
            )}
            {models.length > 0 && (
              <div className="s-key-models">
                <span className="s-desc">{txt.opens}</span>
                <ModelChips models={models} />
              </div>
            )}
          </div>
        );
      });
  return (
    <div ref={connections} className="s-stack">
      <Subscriptions
        server={server}
        credentials={credentials}
        credentialsUnknown={!!credentialError}
        csrf={csrf}
        onPiSignIn={onPiSignIn}
        showMissingGoogle={showMissingGoogle}
        rows={rows("subscription")}
        options={credentials ? keyOffers("subscription") : []}
        workspaceSignIns={workspaceSignIns}
      />
      {antigravityEnabled && <AntigravitySignIn key={csrf} csrf={csrf} />}
      {credentials ? (
        <section
          className="s-ai-connections"
          data-settings-row="api-keys"
          tabIndex={-1}
          aria-labelledby="api-keys-heading"
        >
          <h3 className="s-h3" id="api-keys-heading">
            {txt.apiKeys}
          </h3>
          <Surface pad="none" divided className="s-card">
            {rows("key")}
            <Offers server={server} group="key" options={keyOffers("key")} />
          </Surface>
        </section>
      ) : (
        loading
      )}
      {editor && credentials && (
        <KeyDialog
          initial={editor.route}
          choices={editor.choices}
          credentials={credentials}
          connected={connected}
          busy={busy}
          csrf={csrf}
          siteOf={siteOf}
          change={change}
          close={() => setEditor(undefined)}
        />
      )}
      <ModalOverlay
        className="ah-overlay"
        isOpen={!!confirm}
        onOpenChange={(open) => {
          if (!open) setConfirm(undefined);
        }}
        isDismissable
      >
        <Modal className="ah-modal">
          <Dialog className="ah-dialog" data-testid="ai-key-removal">
            <Heading slot="title">{txt.removeQuestion}</Heading>
            <p>
              {txt.removeEffect(
                confirm ? routePresentation(confirm)[0] : "",
                !!confirm && catalog?.default_provider === confirm.provider,
              )}
            </p>
            {confirm &&
              (!canOffer(confirm) || unavailable(server, confirm)) && (
                <p>{t.notOffered}</p>
              )}
            <div className="ah-dialog-actions">
              <ControlButton
                data-testid="cancel"
                size="row"
                onPress={() => setConfirm(undefined)}
              >
                {txt.cancel}
              </ControlButton>
              <ControlButton
                data-testid="api-key-remove-confirm"
                size="row"
                variant="danger-subtle"
                isDisabled={busy || !csrf}
                onPress={() => {
                  if (!confirm) return;
                  setConfirm(undefined);
                  void change(confirm);
                }}
              >
                {txt.removeKey}
              </ControlButton>
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}

function Subscriptions({
  server,
  credentials,
  credentialsUnknown,
  csrf,
  onPiSignIn,
  showMissingGoogle,
  rows,
  options,
  workspaceSignIns,
}: {
  server: ServerAIView;
  credentials?: Credentials;
  credentialsUnknown: boolean;
  csrf?: string;
  onPiSignIn?: () => void;
  showMissingGoogle?: boolean;
  rows: ReactNode;
  options: Parameters<typeof Offers>[0]["options"];
  workspaceSignIns?: WorkspaceSignInSettings;
}) {
  const signIns = useAISignIn();
  const aiRefused = signIns.refused;
  const claudeTxt = useText(claudeEndText);
  const { data: catalog, refresh: refreshModels } = usePiModels();
  const nativeRoute = (id: string) =>
    server.routes.find(
      (r) => r.provider === id && r.payment === "subscription",
    );
  const chatgpt = nativeRoute("openai-codex");
  const claude = nativeRoute("claude-bridge");
  const google = nativeRoute("google-ai-ultra");
  const chatgptConnected = credentials?.subscription.present;
  const chatgptRefused =
    chatgptConnected &&
    !chatgpt?.rule_off &&
    aiRefused.includes("openai-codex");
  const chatgptSignIn =
    chatgpt &&
    !unavailable(server, chatgpt) &&
    !chatgpt.rule_off &&
    onPiSignIn ? (
      <ControlButton size="row" data-testid="pi-sign-in" onPress={onPiSignIn}>
        {account.signInAgain}
      </ControlButton>
    ) : undefined;
  const signIn = (provider: "claude-bridge" | "google-ai-ultra") => {
    refreshModels();
    announceSignedIn(provider);
  };
  const layout = (showClaudeRow: boolean, claudeContent: ReactNode) => {
    const quicks = [...options];
    if (claude && canOffer(claude) && !claude.rule_off && !showClaudeRow)
      quicks.unshift({ route: claude, control: claudeContent });
    if (
      chatgpt &&
      canOffer(chatgpt) &&
      !chatgpt.rule_off &&
      !chatgptConnected &&
      (credentials || credentialsUnknown)
    )
      quicks.unshift({
        route: chatgpt,
        control: (
          <ControlButton
            className="s-ai-quick"
            data-testid="pi-sign-in"
            data-settings-row="chatgpt"
            size="row"
            isDisabled={!onPiSignIn}
            onPress={onPiSignIn}
          >
            <ProviderMark provider="openai" size={22} />
            <span
              data-testid="openai-credential-state"
              data-state={
                !credentials
                  ? "unknown"
                  : credentials.openai.present
                    ? "api_key"
                    : "missing"
              }
            >
              {account.chatgpt}
              {!credentials && (
                <span className="s-desc">{account.chatgptUnknown}</span>
              )}
            </span>
          </ControlButton>
        ),
      });
    const personalChatGPT = chatgpt && chatgptConnected && (
      <div className="s-row s-marked" data-settings-row="chatgpt" tabIndex={-1}>
        <ProviderMark provider="openai" size={36} />
        <div className="s-lbl">
          <strong>{account.chatgpt}</strong>
          <span
            className="s-desc"
            data-testid="openai-credential-state"
            data-state="signed_in"
            data-paused={chatgpt.rule_off}
          >
            {unavailable(server, chatgpt)
              ? t.unavailableRow
              : (pausedReason(chatgpt) ??
                (!chatgptRefused &&
                  account.chatgptSignedIn(
                    modelsLine(catalog?.models, "openai-codex"),
                  )))}
          </span>
          <Billing route={chatgpt} />
        </div>
        {chatgptRefused ? (
          <ServiceFailureRow
            className="s-service-failure"
            data-testid="chatgpt-refused"
            status="waiting"
            message={repairText.services["openai-codex"].title}
            action={chatgptSignIn}
          />
        ) : (
          <div className="s-val">
            <StatusMark
              kind="success"
              tone="success"
              label={account.signedIn}
            />
            {chatgptSignIn}
          </div>
        )}
      </div>
    );
    const otherSubscriptions = (
      <>
        {showClaudeRow && claudeContent}
        {google && (
          <GoogleSignIn
            csrf={csrf}
            blocked={unavailable(server, google) || !!google.rule_off}
            existingOnly={!canOffer(google)}
            missingNotice={
              showMissingGoogle && (
                <p
                  className="s-row s-desc"
                  tabIndex={-1}
                  data-settings-row="google-ai"
                  data-testid="ai-google-not-offered"
                >
                  {t.googleExistingOnly}
                </p>
              )
            }
            refused={!google.rule_off && aiRefused.includes("google-ai-ultra")}
            onSignedIn={() => signIn("google-ai-ultra")}
            settingsDetails={
              <>
                <Billing route={google} />
                {unavailable(server, google) && (
                  <p className="s-desc s-bad">{t.unavailableRow}</p>
                )}
                {google.rule_off && !unavailable(server, google) && (
                  <p className="s-desc s-bad" data-testid="google-paused">
                    {pausedReason(google)}
                  </p>
                )}
              </>
            }
          />
        )}
        {server.world !== "cn" && rows}
        <Offers
          server={server}
          group="subscription"
          options={quicks}
          note={
            server.routes.some((r) => r.provider === "xai") && (
              <p className="s-desc" data-testid="ai-supergrok-note">
                {t.superGrok(server.region !== "mainland_china")}
              </p>
            )
          }
        />
      </>
    );
    return (
      <section
        className="s-ai-connections"
        aria-labelledby="ai-subscriptions-heading"
        data-testid={workspaceSignIns ? "workspace-subscriptions" : undefined}
      >
        <h3 className="s-h3" id="ai-subscriptions-heading">
          {account.subscriptions}
        </h3>
        {workspaceSignIns ? (
          <div className="s-stack">
            <WorkspaceSubscriptionSettings
              {...workspaceSignIns}
              personalSignIns={personalChatGPT}
            />
            <Surface pad="none" divided className="s-card">
              {server.world === "cn" && rows}
              {otherSubscriptions}
            </Surface>
          </div>
        ) : (
          <Surface pad="none" divided className="s-card">
            {server.world === "cn" && rows}
            {personalChatGPT}
            {otherSubscriptions}
          </Surface>
        )}
      </section>
    );
  };
  return claude ? (
    <ClaudeSignIn
      csrf={csrf}
      blocked={unavailable(server, claude) || !!claude.rule_off}
      onSignedIn={() => signIn("claude-bridge")}
      refused={!claude.rule_off && aiRefused.includes("claude-bridge")}
      onRenew={
        signIns.claude?.end ? () => signIns.open(claudeProvider) : undefined
      }
      settingsLayout={layout}
      settingsDetails={(ended) => (
        <>
          <Billing route={claude} />
          {!ended &&
            !claude.rule_off &&
            !unavailable(server, claude) &&
            signIns.claude?.end && (
              <p className="s-desc" data-testid="claude-sign-in-last-day">
                {claudeEndTitle(signIns.claude, claudeTxt)}
              </p>
            )}
          {unavailable(server, claude) && (
            <p className="s-desc s-bad">{t.unavailableRow}</p>
          )}
          {claude.rule_off && !unavailable(server, claude) && (
            <p className="s-desc s-bad" data-testid="claude-paused">
              {ended && claude.rule_off === "provider"
                ? t.paused
                : pausedReason(claude)}
            </p>
          )}
        </>
      )}
    />
  ) : (
    layout(false, null)
  );
}

function KeyDialog({
  initial,
  choices,
  credentials,
  connected,
  busy,
  csrf,
  siteOf,
  change,
  close,
}: {
  initial: RegisteredModelRoute;
  choices: RegisteredModelRoute[];
  credentials: Credentials;
  connected: RegisteredModelRoute[];
  busy: boolean;
  csrf?: string;
  siteOf: (route: RegisteredModelRoute) => SiteOnboarding["site_key_copy"];
  change: (
    route: RegisteredModelRoute,
    key: string,
  ) => Promise<"conflict" | undefined>;
  close: () => void;
}) {
  const [chosen, setChosen] = useState(initial);
  const [key, setKey] = useState("");
  const [serverConflict, setServerConflict] = useState(false);
  const [name] = routePresentation(chosen);
  const stored = storedKey(credentials, chosen.provider);
  const prefix = routeKeyPrefix(chosen);
  const fits = routeKeyFits(chosen, key);
  const wrong = key !== "" && !fits;
  const conflict = serverConflict || conflictingPlan(chosen, connected);
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable={!busy}
      isKeyboardDismissDisabled={busy}
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <Modal className="ah-modal s-key-dialog">
        <Dialog className="ah-dialog" data-testid="api-key-dialog">
          <Heading slot="title">
            {stored?.present ? txt.replaceTitle(name) : t.add(name)}
          </Heading>
          <form
            className="s-editor"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!fits || conflict || busy || !csrf) return;
              setKey("");
              if ((await change(chosen, key)) === "conflict")
                setServerConflict(true);
            }}
          >
            {choices.length > 1 ? (
              <label className="s-field">
                {chosen.plan ? aiText.regionAndPlan : t.region}
                <select
                  data-testid="ai-key-region"
                  value={chosen.provider}
                  disabled={busy}
                  onChange={(event) => {
                    const next = choices.find(
                      (r) => r.provider === event.target.value,
                    );
                    if (!next) return;
                    setChosen(next);
                    setKey("");
                    setServerConflict(false);
                  }}
                >
                  {choices.map((r) => (
                    <option key={r.provider} value={r.provider}>
                      {storedKey(credentials, r.provider)?.present
                        ? t.connectedRegion(accountRegionAndPlan(r))
                        : accountRegionAndPlan(r)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="s-desc">
                {t.region}
                {colon()}
                {accountRegionAndPlan(chosen)}
              </p>
            )}
            <p className="s-desc">
              {t.providerId}
              {colon()}
              <code data-testid="ai-key-provider-id">{chosen.provider}</code>
            </p>
            <Billing route={chosen} />
            {chosen.interactive_only && <ChatOnlyUses />}
            {chosen.service === "qwen-token-plan" && !conflict && (
              <p className="s-desc" data-testid="ai-plan-limit">
                {t.qwenLimit}
              </p>
            )}
            {conflict ? (
              <p role="alert" data-testid="ai-key-plan-conflict">
                {conflictReason(chosen)}
              </p>
            ) : (
              <>
                <label className="s-field">
                  {txt.apiKey(name, false)}
                  <input
                    data-testid="api-key-input"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={key}
                    maxLength={241}
                    disabled={busy}
                    placeholder={prefix ? `${prefix}…` : undefined}
                    aria-invalid={wrong || undefined}
                    onChange={(event) => setKey(event.target.value)}
                  />
                </label>
                <p className={`s-desc${wrong ? " s-bad" : ""}`}>
                  {wrong ? (
                    <span role="alert">
                      {txt.notThisKey(
                        name,
                        chosen.provider === "google"
                          ? txt.geminiKeyHint
                          : prefix
                            ? txt.startsWith(prefix)
                            : "",
                      )}
                    </span>
                  ) : stored?.present ? (
                    siteOf(chosen) ? (
                      txt.ownReplacesAdmin
                    ) : (
                      txt.newReplaces(mask(chosen, stored.suffix))
                    )
                  ) : chosen.interactive_only ? (
                    txt.firstInteractiveKey
                  ) : (
                    txt.firstKey
                  )}
                </p>
              </>
            )}
            <div className="ah-dialog-actions">
              <ControlButton
                data-testid="cancel"
                size="row"
                isDisabled={busy}
                onPress={close}
              >
                {txt.cancel}
              </ControlButton>
              <ControlButton
                data-testid="api-key-save"
                size="row"
                variant="primary"
                type="submit"
                isDisabled={busy || !csrf || !fits || conflict}
              >
                {txt.saveKey}
              </ControlButton>
            </div>
          </form>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
