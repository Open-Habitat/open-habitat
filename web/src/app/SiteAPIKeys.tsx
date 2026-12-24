import { useEffect, useRef, useState } from "react";
import schema from "../../../contracts/v1/site-api-keys.schema.json";
import { Callout } from "../components/Callout";
import { ControlButton } from "../components/ControlElements";
import { TextArea, TextField } from "../components/Primitives";
import {
  SectionCard,
  SectionRow,
  SectionSubhead,
} from "../components/ServerSection";
import { Surface } from "../components/Surface";
import { formatNumber, useText } from "../i18n";
import { type SiteAPIKeysText, siteAPIKeysText } from "../text/siteAPIKeys";
import { signInDeclined } from "./adminConfirmation";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, writeOutcome } from "./mutations";
import { readJSON } from "./readJSON";
import {
  limitsSummary,
  SiteAPILimits,
  useSiteAPILimits,
} from "./SiteAPILimits";
import { reportSummary, SiteAPIReport, sinceTime } from "./SiteAPIReport";
import {
  siteAPIChanged,
  siteAPIChanges,
  spanDays,
  useSiteAPIReport,
} from "./siteAPIUse";
import "./SiteAPIKeys.css";

const path = "/api/v1/server/site-api-keys";
type Key = {
  id: string;
  revision: string;
  name: string;
  purpose: string;
  header: string;
  prefix: string;
  hosts: string[];
  test_path: string;
};
type Form = Omit<Key, "hosts"> & { secret: string; hosts: string };
const empty: Form = {
  id: "",
  revision: "",
  name: "",
  purpose: "",
  secret: "",
  header: "",
  prefix: "",
  hosts: "",
  test_path: "/",
};
const ajv = new LazyAjv({ strict: false }).addSchema(schema);
const list = ajv.getSchema<{ services: Key[] }>(`${schema.$id}#/$defs/list`);
const tested = ajv.getSchema<{ receipt: string }>(
  `${schema.$id}#/$defs/tested`,
);
const saved = ajv.getSchema<{ service: Key }>(`${schema.$id}#/$defs/saved`);
const deleted = ajv.getSchema(`${schema.$id}#/$defs/deleted`);

/** The refusals that name what to correct (site-api-keys.schema.json). */
type Reason = keyof SiteAPIKeysText["reasons"];

type Activity = "test" | "save" | "delete";

// The key the bell asked to open, kept until the list that holds it has
// been read.
let wanted: string | undefined;
/** Opens this key's page once the site API keys are shown. */
export function openSiteAPIKey(id: string) {
  wanted = id;
  siteAPIChanges.dispatchEvent(new Event("open"));
}
const normalizedHosts = (value: string) =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .map((host) => host.toLowerCase());

