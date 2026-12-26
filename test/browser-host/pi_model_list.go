//go:build linux

package main

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
)

type fixtureModelListEntry struct {
	Provider string             `json:"provider"`
	Model    string             `json:"model"`
	Thinking string             `json:"thinking"`
	UsedBy   fixtureModelUsedBy `json:"used_by"`
	Update   *fixtureModelOffer `json:"update,omitempty"`
}

type fixtureModelUsedBy struct {
	Schedules  []any `json:"schedules"`
	Workspaces []any `json:"workspaces"`
}

type fixtureModelOffer struct {
	Provider       string   `json:"provider"`
	Model          string   `json:"model"`
	Name           string   `json:"name"`
	ThinkingLevels []string `json:"thinking_levels,omitempty"`
}

type fixtureModelListReply struct {
	SchemaVersion            int                     `json:"schema_version"`
	Chosen                   bool                    `json:"chosen"`
	Revision                 string                  `json:"revision"`
	Entries                  []fixtureModelListEntry `json:"entries"`
	KeptOld                  []string                `json:"kept_old"`
	HasUnrepresentedPatterns bool                    `json:"has_unrepresented_patterns"`
}

type fixtureModel struct {
	Provider string
	Model    string
	Name     string
	Levels   []string
	Older    bool
	Basic    bool
	Family   string
}

var fixtureModelCatalog = []fixtureModel{
	{Provider: "openai-codex", Model: "gpt-6-astra", Name: "GPT-6 Astra", Levels: []string{"off", "low", "medium", "high", "xhigh"}, Basic: true, Family: "astra"},
	{Provider: "openai-codex", Model: "gpt-6.1-sol", Name: "GPT-6.1 Sol", Levels: []string{"off", "low", "medium", "high"}, Basic: true, Family: "sol"},
	{Provider: "openai-codex", Model: "gpt-6-luna", Name: "GPT-6 Luna", Levels: []string{"off", "low", "medium", "high"}, Basic: true, Family: "luna"},
	{Provider: "openai-codex", Model: "gpt-5.6-terra", Name: "GPT-5.6 Terra", Levels: []string{"off", "low", "medium", "high", "xhigh"}, Family: "terra"},
	{Provider: "openai-codex", Model: "gpt-6-nova", Name: "GPT-6 Nova", Levels: []string{"off", "high"}, Family: "nova"},
	{Provider: "openai-codex", Model: "gpt-6-sol", Name: "GPT-6 Sol", Levels: []string{"off", "high"}, Older: true, Family: "sol"},
	{Provider: "openai-codex", Model: "gpt-5.5", Name: "GPT-5.5", Levels: []string{"off", "high"}, Older: true, Family: "5.5"},
	{Provider: "openai-codex", Model: "gpt-5.4", Name: "GPT-5.4", Levels: []string{"off", "high"}, Older: true, Family: "5.4"},
}

