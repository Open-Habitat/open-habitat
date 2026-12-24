import { useCallback, useEffect, useRef, useState } from "react";
import { AccountLogoutDialog } from "../components/Account";
import {
  type CloneRowView,
  OnboardingCloneProblems,
  OnboardingClones,
} from "../components/ClonePage";
import {
  GitHubRepoChooser,
  type GitHubRepoChooserView,
  type LockedRepo,
} from "../components/GitHubRepoChooser";
import {
  OnboardingFrame,
  OnboardingRoute,
  type OnboardingRouteStep,
  type SignInProvider,
  signInStep,
} from "../components/OnboardingFrame";
import { Button } from "../components/Primitives";
import { InlineNotice } from "../components/Status";
import { liveText } from "../i18n";
import { agentInstructionsText } from "../text/agentInstructions";
import { githubOnboardingText } from "../text/githubOnboarding";
import {
  AgentInstructionsOnboarding,
  type InstructionsOutcome,
} from "./AgentInstructionsOnboarding";
import { useAccountPreferences } from "./accountPreferences";
import { type CloneJobs, cloneRows, useCloneView } from "./cloneJobs";
import { finishFirstRoute } from "./firstRoute";
import { GitIdentity } from "./GitIdentity";
import { catalog, GitHubError, type Observation, observe } from "./github";
import { connectedTo, IntegrationOnboarding } from "./IntegrationOnboarding";
import {
  type IntegrationList,
  type ProviderId,
  readIntegrations,
} from "./integrations";
import {
  hasRepositoryStep,
  readinessOf,
  readSiteOnboarding,
  routeIntegrations,
  type SiteOnboarding,
} from "./onboardingConfig";
import { PiOnboarding, type PiOnboardingSignIn } from "./PiOnboarding";
import { accountSession, piStatus, sessionCSRF } from "./pi";
import { SiteTextOnboarding } from "./SiteText";

const txt = liveText(githubOnboardingText);
const instructionsText = liveText(agentInstructionsText);
const marker = "nah:github-step";
// The integration steps passed, connected or not, in this session.
const integrationMarker = "nah:integration-steps";
function passedIn(key: string): ProviderId[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(integrationMarker) ?? "{}");
    if (v.key === key && Array.isArray(v.passed)) return v.passed;
  } catch {}
  return [];
}
// Gitea and GitLab refusals never come from GitHub onboarding's own starts:
// they, like an unavailable host, read as an unconfirmed state.
const message = (e: unknown) =>
  (e instanceof GitHubError &&
    Object.hasOwn(txt.errors, e.code) &&
    txt.errors[e.code]) ||
  txt.unconfirmed;
