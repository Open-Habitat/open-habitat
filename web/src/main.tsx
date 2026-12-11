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
import { registerShellWorker } from "./app/shellWorker";
import { store } from "./app/store";
import { atViewEntry, ViewOpenPage } from "./app/ViewOpenPage";
import { loadSiteLanguage } from "./i18n/siteLanguage";

void loadSiteLanguage();
registerShellWorker();
// A conversation link's message leaves the address bar before anything else
// runs (app/conversationLink.ts).
takeConversationLink();
watchConversationLinks();
const viewTab = window.location.pathname === "/view" || atViewEntry();
const offerTab = window.location.pathname === "/offer";
const setupTab = window.location.pathname === "/setup";
const setupSecret = setupTab ? takeSetupSecret() : "";
const standalone =
  setupTab || window.location.pathname === "/link" || viewTab || offerTab;
const router = standalone
  ? undefined
  : createBrowserRouter([
      {
        path: "*",
        errorElement: <AppRouteError />,
        element: (
          <ChunkLoadBoundary>
            <App />
          </ChunkLoadBoundary>
        ),
      },
    ]);
const root = document.getElementById("root");
if (!root) throw new Error("missing #root application mount");
// The phone sign-in page stands alone: it has no session yet, and the app's
// session and snapshot reads must not run before the code is redeemed. The
// view tab page stands alone too: it only replaces itself with the view, at
// `/view?id=…` or at the view's stable address `/n/<entry>`; so does a file
// offer's own tab at `/offer?id=…`.
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary>
      {setupTab ? (
        <SetupEntry secret={setupSecret} />
      ) : window.location.pathname === "/link" ? (
        <LinkPage token={takeLinkToken()} />
      ) : viewTab ? (
        <ViewOpenPage />
      ) : offerTab ? (
        <OfferOpenPage />
      ) : (
        <Provider store={store}>
          {router && <RouterProvider router={router} />}
        </Provider>
      )}
    </AppErrorBoundary>
  </React.StrictMode>,
);
