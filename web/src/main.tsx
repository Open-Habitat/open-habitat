import "./theme";
import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { createBrowserRouter } from "react-router";
// The DOM provider can commit a navigation synchronously (flushSync) where a
// transition would leave the previous conversation interactive.
import { RouterProvider } from "react-router/dom";
import "../../design-system/styles.css";
import "./app.css";
import { App } from "./app/App";
import { AppErrorBoundary, AppRouteError } from "./app/AppErrorBoundary";
import { ChunkLoadBoundary } from "./app/ChunkLoadBoundary";
import {
  takeConversationLink,
  watchConversationLinks,
} from "./app/conversationLink";
import { LinkPage, takeLinkToken } from "./app/LinkPage";
import { SetupEntry, takeSetupSecret } from "./app/LocalSignIn";
import { OfferOpenPage } from "./app/OfferOpenPage";
import {
  appRoutes,
  type StandalonePage,
  standalonePage,
} from "./app/pageRoutes";
import { registerShellWorker } from "./app/shellWorker";
import { store } from "./app/store";
import { atViewEntry, ViewOpenPage } from "./app/ViewOpenPage";
import { languageReady } from "./i18n";
import { loadSiteLanguage } from "./i18n/siteLanguage";

void loadSiteLanguage();
registerShellWorker();
// A conversation link's message leaves the address bar before anything else
// runs (app/conversationLink.ts).
takeConversationLink();
watchConversationLinks();
// These pages stand alone. The phone sign-in page has no session yet, and
// the app's session and snapshot reads must not run before the code is
// redeemed. The view tab page only replaces itself with the view, at
// `/view?id=…` or at the view's stable address `/n/<entry>`; so does a file
// offer's own tab at `/offer?id=…`. Each is made once, because reading a
// link's secret also takes it out of the address bar.
const standalone: Record<StandalonePage, () => React.ReactElement> = {
  "/setup": () => <SetupEntry secret={takeSetupSecret()} />,
  "/link": () => <LinkPage token={takeLinkToken()} />,
  "/view": () => <ViewOpenPage />,
  "/offer": () => <OfferOpenPage />,
};
const alone =
  standalonePage(window.location.pathname) ??
  (atViewEntry() ? "/view" : undefined);
const page = alone && standalone[alone]();
const router = page
  ? undefined
  : createBrowserRouter(
      appRoutes(
        <ChunkLoadBoundary>
          <App />
        </ChunkLoadBoundary>,
        <AppRouteError />,
      ),
    );
const root = document.getElementById("root");
if (!root) throw new Error("missing #root application mount");
// The static landing stays up while a language that is not bundled loads. Not
// a top-level await: that language's chunk imports this one and would wait
// for it in turn.
void languageReady().then(() =>
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <AppErrorBoundary>
        {page ?? (
          <Provider store={store}>
            {/* The route owns the composer. Retaining the outgoing route in
                a transition lets it take a draft or send after the address
                has changed. History traversal and links must switch owners
                at ordinary event priority too, not just calls to navigate. */}
            {router && (
              <RouterProvider router={router} useTransitions={false} />
            )}
          </Provider>
        )}
      </AppErrorBoundary>
    </React.StrictMode>,
  ),
);
