//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

const ScheduleModelInteractiveOnly = providerregistry.ModelInteractiveOnly

type scheduleModelChoice struct {
	Provider string `json:"provider"`
	Model    string `json:"model"`
	Source   string `json:"source"`
	thinking string
}

func (m scheduleModelChoice) pair() string { return m.Provider + "/" + m.Model }

// Read only after startup failed, before close removes the child’s socket
// directory. The receipt names the owner model, never a provider error.
func (p *piRPC) scheduleOwnerUnavailable() *piStartupChoice {
	if p.processDir == "" || p.processSocket == "" {
		return nil
	}
	d, err := os.Open(p.processDir)
	if err != nil {
		return nil
	}
	defer d.Close()
	data, err := readOwnedFile(d, filepath.Base(p.processSocket)+".owner-unavailable", 1024)
	var choice piStartupChoice
	if err != nil || json.Unmarshal(data, &choice) != nil || choice.Source != "" ||
		!scheduleModel.MatchString(choice.Provider+"/"+choice.Model) || !validThinking(choice.Thinking) {
		return nil
	}
	return &choice
}

type scheduleModelRefusal struct {
	Code    string              `json:"code"`
	Message string              `json:"message"`
	Choice  scheduleModelChoice `json:"choice"`
}

func (r scheduleModelRefusal) valid() bool {
	return (r.Code == ScheduleModelInteractiveOnly || r.Code == siterules.CapabilityOff) && len(r.Message) > 0 && len(r.Message) <= 500 && scheduleModel.MatchString(r.Choice.pair()) &&
		(r.Choice.Source == "explicit" || r.Choice.Source == "workspace_default" || r.Choice.Source == "pi_native")
}

func (c *ConversationController) scheduleRefusal(choice scheduleModelChoice) *scheduleModelRefusal {
	message := c.interactiveOnlyMessage(choice.pair(), "choose a model that supports scheduled runs.", "valitse malli, joka tukee ajastettuja ajoja.")
	return &scheduleModelRefusal{Code: ScheduleModelInteractiveOnly, Message: message, Choice: choice}
}

func (c *ConversationController) interactiveOnlyMessage(pair, nextEN, nextFI string) string {
	return interactiveOnlyModelMessage(c.home, pair, nextEN, nextFI)
}

func interactiveOnlyModelMessage(home, pair, nextEN, nextFI string) string {
	p, err := readPreferences(home)
	return interactiveOnlySentence(pair, nextEN, nextFI, err == nil && p.Language == "fi")
}

func interactiveOnlySentence(pair, nextEN, nextFI string, finnish bool) string {
	if finnish {
		return pair + " käy vain keskusteluihin; " + nextFI
	}
	return pair + " is for interactive chat only; " + nextEN
}

// resolveScheduleModel identifies intent before doing any credential work. It
// never substitutes another account for a missing or ambiguous native choice.
func (c *ConversationController) resolveScheduleModel(ctx context.Context, workspace, model string, thinking ...string) (scheduleModelChoice, string) {
	if model != "" {
		provider, id, _ := strings.Cut(model, "/")
		level := ""
		if len(thinking) > 0 {
			level = thinking[0]
		}
		if level != "" && !validThinking(level) {
			return scheduleModelChoice{}, "invalid_arguments"
		}
		return scheduleModelChoice{Provider: provider, Model: id, Source: "explicit", thinking: level}, ""
	}
	choice, err := c.workspaceModel(workspace)
	if err != nil {
		return scheduleModelChoice{}, "native_source_unavailable"
	}
	if choice != nil {
		return scheduleModelChoice{Provider: choice.Provider, Model: choice.Model, Source: "workspace_default", thinking: choice.Thinking}, ""
	}
	if c.fixture {
		return scheduleModelChoice{Provider: "openai-codex", Model: "schedule-fixture", Source: "pi_native"}, ""
	}
	if c.runtime == nil {
		return scheduleModelChoice{}, "native_source_unavailable"
	}
	ws, cwd, err := c.workspaceFD(workspace)
	if err != nil {
		return scheduleModelChoice{}, "workspace_missing"
	}
	defer ws.Close()
	approval := ""
	if len(projectTrustArgs(c.home, cwd, ws)) > 0 {
		approval = "approve"
	}
	nativeChoice, code := nativeBackgroundModel(ctx, c.home, c.runtime, ws, approval)
	if code == "" {
		nativeChoice.Source = "pi_native"
	}
	return nativeChoice, code
}

