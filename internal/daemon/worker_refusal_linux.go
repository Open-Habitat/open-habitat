//go:build linux

package daemon

import (
	"encoding/json"
	"strings"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

type workerModelRefusalDetail struct {
	Provider     string   `json:"provider"`
	Model        string   `json:"model"`
	Reason       string   `json:"reason"`
	Source       string   `json:"source"`
	Alternatives []string `json:"alternatives"`
}

type workerRefusalSelection struct {
	Harness       string `json:"harness"`
	Profile       string `json:"profile"`
	ProfileSource string `json:"profile_source"`
}

type workerRefusalLaunch struct {
	Kind    string `json:"kind"`
	Round   int    `json:"round,omitempty"`
	Attempt int    `json:"attempt,omitempty"`
}

type taskfleetModelRefusal struct {
	Code      string                  `json:"code"`
	Message   string                  `json:"message"`
	Detail    json.RawMessage         `json:"detail"`
	Selection *workerRefusalSelection `json:"selection"`
	Launch    *workerRefusalLaunch    `json:"launch"`
	At        string                  `json:"at"`
}

type workerRefusal struct {
	Code      string                   `json:"code"`
	Message   string                   `json:"message"`
	Detail    workerModelRefusalDetail `json:"detail"`
	Selection workerRefusalSelection   `json:"selection"`
	Launch    workerRefusalLaunch      `json:"launch"`
	At        string                   `json:"at"`
}

func workerRefusalMessage(pair string, finnish bool) string {
	return legacyWorkerRefusalMessage(pair, finnish) + workerFreshKeyAdvice(finnish)
}

func legacyWorkerRefusalMessage(pair string, finnish bool) string {
	return interactiveOnlySentence(pair, "choose a model that supports delegated work.", "valitse malli, joka tukee työagentteja.", finnish)
}

func workerFreshKeyAdvice(finnish bool) string {
	if finnish {
		return " Käytä uudessa käynnistyspyynnössä uutta idempotenssiavainta; vanha avain voi palauttaa tämän eston."
	}
	return " Use a new idempotency key for the new launch request; the old key can return this refusal."
}

// Read only this resolver's structured policy refusal. Other resolvers' opaque
// details and Taskfleet's raw argv never enter the browser contract.
func (r *taskfleetModelRefusal) browserRefusal() *workerRefusal {
	if r == nil || r.Code != providerregistry.ModelInteractiveOnly && r.Code != siterules.CapabilityOff || len(r.Detail) > 16<<10 || r.Selection == nil || r.Launch == nil {
		return nil
	}
	var detail workerModelRefusalDetail
	byRule := r.Code == siterules.CapabilityOff
	if json.Unmarshal(r.Detail, &detail) != nil || !scheduleModel.MatchString(detail.Provider+"/"+detail.Model) ||
		!byRule && (detail.Reason != "chat_only" || !providerregistry.IsInteractiveOnly(detail.Provider)) ||
		byRule && detail.Reason != siterules.RouteOff && detail.Reason != siterules.OwnKeyOff && detail.Reason != siterules.RulesUnknown ||
		detail.Alternatives == nil || len(detail.Alternatives) > maxWorkerAlternatives {
		return nil
	}
	switch detail.Source {
	case "profile", "profile_or_explicit", "workspace_default", "person_default", "native_default", "explicit", "gateway":
	default:
		return nil
	}
	// Keep Habitat's exact recorded sentence, even if the user's language
	// changed, but never relay arbitrary text from a personal resolver.
	pair := detail.Provider + "/" + detail.Model
	words := func(finnish bool) string {
		if byRule {
			return legacyWorkerRuleMessage(pair, detail.Reason, finnish)
		}
		return legacyWorkerRefusalMessage(pair, finnish)
	}
	matches := func(finnish bool) bool {
		original := words(finnish)
		return r.Message == original || r.Message == original+workerFreshKeyAdvice(finnish)
	}
	if !matches(false) && !matches(true) {
		return nil
	}
	for _, pair := range detail.Alternatives {
		provider, _, _ := strings.Cut(pair, "/")
		if !scheduleModel.MatchString(pair) || !piConversationProvider(provider) || providerregistry.IsInteractiveOnly(provider) {
			return nil
		}
	}
	selection := *r.Selection
	if (selection.Harness != "pi" && selection.Harness != "claude") || selection.Profile == "" || selection.ProfileSource == "" {
		return nil
	}
	selection.Profile = prefixBytes(selection.Profile, 64)
	selection.ProfileSource = prefixBytes(selection.ProfileSource, 64)
	launch := *r.Launch
	switch launch.Kind {
	case "create":
		if launch.Round < 0 || launch.Round > 1 || launch.Attempt != 0 {
			return nil
		}
	case "child":
		if launch.Round != 0 || launch.Attempt != 0 {
			return nil
		}
	case "retry":
		if launch.Attempt < 1 || launch.Round != 0 {
			return nil
		}
	case "resume":
		if launch.Round < 2 || launch.Attempt != 0 {
			return nil
		}
	default:
		return nil
	}
	if at := nativeTimestamp(r.At); at != "" {
		return &workerRefusal{Code: r.Code, Message: r.Message, Detail: detail, Selection: selection, Launch: launch, At: at}
	}
	return nil
}

type workerRunRefusals struct {
	ID      string          `json:"run_id"`
	Title   string          `json:"title"`
	Current *workerRefusal  `json:"model_refusal,omitempty"`
	History []workerRefusal `json:"model_refusal_history,omitempty"`
}

func (r nativeSpinoff) browserRefusals() workerRunRefusals {
	current, history := r.ModelRefusal, r.ModelRefusalHistory
	if current == nil {
		current = r.Manifest.ModelRefusal
	}
	if history == nil {
		history = r.Manifest.ModelRefusalHistory
	}
	out := workerRunRefusals{ID: r.ID, Title: prefixBytes(r.Title, 200), Current: current.browserRefusal()}
	// Taskfleet returns at most eight refused resume rounds, oldest first.
	for _, fact := range history[max(0, len(history)-8):] {
		if refusal := fact.browserRefusal(); refusal != nil && refusal.Launch.Kind == "resume" {
			out.History = append(out.History, *refusal)
		}
	}
	return out
}
