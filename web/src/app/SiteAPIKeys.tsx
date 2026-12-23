import { useEffect, useRef, useState } from "react";
import schema from "../../../contracts/v1/site-api-keys.schema.json";
import { ControlButton } from "../components/ControlElements";
import { TextArea, TextField } from "../components/Primitives";
import {
  SectionCard,
  SectionRow,
  SectionSubhead,
} from "../components/ServerSection";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { siteAPIKeysText } from "../text/siteAPIKeys";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";
import {
  limitsSummary,
  SiteAPILimits,
  useSiteAPILimits,
} from "./SiteAPILimits";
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

type Activity = "test" | "save" | "delete";
const normalizedHosts = (value: string) =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .map((host) => host.toLowerCase());

export function SiteAPIKeys({ csrf }: { csrf?: string }) {
  const t = useText(siteAPIKeysText);
  const [services, setServices] = useState<Key[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState<Form>();
  const [receipt, setReceipt] = useState<{ form: Form; value: string }>();
  const [busy, setBusy] = useState<Activity>();
  const [problem, setProblem] = useState<
    "testFailed" | "needTest" | "saveFailed" | "deleteFailed"
  >();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  // The limits table is its own page, opened from the list's summary row
  // or from a key, which then is the column it opens at.
  const [limitsOpen, setLimitsOpen] = useState<{ focus?: string }>();
  const limits = useSiteAPILimits(!!services?.length);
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

  function open(key?: Key) {
    setForm(key ? { ...key, hosts: key.hosts.join("\n"), secret: "" } : empty);
    setProblem(undefined);
    setReceipt(undefined);
    setConfirmRemoval(false);
  }
  function back() {
    setLimitsOpen(undefined);
    limits.reload();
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
      if (!response.ok) throw new Error("request not confirmed");
      const value = await readJSON(response, 16 * 1024);
      if (controller.signal.aborted) return;
      if (action === "test" && tested(value))
        setReceipt({ form, value: value.receipt });
      else if (
        (action === "save" && saved(value)) ||
        (action === "delete" && deleted(value))
      )
        back();
      else throw new Error("invalid reply");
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
          services && (
            <ControlButton
              variant="primary"
              size="row"
              data-testid="site-api-key-add"
              isDisabled={!csrf}
              onPress={() => open()}
            >
              {t.add}
            </ControlButton>
          )
        }
      >
        {t.title}
      </SectionSubhead>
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
          <SiteAPILimits csrf={csrf} limits={limits} focus={limitsOpen.focus} />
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
            <p className="s-bad" role="alert" data-testid="site-api-key-error">
              {t[problem]}
            </p>
          )}
          <div className="ah-dialog-actions">
            <ControlButton
              size="row"
              data-testid="site-api-key-test"
              isDisabled={!csrf || !filled || !!busy}
              onPress={() => void submit("test")}
            >
              {t.test}
            </ControlButton>
            <ControlButton
              variant="primary"
              size="row"
              data-testid="site-api-key-save"
              isDisabled={!csrf || !passing || !!busy}
              onPress={() => void submit("save")}
            >
              {t.save}
            </ControlButton>
            {form.id && (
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
            )}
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