async function sessionKey(csrf: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(csrf),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function GitHubOnboarding({
  onUsable,
  onLogin,
  onLogout,
  onSessionChanged,
  preferredName,
  preferredEmail,
  skipChooser = false,
  signIn = "github",
  forceSignIn = false,
  onReturn,
  clones,
  onNoteConversation,
}: {
  onUsable: (signedIn?: PiOnboardingSignIn) => void;
  /** A forced sign-in's way back to the view that opened it. */
  onReturn?: () => void;
  /** The route's last step asked for the note conversation: the app opens
   * it with this instruction unsent in the field once Habitat shows. */
  onNoteConversation?: (instruction: string) => void;
  /** This session's clone jobs and queue; Continue adds the selection to it. */
  clones?: CloneJobs;
  preferredName?: string;
  preferredEmail?: string;
  skipChooser?: boolean;
  /** How this person signed in. Repositories are chosen only after GitHub. */
  signIn?: SignInProvider;
  forceSignIn?: boolean;
  onLogin: () => void;
  onLogout: () => Promise<void>;
  onSessionChanged: () => void;
}) {
  const localSignIn = signIn !== "github";
  const [exitOpen, setExitOpen] = useState(false);
  const cloneView = useCloneView(clones);
  const [step, setStep] = useState<
    | "loading"
    | "identity"
    | "github"
    | "integrations"
    | "pi"
    | "site-text"
    | "instructions"
  >("loading");
  // The note for the agent is the route's last step. A sign-in from
  // Settings is no route. Read this session's language choice before the
  // app's first snapshot; null means the session could not be read.
  const [prefsSession, setPrefsSession] = useState<{
    identity: string;
    csrf: string;
  } | null>();
  useEffect(() => {
    if (skipChooser) return;
    let alive = true;
    void accountSession()
      .then((s) => {
        if (alive)
          setPrefsSession(
            s === "login" ? null : { identity: s.webIdentityId, csrf: s.csrf },
          );
      })
      .catch(() => {
        if (alive) setPrefsSession(null);
      });
    return () => {
      alive = false;
    };
  }, [skipChooser]);
  const prefs = useAccountPreferences(
    prefsSession?.identity,
    prefsSession?.csrf,
  );
  const instructionsStep = !skipChooser;
  const pendingFinish = useRef<{ signedIn?: PiOnboardingSignIn }>(undefined);
  const [instructionsOutcome, setInstructionsOutcome] =
    useState<InstructionsOutcome>();
  const signedInWith = useRef<PiOnboardingSignIn>(undefined);
  // This session's integration catalog: undefined until read, null when it
  // could not be read. The site's integrations whose provider it has ready
  // are steps; without it, none is.
  const [integrations, setIntegrations] = useState<IntegrationList | null>();
  // The integration steps passed in this session, in route order.
  const [passed, setPassed] = useState<ProviderId[]>([]);
  // The site's repository mode for this person and the defaults it fetches
  // for them (ADR 0030): undefined until read, null when it could not be
  // read, which leaves the ordinary chooser.
  const [site, setSite] = useState<SiteOnboarding | null>();
  // Wait for the route and language before opening the note or site text.
  const instructionsKnown =
    skipChooser ||
    (site !== undefined &&
      (prefsSession === null || (!!prefsSession && prefs.loaded)));
  const siteText =
    !skipChooser &&
    site?.site_text &&
    site.site_text.web_identity_id === prefsSession?.identity
      ? site.site_text
      : undefined;
  useEffect(() => {
    if (step === "site-text" && site !== undefined && !siteText)
      setStep("instructions");
  }, [step, site, siteText]);
  const [repoOutcome, setRepoOutcome] = useState<number>();
  // A person seeded with the site key ends the route with Pi already usable;
  // the AI step joins it only when their Pi turns out not to be.
  const [aiNeeded, setAiNeeded] = useState(false);
  // The site's locked defaults of the last catalog read (auto).
  const [lockedNames, setLockedNames] = useState<string[]>([]);
  // What ~/src natively holds for a site default that has no clone row, by
  // lowercased name: the daemon's read-only checkout observation.
  const [observed, setObserved] = useState<
    Record<string, Observation["state"]>
  >({});
  // biome-ignore lint/correctness/useExhaustiveDependencies: passing one integration step opens the next under the same step.
  useEffect(() => {
    if (step === "loading") return;
    // Returning from settings puts focus back on the frame's own control
    // (account menu, phone navigation) and may do so before this view's reads
    // finish. Do not take it away from there; within onboarding, a step
    // change leaves focus in main or on the page, and the heading takes it.
    const active = document.activeElement;
    const main = document.getElementById("main");
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      active.isConnected &&
      main &&
      !main.contains(active)
    )
      return;
    const heading = document.getElementById(
      step === "identity"
        ? "git-identity-title"
        : step === "github"
          ? "github-chooser-title"
          : step === "integrations"
            ? "integration-onboarding-title"
            : "pi-sign-in-title",
    );
    heading?.focus({ preventScroll: true });
  }, [step, passed]);
  const [view, setView] = useState<GitHubRepoChooserView>({ phase: "loading" });
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const bound = useRef("");
  const key = useRef("");
  const generation = useRef(0);
  const reads = useRef<AbortController | undefined>(undefined);
  const locked = useRef(false);
  const identityDone = useRef(false);
  const current = useCallback((n: number) => generation.current === n, []);
  const loadSite = useCallback(
    async (n: number) => {
      setSite(undefined);
      try {
        const plan = await readSiteOnboarding();
        if (current(n)) setSite(plan);
      } catch {
        if (current(n)) setSite(null);
      }
    },
    [current],
  );
  const reset = useCallback(() => {
    ++generation.current;
    reads.current?.abort();
    bound.current = "";
    key.current = "";
    locked.current = false;
    identityDone.current = false;
    pendingFinish.current = undefined;
    setSelected([]);
    setBusy(false);
    setView({ phase: "loading" });
    setError("");
    setIntegrations(undefined);
    setPassed([]);
    setSite(undefined);
    setRepoOutcome(undefined);
    setAiNeeded(false);
    setLockedNames([]);
    setObserved({});
    setStep("loading");
  }, []);
  // After the repositories: the site's integration steps, which go on to
  // the AI account once each is passed.
  const afterRepos = useCallback(
    () => (skipChooser ? "pi" : "integrations"),
    [skipChooser],
  );
  const load = useCallback(
    async (n: number) => {
      reads.current?.abort();
      const controller = new AbortController();
      reads.current = controller;
      setError("");
      setView({ phase: "loading" }); // No incomplete catalog is selectable.
      setSelected([]); // A refreshed catalog may no longer contain old choices.
      try {
        // The daemon reads the whole catalog, newest push first.
        const result = await catalog(controller.signal);
        if (!current(n) || controller.signal.aborted) return;
        const csrf = await sessionCSRF(controller.signal);
        if (!current(n) || controller.signal.aborted) return;
        if (csrf === "login" || csrf !== bound.current) {
          reset();
          onLogin();
          return;
        }
        setView({ phase: "catalog", repositories: result.repositories });
        // The gateway marked this person's own readable site defaults:
        // preselected ones start selected, locked ones are already coming.
        setSelected(
          result.repositories
            .filter((r) => r.default === "preselected")
            .map((r) => r.full_name),
        );
        setLockedNames(
          result.repositories
            .filter((r) => r.default === "locked")
            .map((r) => r.full_name),
        );
        setStep((old) =>
          old === "github" && !identityDone.current ? "identity" : old,
        );
        setError("");
        return;
      } catch (e) {
        if (!current(n) || controller.signal.aborted) return;
        if (e instanceof GitHubError && e.code === "login") {
          reset();
          onLogin();
          return;
        }
        // The chooser's own notice says so and offers the read again.
        setView({
          phase:
            e instanceof GitHubError && e.code === "auth"
              ? "no-auth"
              : "unavailable",
        });
      } finally {
        if (reads.current === controller) reads.current = undefined;
      }
    },
    [onLogin, reset, current],
  );
  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const csrf = await sessionCSRF();
        if (!alive) return;
        if (csrf === "login") {
          reset();
          onLogin();
          return;
        }
        if (bound.current === csrf) {
          setStep((old) =>
            old === "loading"
              ? skipChooser ||
                localSignIn ||
                sessionStorage.getItem(marker) === key.current
                ? afterRepos()
                : "github"
              : old,
          );
          return;
        }
        if (bound.current && bound.current !== csrf) {
          reset();
          onSessionChanged();
          return;
        }
        // The clone queue belongs to the session the app bound; onboarding
        // under another one must not show or extend it.
        if (clones?.binding !== undefined && clones.binding !== csrf) {
          reset();
          onSessionChanged();
          return;
        }
        reset();
        const n = generation.current;
        const digest = await sessionKey(csrf);
        if (!alive || !current(n)) return;
        bound.current = csrf;
        key.current = digest;
        setPassed(passedIn(digest));
        // The abbreviated sign-in route needs the same effective AI choices
        // as first-run onboarding. It does not show the other site steps.
        void loadSite(n);
        if (!skipChooser)
          void readIntegrations()
            .then((list) => {
              if (current(n)) setIntegrations(list);
            })
            .catch(() => {
              // An unreadable catalog leaves Google to Settings.
              if (current(n)) setIntegrations(null);
            });
        if (
          skipChooser ||
          localSignIn ||
          sessionStorage.getItem(marker) === digest
        ) {
          setStep(afterRepos());
          return;
        }
        sessionStorage.removeItem(marker);
        sessionStorage.removeItem(integrationMarker);
        setPassed([]);
        setStep("github");
        void load(n);
      } catch {
        if (alive) {
          reset();
          setError(txt.sessionFailed);
        }
      }
    };
    void check();
    const timer = window.setInterval(() => {
      void check();
    }, 3000);
    const focus = () => {
      // The parent masks identity-scoped content on a real tab return.
      // Do not unmount the chooser on focus: a click in a newly focused
      // window otherwise lands on a disappearing button and needs repeating.
      void check();
    };
    window.addEventListener("focus", focus);
    return () => {
      alive = false;
      ++generation.current;
      reads.current?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [
    load,
    loadSite,
    onLogin,
    onSessionChanged,
    reset,
    current,
    skipChooser,
    localSignIn,
    clones,
    afterRepos,
  ]);
  const verifySession = async (n: number) => {
    try {
      const csrf = await sessionCSRF();
      if (!current(n)) return false;
      if (csrf !== "login" && csrf === bound.current) return true;
    } catch {
      // An unavailable binding is not permission to show or write old identity data.
    }
    if (!current(n)) return false;
    reset();
    onLogin();
    return false;
  };
  const advance = (count: number) => {
    sessionStorage.setItem(marker, key.current);
    setRepoOutcome(count);
    setStep(afterRepos());
  };
  // skip: the site fetches its defaults without a chooser, and with none
  // the step is not on the route at all.
  const skipRepos = site?.repositories.mode === "skip";
  const imports = site?.repositories.imports ?? [];
  useEffect(() => {
    if (step !== "github" || !skipRepos) return;
    // The Git identity still comes first; the catalog is not needed for it.
    if (!identityDone.current) setStep("identity");
    else advance(imports.length);
  });
  // Continue never waits for a clone (Jari 23.10.2026): the selected names
  // go to the clone queue, which starts them one by one in the daemon while
  // the person signs in to an AI account. Without names it simply advances.
  const proceed = (names: string[]) => {
    if (locked.current || !bound.current) return;
    if (names.length && view.phase !== "catalog") return;
    if (names.length && !clones) {
      setError(txt.cannotStart);
      return;
    }
    locked.current = true;
    setBusy(true);
    const n = generation.current;
    void verifySession(n).then((same) => {
      if (!same || !current(n)) return;
      locked.current = false;
      setBusy(false);
      if (names.length && !clones?.enqueue(names, "full", bound.current)) {
        reset();
        onSessionChanged();
        return;
      }
      advance(names.length + lockedNames.length);
    });
  };
  const backToPicker = () => {
    if (!bound.current || localSignIn) return;
    // Pi unmounts and cancels its reads. Do not cancel an active device attempt
    // or repeat any previous checkout. The marker remains session-bound.
    setSelected([]);
    locked.current = false;
    setBusy(false);
    sessionStorage.removeItem(marker);
    sessionStorage.removeItem(integrationMarker);
    setPassed([]);
    if (skipRepos) {
      // There is no chooser to return to; the Git identity is the step before.
      identityDone.current = false;
      setStep("identity");
      return;
    }
    setStep("github");
    void load(generation.current);
  };
  // The site's integration steps wait for both the site's configuration and
  // the catalog; without either there are none.
  const stepsKnown = site !== undefined && integrations !== undefined;
  const integrationSteps =
    site && integrations
      ? routeIntegrations(site.integrations, readinessOf(integrations))
      : [];
  const nextIntegration = integrationSteps.find(
    (i) => !passed.includes(i.provider),
  );
  useEffect(() => {
    if (step === "integrations" && stepsKnown && !nextIntegration)
      setStep("pi");
  }, [step, stepsKnown, nextIntegration]);
  // The site key seeded at the account-creating sign-in made Pi usable before
  // the route was walked; passing the route's last step finishes it in the
  // person's own state, so later loads go straight to the workspaces.
  const seeded = !skipChooser && site?.ai_key_seeded === true;
  // Usable Pi ends the AI step; the note follows it when it is on the route.
  const finish = (signedIn?: PiOnboardingSignIn) => {
    if (!instructionsKnown) {
      pendingFinish.current = { signedIn };
      return;
    }
    if (instructionsStep && step !== "instructions") {
      signedInWith.current = signedIn;
      setStep(siteText && step !== "site-text" ? "site-text" : "instructions");
      return;
    }
    finishRoute(signedIn);
  };
  const finishRoute = (signedIn?: PiOnboardingSignIn) => {
    const csrf = bound.current;
    if (!seeded || !csrf) return onUsable(signedIn);
    // A lost or refused mark shows the route again on the next load. A
    // session change while it is written belongs to the next person.
    const n = generation.current;
    void finishFirstRoute(csrf)
      .catch(() => undefined)
      .then(() => {
        if (current(n) && bound.current === csrf) onUsable(signedIn);
      });
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    const pending = pendingFinish.current;
    if (!instructionsKnown || !pending) return;
    pendingFinish.current = undefined;
    finishRef.current(pending.signedIn);
  }, [instructionsKnown]);
  useEffect(() => {
    if (step !== "pi" || !seeded || aiNeeded) return;
    const n = generation.current;
    let alive = true;
    void piStatus()
      .catch(() => "unavailable" as const)
      .then((status) => {
        if (!alive || !current(n)) return;
        if (status === "usable") finishRef.current();
        else if (status === "login") {
          reset();
          onLogin();
        } else setAiNeeded(true);
      });
    return () => {
      alive = false;
    };
  }, [step, seeded, aiNeeded, current, reset, onLogin]);
  const pass = (list: ProviderId[]) => {
    sessionStorage.setItem(
      integrationMarker,
      JSON.stringify({ key: key.current, passed: list }),
    );
    setPassed(list);
  };
  const cloneList: CloneRowView[] = cloneRows(cloneView).map((r) => ({
    ...r,
    problem: r.problem ? message(new GitHubError(r.problem)) : undefined,
  }));
  // A site default without a clone row was already in ~/src, finished and
  // was dismissed, or never started (a daemon restart forgets waiting
  // names). Only the daemon's observation of ~/src says which; until it has,
  // the default has no row and its state is not known.
  const unlisted = cloneView.loaded
    ? [...imports, ...lockedNames].filter(
        (name, i, all) =>
          all.findIndex((n) => n.toLowerCase() === name.toLowerCase()) === i &&
          !cloneList.some(
            (r) => r.full_name.toLowerCase() === name.toLowerCase(),
          ),
      )
    : [];
  const unobserved = unlisted.filter(
    (name) => observed[name.toLowerCase()] === undefined,
  );
  const nextObservation = unobserved[0];
  useEffect(() => {
    if (!nextObservation || !bound.current) return;
    const n = generation.current;
    let alive = true;
    void observe(nextObservation)
      .then((o) => o.state)
      .catch(() => "unavailable" as const)
      .then((state) => {
        if (alive && current(n))
          setObserved((old) => ({
            ...old,
            [nextObservation.toLowerCase()]: state,
          }));
      });
    return () => {
      alive = false;
    };
  }, [nextObservation, current]);
  const observedRows: CloneRowView[] = unlisted.flatMap(
    (name): CloneRowView[] => {
      const state = observed[name.toLowerCase()];
      if (state === "confirmed")
        return [{ full_name: name, state: "present", retryable: false }];
      if (state === "cloning")
        return [{ full_name: name, state: "waiting", retryable: false }];
      if (state === "absent")
        return [
          {
            full_name: name,
            state: "failed",
            problem: message(new GitHubError("unavailable")),
            retryable: true,
          },
        ];
      if (state === "conflict" || state === "interrupted")
        return [
          {
            full_name: name,
            state: "failed",
            problem: message(new GitHubError("conflict")),
            retryable: false,
          },
        ];
      return [];
    },
  );
  const routeRows: CloneRowView[] = [...cloneList, ...observedRows];
  // Every site default has a row whose state the daemon has stated.
  const importsKnown = unlisted.length === observedRows.length;
  const fetching = routeRows.some(
    (r) => r.state === "running" || r.state === "waiting",
  );
  const rowOf = (name: string) =>
    routeRows.find((r) => r.full_name.toLowerCase() === name.toLowerCase());
  const lockedRepos: LockedRepo[] = lockedNames.map((name) => {
    const r = rowOf(name);
    return {
      full_name: name,
      status:
        r?.state === "running"
          ? r.percent !== undefined
            ? txt.siteFetchingPercent(r.percent)
            : txt.siteFetching
          : r?.state === "waiting" || (!r && !cloneView.loaded)
            ? txt.siteQueued
            : r?.state === "failed"
              ? txt.siteFailed
              : r
                ? txt.fetched
                : observed[name.toLowerCase()] === "unavailable"
                  ? txt.notConfirmed
                  : txt.checking,
    };
  });
  const route: OnboardingRouteStep[] = [
    { id: signInStep[signIn], note: txt.signedIn },
    ...(localSignIn ||
    (site && !hasRepositoryStep(site.repositories.mode, imports.length))
      ? []
      : [
          {
            id: "repositories" as const,
            skipped: repoOutcome === 0,
            note: skipRepos
              ? fetching || !cloneView.loaded
                ? txt.siteFetchingN(imports.length)
                : routeRows.some((r) => r.state === "failed")
                  ? txt.fetchFailed
                  : importsKnown
                    ? txt.fetched
                    : unobserved.length
                      ? txt.checking
                      : txt.notConfirmed
              : repoOutcome === 0
                ? txt.noRepos
                : routeRows.length && !fetching
                  ? routeRows.some((r) => r.state === "failed")
                    ? txt.fetchFailed
                    : txt.fetched
                  : repoOutcome
                    ? txt.inProgress(repoOutcome)
                    : undefined,
            // The clones run on while the person goes on; their progress
            // stays on the route rather than in the step card.
            detail: <OnboardingClones rows={routeRows} />,
          },
        ]),
    ...integrationSteps.map((i): OnboardingRouteStep => {
      const connected = integrations
        ? connectedTo(integrations, i.provider)
        : false;
      return {
        id: i.provider,
        required: i.required,
        skipped: !connected,
        note: connected ? txt.connected : txt.skipped,
      };
    }),
    ...(seeded && !aiNeeded ? [] : [{ id: "ai" as const }]),
    ...(siteText ? [{ id: "site-text" as const }] : []),
    ...(instructionsStep
      ? [
          {
            id: "instructions" as const,
            note: instructionsOutcome
              ? instructionsText.notes[instructionsOutcome]
              : undefined,
            skipped: instructionsOutcome === "later",
          },
        ]
      : []),
  ];
  const exit = (
    <>
      <div className="ah-onboarding-exit">
        <Button
          data-testid="onboarding-abort"
          size="row"
          label={txt.abort}
          variant="quiet"
          onPress={() => setExitOpen(true)}
        />
      </div>
      <AccountLogoutDialog
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        onConfirm={() => {
          reset();
          void onLogout();
        }}
      />
    </>
  );
  const siteTextGeneration = generation.current;
  const content =
    step === "site-text" && siteText ? (
      <SiteTextOnboarding
        initial={siteText}
        csrf={bound.current}
        onDone={() => {
          if (current(siteTextGeneration)) setStep("instructions");
        }}
      />
    ) : step === "instructions" ? (
      <AgentInstructionsOnboarding
        site={site?.instructions ?? null}
        languageChosen={prefs.loaded && prefs.language !== "system"}
        onOutcome={setInstructionsOutcome}
        onStart={(instruction) => onNoteConversation?.(instruction)}
        onDone={() => finishRoute(signedInWith.current)}
      />
    ) : step === "pi" && seeded && !aiNeeded ? (
      <p role="status">{txt.finishing}</p>
    ) : step === "pi" ? (
      <PiOnboarding
        notice={
          <OnboardingCloneProblems
            rows={routeRows}
            onRetry={(name) => {
              if (bound.current) clones?.retryClone(name, bound.current);
            }}
            retryReason={bound.current ? undefined : txt.sessionUnconfirmed}
          />
        }
        forceSignIn={forceSignIn}
        aiSettings={site?.ai_settings}
        // A sign-in opened from Settings uses effective routes, not the
        // administrator's first-run suggestion.
        offer={site ? (skipChooser ? "all" : site.ai_account.offer) : null}
        onRetryOffer={
          site !== undefined
            ? () => {
                void loadSite(generation.current);
              }
            : undefined
        }
        onUsable={finish}
        onLogin={onLogin}
        onLogout={onLogout}
        onBack={
          localSignIn
            ? integrationSteps.length
              ? () => {
                  pass(integrationSteps.slice(0, -1).map((i) => i.provider));
                  setStep("integrations");
                }
              : undefined
            : backToPicker
        }
        backLabel={localSignIn ? txt.back : undefined}
        onReturn={onReturn}
      />
    ) : step === "identity" ? (
      <>
        {exit}
        <OnboardingFrame step="github">
          <section
            className="ah-account-onboarding"
            aria-labelledby="git-identity-title"
          >
            <h1
              data-testid="git-identity-title"
              id="git-identity-title"
              tabIndex={-1}
            >
              {txt.identityTitle}
            </h1>
            <p>{txt.identityText}</p>
            <GitIdentity
              csrf={bound.current}
              preferredName={preferredName}
              preferredEmail={preferredEmail}
              onboarding
              onContinue={() => {
                identityDone.current = true;
                if (skipRepos) advance(imports.length);
                else setStep("github");
              }}
            />
          </section>
        </OnboardingFrame>
      </>
    ) : step === "integrations" ? (
      <>
        {integrations && nextIntegration ? (
          <IntegrationOnboarding
            key={nextIntegration.provider}
            provider={nextIntegration.provider}
            required={nextIntegration.required}
            csrf={bound.current}
            initial={integrations}
            onList={setIntegrations}
            backLabel={
              integrationSteps[0] === nextIntegration
                ? txt.backToRepos
                : txt.back
            }
            onBack={
              localSignIn && integrationSteps[0] === nextIntegration
                ? undefined
                : () => {
                    // One step back: the previous integration, or the repositories.
                    const at = integrationSteps.indexOf(nextIntegration);
                    if (at === 0) backToPicker();
                    else
                      pass(
                        integrationSteps
                          .slice(0, at - 1)
                          .map((i) => i.provider),
                      );
                  }
            }
            onContinue={() => pass([...passed, nextIntegration.provider])}
          />
        ) : (
          <p role="status">{txt.checkingIntegrations}</p>
        )}
        {exit}
      </>
    ) : step === "loading" && !error ? (
      <p role="status">{txt.confirmingSession}</p>
    ) : (
      <>
        <GitHubRepoChooser
          view={view}
          selectedNames={selected}
          locked={lockedRepos}
          busy={busy}
          onToggle={(name, yes) =>
            setSelected((old) =>
              yes ? [...old, name] : old.filter((v) => v !== name),
            )
          }
          onProceed={proceed}
          onRefresh={() => {
            if (bound.current) void load(generation.current);
          }}
          notice={
            error ? (
              <InlineNotice
                data-testid="repository-notice"
                title={txt.noticeTitle}
                description={error}
                tone="warning"
                actions={[
                  {
                    label: bound.current ? txt.recheckRepos : txt.reload,
                    onPress: () => {
                      if (bound.current) void load(generation.current);
                      else window.location.reload();
                    },
                  },
                ]}
              />
            ) : null
          }
        />
        {exit}
      </>
    );
  // A sign-in from Settings is not onboarding: it shows the plain route, on
  // a server without a GitHub sign-in only its own sign-in and the AI account.
  return skipChooser && !localSignIn ? (
    content
  ) : (
    <OnboardingRoute
      steps={skipChooser ? [{ id: signInStep[signIn] }, { id: "ai" }] : route}
    >
      {content}
    </OnboardingRoute>
  );
}
