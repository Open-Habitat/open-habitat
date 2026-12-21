//go:build linux

package daemon

import (
	"context"
	"encoding/json/v2"
	"errors"
	"io"
	"net/http"
	"strings"
)

const taskfleetOwnerBase = "/api/v1/conversations/taskfleet-pi"
const taskfleetOwnerExperiment = "taskfleet-owner-pi"

// 0.33.0 can report Pi idle without proving that the bound invocation is
// still live and authorized to consume a new input. Until the managed pin
// negotiates that proof, do not probe, reserve a route, or launch a run.
func taskfleetOwnerReadinessContract() bool { return false }

func (c *ConversationController) taskfleetOwnerHTTP(w http.ResponseWriter, r *http.Request) {
	c.taskfleetOwnerRequest(w, r, taskfleetOwnerReadinessContract, loadTaskfleetOwnerPolicy, taskfleetOwnerGuard)
}

// The three installation inputs are separable for a disposable HTTP fixture.
// Production never selects a guard, policy or readiness contract from request
// data, environment overrides, or the user's configuration.
func (c *ConversationController) taskfleetOwnerRequest(w http.ResponseWriter, r *http.Request, readyContract func() bool, policy func() (taskfleetOwnerPolicy, error), guard func() (string, error)) {
	if !historyAuthorized(c.cfg, c.trusted, r) || r.Header.Get("X-Agent-Host-Owner-Trial") != "1" {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	base := r.URL.Path == taskfleetOwnerBase
	read := r.Method == http.MethodGet && r.ContentLength == 0
	write := r.Method == http.MethodPost && r.ContentLength > 0 && r.ContentLength <= 128<<10
	var id, verb string
	if !base && strings.HasPrefix(r.URL.Path, taskfleetOwnerBase+"/") {
		id, verb, _ = strings.Cut(strings.TrimPrefix(r.URL.Path, taskfleetOwnerBase+"/"), "/")
	}
	if r.URL.EscapedPath() != r.URL.Path || r.URL.RawQuery != "" || r.URL.ForceQuery || r.RequestURI != r.URL.RequestURI() || len(r.TransferEncoding) != 0 ||
		(!base && (!taskfleetOwnerRouteID.MatchString(id) || !(read && verb == "open" || write && (verb == "send" || verb == "reply" || verb == "stop" || verb == "end" || verb == "reconcile")))) ||
		(base && !read && !write) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	ctx := r.Context()
	scope := taskfleetOwnerScope{controller: c, current: func(_ context.Context) bool {
		if ctx.Err() != nil {
			return false
		}
		prefs, err := readPreferences(c.home)
		return err == nil && prefs.Experimental[taskfleetOwnerExperiment]
	}, policy: policy}
	selected := false
	var p taskfleetOwnerPolicy
	var cli taskfleetOwnerCLI
	if readyContract() && scope.current(ctx) {
		var err error
		p, err = policy()
		if err == nil {
			var binary string
			binary, err = guard()
			if err == nil {
				cli = taskfleetOwnerCLI{guard: binary, home: c.home, uid: c.cfg.UID}
				selected = true
			}
		}
	}
	if base && read {
		pi := "unavailable"
		if selected {
			preview, err := runTaskfleetOwnerPreview(ctx, cli.guard, cli.home, cli.uid, p.Profile)
			if err == nil && preview.matchesExpectedLaunch(p.taskfleetOwnerLaunchTuple(c.home)) && scope.current(ctx) {
				switch preview.piSettingsProbeStatus(c.home, uint32(c.cfg.UID)) {
				case "present":
					pi = "available"
				case "required":
					// Taskfleet also uses required for an absent model. Only
					// Habitat's own matching sign-in check can label it missing.
					if p.Provider == "openai-codex" && c.status != nil && c.status(ctx) == "missing" &&
						preview.piSettingsProbeStatus(c.home, uint32(c.cfg.UID)) == "required" && scope.current(ctx) {
						pi = "chatgpt_sign_in_required"
					}
				}
			}
		}
		historyJSON(w, map[string]any{"schema_version": 1, "harnesses": map[string]string{"pi": pi, "claude": "unavailable", "codex": "unavailable", "agy": "unavailable"}})
		return
	}
	if !selected {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if read {
		result, err := scope.window(ctx, id, cli)
		if err != nil {
			taskfleetOwnerHTTPError(w, err)
			return
		}
		historyJSON(w, result)
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 128<<10))
	if err != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if base {
		var input struct {
			ID        string `json:"id"`
			Workspace string `json:"workspace_id"`
		}
		if json.Unmarshal(b, &input, json.RejectUnknownMembers(true)) != nil || !taskfleetOwnerRouteID.MatchString(input.ID) || input.Workspace == "" || len(input.Workspace) > 100 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if err := scope.start(ctx, input.ID, input.Workspace, p, cli); err != nil {
			taskfleetOwnerHTTPError(w, err)
			return
		}
		_ = scope.awaitTaskfleetOwner(ctx, input.ID, cli)
		result, err := scope.window(ctx, input.ID, cli)
		if err != nil {
			taskfleetOwnerHTTPError(w, err)
			return
		}
		historyJSON(w, result)
		return
	}
	var state string
	if verb == "reconcile" {
		var input struct {
			ID string `json:"id"`
		}
		if json.Unmarshal(b, &input, json.RejectUnknownMembers(true)) != nil || !taskfleetOwnerUUID.MatchString(input.ID) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		state, err = scope.reconcile(ctx, id, input.ID, cli)
	} else {
		var input taskfleetOwnerAction
		if json.Unmarshal(b, &input, json.RejectUnknownMembers(true)) != nil || !input.valid(verb) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		state, err = scope.action(ctx, id, verb, input, cli)
	}
	if err != nil && state == "" {
		taskfleetOwnerHTTPError(w, err)
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "state": state})
}

func taskfleetOwnerHTTPError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errTaskfleetOwnerBusy), errors.Is(err, errTaskfleetOwnerStale):
		snapshotError(w, 409, "taskfleet_owner_conflict")
	case errors.Is(err, taskfleetOwnerRefusal("conversation_reserved")):
		snapshotError(w, 503, "taskfleet_owner_unavailable")
	default:
		snapshotError(w, 404, "resource_not_found")
	}
}
