import { useEffect, useId, useRef, useState } from "react";
import schema from "../../../contracts/v1/teams-signature.schema.json";
import { Segmented } from "../components/ControlElements";
import { Surface } from "../components/Surface";
import { useLanguage, useText } from "../i18n";
import { teamsSignatureText } from "../text/teamsSignature";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";
import { shownSettingsSections } from "./settingsIndex";

const path = "/api/v1/integrations/teams-signature";
const valid = new LazyAjv({ strict: false }).compile<
  | { schema_version: 1; accounts: SignatureAccount[] }
  | { schema_version: 1; signature: Signature }
>(schema);

type Signature = { enabled: boolean; text: string };
type SignatureAccount = Signature & {
  address: string;
  tenant_id: string;
  organisation?: string;
};

async function signatureRequest(init?: RequestInit) {
  const r = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    ...init,
  });
  if (!r.ok) throw Error("unavailable");
  const result = await readJSON(r, 1024 * 1024);
  if (!valid(result)) throw Error("invalid");
  return result;
}

const accountKey = (account: SignatureAccount) =>
  `${account.address}~${account.tenant_id}`;

// The Settings search and the page read the same daemon-confirmed values.
export function useTeamsSignatures(refreshKey: string | undefined) {
  const [accounts, setAccounts] = useState<SignatureAccount[]>();
  const [failed, setFailed] = useState(false);
  const savedRevision = useRef(0);
  useEffect(() => {
    if (!refreshKey) return;
    const revision = savedRevision.current;
    const controller = new AbortController();
    const current = () =>
      !controller.signal.aborted && revision === savedRevision.current;
    setFailed(false);
    signatureRequest({ signal: controller.signal })
      .then((result) => {
        if (!("accounts" in result)) throw Error("invalid");
        if (current()) setAccounts(result.accounts);
      })
      .catch(() => {
        if (current()) setFailed(true);
      });
    return () => controller.abort();
  }, [refreshKey]);
  return {
    accounts,
    failed,
    saved(account: SignatureAccount, signature: Signature) {
      ++savedRevision.current;
      setAccounts((rows) =>
        rows?.map((row) =>
          accountKey(row) === accountKey(account)
            ? { ...row, ...signature }
            : row,
        ),
      );
    },
  };
}

export function TeamsSignatureSettings({
  csrf,
  data,
}: {
  csrf?: string;
  data: ReturnType<typeof useTeamsSignatures>;
}) {
  const t = useText(teamsSignatureText);
  const language = useLanguage();
  const row = shownSettingsSections(language).find(({ id }) => id === "teams")
    ?.rows[0];
  if (!row) return null;
  if (data.failed)
    return (
      <p role="alert" className="s-desc s-bad">
        {t.loadFailed}
      </p>
    );
  if (!data.accounts)
    return (
      <p role="status" className="s-desc">
        {t.loading}
      </p>
    );
  if (!data.accounts.length) return <p className="s-desc">{t.empty}</p>;
  return (
    <div
      className="s-teams-signatures"
      data-settings-row="teams-signature"
      tabIndex={-1}
    >
      {data.accounts.map((account) => (
        <SignatureCard
          key={accountKey(account)}
          account={account}
          csrf={csrf}
          label={row.label}
          description={row.desc}
          onSaved={(v) => data.saved(account, v)}
        />
      ))}
    </div>
  );
}

function SignatureCard({
  account,
  label,
  description,
  csrf,
  onSaved,
}: {
  account: SignatureAccount;
  label: string;
  description: string;
  csrf?: string;
  onSaved: (v: Signature) => void;
}) {
  const t = useText(teamsSignatureText);
  const [draft, setDraft] = useState<string>();
  const [failed, setFailed] = useState(false);
  const writes = useRef(Promise.resolve());
  const draftRevision = useRef(0);
  const address = account.address;
  const organisation = account.organisation || account.tenant_id;
  const accountLabel = useId();
  function save(change: Partial<Signature>) {
    if (!csrf) return;
    const revision = draftRevision.current;
    setFailed(false);
    // Queue explicit choices even if they match the last confirmed value:
    // they can undo a different change that is still in flight.
    writes.current = writes.current
      .then(async () => {
        const result = await signatureRequest({
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Agent-Host-CSRF": csrf,
          },
          body: JSON.stringify({
            address,
            tenant_id: account.tenant_id,
            ...change,
          }),
        });
        if (!("signature" in result)) throw Error("invalid");
        onSaved(result.signature);
        if (change.text !== undefined && draftRevision.current === revision)
          setDraft(undefined);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }
  return (
    <Surface
      pad="none"
      divided
      className="s-card s-teams-signature"
      data-testid="teams-signature-card"
    >
      <div className="s-row">
        <div className="s-lbl">
          <strong>{label}</strong>
          <span className="s-desc" id={accountLabel}>
            {address} · {organisation}
          </span>
          <span className="s-desc">{description}</span>
        </div>
        <Segmented
          label={`${label} · ${address} · ${organisation}`}
          size="row"
          value={account.enabled ? "on" : "off"}
          options={[
            { id: "on", label: t.on },
            { id: "off", label: t.off },
          ]}
          isDisabled={!csrf}
          onChange={(choice) => save({ enabled: choice === "on" })}
        />
      </div>
      {account.enabled && (
        <div className="s-row">
          <div className="s-editor s-field">
            <textarea
              aria-label={label}
              aria-describedby={accountLabel}
              dir="auto"
              rows={3}
              value={draft ?? account.text}
              disabled={!csrf}
              onChange={(e) => {
                if ([...e.target.value].length <= 500) {
                  ++draftRevision.current;
                  setDraft(e.target.value);
                }
              }}
              onBlur={() => {
                if (!draft?.trim()) setDraft(undefined);
                else save({ text: draft });
              }}
            />
          </div>
        </div>
      )}
      {failed && (
        <div className="s-row">
          <p role="alert" className="s-desc s-bad">
            {t.saveFailed}
          </p>
        </div>
      )}
    </Surface>
  );
}
