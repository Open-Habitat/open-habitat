//go:build linux

package daemon

import (
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/entryfence"
	"github.com/open-habitat/open-habitat/internal/storagequota"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// AgentListener carries the listeners beside daemon.sock: the person's own
// agent socket and the guest socket other people reach through the gateway
// (ADR 0038). Each is served from its own default-deny route table.
type AgentListener struct {
	Listener        *net.UnixListener
	Guest           *net.UnixListener
	Version, Commit string
}

const AgentEnvironmentPath = "/agent/v1/environment"
const AgentWorkspacesPath = "/agent/v1/workspaces"
const AgentModelsPath = "/agent/v1/models"
const AgentConversationPath = "/agent/v1/conversation"

// No fall-through to the browser mux. Unknown paths, methods and query fields
// are rejected before any native read; identity hints have no authority.
// FixtureAgentHandler attaches the ordinary agent routes to a synthetic
// host's disposable own-UID listener.
func (c *ConversationController) FixtureAgentHandler(cfg transport.Config) http.Handler {
	return fixtureAgentHandlerAtFence(filepath.Join(cfg.Home, "upgrade-closed"), cfg, c, "fixture", "", nil, nil)
}

func fixtureAgentHandlerAtFence(fencePath string, cfg transport.Config, controller *ConversationController, version, commit string, pi *PiDevice, catalog *integrations.Catalog, cloneSets ...*CloneJobs) http.Handler {
	return agentHandlerAtFence(fencePath, cfg, controller, version, commit, pi, catalog, &claudeLogin{device: pi}, &googleLogin{device: pi}, nil, cloneSets...)
}

func agentHandlerWithLogins(cfg transport.Config, controller *ConversationController, version, commit string, pi *PiDevice, catalog *integrations.Catalog, claude *claudeLogin, google *googleLogin, speech *Speech, cloneSets ...*CloneJobs) http.Handler {
	return agentHandlerAtFence(entryfence.AgentUpgradePath, cfg, controller, version, commit, pi, catalog, claude, google, speech, cloneSets...)
}

func agentHandlerAtFence(fencePath string, cfg transport.Config, controller *ConversationController, version, commit string, pi *PiDevice, catalog *integrations.Catalog, claude *claudeLogin, google *googleLogin, speech *Speech, cloneSets ...*CloneJobs) http.Handler {
	var clones *CloneJobs
	if len(cloneSets) > 0 {
		clones = cloneSets[0]
	}
	routes := agentWorkspaceRoutes(cfg, controller, clones)
	routes[AgentPageReaderPolicyPath] = pageReaderPolicy(cfg.Home)
	routes[AgentExperimentalPath] = AgentExperimentalHandler(cfg)
	if controller != nil {
		routes[AgentExperimentalPath] = agentExperimentalHandler(cfg, controller.experimentsChanged)
		routes[AgentWorkPath] = controller.workCensus(clones)
	}
	var onAuthenticated func()
	if controller != nil {
		onAuthenticated = controller.ClearPiAuthFailures
	}
	for path, handler := range agentIntegrationRoutes(cfg, pi, catalog, claude, google, speech, onAuthenticated) {
		routes[path] = handler
	}
	if controller != nil && controller.browser != nil {
		for path, handler := range controller.browser.agentRoutes(controller) {
			routes[path] = handler
		}
	}
	native := cfg
	if controller != nil && controller.home != "" {
		native = controller.nativeCfg()
	}
	history := agentHistoryHandler(native, controller)
	attachments := attachmentsHandlerAt(cfg, transport.AgentPeer, AgentAttachmentsPath)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			if reason := entryfence.Reason(fencePath); reason != "" {
				diagnostic.New(os.Stderr, "daemon").Warn("agent_mutation", "outcome", "denied", "reason", reason)
				snapshotError(w, http.StatusServiceUnavailable, "host_maintenance")
				return
			}
		}
		if !transport.AgentPeer(r) {
			snapshotError(w, 403, "peer_not_authorized")
			return
		}
		if r.URL.RawPath == "" && r.RequestURI == r.URL.RequestURI() {
			switch {
			case r.URL.Path == AgentHistoryPath || strings.HasPrefix(r.URL.Path, AgentHistoryPath+"/"):
				history.ServeHTTP(w, r)
				return
			case r.URL.Path == AgentAttachmentsPath || strings.HasPrefix(r.URL.Path, AgentAttachmentsPath+"/"):
				attachments.ServeHTTP(w, r)
				return
			}

			if r.URL.Path == AgentViewsPath || r.URL.Path == AgentViewRemovePath {
				controller.agentViews(w, r)
				return
			}
			if r.URL.Path == AgentFileOffersPath || r.URL.Path == AgentFileOfferRemovePath {
				controller.agentFileOffers(w, r)
				return
			}
			if handler, ok := routes[r.URL.Path]; ok {
				extendAgentWorkspaceReply(w)
				handler.ServeHTTP(w, r)
				return
			}
		}
		if r.URL.RawPath == "" && r.RequestURI == r.URL.RequestURI() && (r.URL.Path == AgentSchedulesPath || strings.HasPrefix(r.URL.Path, AgentSchedulesPath+"/")) {
			controller.agentSchedules(w, r)
			return
		}
		if r.URL.RawPath == "" && r.RequestURI == r.URL.RequestURI() && r.URL.Path == AgentScheduleRunsPath {
			controller.agentScheduleRuns(w, r)
			return
		}
		if r.URL.RawPath == "" && r.RequestURI == r.URL.RequestURI() && (r.URL.Path == AgentWakesPath || strings.HasPrefix(r.URL.Path, AgentWakesPath+"/")) {
			controller.agentWakes(w, r)
			return
		}
		if r.URL.RawPath == "" && r.RequestURI == r.URL.RequestURI() && (r.URL.Path == AgentConversationsPath || strings.HasPrefix(r.URL.Path, AgentConversationsPath+"/")) {
			controller.agentConversations(w, r)
			return
		}
		if (r.Method != "GET" && !(r.Method == "POST" && (r.URL.Path == AgentNoticesPath || r.URL.Path == AgentModelsPath || r.URL.Path == AgentSectionPath || r.URL.Path == AgentShowPath || r.URL.Path == AgentTitlePath || r.URL.Path == AgentHandoffPath || r.URL.Path == AgentRunsPath))) || r.URL.RawPath != "" || r.RequestURI != r.URL.RequestURI() {
			snapshotError(w, 404, "route_not_found")
			return
		}
		switch r.URL.Path {
		case AgentModelsPath:
			if r.URL.RawQuery != "" {
				snapshotError(w, 400, "invalid_arguments")
				return
			}
			servePiModels(w, r, pi)
		case AgentNoticesPath:
			controller.agentNotices(w, r)
		case AgentHandoffPath:
			if controller == nil {
				snapshotError(w, 404, "resource_not_found")
				return
			}
			controller.offerHandoff(w, r)
		case AgentTitlePath:
			if r.Method != "POST" || controller == nil {
				snapshotError(w, 404, "route_not_found")
				return
			}
			controller.agentTitleSet(w, r)
		case AgentShowPath:
			if r.Method != http.MethodPost || controller == nil {
				snapshotError(w, 404, "route_not_found")
				return
			}
			controller.agentShow(w, r)
		case AgentSectionPath:
			if r.Method != "POST" {
				snapshotError(w, 404, "route_not_found")
				return
			}
			controller.agentSectionUpdate(w, r)
		case AgentRunsPath:
			if r.Method != "POST" {
				snapshotError(w, 404, "route_not_found")
				return
			}
			controller.agentRunsUpdate(w, r)
		case AgentEnvironmentPath:
			if r.URL.RawQuery != "" {
				snapshotError(w, 400, "invalid_arguments")
				return
			}
			historyJSON(w, agentEnvironment(version, commit, time.Now()))
		case AgentWorkspacesPath:
			if r.URL.RawQuery != "" || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
				snapshotError(w, 400, "invalid_arguments")
				return
			}
			agentWorkspaceList(w, cfg)
		case AgentConversationPath:
			q, err := parseAgentConversation(r)
			if err {
				snapshotError(w, 400, "invalid_arguments")
				return
			}
			controller.mu.Lock()
			s := controller.sessions[strings.TrimPrefix(q.id, "pi:")]
			if s == nil {
				controller.mu.Unlock()
				if q.current {
					snapshotError(w, 409, "current_context_stale")
					return
				}
				snapshotError(w, 404, "conversation_not_found")
				return
			}
			if q.current && (s.workspace != q.workspace || s.dead || s.rpc == nil || s.rpc.processGeneration != q.generation || s.rpc.closing.Load() || channelClosed(s.rpc.exited)) {
				controller.mu.Unlock()
				snapshotError(w, 409, "current_context_stale")
				return
			}
			reply := map[string]any{"schema_version": 1, "agent_id": "pi:" + s.id, "workspace_id": s.workspace, "state": s.state}
			controller.mu.Unlock()
			if successor := controller.archivedSuccessor(s.id); successor != nil {
				reply["successor"] = successor
			}
			historyJSON(w, reply)
		default:
			snapshotError(w, 404, "route_not_found")
		}
	})
}
func workspaceID(cfg transport.Config, e Workspace) string {
	if e.WorkspaceID != "" {
		return e.WorkspaceID
	}
	return opaque("ws_", cfg.QualifiedSubject()+":"+e.Name)
}
func channelClosed(c <-chan struct{}) bool {
	select {
	case <-c:
		return true
	default:
		return false
	}
}

