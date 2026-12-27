//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/transport"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"golang.org/x/sys/unix"
)

const PiModelListPath = "/api/v1/pi/model-list"
const maxModelListWrite = 64 << 10

type modelListUsedBy struct {
	Schedules  []modelListScheduleUse  `json:"schedules"`
	Workspaces []modelListWorkspaceUse `json:"workspaces"`
}

type modelListScheduleUse struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type modelListWorkspaceUse struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type modelListUpdate struct {
	Provider       string   `json:"provider"`
	Model          string   `json:"model"`
	Name           string   `json:"name"`
	ThinkingLevels []string `json:"thinking_levels,omitempty"`
}

type modelListEntry struct {
	Provider string           `json:"provider"`
	Model    string           `json:"model"`
	Thinking string           `json:"thinking"`
	UsedBy   modelListUsedBy  `json:"used_by"`
	Update   *modelListUpdate `json:"update,omitempty"`
}

type modelListResponse struct {
	SchemaVersion            int              `json:"schema_version"`
	Chosen                   bool             `json:"chosen"`
	Revision                 string           `json:"revision"`
	Entries                  []modelListEntry `json:"entries"`
	KeptOld                  []string         `json:"kept_old"`
	HasUnrepresentedPatterns bool             `json:"has_unrepresented_patterns"`
}

type modelListWriteEntry struct {
	Provider string `json:"provider"`
	Model    string `json:"model"`
	Thinking string `json:"thinking"`
}

type modelListWrite struct {
	Revision string                `json:"revision"`
	Entries  []modelListWriteEntry `json:"entries"`
}

type modelListPreservedPattern struct {
	Pattern string `json:"pattern"`
	Before  int    `json:"before"`
}

type modelListUpdateInput struct {
	Revision string                      `json:"revision"`
	Entries  []modelListWriteEntry       `json:"entries"`
	Preserve []modelListPreservedPattern `json:"preserve,omitempty"`
}

type modelListAction struct {
	Action   string `json:"action"`
	Provider string `json:"provider"`
	Model    string `json:"model"`
}

var errModelUpdatesFull = errors.New("model_updates_full")

// PiModelListHandler reads and writes Pi's own global enabledModels and
// modelThinkingLevels for the person's model list.
func PiModelListHandler(cfg transport.Config, trusted func(*http.Request) bool, pi *PiDevice) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != PiModelListPath || r.URL.RawQuery != "" || !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodPut && r.Method != http.MethodPost {
			snapshotError(w, 405, "method_not_allowed")
			return
		}
		if r.Method == http.MethodGet {
			if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
				snapshotError(w, 400, "invalid_request")
				return
			}
		} else if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 || r.ContentLength < 2 || r.ContentLength > maxModelListWrite || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(14 * time.Second))
		switch r.Method {
		case http.MethodGet:
			reply, err := modelListReply(r.Context(), cfg, pi, "")
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			writeModelListReply(w, reply)
		case http.MethodPut:
			body, ok := readModelListBody(r.Body, r.ContentLength)
			if !ok {
				snapshotError(w, 400, "invalid_request")
				return
			}
			dec := json.NewDecoder(bytes.NewReader(body))
			dec.DisallowUnknownFields()
			var input modelListWrite
			if dec.Decode(&input) != nil || dec.Decode(new(any)) != io.EOF || !validModelListWrite(input) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			current, err := pi.modelListSettingsAt(r.Context(), pi.Home, "model-list", nil)
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			if current.ModelListRevision != input.Revision {
				snapshotError(w, 409, "model_list_stale")
				return
			}
			payload, _ := json.Marshal(modelListUpdateInput{
				Revision: input.Revision,
				Entries:  input.Entries,
				Preserve: modelListPreservedPatterns(current.EnabledModels),
			})
			result, err := pi.modelListSettingsAt(r.Context(), pi.Home, "model-list-update", payload)
			if errors.Is(err, errModelListStale) {
				snapshotError(w, 409, "model_list_stale")
				return
			}
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			reply, err := buildModelListReply(cfg, result, pi.Home)
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			writeModelListReply(w, reply)
		case http.MethodPost:
			body, ok := readModelListBody(r.Body, r.ContentLength)
			if !ok {
				snapshotError(w, 400, "invalid_request")
				return
			}
			dec := json.NewDecoder(bytes.NewReader(body))
			dec.DisallowUnknownFields()
			var action modelListAction
			if dec.Decode(&action) != nil || dec.Decode(new(any)) != io.EOF || (action.Action != "keep_old" && action.Action != "forget_old") || !validModelPair(action.Provider, action.Model) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			_, err := setKeptModelUpdate(cfg.Home, action.Provider+"/"+action.Model, action.Action == "keep_old")
			if errors.Is(err, errModelUpdatesFull) {
				snapshotError(w, 409, "model_updates_full")
				return
			}
			if err != nil {
				snapshotError(w, 503, "preferences_unavailable")
				return
			}
			reply, err := modelListReply(r.Context(), cfg, pi, "")
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			writeModelListReply(w, reply)
		}
	})
}