func nativeBackgroundModel(ctx context.Context, home string, runtime *core.PiRuntimeConfig, dir *os.File, approval string) (scheduleModelChoice, string) {
	// The rule check names the native default even when a rule pauses it: a
	// schedule never moves to another model by itself.
	device := &PiDevice{Home: home, Node: runtime.Node, Entry: runtime.Entry, Manifest: runtime.Manifest, TrustedRuntime: true}
	// Pi derives its project directory from real cwd, not from an unverified
	// second traversal of the directory name supplied by the caller.
	native, err := device.modelSettingsAt(ctx, fmt.Sprintf("/proc/%d/fd/%d", os.Getpid(), dir.Fd()), "schedule-default", approval)
	if err != nil {
		return scheduleModelChoice{}, "native_source_unavailable"
	}
	if native.DefaultProvider == nil || native.DefaultModel == nil || !scheduleModel.MatchString(*native.DefaultProvider+"/"+*native.DefaultModel) || !piConversationProvider(*native.DefaultProvider) {
		return scheduleModelChoice{}, "schedule_model_required"
	}
	return scheduleModelChoice{Provider: *native.DefaultProvider, Model: *native.DefaultModel, Source: native.DefaultSource, thinking: native.DefaultThinking}, ""
}

func (c *ConversationController) checkScheduleModel(ctx context.Context, workspace, model string, thinking ...string) (scheduleModelChoice, string, *scheduleModelRefusal) {
	choice, code := c.resolveScheduleModel(ctx, workspace, model, thinking...)
	if code != "" {
		return choice, code, nil
	}
	if !scheduleModel.MatchString(choice.pair()) || !piConversationProvider(choice.Provider) {
		return scheduleModelChoice{}, "model_unavailable", nil
	}
	if off := c.aiRefusal(ctx, choice.Provider, choice.Model, true); off != nil {
		return choice, siterules.CapabilityOff, &scheduleModelRefusal{Code: siterules.CapabilityOff, Message: off.Message, Choice: choice}
	}
	available, err := c.conversationModelAvailable(ctx, choice.Provider, choice.Model, choice.thinking)
	if err != nil {
		return choice, "native_source_unavailable", nil
	}
	if !available {
		return choice, "model_unavailable", nil
	}
	if providerregistry.IsInteractiveOnly(choice.Provider) {
		return choice, ScheduleModelInteractiveOnly, c.scheduleRefusal(choice)
	}
	return choice, "", nil
}

// checkScheduleFallback validates the schedule's optional fallback the same
// way as its own model, and refuses it when it is the same pair.
func (c *ConversationController) checkScheduleFallback(ctx context.Context, workspace, primaryPair, fallback string, thinking ...string) (scheduleModelChoice, string, *scheduleModelRefusal) {
	if fallback == "" || !scheduleModel.MatchString(fallback) {
		return scheduleModelChoice{}, "model_unavailable", nil
	}
	choice, code, refusal := c.checkScheduleModel(ctx, workspace, fallback, thinking...)
	if code != "" {
		return choice, code, refusal
	}
	if primaryPair != "" && choice.pair() == primaryPair {
		return choice, "fallback_model_conflict", nil
	}
	return choice, "", nil
}

func scheduleModelStatus(code string) int {
	switch code {
	case "":
		return 0
	case "native_source_unavailable":
		return http.StatusServiceUnavailable
	case "workspace_missing", "schedule_not_found":
		return http.StatusNotFound
	case ScheduleModelInteractiveOnly, siterules.CapabilityOff:
		return http.StatusConflict
	case "fallback_model_conflict":
		return http.StatusBadRequest
	default:
		return http.StatusBadRequest
	}
}

func scheduleHTTPError(w http.ResponseWriter, status int, code string, reply map[string]any) {
	switch code {
	case "site_disabled":
		writeSnapshotProblem(w, status, siterules.CapabilityOff, "The administrator has paused scheduled runs; saved schedules can still be viewed, paused or removed.", nil)
		return
	case "site_rules_unavailable":
		writeSnapshotProblem(w, http.StatusServiceUnavailable, code, "The scheduled-run limit could not be checked; saved schedules are still listed, and you can retry or ask the administrator for help.", nil)
		return
	}
	refusal, _ := reply["refusal"].(*scheduleModelRefusal)
	if code != ScheduleModelInteractiveOnly && code != siterules.CapabilityOff || refusal == nil {
		snapshotError(w, status, code)
		return
	}
	writeSnapshotProblem(w, status, code, refusal.Message, refusal.Choice)
}
