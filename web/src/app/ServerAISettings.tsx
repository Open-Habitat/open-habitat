import { useEffect, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { SectionCard } from "../components/ServerSection";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { useText } from "../i18n";
import { serverAIText } from "../text/serverAI";
import { readServerAI, type ServerAISettings, saveServerAI } from "./serverAI";
import "./ServerAISettings.css";

export function ServerAISettingsCard({ csrf }: { csrf?: string }) {
  const t = useText(serverAIText);
  const [saved, setSaved] = useState<ServerAISettings>();
  const [draft, setDraft] = useState<ServerAISettings>();
  const [status, setStatus] = useState<
    | "loading"
    | "editing"
    | "saving"
    | "saved"
    | "unavailable"
    | "saveUnknown"
    | "refused"
    | "conflict"
  >("loading");
  const [read, setRead] = useState(0);
  useEffect(() => {
    void read;
    const controller = new AbortController();
    void readServerAI(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setSaved(value);
        setDraft(value);
        setStatus("editing");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("unavailable");
      });
    return () => controller.abort();
  }, [read]);
  const edit = (value: ServerAISettings) => {
    setDraft(value);
    setStatus("editing");
  };
  const needsRead = status === "unavailable" || status === "saveUnknown";
  const save = async () => {
    if (!csrf || !draft || status === "saving" || needsRead) return;
    setStatus("saving");
    try {
      const answer = await saveServerAI(csrf, draft);
      if (answer.kind === "declined") {
        setDraft(saved);
        setStatus("editing");
      } else if (answer.kind === "refused") {
        setStatus(
          answer.code === "onboarding_world_conflict" ? "conflict" : "refused",
        );
      } else {
        setSaved(answer.data);
        setDraft(answer.data);
        setStatus("saved");
      }
    } catch {
      setStatus("saveUnknown");
    }
  };
  const blocked =
    !csrf || status === "saving" || status === "loading" || needsRead;
  return (
    <SectionCard>
      <section
        className="server-ai-settings"
        data-testid="server-ai-settings"
        data-settings-row="server-ai"
        tabIndex={-1}
        aria-labelledby="server-ai-heading"
      >
        <h2 id="server-ai-heading">{t.title}</h2>
        <p>{t.lead}</p>
        {draft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset disabled={blocked}>
              <label className="server-ai-choice">
                {t.region}
                <select
                  data-testid="server-ai-region"
                  value={draft.region}
                  onChange={(e) => {
                    const region = e.target.value as ServerAISettings["region"];
                    edit({
                      region,
                      world: region === "mainland_china" ? "cn" : draft.world,
                    });
                  }}
                >
                  <option value="global">{t.regions.global}</option>
                  <option value="mainland_china">
                    {t.regions.mainland_china}
                  </option>
                </select>
              </label>{" "}
              <label className="server-ai-choice">
                {t.world}
                <select
                  data-testid="server-ai-world"
                  value={draft.world}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      world: e.target.value as ServerAISettings["world"],
                    })
                  }
                >
                  <option value="cn">{t.worlds.cn}</option>
                  <option
                    value="west"
                    disabled={draft.region === "mainland_china"}
                  >
                    {t.worlds.west}
                  </option>
                  <option
                    value="both"
                    disabled={draft.region === "mainland_china"}
                  >
                    {t.worlds.both}
                  </option>
                </select>
              </label>{" "}
              <ControlButton
                type="submit"
                size="row"
                variant="primary"
                data-testid="server-ai-save"
                isDisabled={
                  blocked ||
                  (draft.region === saved?.region &&
                    draft.world === saved?.world)
                }
              >
                {t.save}
              </ControlButton>
              {draft.region === "mainland_china" && <p>{t.china}</p>}
            </fieldset>
          </form>
        )}
        {status === "loading" || status === "saved" ? (
          <p role="status">{t[status]}</p>
        ) : null}
        {status === "conflict" || status === "refused" ? (
          <p role="alert">{t[status]}</p>
        ) : null}
        {needsRead && (
          <ServiceFailureRow
            status={status === "saveUnknown" ? "uncertain" : "info"}
            announce="alert"
            message={status === "saveUnknown" ? t.saveUnknown : t.unavailable}
            action={
              <ControlButton
                data-testid="server-ai-reload"
                size="row"
                onPress={() => {
                  setStatus("loading");
                  setRead((n) => n + 1);
                }}
              >
                {t.retry}
              </ControlButton>
            }
          />
        )}
      </section>
    </SectionCard>
  );
}
