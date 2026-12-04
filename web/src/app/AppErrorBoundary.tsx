import { Component, type ErrorInfo, type ReactNode, useEffect } from "react";
import { useRouteError } from "react-router";
import { useText } from "../i18n";
import { appErrorText } from "../text/appError";
import "./AppErrorBoundary.css";

/** Deliberately independent of the shell, store and overlay primitives: one of
 * those may be what failed. Never put the thrown value into the page. */
export function AppErrorPage() {
  const t = useText(appErrorText);
  return (
    <main className="ah-app-error" data-testid="app-error">
      <p>Open Habitat</p>
      <h1>{t.title}</h1>
      <p>{t.description}</p>
      <button
        type="button"
        data-testid="app-error-reload"
        onClick={() => window.location.reload()}
      >
        {t.reload}
      </button>
    </main>
  );
}

// The data router catches route errors before an enclosing React boundary.
export function AppRouteError() {
  const error = useRouteError();
  useEffect(() => {
    console.error("[Habitat] Application error", error);
  }, [error]);
  return <AppErrorPage />;
}

export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[Habitat] Application error", error, info);
  }

  render() {
    return this.state.failed ? <AppErrorPage /> : this.props.children;
  }
}