export function SiteAPIKeys({
  csrf,
  paused = false,
}: {
  csrf?: string;
  /** A site rule has paused site API keys: they can only be removed. */
  paused?: boolean;
}) {
  const t = useText(siteAPIKeysText);
  const [services, setServices] = useState<Key[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState<Form>();
  const [receipt, setReceipt] = useState<{ form: Form; value: string }>();
  const [busy, setBusy] = useState<Activity>();
  const [problem, setProblem] = useState<
    "testFailed" | "needTest" | "saveFailed" | "deleteFailed" | Reason
  >();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  // The limits table is its own page, opened from the list's summary row
  // or from a key, which then is the column it opens at.
  const [limitsOpen, setLimitsOpen] = useState<{
    focus?: string;
    cell?: { person: string; service: string };
  }>();
  // The report is the other page: the last 7 or 30 days, all keys or one.
  const [reportOpen, setReportOpen] = useState<{ focus?: string }>();
  const limits = useSiteAPILimits(!!services?.length);
  const report = useSiteAPIReport(!!services?.length);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    if (services || loadFailed) return;
    const controller = new AbortController();
    void (async () => {
      const response = await fetch(path, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("unavailable");
      const value = await readJSON(response, 512 * 1024);
      if (!list(value)) throw new Error("invalid reply");
      if (!controller.signal.aborted) setServices(value.services);
    })().catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
    return () => controller.abort();
  }, [services, loadFailed]);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const take = () => {
      const key = services?.find((k) => k.id === wanted);
      if (!key) return;
      wanted = undefined;
      setLimitsOpen(undefined);
      setReportOpen(undefined);
      setForm({ ...key, hosts: key.hosts.join("\n"), secret: "" });
      setProblem(undefined);
      setReceipt(undefined);
      setConfirmRemoval(false);
    };
    take();
    siteAPIChanges.addEventListener("open", take);
    return () => siteAPIChanges.removeEventListener("open", take);
  }, [services]);

  function open(key?: Key) {
    setForm(key ? { ...key, hosts: key.hosts.join("\n"), secret: "" } : empty);
    setProblem(undefined);
    setReceipt(undefined);
    setConfirmRemoval(false);
  }
  function back() {
    setLimitsOpen(undefined);
    setReportOpen(undefined);
    limits.reload();
    report.reload();
    setForm(undefined);
    setProblem(undefined);
    setReceipt(undefined);
    setConfirmRemoval(false);
    setServices(undefined);
    setLoadFailed(false);
  }
  function field(key: keyof Form, value: string) {
    setForm((draft) => draft && { ...draft, [key]: value });
    setProblem(undefined);
    setReceipt(undefined);
  }
  const passing = !!receipt && receipt.form === form;
  const original = services?.find((key) => key.id === form?.id);
  const needsSecret =
    form &&
    (!original ||
      original.header.toLowerCase() !== form.header.trim().toLowerCase() ||
      original.prefix !== form.prefix.trim() ||
      normalizedHosts(form.hosts).some(
        (host) => !original.hosts.includes(host),
      ));
  async function submit(action: Activity) {
    if (!csrf || !form || pending.current || (action === "save" && !passing))
      return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(action);
    setProblem(undefined);
    if (action !== "delete") setReceipt(undefined);
    const draft = {
      ...form,
      name: form.name.trim(),
      purpose: form.purpose.trim(),
      header: form.header.trim(),
      prefix: form.prefix.trim(),
      hosts: normalizedHosts(form.hosts),
      test_path: form.test_path.trim(),
    };
    const payload =
      action === "delete"
        ? { id: form.id, revision: form.revision }
        : action === "save"
          ? { draft, receipt: receipt?.value }
          : { draft };
    try {
      const response = await jsonWrite(
        "server.site-api-keys",
        `${path}/${action}`,
        payload,
        csrf,
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (action === "save" && response.status === 409) {
        setReceipt(undefined);
        setProblem("needTest");
        return;
      }
      if (await signInDeclined(response)) return;
      if (!response.ok) {
        const outcome = await writeOutcome(response);
        if (controller.signal.aborted) return;
        if (outcome.kind === "refused" && outcome.code in t.reasons) {
          setProblem(outcome.code as Reason);
          return;
        }
        throw new Error("request not confirmed");
      }
      const value = await readJSON(response, 16 * 1024);
      if (controller.signal.aborted) return;
      if (action === "test" && tested(value))
        setReceipt({ form, value: value.receipt });
      else if (
        (action === "save" && saved(value)) ||
        (action === "delete" && deleted(value))
      ) {
        back();
        // A replaced or removed key may be the one the bell is about.
        siteAPIChanged();
      } else throw new Error("invalid reply");
    } catch {
      if (!controller.signal.aborted)
        setProblem(
          action === "test"
            ? "testFailed"
            : action === "save"
              ? "saveFailed"
              : "deleteFailed",
        );
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(undefined);
    }
  }

  const filled =
    form &&
    !!(
      form.name.trim() &&
      form.purpose.trim() &&
      form.header.trim() &&
      form.hosts.trim() &&
      form.test_path.trim() &&
      (!needsSecret || form.secret)
    );
  const formService = report.value?.services.find((s) => s.id === form?.id);
  const formUse = (() => {
    const v = report.value;
    if (!v || !form?.id || v.counts !== "available") return undefined;
    const week = new Set(spanDays(v.today, 7));
    const use = { today: 0, week: 0, refused: 0 };
    for (const r of v.rows) {
      if (r.service !== form.id || !week.has(r.day)) continue;
      use.week += r.used;
      use.refused += r.refused;
      if (r.day === v.today) use.today += r.used;
    }
    return use;
  })();
  return (
    <section
      className="s-stack"
      data-testid="site-api-keys"
      data-settings-row="server-site-api-keys"
      tabIndex={-1}
      aria-label={t.title}
    >
      <SectionSubhead
        aside={
          !form &&
          !limitsOpen &&
          !reportOpen &&
          services && (
            <ControlButton
              variant="primary"
              size="row"
              data-testid="site-api-key-add"
              isDisabled={!csrf || paused}
              onPress={() => open()}
            >
              {t.add}
            </ControlButton>
          )
        }
      >
        {t.title}
      </SectionSubhead>
      {paused ? (
        <Callout tone="info" data-testid="site-api-keys-paused">
          <p>{t.pausedByRule}</p>
        </Callout>
      ) : null}
      {limitsOpen ? (
        <div className="s-stack" data-testid="site-api-limits-page">
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="site-api-limits-back"
              size="row"
              onPress={back}
            >
              {t.limitsBack}
            </ControlButton>
          </div>
          <SiteAPILimits
            csrf={csrf}
            limits={limits}
            focus={limitsOpen.focus}
            cell={limitsOpen.cell}
          />
        </div>
      ) : reportOpen ? (
        <div className="s-stack" data-testid="site-api-report-page">
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="site-api-report-back"
              size="row"
              onPress={back}
            >
              {t.limitsBack}
            </ControlButton>
          </div>
          <SiteAPIReport
            report={report}
            limits={limits.value}
            focus={reportOpen.focus}
            onFocus={(focus) => setReportOpen({ focus })}
            onOpenKey={(id) => {
              setReportOpen(undefined);
              open(services?.find((key) => key.id === id));
            }}
            onChangeLimit={(person, service) => {
              setReportOpen(undefined);
              setLimitsOpen({ focus: service, cell: { person, service } });
            }}
          />
        </div>
      ) : form ? (
        <Surface
          className="s-stack"
          data-testid="site-api-key-form"
          aria-busy={!!busy}
        >
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="site-api-key-back"
              size="row"
              isDisabled={!!busy}
              onPress={back}
            >
              {t.back}
            </ControlButton>
          </div>
          {formService?.failing && (
            <Callout
              tone="danger"
              data-testid="site-api-key-failing"
              title={t.ownBrokenTitle}
            >
              {t.keyFailing(
                sinceTime(formService.failing.since),
                formatNumber(formService.failing.failed),
              )}
            </Callout>
          )}
          <fieldset
            className="s-stack oh-site-api-fields"
            disabled={busy === "save" || busy === "delete"}
          >
            <TextField
              autoFocus
              data-testid="site-api-key-name"
              label={t.name}
              required
              value={form.name}
              onChange={(v) => field("name", v)}
            />
            <TextField
              data-testid="site-api-key-purpose"
              label={t.purpose}
              required
              value={form.purpose}
              onChange={(v) => field("purpose", v)}
            />
            <TextField
              data-testid="site-api-key-secret"
              label={t.secret}
              required={!!needsSecret}
              value={form.secret}
              onChange={(v) => field("secret", v)}
              hint={
                form.id
                  ? needsSecret
                    ? t.reenterSecret
                    : t.keepSecret
                  : undefined
              }
              type="password"
              autoComplete="new-password"
              mono
            />
            <TextField
              data-testid="site-api-key-header"
              label={t.header}
              required
              value={form.header}
              onChange={(v) => field("header", v)}
              mono
            />
            <TextField
              data-testid="site-api-key-prefix"
              label={t.prefix}
              value={form.prefix}
              onChange={(v) => field("prefix", v)}
              hint={t.prefixHint}
              mono
            />
            <TextArea
              data-testid="site-api-key-hosts"
              label={t.hosts}
              required
              rows={2}
              value={form.hosts}
              onChange={(v) => field("hosts", v)}
              hint={t.hostsHint}
              mono
            />
            <TextField
              data-testid="site-api-key-path"
              label={t.path}
              required
              value={form.test_path}
              onChange={(v) => field("test_path", v)}
              hint={t.pathHint}
              mono
            />
          </fieldset>
          <p
            role="status"
            className="s-desc"
            data-testid="site-api-key-test-state"
            data-passed={passing || undefined}
          >
            {busy === "test" ? t.testing : passing ? t.passed : t.testFirst}
          </p>
          {problem && (
            <p
              className="s-bad"
              role="alert"
              data-testid="site-api-key-error"
              data-reason={problem}
            >
              {problem in t.reasons
                ? t.reasons[problem as Reason]
                : t[problem as Exclude<typeof problem, Reason>]}
            </p>
          )}
          <div className="ah-dialog-actions">
            <ControlButton
              size="row"
              data-testid="site-api-key-test"
              isDisabled={!csrf || !filled || !!busy || paused}
              onPress={() => void submit("test")}
            >
              {t.test}
            </ControlButton>
            <ControlButton
              variant="primary"
              size="row"
              data-testid="site-api-key-save"
              isDisabled={!csrf || !passing || !!busy || paused}
              onPress={() => void submit("save")}
            >
              {t.save}
            </ControlButton>
            {form.id && !confirmRemoval && (
              <ControlButton
                variant="danger"
                size="row"
                isDisabled={!csrf || !!busy}
                data-testid="site-api-key-remove-open"
                onPress={() => setConfirmRemoval(true)}
              >
                {t.remove}
              </ControlButton>
            )}
          </div>
          {confirmRemoval && (
            <Surface
              level="sunken"
              pad="row"
              className="s-stack"
              data-testid="site-api-key-remove-prompt"
            >
              <p>{t.removePrompt}</p>
              <div className="ah-dialog-actions">
                <ControlButton
                  size="row"
                  autoFocus
                  isDisabled={!!busy}
                  data-testid="site-api-key-remove-cancel"
                  onPress={() => setConfirmRemoval(false)}
                >
                  {t.cancel}
                </ControlButton>
                <ControlButton
                  variant="danger"
                  size="row"
                  isDisabled={!csrf || !!busy}
                  data-testid="site-api-key-remove"
                  onPress={() => void submit("delete")}
                >
                  {t.remove}
                </ControlButton>
              </div>
            </Surface>
          )}
          {form.id && (
            <SectionCard testId="site-api-key-usage">
              <SectionRow
                label={t.usageAndLimits}
                description={
                  formUse
                    ? t.usageLine(
                        formatNumber(formUse.today),
                        formatNumber(formUse.week),
                        formatNumber(formUse.refused),
                      )
                    : report.failed || report.value
                      ? t.reportCountsUnavailable
                      : t.reportLoading
                }
              >
                <span className="sl-controls">
                  <ControlButton
                    size="row"
                    isDisabled={!!busy}
                    data-testid="site-api-key-limits"
                    onPress={() => {
                      setForm(undefined);
                      setLimitsOpen({ focus: form.id });
                    }}
                  >
                    {t.limits}
                  </ControlButton>
                  <ControlButton
                    size="row"
                    isDisabled={!!busy}
                    data-testid="site-api-key-report"
                    onPress={() => {
                      setForm(undefined);
                      setReportOpen({ focus: form.id });
                    }}
                  >
                    {t.report}
                  </ControlButton>
                </span>
              </SectionRow>
            </SectionCard>
          )}
        </Surface>
      ) : (
        <>
          {!!services?.length && (
            <SectionCard testId="site-api-key-summaries">
              <SectionRow
                testId="site-api-limits-summary"
                label={t.limits}
                description={
                  limits.value
                    ? limitsSummary(limits.value, t)
                    : limits.failed
                      ? t.limitsUnavailable
                      : t.limitsLoading
                }
              >
                <ControlButton
                  size="row"
                  data-testid="site-api-limits-open"
                  onPress={() => setLimitsOpen({})}
                >
                  {t.limitsOpen}
                </ControlButton>
              </SectionRow>
              <SectionRow
                testId="site-api-report-summary"
                label={t.report}
                description={
                  report.value
                    ? reportSummary(report.value, t)
                    : report.failed
                      ? t.reportUnavailable
                      : t.reportLoading
                }
              >
                <ControlButton
                  size="row"
                  data-testid="site-api-report-open"
                  onPress={() => setReportOpen({})}
                >
                  {t.reportOpen}
                </ControlButton>
              </SectionRow>
            </SectionCard>
          )}
          <SectionCard testId="site-api-key-list">
            {loadFailed ? (
              <SectionRow label={<span role="alert">{t.unavailable}</span>}>
                <ControlButton
                  size="row"
                  data-testid="site-api-key-reload"
                  onPress={back}
                >
                  {t.reload}
                </ControlButton>
              </SectionRow>
            ) : !services?.length ? (
              <SectionRow
                label={
                  <span role="status">{services ? t.empty : t.loading}</span>
                }
              />
            ) : (
              services.map((key) => (
                <SectionRow
                  key={key.id}
                  testId="site-api-key-row"
                  label={key.name}
                  description={key.hosts.join(", ")}
                >
                  <ControlButton
                    size="row"
                    data-testid="site-api-key-edit"
                    onPress={() => open(key)}
                  >
                    {t.edit}
                  </ControlButton>
                </SectionRow>
              ))
            )}
          </SectionCard>
        </>
      )}
    </section>
  );
}