func readModelListBody(body io.Reader, contentLength int64) ([]byte, bool) {
	data, err := io.ReadAll(io.LimitReader(body, maxModelListWrite+1))
	if err != nil || int64(len(data)) != contentLength || len(data) > maxModelListWrite || !utf8.Valid(data) || !jsoncheck.NoDuplicates(data) {
		return nil, false
	}
	return data, true
}

func writeModelListReply(w http.ResponseWriter, reply modelListResponse) {
	data, _ := json.Marshal(reply)
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	w.WriteHeader(200)
	_, _ = w.Write(data)
}

func validModelPair(provider, model string) bool {
	return piConversationProvider(provider) && len(model) <= 160 && scheduleModel.MatchString(provider+"/"+model)
}

func validModelListWrite(input modelListWrite) bool {
	if len(input.Revision) != 64 || len(input.Entries) < 1 || len(input.Entries) > maxPiModels {
		return false
	}
	for _, c := range input.Revision {
		if (c < '0' || c > '9') && (c < 'a' || c > 'f') {
			return false
		}
	}
	seen := map[string]bool{}
	for _, entry := range input.Entries {
		if !validModelPair(entry.Provider, entry.Model) || !validThinking(entry.Thinking) {
			return false
		}
		pair := entry.Provider + "/" + entry.Model
		if seen[pair] {
			return false
		}
		seen[pair] = true
	}
	return true
}

// modelListReply reads Pi's settings (and no write) unless result is supplied.
func modelListReply(ctx context.Context, cfg transport.Config, pi *PiDevice, _ string) (modelListResponse, error) {
	result, err := pi.modelListSettingsAt(ctx, pi.Home, "model-list", nil)
	if err != nil {
		return modelListResponse{}, err
	}
	return buildModelListReply(cfg, result, pi.Home)
}

func buildModelListReply(cfg transport.Config, result piModelSettingsResult, home string) (modelListResponse, error) {
	models := slices.Clone(result.Models)
	groupModels(models)
	byPair := map[string]piModel{}
	for _, model := range models {
		byPair[model.Provider+"/"+model.ID] = model
	}
	prefs, err := readPreferences(home)
	if err != nil {
		return modelListResponse{}, err
	}
	kept := slices.Clone(prefs.ModelUpdatesKept)
	if kept == nil {
		kept = []string{}
	}
	keptSet := map[string]bool{}
	for _, pair := range kept {
		keptSet[pair] = true
	}
	entries, chosen := modelListEntries(result, models, byPair, keptSet)
	usedSchedules := scheduleModelUses(home)
	usedWorkspaces := workspaceModelUses(cfg, prefs)
	listed := map[string]bool{}
	for _, entry := range entries {
		listed[entry.Provider+"/"+entry.Model] = true
	}
	for i := range entries {
		pair := entries[i].Provider + "/" + entries[i].Model
		entries[i].UsedBy.Schedules = append([]modelListScheduleUse{}, usedSchedules[pair]...)
		entries[i].UsedBy.Workspaces = append([]modelListWorkspaceUse{}, usedWorkspaces[pair]...)
		if entries[i].UsedBy.Schedules == nil {
			entries[i].UsedBy.Schedules = []modelListScheduleUse{}
		}
		if entries[i].UsedBy.Workspaces == nil {
			entries[i].UsedBy.Workspaces = []modelListWorkspaceUse{}
		}
		if update := newerModelOffer(entries[i].Provider, entries[i].Model, models, byPair, listed, keptSet); update != nil {
			entries[i].Update = update
		}
	}
	return modelListResponse{SchemaVersion: 1, Chosen: chosen, Revision: result.ModelListRevision, Entries: entries, KeptOld: kept, HasUnrepresentedPatterns: len(modelListPreservedPatterns(result.EnabledModels)) > 0}, nil
}

