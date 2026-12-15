// Package gateway owns authentication/session boundaries and static UI serving.
// It must not inspect user homes or execute native agents.
package gateway

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/slackread"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

type Server struct {
	staticDir string
	auth      *Auth
}

func New(staticDir string) http.Handler { return (&Server{staticDir: staticDir}).routes() }

// NewWithAuth enables the gateway auth core; nil keeps the foundation fail-closed.
func NewWithAuth(staticDir string, auth *Auth) http.Handler {
	return (&Server{staticDir: staticDir, auth: auth}).routes()
}
func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"status": "ok", "schema_version": 1})
	})
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, _ *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"status": "foundation-only", "schema_version": 1})
	})
	mux.HandleFunc("/api/", func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, `{"schema_version":1,"error":{"code":"not_implemented","message":"product API is not implemented by the foundation"}}`, http.StatusNotImplemented)
	})
	mux.HandleFunc("/events", func(w http.ResponseWriter, _ *http.Request) { http.NotFound(w, nil) })
	mux.HandleFunc("/auth/", func(w http.ResponseWriter, _ *http.Request) { http.NotFound(w, nil) })
	if s.auth != nil {
		s.auth.routes(mux)
		registerSecretsStatus(mux, s.auth)
		mux.HandleFunc(clientLoadFailurePath, s.auth.clientLoadFailureHTTP)
		mux.HandleFunc("/api/v1/server", s.auth.adminHTTP)
		mux.HandleFunc("/api/v1/server/administration", s.auth.adminHTTP)
		mux.HandleFunc(serverReleasePath, s.auth.serverReleaseHTTP)
		mux.HandleFunc("/api/v1/site/language", s.auth.siteLanguageHTTP)
		mux.HandleFunc(siteSignInPath, s.auth.siteSignInHTTP)
		mux.HandleFunc(serverAIPath, s.auth.serverAIHTTP)
		mux.HandleFunc("/api/v1/server/onboarding", s.auth.serverOnboardingHTTP)
		mux.HandleFunc(siteKeyPath+"/set", s.auth.siteKeyHTTP)
		mux.HandleFunc(siteKeyPath+"/delete", s.auth.siteKeyHTTP)
		mux.HandleFunc(siteKeyPath+"/copies", s.auth.siteKeyCopiesHTTP)
		mux.HandleFunc(siteKeyPath+"/check", s.auth.siteKeyCopiesHTTP)
		mux.HandleFunc(siteKeyPath+"/seed", s.auth.siteKeyCopiesHTTP)
		mux.HandleFunc(siteSpeechKeyPath, s.auth.siteSpeechKeyHTTP)
		mux.HandleFunc(siteSpeechKeyPath+"/set", s.auth.siteSpeechKeyHTTP)
		mux.HandleFunc(siteSpeechKeyPath+"/delete", s.auth.siteSpeechKeyHTTP)
		mux.HandleFunc(siteSearchKeyPath, s.auth.siteSearchKeyHTTP)
		mux.HandleFunc(siteSearchKeyPath+"/set", s.auth.siteSearchKeyHTTP)
		mux.HandleFunc(siteSearchKeyPath+"/delete", s.auth.siteSearchKeyHTTP)
		for _, path := range s.auth.accessPaths() {
			mux.HandleFunc(path, s.auth.accessHTTP)
		}
		if !s.auth.githubSignIn() {
			for _, path := range []string{invitesPath, invitesPath + "/mint", invitesPath + "/revoke"} {
				mux.HandleFunc(path, s.auth.invitesHTTP)
			}
		}
		mux.HandleFunc(integrationAppsPath, s.auth.integrationAppsHTTP)
		mux.HandleFunc(integrationAppsPath+"/set", s.auth.integrationAppsHTTP)
		mux.HandleFunc(integrationAppsPath+"/clear", s.auth.integrationAppsHTTP)
		mux.HandleFunc(integrationTenantsPath+"/set", s.auth.integrationAppsHTTP)
		mux.HandleFunc(integrationTenantsPath+"/remove", s.auth.integrationAppsHTTP)
		mux.HandleFunc("/api/v1/onboarding/site", s.auth.siteOnboardingHTTP)
		mux.HandleFunc("/api/v1/server/storage", s.auth.quotaHTTP)
		mux.HandleFunc(liveLimitsPath, s.auth.liveLimitsHTTP)
		mux.HandleFunc("/api/v1/account/storage", s.auth.quotaHTTP)
		mux.HandleFunc("/api/v1/snapshot", s.auth.snapshot)
		mux.HandleFunc("/api/v1/workspaces/git", s.auth.workspaceGit)
		mux.HandleFunc("/api/v1/workspaces/git/fetch", s.auth.workspaceGitFetch)
		mux.HandleFunc(workspaceCommandsPath, s.auth.workspaceComposerRead)
		mux.HandleFunc(workspaceStartPagePath, s.auth.workspaceComposerRead)
		mux.HandleFunc(editorFilesPrefix, s.auth.editorFiles)
		mux.HandleFunc(fileViewPrefix, s.auth.fileView)
		mux.HandleFunc(accountPreferencesPath, s.auth.personalSetting(accountPreferencesPath))
		mux.HandleFunc(firstRoutePath, s.auth.personalSetting(firstRoutePath))
		mux.HandleFunc(activeDevicePath, s.auth.personalSetting(activeDevicePath))
		mux.HandleFunc(accountKeysPath, s.auth.accountKeys)
		mux.HandleFunc(storageBreakdownPath, s.auth.storageBreakdown)
		mux.HandleFunc(ownMachinesPath, s.auth.ownMachines)
		mux.HandleFunc(workspaceFilesPath, s.auth.workspaceComposerRead)
		mux.HandleFunc(workspaceFilePreviewPath, s.auth.workspaceComposerRead)
		mux.HandleFunc(workspaceFileTreePath, s.auth.workspaceComposerRead)
		mux.HandleFunc(workspaceIconPath, s.auth.workspaceIcon)
		mux.HandleFunc(workspaceIconSuggestionsPath, s.auth.workspaceIconSuggestions)
		mux.HandleFunc(workspaceStartPageCheckPath, s.auth.workspaceStartPageCheck)
		mux.HandleFunc(terminalsPath, s.auth.terminalList)
		mux.HandleFunc(terminalClosePath, s.auth.terminalClose)
		mux.HandleFunc(terminalPath, s.auth.terminal)
		for _, path := range []string{browserPath, browserStartPath, browserStopPath, browserControlPath, browserWindowPath} {
			mux.HandleFunc(path, s.auth.browserHTTP)
		}
		mux.HandleFunc(browserViewPath, s.auth.browserView)
		mux.HandleFunc("/api/v1/workspaces", s.auth.workspaces)
		mux.HandleFunc("/api/v1/workspaces/github/publish", s.auth.githubPublish)
		// Disconnecting asks for a GitHub sign-in made in the last five
		// minutes, which only a GitHub installation can give.
		if s.auth.githubSignIn() {
			mux.HandleFunc("/api/v1/account/github/disconnect", s.auth.githubDisconnect)
		}
		mux.HandleFunc(gitIdentityPath, s.auth.gitIdentity)
		mux.HandleFunc(agentInstructionsPath, s.auth.agentInstructions)
		mux.HandleFunc(schedulesPath, s.auth.schedules)
		mux.HandleFunc(schedulesPath+"/", s.auth.schedules)
		mux.HandleFunc("/api/v1/attachments", s.auth.attachments)
		mux.HandleFunc("/api/v1/attachments/", s.auth.attachments)
		mux.HandleFunc("/api/v1/events", s.auth.conversation)
		mux.HandleFunc("/api/v1/conversations", s.auth.conversation)
		mux.HandleFunc("/api/v1/conversations/", s.auth.conversation)
		mux.HandleFunc("/api/v1/onboarding/pi/status", s.auth.piStatus)
		mux.HandleFunc(piCredentialsPath, s.auth.piCredentials)
		for _, provider := range providerregistry.KeyIDs() {
			mux.HandleFunc(piCredentialsPath+"/"+provider, s.auth.piCredentials)
		}
		mux.HandleFunc("/api/v1/pi/models", s.auth.piModels)
		mux.HandleFunc("/api/v1/pi/recap-settings", s.auth.recapSettings)
		mux.HandleFunc(speechKeyPath, s.auth.speechRoute)
		mux.HandleFunc(speechSessionPath, s.auth.speechRoute)
		mux.HandleFunc(webSearchKeyPath, s.auth.webSearchRoute)
		mux.HandleFunc(slackread.SettingsPath, s.auth.slackRoute)
		mux.HandleFunc("/api/v1/pi/claude-login", s.auth.claudeLogin)
		mux.HandleFunc(googleLoginPath, s.auth.googleLogin)
		mux.HandleFunc("/api/v1/onboarding/github/repos", s.auth.githubRepos)
		mux.HandleFunc(githubLookupPath, s.auth.githubLookup)
		mux.HandleFunc(githubClonesPath, s.auth.githubClones)
		mux.HandleFunc(githubCloneEventsPath, s.auth.githubCloneEvents)
		mux.HandleFunc("/api/v1/onboarding/github/checkout", s.auth.githubObserve)
		mux.HandleFunc("/api/v1/onboarding/pi/attempt", s.auth.piAttempt)
		mux.HandleFunc("/api/v1/agents/", s.auth.history)
		mux.HandleFunc(searchPath, s.auth.search)
		mux.HandleFunc(integrationsPath, s.auth.integrations)
		mux.HandleFunc(integrationAccountsPath, s.auth.integrations)
		mux.HandleFunc(integrationLoginPath, s.auth.integrations)
		mux.HandleFunc(integrationGitHubPath, s.auth.integrations)
		mux.HandleFunc(integrationGiteaPath, s.auth.integrations)
		mux.HandleFunc(integrationGiteaRepos, s.auth.integrations)
		mux.HandleFunc(integrationGitLabPath, s.auth.integrations)
		mux.HandleFunc(integrationGitLabRepos, s.auth.integrations)
		mux.HandleFunc(integrationGitLabTokens, s.auth.integrations)
		mux.HandleFunc(integrationFiles, s.auth.integrations)
		mux.HandleFunc(integrationMicrosoftPin, s.auth.integrations)
		mux.HandleFunc(editorPath, s.auth.editorStatus)
		mux.HandleFunc(editorOpenPath, s.auth.editorOpen)
		mux.HandleFunc(editorStopPath, s.auth.editorStop)
		mux.HandleFunc(viewsPath, s.auth.viewList)
		mux.HandleFunc(viewsPath+"/", s.auth.viewZip)
		mux.HandleFunc(viewEntryPrefix, func(w http.ResponseWriter, r *http.Request) {
			if !s.auth.viewEntry(w, r) {
				s.index(w, r)
			}
		})
		for _, path := range []string{viewAddressesPath, viewAddressPublishPath, viewAddressDurationPath, viewAddressPrivatePath, viewAddressDeletePath, viewAddressOpenPath} {
			mux.HandleFunc(path, s.auth.viewLinksHTTP)
		}
		mux.HandleFunc(adminPublicationsPath, s.auth.adminViewLinksHTTP)
		mux.HandleFunc(adminPublicationsDelete, s.auth.adminViewLinksHTTP)
		mux.HandleFunc(sharedPath, s.auth.shared)
		mux.HandleFunc(sharedPrefix, s.auth.shared)
		mux.HandleFunc(fileOffersPath, s.auth.fileOffers)
		mux.HandleFunc(fileOffersPath+"/", s.auth.fileOffers)
	}
	mux.HandleFunc("/", s.ui)
	if s.auth != nil {
		var h http.Handler = mux
		if s.auth.log != nil {
			h = diagnostic.Requests(s.auth.log, diagnostic.RequestOptions{ID: func(*http.Request) string { return diagnostic.NewRequestID() }}, mux)
		}
		app := frameProtection(s.auth.appFramePolicy(), s.auth.accessIngress(h))
		// Unknown tunnel hosts must never reach app UI, cookies or OAuth redirects.
		// Health probes remain available independently of the public host routing.
		editor := s.auth.accessIngress(http.HandlerFunc(s.auth.editorServe))
		view := s.auth.viewHeaders(s.auth.accessIngress(http.HandlerFunc(s.auth.viewServe)))
		// The public link host gets the same sandboxing headers before
		// anything else, and nothing of the app, the editor or a view session.
		viewLink := s.auth.viewHeaders(s.auth.accessIngress(http.HandlerFunc(s.auth.viewLinkHostServe)))
		appHost := strings.TrimPrefix(s.auth.cfg.Origin, "https://")
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Host == appHost || (r.Method == http.MethodGet || r.Method == http.MethodHead) && (r.URL.Path == "/healthz" || r.URL.Path == "/readyz") {
				app.ServeHTTP(w, r)
				return
			}
			if s.auth.cfg.EditorOrigin != "" && s.auth.isEditorHost(r.Host) {
				editor.ServeHTTP(w, r)
				return
			}
			if s.auth.isViewHost(r.Host) {
				view.ServeHTTP(w, r)
				return
			}
			if s.auth.isViewLinkHost(r.Host) {
				viewLink.ServeHTTP(w, r)
				return
			}
			http.Error(w, "misdirected request", http.StatusMisdirectedRequest)
		})
	}
	return frameProtection("frame-ancestors 'none'", mux)
}

