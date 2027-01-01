import { useState } from "react";
import { ControlButton, controlClassName } from "../components/ControlElements";
import { useText } from "../i18n";
import { localGitHubText } from "../text/localGitHub";
import type { LoginView } from "./integrations";

const deviceURL = "https://github.com/login/device";

export function githubDeviceCode(attempt?: LoginView<"github">) {
  return attempt?.verification_uri === deviceURL &&
    attempt.state === "device_code" &&
    /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(attempt.user_code ?? "")
    ? attempt.user_code
    : undefined;
}

export function GitHubDevicePrompt({
  code,
  part,
  instructions,
}: {
  code: string;
  part: string;
  instructions?: string;
}) {
  const t = useText(localGitHubText);
  const [copy, setCopy] = useState<"copied" | "error">();
  return (
    <>
      <p>{instructions ?? t.instructions}</p>
      <div className="ig-code">
        <code className="ig-code-v" data-testid={`${part}-code`}>
          {code}
        </code>
        <ControlButton
          size="row"
          data-testid={`${part}-copy`}
          onPress={() => {
            void Promise.resolve()
              .then(() => navigator.clipboard.writeText(code))
              .then(
                () => setCopy("copied"),
                () => setCopy("error"),
              );
          }}
        >
          {t.copy}
        </ControlButton>
      </div>
      <a
        className={`ig-open ${controlClassName({ size: "row", text: true })}`}
        href={deviceURL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid={`${part}-device`}
      >
        {t.open}
      </a>
      {copy === "copied" && <p role="status">{t.copied}</p>}
      {copy === "error" && (
        <p role="alert" className="ig-err" data-testid={`${part}-error`}>
          {t.copyError}
        </p>
      )}
    </>
  );
}