func parseModelListPattern(pattern string) (provider, model, suffixLevel string, ok bool) {
	pair := pattern
	if base, level, cut := strings.Cut(pattern, ":"); cut && validThinking(level) && strings.Contains(base, "/") {
		pair = base
		suffixLevel = level
	}
	provider, model, ok = strings.Cut(pair, "/")
	return provider, model, suffixLevel, ok
}

// modelListPreservedPatterns finds the patterns the list cannot show and how
// many shown entries preceded each, so a write can keep them at their place.
func modelListPreservedPatterns(enabled *[]string) []modelListPreservedPattern {
	if enabled == nil {
		return nil
	}
	out := []modelListPreservedPattern{}
	seen := map[string]bool{}
	before := 0
	for _, pattern := range *enabled {
		provider, model, _, ok := parseModelListPattern(pattern)
		if ok && validModelPair(provider, model) {
			pair := provider + "/" + model
			if !seen[pair] {
				seen[pair] = true
				before++
			}
			continue
		}
		out = append(out, modelListPreservedPattern{Pattern: pattern, Before: before})
	}
	return out
}

func modelListEntries(result piModelSettingsResult, models []piModel, byPair map[string]piModel, keptSet map[string]bool) ([]modelListEntry, bool) {
	enabled := []string{}
	if result.EnabledModels != nil {
		enabled = *result.EnabledModels
	}
	chosen := len(enabled) > 0
	patterns := enabled
	if !chosen {
		patterns = basicModelPairs(models)
	}
	entries := make([]modelListEntry, 0, len(patterns))
	seen := map[string]bool{}
	for _, pattern := range patterns {
		provider, model, suffixLevel, ok := parseModelListPattern(pattern)
		pair := provider + "/" + model
		if !ok || !validModelPair(provider, model) || seen[pair] {
			continue
		}
		seen[pair] = true
		level := suffixLevel
		if level == "" {
			if v, ok := result.ModelThinkingLevels[pair]; ok && validThinking(v) {
				level = v
			} else if result.DefaultThinkingLevel != nil && validThinking(*result.DefaultThinkingLevel) {
				level = *result.DefaultThinkingLevel
			} else {
				level = "medium"
			}
		}
		entries = append(entries, modelListEntry{Provider: provider, Model: model, Thinking: level, UsedBy: modelListUsedBy{Schedules: []modelListScheduleUse{}, Workspaces: []modelListWorkspaceUse{}}})
	}
	return entries, chosen
}

// basicModelPairs is the one rule for the starting list: each service's basic
// models without Haiku, with an API-key duplicate left out while the same
// model is on a subscription. Keep the existing first choice ahead of Fable.
func basicModelPairs(models []piModel) []string {
	basic := map[string]bool{"astra": true, "sol": true, "luna": true, "opus": true, "sonnet": true, "fable": true}
	routeOrder := map[string]int{}
	for i, route := range providerregistry.Routes() {
		routeOrder[route.Provider] = i
	}
	now := time.Now()
	type candidate struct {
		model piModel
		order int
		rank  int
	}
	candidates := []candidate{}
	for _, model := range models {
		if model.Older || modelRefusedRecently(model, now) {
			continue
		}
		family := modelFamilyOf(model)
		allowed := family != "" && basic[family]
		if family == "" && model.Provider == "kimi-coding" && model.ID == "k3" {
			allowed = true
		}
		if !allowed {
			continue
		}
		if route, ok := providerregistry.Get(model.Provider); ok && route.Payment == "api_key" && slices.ContainsFunc(models, func(other piModel) bool {
			if other.Provider == model.Provider || other.ID != model.ID {
				return false
			}
			otherRoute, found := providerregistry.Get(other.Provider)
			return found && otherRoute.Payment != "api_key"
		}) {
			continue
		}
		rank := 4
		switch family {
		case "opus", "astra":
			rank = 1
		case "sonnet", "sol":
			rank = 2
		case "haiku", "luna":
			rank = 3
		}
		candidates = append(candidates, candidate{model: model, order: routeOrder[model.Provider], rank: rank})
	}
	sort.SliceStable(candidates, func(i, j int) bool {
		if candidates[i].order != candidates[j].order {
			return candidates[i].order < candidates[j].order
		}
		if candidates[i].rank != candidates[j].rank {
			return candidates[i].rank < candidates[j].rank
		}
		return candidates[i].model.ID < candidates[j].model.ID
	})
	pairs := make([]string, 0, len(candidates))
	seen := map[string]bool{}
	for _, c := range candidates {
		pair := c.model.Provider + "/" + c.model.ID
		if !seen[pair] {
			seen[pair] = true
			pairs = append(pairs, pair)
		}
	}
	return pairs
}

