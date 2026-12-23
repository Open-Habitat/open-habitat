import { useEffect, useRef, useState } from "react";
import schema from "../../../contracts/v1/server-invites.schema.json";
import { Button, TextField } from "../components/Primitives";
import { InlineNotice } from "../components/Status";
import { formatDate, useText } from "../i18n";
import { inviteText } from "../text/serverInvites";
import { signInDeclined } from "./adminConfirmation";
import { LazyAjv } from "./lazyAjv";
import { mutationFetch } from "./mutations";
import { readJSON } from "./readJSON";

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validator = (def: string) => ajv.getSchema(`${schema.$id}#/$defs/${def}`);

type Invite = {
  id: string;
  administrator: boolean;
  note?: string;
  created_by?: string;
  expires_at: string;
  state: "open" | "used" | "revoked";
};
type List = { enabled: boolean; invites: Invite[] };
type Minted = { invite: Invite; link: string };

async function request<T>(
  part: string,
  csrf?: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const path = `/api/v1/server/access/invites${part}`;
  const response =
    body === undefined
      ? await fetch(path, { cache: "no-store", signal })
      : await mutationFetch("server.access", path, {
          method: "POST",
          cache: "no-store",
          signal,
          headers: {
            "Content-Type": "application/json",
            "X-Agent-Host-CSRF": csrf ?? "",
          },
          body: JSON.stringify(body),
        });
  if (await signInDeclined(response)) throw new Error("declined");
  const data = await readJSON(response, 32768);
  if (!response.ok) {
    const problem = data as { error?: { code?: string } };
    throw new Error(
      problem?.error?.code === "invite_full" ? "invite_full" : "unavailable",
    );
  }
  if (!validator(part === "/mint" ? "minted" : "list")(data))
    throw new Error("unavailable");
  if (
    part === "/mint" &&
    new URL((data as Minted).link).origin !== window.location.origin
  )
    throw new Error("unavailable");
  return data as T;
}

export function ServerInvites({ csrf }: { csrf?: string }) {
  const t = useText(inviteText);
  const [list, setList] = useState<List>();
  const [form, setForm] = useState(false);
  const [note, setNote] = useState("");
  const [administrator, setAdministrator] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const controller = useRef<AbortController | null>(null);
  const inFlight = useRef(false);
  const linkField = useRef<HTMLInputElement>(null);

  const action = async (work: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (e) {
      if (
        !controller.current?.signal.aborted &&
        !(e instanceof Error && e.message === "declined")
      )
        setProblem(
          e instanceof Error && e.message === "invite_full"
            ? "invite_full"
            : "unavailable",
        );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    const ctl = new AbortController();
    controller.current = ctl;
    request<List>("", undefined, undefined, ctl.signal)
      .then(setList)
      .catch(() => {
        if (!ctl.signal.aborted) setProblem("unavailable");
      });
    return () => ctl.abort();
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      linkField.current?.focus();
      linkField.current?.select();
    }
  };
  return (
    <div className="s-row sa-invites" data-testid="server-invites">
      <h3>{t.heading}</h3>
      {problem && (
        <InlineNotice
          data-testid="invite-problem"
          tone="warning"
          title={problem === "invite_full" ? t.full : t.unavailable}
        />
      )}
      {(problem || !!list?.invites.length) && (
        <Button
          size="row"
          label={t.refresh}
          pending={busy}
          onPress={() =>
            void action(async () =>
              setList(
                await request<List>(
                  "",
                  undefined,
                  undefined,
                  controller.current?.signal,
                ),
              ),
            )
          }
        />
      )}
      {list && !list.enabled && <p>{t.disabled}</p>}
      {link ? (
        <div className="sa-invite-form" data-testid="invite-created">
          <p role="status">{t.once}</p>
          <input
            ref={linkField}
            aria-label={t.address}
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
          />
          <div className="sa-invite-actions">
            <Button
              size="row"
              label={copied ? t.copied : t.copy}
              onPress={() => void copy()}
            />
            <Button
              size="row"
              label={t.done}
              data-testid="invite-done"
              variant="secondary"
              onPress={() => {
                setLink("");
                setCopied(false);
              }}
            />
          </div>
        </div>
      ) : form && list?.enabled ? (
        <div className="sa-invite-form">
          <TextField
            label={t.note}
            value={note}
            onChange={setNote}
            data-testid="invite-note"
          />
          <label>
            <input
              type="checkbox"
              checked={administrator}
              onChange={(e) => setAdministrator(e.target.checked)}
            />{" "}
            {t.admin}
          </label>
          <p>{t.duration}</p>
          <div className="sa-invite-actions">
            <Button
              size="row"
              label={t.mint}
              pending={busy}
              data-testid="invite-mint"
              availability={
                !csrf || new TextEncoder().encode(note.trim()).length > 120
                  ? {
                      state: "unsupported",
                      reason: csrf ? t.noteLong : t.unavailable,
                    }
                  : undefined
              }
              onPress={() =>
                void action(async () => {
                  const result = await request<Minted>(
                    "/mint",
                    csrf,
                    { note: note.trim(), administrator },
                    controller.current?.signal,
                  );
                  setList(
                    (prev) =>
                      prev && {
                        ...prev,
                        invites: [...prev.invites, result.invite],
                      },
                  );
                  setLink(result.link);
                  setForm(false);
                  setNote("");
                  setAdministrator(false);
                })
              }
            />
            <Button
              size="row"
              label={t.cancel}
              variant="secondary"
              onPress={() => setForm(false)}
            />
          </div>
        </div>
      ) : list?.enabled && csrf ? (
        <Button
          size="row"
          label={t.invite}
          onPress={() => setForm(true)}
          data-testid="invite-open"
        />
      ) : null}
      {list && list.invites.length > 0 && (
        <ul className="sa-invite-list">
          {[...list.invites].reverse().map((row) => (
            <li key={row.id} data-testid="invite-row" data-state={row.state}>
              <div>
                <strong>
                  {row.note || (row.administrator ? t.adminLink : t.invitation)}
                </strong>
                {row.note && row.administrator && <p>{t.adminLink}</p>}
                <p>
                  {t[row.state]} ·{" "}
                  {t.expires(
                    formatDate(new Date(row.expires_at), {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    }),
                  )}
                </p>
                <p>{t.createdBy(row.created_by)}</p>
              </div>
              {row.state === "open" && csrf && (
                <Button
                  size="row"
                  label={t.revoke}
                  pending={busy}
                  variant="secondary"
                  data-testid="invite-revoke"
                  onPress={() =>
                    void action(async () => {
                      const changed = await request<List>(
                        "/revoke",
                        csrf,
                        { id: row.id },
                        controller.current?.signal,
                      );
                      setList(
                        (prev) =>
                          prev && {
                            ...prev,
                            enabled: changed.enabled,
                            invites: prev.invites.map((old) =>
                              old.id === row.id ? changed.invites[0] : old,
                            ),
                          },
                      );
                    })
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
