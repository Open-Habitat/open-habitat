import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ControlButton } from "../components/ControlElements";
import {
  type PendingApp,
  ServerIntegrations,
} from "../components/ServerIntegrations";
import { SectionCard } from "../components/ServerSection";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { liveText } from "../i18n";
import { serverIntegrationsText } from "../text/serverIntegrations";
import { useExperimentalFeature } from "./accountPreferences";
import {
  type Provider,
  type ProviderId,
  readIntegrations,
} from "./integrations";
import { readServerOnboarding } from "./onboardingConfig";
import { personName, readAccess } from "./serverAccess";
import {
  type AnySection,
  type AppChange,
  type AppFields,
  appRefusal,
  changeIntegrationApp,
  changeIntegrationTenant,
  type IntegrationApps,
  readIntegrationApps,
} from "./serverIntegrations";
import { settingsHref } from "./settingsRoute";
import { SiteSearchRows } from "./WebSearchSettings";

const txt = liveText(serverIntegrationsText);

// The host side of Palvelimen ylläpito › Palvelinintegraatiot. The broker's reply
// settles a change; the administrator's own catalog, read again after it,
// says whether the provider is now in use. An uncertain change stays
// uncertain until the administrator reads again; nothing is retried.
export function ServerIntegrationsSettings({ csrf }: { csrf?: string }) {
  const navigate = useNavigate();
  const rulesShown = useExperimentalFeature("site-rules");
  const [apps, setApps] = useState<IntegrationApps>();
  const [providers, setProviders] = useState<Provider[]>();
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [steps, setSteps] = useState<ProviderId[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<
    Partial<Record<ProviderId | AnySection, PendingApp>>
  >({});
  const [problem, setProblem] = useState<{
    provider: ProviderId | AnySection;
    text: string;
  }>();
  // Bumped when a change is sent and when its reply arrives: a read that a
  // change overtook may predate it, so it is read again rather than shown.
  const changes = useRef(0);
  // Each catalog read's number: one that a newer read overtook is dropped,
  // so an older answer never undoes a later confirmed change.
  const catalogReads = useRef(0);
  const readCatalog = useCallback(async (signal?: AbortSignal) => {
    const read = ++catalogReads.current;
    try {
      const list = await readIntegrations(signal);
      if (read !== catalogReads.current) return;
      setProviders(list.providers);
      setCatalogFailed(false);
    } catch {
      if (!signal?.aborted && read === catalogReads.current) {
        setProviders(undefined);
        setCatalogFailed(true);
      }
    }
  }, []);
  const reload = useCallback(
    async (signal?: AbortSignal) => {
      try {
        let next: IntegrationApps;
        let at: number;
        do {
          at = changes.current;
          next = await readIntegrationApps(signal);
        } while (at !== changes.current);
        setApps(next);
        setFailed(false);
        setPending((p) =>
          Object.fromEntries(
            Object.entries(p).filter(([, c]) => c !== "uncertain"),
          ),
        );
      } catch {
        if (!signal?.aborted) setFailed(true);
      }
      await readCatalog(signal);
    },
    [readCatalog],
  );
  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    // Which providers have an onboarding step, and who the actors are; the
    // page works without either.
    void readServerOnboarding(controller.signal)
      .then((c) => setSteps(c.integrations.map((i) => i.provider)))
      .catch(() => {});
    void readAccess(controller.signal)
      .then((v) =>
        setNames(
          Object.fromEntries(
            v.entries.flatMap((e) => {
              const name = personName(e);
              return name ? [[e.id, name]] : [];
            }),
          ),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [reload]);
  const change = async (
    provider: AnySection,
    fields?: AppFields,
  ): Promise<AppChange> => {
    if (!csrf) return { kind: "refused", code: "admin_required" };
    setProblem(undefined);
    setPending((p) => ({ ...p, [provider]: fields ? "set" : "clear" }));
    changes.current++;
    const result = await changeIntegrationApp(csrf, provider, fields);
    changes.current++;
    if (result.kind === "uncertain") {
      setPending((p) => ({ ...p, [provider]: "uncertain" }));
      return result;
    }
    if (result.kind === "changed") {
      setApps(result.view);
      // In use is the daemon's word, read after the broker's.
      await readCatalog();
    } else if (!fields)
      setProblem({
        provider,
        text:
          result.kind === "login" ? txt.sessionEnded : appRefusal(result.code),
      });
    setPending(({ [provider]: _, ...rest }) => rest);
    return result.kind === "login"
      ? { kind: "refused", code: "login" }
      : result;
  };
  // An organisation of Microsoft's allowed list; the dialog shows the
  // outcome where the administrator is, so nothing goes on a row.
  const changeTenant = async (
    tenant: string,
    label?: string,
  ): Promise<AppChange> => {
    if (!csrf) return { kind: "refused", code: "admin_required" };
    changes.current++;
    const result = await changeIntegrationTenant(csrf, tenant, label);
    changes.current++;
    if (result.kind === "changed") {
      setApps(result.view);
      await readCatalog();
    }
    return result;
  };
  if (!apps)
    return (
      <SectionCard>
        {failed ? (
          <ServiceFailureRow
            className="s-row"
            status="info"
            announce="alert"
            message={txt.loadFailed}
            action={
              <ControlButton size="row" onPress={() => void reload()}>
                {txt.reload}
              </ControlButton>
            }
          />
        ) : (
          <p className="s-row">{txt.loading}</p>
        )}
      </SectionCard>
    );
  return (
    <ServerIntegrations
      providers={providers}
      apps={apps}
      steps={steps}
      pending={pending}
      problem={problem}
      names={names}
      canWrite={!!csrf}
      rulesHref={rulesShown ? settingsHref("saannot", "rule-mail") : undefined}
      onboardingHref={settingsHref("kayttoonotto")}
      onOpenOnboarding={() => navigate(settingsHref("kayttoonotto"))}
      onSave={(provider, fields) => change(provider, fields)}
      onRemove={(provider) => void change(provider)}
      onTenantSet={(tenant, label) => changeTenant(tenant, label)}
      onTenantRemove={(tenant) => changeTenant(tenant)}
      onRefresh={() => void reload()}
      searchRows={<SiteSearchRows csrf={csrf} />}
    >
      {failed && (
        <ServiceFailureRow
          className="s-row"
          status="info"
          announce="alert"
          message={txt.refreshFailed}
          action={
            <ControlButton size="row" onPress={() => void reload()}>
              {txt.reload}
            </ControlButton>
          }
        />
      )}
      {catalogFailed && (
        <ServiceFailureRow
          className="s-row"
          status="info"
          announce="status"
          data-testid="si-catalog-unknown"
          message={txt.catalogFailed}
        />
      )}
    </ServerIntegrations>
  );
}