type agentConversationQuery struct {
	id, workspace, generation string
	current                   bool
}

func parseAgentConversation(r *http.Request) (agentConversationQuery, bool) {
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		return agentConversationQuery{}, true
	}
	v := agentConversationQuery{id: q.Get("id"), workspace: q.Get("workspace_id"), generation: q.Get("generation"), current: q.Get("current") == "true"}
	if len(q["id"]) != 1 || !strings.HasPrefix(v.id, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(v.id, "pi:")) {
		return v, true
	}
	if v.current {
		if len(q) != 4 || len(q["current"]) != 1 || len(q["workspace_id"]) != 1 || len(q["generation"]) != 1 || !idPattern.MatchString(v.workspace) || !sessionIDPattern.MatchString(v.generation) {
			return v, true
		}
	} else if len(q) != 1 {
		return v, true
	}
	return v, false
}
func agentEnvironment(version, commit string, now time.Time) map[string]any {
	quota := map[string]any{"state": "unavailable", "reason": "quota_unavailable", "source": "linux_quotactl_fd"}
	if noUserQuota() {
		quota = map[string]any{"state": "not_in_use", "source": "storage_policy"}
	} else if q, err := storagequota.Read(uint32(os.Geteuid())); err == nil {
		quota = map[string]any{"state": "available", "usage_bytes": q.Usage, "hard_limit_bytes": q.Limit, "enforced": true, "source": "linux_quotactl_fd"}
	}
	fs := map[string]any{"state": "unavailable", "reason": "filesystem_unavailable", "source": "linux_statfs"}
	if f, err := storagequota.Capacity(); err == nil {
		fs = map[string]any{"state": "available", "capacity_bytes": f.Capacity, "free_bytes": f.Free, "source": "linux_statfs"}
	}
	var revision any
	if commit != "" {
		revision = commit
	}
	return map[string]any{"schema_version": 1, "observed_at": now.UTC().Format(time.RFC3339Nano), "daemon": map[string]any{"version": version, "commit": revision}, "quota": quota, "filesystem": fs, "site": agentSite()}
}