func modelRefusedRecently(model piModel, now time.Time) bool {
	if model.Outcome != "refused" || model.ObservedAt == "" {
		return false
	}
	at, err := time.Parse(time.RFC3339Nano, model.ObservedAt)
	return err == nil && now.Sub(at) < 7*24*time.Hour
}

func modelFamilyOf(model piModel) string {
	parts := modelFamily.FindStringSubmatch(model.ID)
	if claudeModel(model) {
		if match := claudeFamily.FindStringSubmatch(model.ID); match != nil {
			parts = []string{match[0], strings.ReplaceAll(match[2], "-", "."), match[1]}
		}
	}
	if parts == nil {
		return ""
	}
	return parts[2]
}

func newerModelOffer(provider, id string, models []piModel, byPair map[string]piModel, listed, kept map[string]bool) *modelListUpdate {
	oldPair := provider + "/" + id
	if kept[oldPair] {
		return nil
	}
	old, ok := byPair[oldPair]
	if !ok || !old.Older {
		return nil
	}
	family := modelFamilyOf(old)
	if family == "" {
		return nil
	}
	for _, newer := range models {
		if newer.Provider != provider || newer.Older || newer.ID == old.ID || modelFamilyOf(newer) != family {
			continue
		}
		newPair := provider + "/" + newer.ID
		if listed[newPair] || kept[oldPair] {
			continue
		}
		name := newer.Name
		if strings.TrimSpace(name) == "" {
			name = newer.ID
		}
		return &modelListUpdate{Provider: provider, Model: newer.ID, Name: name, ThinkingLevels: slices.Clone(newer.ThinkingLevels)}
	}
	return nil
}

func scheduleModelUses(home string) map[string][]modelListScheduleUse {
	out := map[string][]modelListScheduleUse{}
	value, err := readSchedules(home)
	if err != nil {
		return out
	}
	for _, s := range value.Schedules {
		if s.Model != "" {
			out[s.Model] = append(out[s.Model], modelListScheduleUse{ID: s.ID, Name: s.Name})
		}
		if s.FallbackModel != "" && s.FallbackModel != s.Model {
			out[s.FallbackModel] = append(out[s.FallbackModel], modelListScheduleUse{ID: s.ID, Name: s.Name})
		}
	}
	return out
}

func workspaceModelUses(cfg transport.Config, prefs accountPreferences) map[string][]modelListWorkspaceUse {
	out := map[string][]modelListWorkspaceUse{}
	if len(prefs.WorkspaceModels) == 0 {
		return out
	}
	names := map[string]string{}
	discovery := scanWorkspaces(cfg.Home, cfg.UID, unix.Openat2, false, true)
	if discovery.State != "error" && discovery.State != "partial" {
		for _, entry := range discovery.Entries {
			name := entry.DisplayName
			if name == "" {
				name = entry.Name
			}
			if name != "" {
				names[workspaceID(cfg, entry)] = name
			}
		}
	}
	for id, choice := range prefs.WorkspaceModels {
		name := names[id]
		if name == "" {
			name = id
		}
		pair := choice.Provider + "/" + choice.Model
		out[pair] = append(out[pair], modelListWorkspaceUse{ID: id, Name: name})
	}
	for pair := range out {
		sort.Slice(out[pair], func(i, j int) bool { return out[pair][i].ID < out[pair][j].ID })
	}
	return out
}

func setKeptModelUpdate(home, pair string, keep bool) (accountPreferences, error) {
	preferencesLock.Lock()
	defer preferencesLock.Unlock()
	value, err := readPreferences(home)
	if err != nil {
		return value, err
	}
	index := slices.Index(value.ModelUpdatesKept, pair)
	if keep && index < 0 && len(value.ModelUpdatesKept) >= maxKeptModelUpdates {
		return value, errModelUpdatesFull
	}
	if keep && index >= 0 || !keep && index < 0 {
		return value, nil
	}
	next := slices.Clone(value.ModelUpdatesKept)
	if keep {
		next = append(next, pair)
	} else {
		next = append(next[:index], next[index+1:]...)
	}
	sort.Strings(next)
	value.ModelUpdatesKept = next
	if len(next) == 0 {
		value.ModelUpdatesKept = nil
	}
	if err := savePreferences(home, value); err != nil {
		return value, err
	}
	return value, nil
}