// appFramePolicy keeps the app unframeable and lets it frame only the view
// and editor namespaces, so a view (or anything in the editor) cannot steer
// its own frame inside the app's page to a foreign site. CSP wildcards cover
// whole labels only, so a template such as oh-view-*.example.org widens to
// https://*.example.org: the operator's own domain, not the exact hosts. A
// srcdoc frame (the document preview) is not a fetch and needs no source.
func (a *Auth) appFramePolicy() string {
	var sources []string
	for _, template := range []string{a.cfg.ViewOrigin, a.cfg.EditorOrigin} {
		host := strings.TrimPrefix(template, "https://")
		if host == "" {
			continue
		}
		// A "*" sits in the leftmost label; the base form's hosts are its children.
		if strings.Contains(host, "*") {
			_, host, _ = strings.Cut(host, ".")
		}
		if source := "https://*." + host; !slices.Contains(sources, source) {
			sources = append(sources, source)
		}
	}
	if len(sources) == 0 {
		sources = []string{"'none'"}
	}
	return "frame-ancestors 'none'; frame-src " + strings.Join(sources, " ")
}

func frameProtection(policy string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", policy)
		w.Header().Set("X-Frame-Options", "DENY")
		next.ServeHTTP(w, r)
	})
}
func (s *Server) ui(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if s.staticDir == "" {
		http.Error(w, "static client unavailable", http.StatusServiceUnavailable)
		return
	}
	// Indexing metadata applies only to the UI static surface, never to API,
	// session, or OAuth handlers. It is not an authentication boundary.
	w.Header().Set("X-Robots-Tag", "noindex, nofollow, noarchive")
	// Serve only regular files beneath the immutable static root. API, event and
	// auth prefixes are registered on more-specific patterns and never reach here.
	relative := strings.TrimPrefix(filepath.Clean("/"+r.URL.Path), "/")
	candidate := filepath.Join(s.staticDir, relative)
	if info, err := os.Stat(candidate); err == nil && info.Mode().IsRegular() {
		switch relative {
		case "index.html":
			// A deploy changes the asset hashes referenced by the shell.
			w.Header().Set("Cache-Control", "no-store")
		case "sw.js", "manifest.webmanifest":
			// The shell worker is replaced by changing its bytes at this
			// address, and the manifest is not content-hashed either: both
			// are revalidated on every use so a deploy reaches installed
			// copies at once, never a copy the browser's cache kept.
			w.Header().Set("Cache-Control", "no-cache")
			if relative == "manifest.webmanifest" {
				w.Header().Set("Content-Type", "application/manifest+json")
			}
		}
		http.ServeFile(w, r, candidate)
		return
	}
	if r.URL.Path == "/setup" && s.auth != nil && !s.auth.githubSignIn() {
		s.index(w, r)
		return
	}
	if !knownUIRoute(r.URL.Path) {
		http.NotFound(w, r)
		return
	}
	s.index(w, r)
}

// index serves the app's shell for a route the browser resolves itself.
func (s *Server) index(w http.ResponseWriter, r *http.Request) {
	if s.staticDir == "" {
		http.Error(w, "static client unavailable", http.StatusServiceUnavailable)
		return
	}
	w.Header().Set("X-Robots-Tag", "noindex, nofollow, noarchive")
	w.Header().Set("Cache-Control", "no-store")
	http.ServeFile(w, r, filepath.Join(s.staticDir, "index.html"))
}

// knownUIRoute: `/new/<workspace>` is a conversation link; the browser finds
// the workspace and reads the message from the fragment, which never reaches
// the host.
func knownUIRoute(path string) bool {
	return path == "/" || path == "/link" || path == "/view" || path == "/offer" || (path == "/settings" || strings.HasPrefix(path, "/settings/")) || path == "/administration" || path == "/resources" || path == "/shares" || path == "/schedules" || path == "/workspaces" || strings.HasPrefix(path, "/workspaces/") || strings.HasPrefix(path, "/agents/pi:") || strings.HasPrefix(path, "/operations/") || strings.HasPrefix(path, "/new/")
}