// modelListFixture is the synthetic daemon's model-list route: same wire
// shape as internal/daemon/pi_model_list_linux.go, keeping Pi's enabledModels
// and modelThinkingLevels in settings.json so the fake Pi sees them too.
func modelListFixture(home string, trusted func(*http.Request) bool) http.Handler {
	var mu sync.Mutex
	var entries []fixtureModelListEntry
	var chosen bool
	keptOld := []string{}
	revisionNumber := uint64(0)
	revision := strings.Repeat("0", 64)
	nextRevision := func() string {
		revisionNumber++
		raw := strconv.FormatUint(revisionNumber, 16)
		return strings.Repeat("0", 64-len(raw)) + raw
	}
	writeSettings := func(entries []fixtureModelListEntry) error {
		dir := filepath.Join(home, ".pi", "agent")
		if err := os.MkdirAll(dir, 0700); err != nil {
			return err
		}
		path := filepath.Join(dir, "settings.json")
		settings := map[string]any{}
		if raw, err := os.ReadFile(path); err == nil {
			_ = json.Unmarshal(raw, &settings)
		}
		patterns := make([]string, 0, len(entries))
		levels := map[string]any{}
		if previous, ok := settings["modelThinkingLevels"].(map[string]any); ok {
			for pair, level := range previous {
				levels[pair] = level
			}
		}
		for _, entry := range entries {
			pair := entry.Provider + "/" + entry.Model
			patterns = append(patterns, pair)
			levels[pair] = entry.Thinking
		}
		settings["enabledModels"] = patterns
		if len(levels) > 0 {
			settings["modelThinkingLevels"] = levels
		} else {
			delete(settings, "modelThinkingLevels")
		}
		raw, err := json.Marshal(settings)
		if err != nil {
			return err
		}
		return os.WriteFile(path, raw, 0600)
	}
	reply := func() fixtureModelListReply {
		out := fixtureModelListReply{SchemaVersion: 1, Chosen: chosen, Revision: revision, KeptOld: slices.Clone(keptOld)}
		if out.KeptOld == nil {
			out.KeptOld = []string{}
		}
		listed := map[string]bool{}
		for _, entry := range entries {
			listed[entry.Provider+"/"+entry.Model] = true
		}
		kept := map[string]bool{}
		for _, pair := range keptOld {
			kept[pair] = true
		}
		for _, entry := range entries {
			pair := entry.Provider + "/" + entry.Model
			copied := fixtureModelListEntry{
				Provider: entry.Provider,
				Model:    entry.Model,
				Thinking: entry.Thinking,
				UsedBy:   fixtureModelUsedBy{Schedules: []any{}, Workspaces: []any{}},
			}
			for _, model := range fixtureModelCatalog {
				if model.Provider != entry.Provider || model.Model != entry.Model || !model.Older || kept[pair] {
					continue
				}
				for _, newer := range fixtureModelCatalog {
					if newer.Provider != model.Provider || newer.Older || newer.Model == model.Model || newer.Family != model.Family {
						continue
					}
					if listed[newer.Provider+"/"+newer.Model] {
						continue
					}
					copied.Update = &fixtureModelOffer{
						Provider:       newer.Provider,
						Model:          newer.Model,
						Name:           newer.Name,
						ThinkingLevels: slices.Clone(newer.Levels),
					}
					break
				}
			}
			out.Entries = append(out.Entries, copied)
		}
		return out
	}
	if entries == nil {
		for _, model := range fixtureModelCatalog {
			if model.Basic {
				entries = append(entries, fixtureModelListEntry{
					Provider: model.Provider,
					Model:    model.Model,
					Thinking: "medium",
					UsedBy:   fixtureModelUsedBy{Schedules: []any{}, Workspaces: []any{}},
				})
			}
		}
	}
	validThinking := func(level string) bool {
		return slices.Contains([]string{"off", "minimal", "low", "medium", "high", "xhigh", "max"}, level)
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !trusted(r) || r.URL.Path != "/api/v1/pi/model-list" || r.URL.RawQuery != "" || r.Host != "unix" {
			http.Error(w, "denied", 403)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodPut && r.Method != http.MethodPost {
			http.Error(w, "invalid method", 405)
			return
		}
		mu.Lock()
		defer mu.Unlock()
		write := func(value any) {
			body, _ := json.Marshal(value)
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Content-Length", strconv.Itoa(len(body)))
			w.WriteHeader(200)
			_, _ = w.Write(body)
		}
		writeError := func(status int, code string) {
			body, _ := json.Marshal(map[string]any{"schema_version": 1, "error": map[string]any{
				"code": code, "message": code, "retryable": false, "correlation_id": "req_00000000",
			}})
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Content-Length", strconv.Itoa(len(body)))
			w.WriteHeader(status)
			_, _ = w.Write(body)
		}
		switch r.Method {
		case http.MethodGet:
			write(reply())
		case http.MethodPut:
			raw, err := io.ReadAll(io.LimitReader(r.Body, 65*1024))
			if err != nil || len(raw) < 2 || len(raw) > 64*1024 || !jsoncheck.NoDuplicates(raw) {
				http.Error(w, "invalid request", 400)
				return
			}
			var input struct {
				Revision string                  `json:"revision"`
				Entries  []fixtureModelListEntry `json:"entries"`
			}
			dec := json.NewDecoder(strings.NewReader(string(raw)))
			dec.DisallowUnknownFields()
			if dec.Decode(&input) != nil || dec.Decode(new(any)) != io.EOF || len(input.Revision) != 64 || len(input.Entries) < 1 || len(input.Entries) > 200 {
				http.Error(w, "invalid request", 400)
				return
			}
			if input.Revision != revision {
				writeError(409, "model_list_stale")
				return
			}
			seen := map[string]bool{}
			next := make([]fixtureModelListEntry, 0, len(input.Entries))
			for _, entry := range input.Entries {
				pair := entry.Provider + "/" + entry.Model
				if entry.Provider == "" || entry.Model == "" || !validThinking(entry.Thinking) || seen[pair] {
					http.Error(w, "invalid request", 400)
					return
				}
				seen[pair] = true
				next = append(next, fixtureModelListEntry{
					Provider: entry.Provider,
					Model:    entry.Model,
					Thinking: entry.Thinking,
					UsedBy:   fixtureModelUsedBy{Schedules: []any{}, Workspaces: []any{}},
				})
			}
			if err := writeSettings(next); err != nil {
				http.Error(w, "unavailable", 503)
				return
			}
			entries = next
			chosen = true
			revision = nextRevision()
			write(reply())
		case http.MethodPost:
			raw, err := io.ReadAll(io.LimitReader(r.Body, 65*1024))
			if err != nil || len(raw) < 2 || len(raw) > 64*1024 || !jsoncheck.NoDuplicates(raw) {
				http.Error(w, "invalid request", 400)
				return
			}
			var input struct {
				Action   string `json:"action"`
				Provider string `json:"provider"`
				Model    string `json:"model"`
			}
			dec := json.NewDecoder(strings.NewReader(string(raw)))
			dec.DisallowUnknownFields()
			if dec.Decode(&input) != nil || dec.Decode(new(any)) != io.EOF || (input.Action != "keep_old" && input.Action != "forget_old") || input.Provider == "" || input.Model == "" {
				http.Error(w, "invalid request", 400)
				return
			}
			pair := input.Provider + "/" + input.Model
			index := slices.Index(keptOld, pair)
			if input.Action == "keep_old" && index < 0 {
				keptOld = append(keptOld, pair)
			}
			if input.Action == "forget_old" && index >= 0 {
				keptOld = slices.Delete(keptOld, index, index+1)
			}
			write(reply())
		}
	})
}
