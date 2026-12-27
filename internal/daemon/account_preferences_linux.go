//go:build linux

package daemon

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"maps"
	"net/http"
	"os"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/contracts"
	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const AccountPreferencesPath = "/api/v1/account/preferences"
const maxPreferencesWrite = 512

// accountPreferences is the person's small account-wide settings in one
// document, ~/.config/open-habitat/preferences.json: the desktop editor, the
// interface language, the order and workspace of the rail's Hiljaiset section,
// the workspaces its Sinun vuorosi and Käynnissä sections are narrowed to,
// the attention sound, and experimental
// features they turned on. Only enabled features are kept, so
// a feature that graduates or is removed leaves at most one stale key, which
// goes when the document is full. A value
// never chosen is absent: a language reads as "system", which leaves the
// choice to the server default and the browser, the order as "newest", and
// the workspace as every workspace.
type accountPreferences struct {
	Engine         string `json:"engine"`
	Language       string `json:"language,omitempty"`
	QuietSort      string `json:"quiet_sort,omitempty"`
	QuietWorkspace string `json:"quiet_workspace,omitempty"`
	// YoursWorkspace and RunningWorkspace narrow Sinun vuorosi and Käynnissä
	// each on its own, as QuietWorkspace narrows Hiljaiset.
	YoursWorkspace   string          `json:"yours_workspace,omitempty"`
	RunningWorkspace string          `json:"running_workspace,omitempty"`
	Experimental     map[string]bool `json:"experimental"`
	// Risky is what the person allowed in Settings › Vaaralliset toiminnot:
	// each allowed feature with the time it was allowed, absent while off.
	// Only the browser's preferences route writes it; the agent listener has
	// no operation that sets it (riskyFeatureIDs).
	Risky map[string]string `json:"risky,omitempty"`
	// GitHubWorkflow is the person's opt-in to the GitHub sign-in's
	// workflow scope: what they want, beside what gh's token holds, so a
	// later sign-in that drops the scope shows as a missing permission.
	GitHubWorkflow bool `json:"github_workflow,omitempty"`
	// RecentCount is the retired Viimeisimmät count. A file that has it still
	// reads, so the person's other choices survive; the next save drops it.
	RecentCount json.RawMessage `json:"recent_count,omitempty"`
	// Sound is the attention sound's personal choices; absent while none is
	// made. Mute and volume are each device's own and stay in its browser.
	Sound           *soundPreferences          `json:"sound,omitempty"`
	WorkspaceModels map[string]piStartupChoice `json:"workspace_models,omitempty"`
	// ModelUpdatesKept are old model pairs (provider/model) whose newer-model
	// offer the person chose to keep the old version of. Absent in an older
	// file reads as none kept.
	ModelUpdatesKept []string `json:"model_updates_kept,omitempty"`
	// SSHConfigMachines is what the person chose for the hosts of their own
	// ~/.ssh/config on Omat koneet, by alias only (ssh_config_linux.go).
	SSHConfigMachines *sshConfigMachines `json:"ssh_config_machines,omitempty"`
	// WorkspaceQuickChoices is the person's own ordered list of quick
	// workspaces and the newly-common offers already answered
	// (workspace_quick_choices_linux.go).
	WorkspaceQuickChoices *workspaceQuickChoices `json:"workspace_quick_choices,omitempty"`
}

// soundPreferences keeps only what differs from the defaults: the sound is
// off, Kalimba, short, quiet for the conversation in view and quiet at night.
// On is the person's explicit choice to hear it. Off is what files written
// while the sound was on by default say about turning it off; it now equals
// the default, so reading drops it and the next save leaves it out.
// Workspaces maps a workspace to its own sound; a workspace without an entry
// plays the default.
type soundPreferences struct {
	On         bool              `json:"on,omitempty"`
	Off        bool              `json:"off,omitempty"`
	Default    string            `json:"default,omitempty"`
	Length     string            `json:"length,omitempty"`
	InView     string            `json:"in_view,omitempty"`
	NightOff   bool              `json:"night_off,omitempty"`
	NightStart *int              `json:"night_start,omitempty"`
	NightEnd   *int              `json:"night_end,omitempty"`
	Workspaces map[string]string `json:"workspaces,omitempty"`
}

// soundIDs are the ten sounds the browser renders; the contract lists the same.
var soundIDs = []string{"kalimba", "marimba", "vibrafoni", "tunnus-puu", "pisara", "lasit", "tuulikello", "kuplat", "kulho", "jaapuikot"}

// maxWorkspaceSounds bounds the map, so the whole document stays well under
// maxPreferencesSize with every other field at its own bound.
const maxWorkspaceSounds = 32

// maxKeptModelUpdates bounds the kept-old answers inside maxPreferencesSize.
const maxKeptModelUpdates = 64

// maxPreferencesSize bounds the stored file and so the reply. The config
// hosts' choices take up to about 4 KiB beside everything else.
const maxPreferencesSize = 16384

func validSoundID(id string) bool { return slices.Contains(soundIDs, id) }

func (s *soundPreferences) valid() bool {
	if s == nil {
		return true
	}
	if s.Default != "" && !validSoundID(s.Default) || s.Length != "" && s.Length != "long" || s.InView != "" && s.InView != "play" || len(s.Workspaces) > maxWorkspaceSounds {
		return false
	}
	if s.NightStart != nil && !validNightHour("night_start", *s.NightStart) || s.NightEnd != nil && !validNightHour("night_end", *s.NightEnd) {
		return false
	}
	for id, sound := range s.Workspaces {
		if !validWorkspaceID(id) || !validSoundID(sound) {
			return false
		}
	}
	return true
}

// empty: every choice at its default, stored as no "sound" key at all.
func (s *soundPreferences) empty() bool {
	return s == nil || !s.On && !s.Off && s.Default == "" && s.Length == "" && s.InView == "" && !s.NightOff && s.NightStart == nil && s.NightEnd == nil && len(s.Workspaces) == 0
}

// preferencesWrite names one change. The gateway caps a write at 512 bytes,
// so a write never carries the whole document; the daemon merges it.
type preferencesWrite struct {
	QuietSort      *string
	QuietWorkspace *string
	// Workspace narrows one section: the key names it, "" is every workspace.
	Workspace      *sectionWorkspace
	Engine         *string
	Language       *string
	GitHubWorkflow *bool
	Experimental   map[string]bool
	// Risky names one risky feature: allowed (true) or off (false).
	Risky map[string]bool
	// Sound names one attention-sound choice; WorkspaceSound one workspace's
	// sound, "" for the default.
	WorkspaceModel *workspaceModelChange
	Sound          *soundChange
	WorkspaceSound *workspaceSound
	QuickChoices   *quickChoicesChange
}

// soundChange is one of the sound's choices: key is "enabled", "default",
// "length", "in_view", "night", "night_start" or "night_end", already validated.
type soundChange struct {
	key   string
	on    bool
	value string
	hour  int
}

type workspaceSound struct{ id, sound string }

type sectionWorkspace struct{ key, id string }

// sectionWorkspaceKeys are the rail sections other than Hiljaiset that keep a
// workspace narrowing of their own.
var sectionWorkspaceKeys = []string{"yours_workspace", "running_workspace"}

func (p *accountPreferences) sectionWorkspace(key string) *string {
	switch key {
	case "yours_workspace":
		return &p.YoursWorkspace
	case "running_workspace":
		return &p.RunningWorkspace
	}
	return nil
}

const maxExperimentalFeatures = 32

// riskyFeatureIDs are the members of Settings › Vaaralliset toiminnot: a
// capability that opens a standing route by which something other than the
// person's own considered act (a link someone sends them) can reach their
// agent. Each is off until the person allows it in the browser. The agent
// may read the state through its own files, but no `open-habitat agent`
// command or agent-listener route writes it, so an instruction that reached
// the agent is not offered a way to open the route for itself. A stored id
// no longer listed reads as off and is dropped by the next save. The
// contract's risky_feature_id lists the same ids.
var riskyFeatureIDs = []string{"conversation-links"}

// maxRiskyFeatures bounds stale ids in a stored file.
const maxRiskyFeatures = 8

func knownRiskyFeature(id string) bool { return slices.Contains(riskyFeatureIDs, id) }

// riskyAllowedAt is the stored time format: UTC to the second.
const riskyAllowedAt = time.RFC3339

// preferencesLock serializes the read-merge-replace of the person's file in
// their daemon, so two devices switching different features at once both
// land.
var preferencesLock sync.Mutex

func validEditorEngine(engine string) bool { return engine == "codemirror6" || engine == "vscode" }

func validLanguage(language string) bool {
	return slices.Contains(contracts.V1LanguageChoices, language)
}

func validQuietSort(sort string) bool {
	return sort == "newest" || sort == "workspace" || sort == "name"
}

// validWorkspaceID: the contract's workspaceId pattern. The daemon does not
// require the workspace to exist; the browser reads a stale one as every
// workspace.
func validWorkspaceID(id string) bool {
	if len(id) < 3+8 || len(id) > 3+64 || !strings.HasPrefix(id, "ws_") {
		return false
	}
	for _, c := range id[3:] {
		if (c < 'a' || c > 'z') && (c < 'A' || c > 'Z') && (c < '0' || c > '9') && c != '_' && c != '-' {
			return false
		}
	}
	return true
}

// validFeatureID: lower-case words joined by single hyphens, as the
// contract's pattern says.
func validFeatureID(id string) bool {
	if len(id) == 0 || len(id) > 48 || id[0] < 'a' || id[0] > 'z' || id[len(id)-1] == '-' || strings.Contains(id, "--") {
		return false
	}
	for _, c := range id {
		if (c < 'a' || c > 'z') && (c < '0' || c > '9') && c != '-' {
			return false
		}
	}
	return true
}

func (p accountPreferences) valid() bool {
	if p.QuietSort != "" && !validQuietSort(p.QuietSort) || p.QuietWorkspace != "" && !validWorkspaceID(p.QuietWorkspace) {
		return false
	}
	for _, key := range sectionWorkspaceKeys {
		if id := *p.sectionWorkspace(key); id != "" && !validWorkspaceID(id) {
			return false
		}
	}
	if !validEditorEngine(p.Engine) || p.Language != "" && !validLanguage(p.Language) || len(p.Experimental) > maxExperimentalFeatures {
		return false
	}
	for id, on := range p.Experimental {
		if !validFeatureID(id) || !on {
			return false
		}
	}
	if len(p.Risky) > maxRiskyFeatures {
		return false
	}
	for id, at := range p.Risky {
		if _, err := time.Parse(riskyAllowedAt, at); !validFeatureID(id) || err != nil {
			return false
		}
	}
	if len(p.WorkspaceModels) > 32 {
		return false
	}
	for id, choice := range p.WorkspaceModels {
		if !validWorkspaceID(id) || !validWorkspaceModel(choice) {
			return false
		}
	}
	if len(p.ModelUpdatesKept) > maxKeptModelUpdates {
		return false
	}
	kept := map[string]bool{}
	for _, pair := range p.ModelUpdatesKept {
		provider, model, _ := strings.Cut(pair, "/")
		if !scheduleModel.MatchString(pair) || !piConversationProvider(provider) || model == "" || kept[pair] {
			return false
		}
		kept[pair] = true
	}
	return p.Sound.valid() && p.SSHConfigMachines.valid() && p.WorkspaceQuickChoices.valid()
}

// decodePreferencesWrite accepts exactly what the contract's write allows:
// one object with exactly one key: "engine", "language", "quiet_sort",
// "quiet_workspace", "yours_workspace" or "running_workspace" (a workspace
// or null), "github_workflow" (a boolean), "sound" naming one sound choice,
// "workspace_sound" naming one workspace with a sound or null,
// "experimental" naming one feature with a boolean, or "risky" naming one
// known risky feature with a boolean. encoding/json alone would match keys without
// regard to case and read null as false, so each part is decoded on its own.
func decodePreferencesWrite(body io.Reader) (preferencesWrite, bool) {
	var change preferencesWrite
	var outer map[string]json.RawMessage
	dec := json.NewDecoder(body)
	if dec.Decode(&outer) != nil || dec.Decode(new(any)) != io.EOF || len(outer) != 1 {
		return change, false
	}
	if raw, ok := outer["quiet_sort"]; ok {
		var sort string
		if json.Unmarshal(raw, &sort) != nil || !validQuietSort(sort) {
			return change, false
		}
		change.QuietSort = &sort
		return change, true
	}
	if raw, ok := outer["quiet_workspace"]; ok {
		// null chooses every workspace, stored as absent.
		var id *string
		if json.Unmarshal(raw, &id) != nil || id != nil && !validWorkspaceID(*id) {
			return change, false
		}
		if id == nil {
			id = new(string)
		}
		change.QuietWorkspace = id
		return change, true
	}
	for _, key := range sectionWorkspaceKeys {
		raw, ok := outer[key]
		if !ok {
			continue
		}
		var id *string
		if json.Unmarshal(raw, &id) != nil || id != nil && !validWorkspaceID(*id) {
			return change, false
		}
		change.Workspace = &sectionWorkspace{key: key}
		if id != nil {
			change.Workspace.id = *id
		}
		return change, true
	}
	if raw, ok := outer["engine"]; ok {
		var engine string
		if json.Unmarshal(raw, &engine) != nil || !validEditorEngine(engine) {
			return change, false
		}
		change.Engine = &engine
		return change, true
	}
	if raw, ok := outer["language"]; ok {
		var language string
		if json.Unmarshal(raw, &language) != nil || !validLanguage(language) {
			return change, false
		}
		change.Language = &language
		return change, true
	}
	if raw, ok := outer["github_workflow"]; ok {
		var on *bool
		if json.Unmarshal(raw, &on) != nil || on == nil {
			return change, false
		}
		change.GitHubWorkflow = on
		return change, true
	}
	if raw, ok := outer["sound"]; ok {
		sound, ok := decodeSoundChange(raw)
		change.Sound = sound
		return change, ok
	}
	if raw, ok := outer["workspace_model"]; ok {
		change.WorkspaceModel = decodeWorkspaceModelChange(raw)
		return change, change.WorkspaceModel != nil
	}
	if raw, ok := outer["workspace_sound"]; ok {
		// One workspace and its sound, or null for the default.
		var one map[string]*string
		if json.Unmarshal(raw, &one) != nil || len(one) != 1 {
			return change, false
		}
		for id, sound := range one {
			if !validWorkspaceID(id) || sound != nil && !validSoundID(*sound) {
				return change, false
			}
			change.WorkspaceSound = &workspaceSound{id: id}
			if sound != nil {
				change.WorkspaceSound.sound = *sound
			}
		}
		return change, true
	}
	if raw, ok := outer["risky"]; ok {
		var one map[string]*bool
		if json.Unmarshal(raw, &one) != nil || len(one) != 1 {
			return change, false
		}
		for id, on := range one {
			if on == nil || !knownRiskyFeature(id) {
				return change, false
			}
			change.Risky = map[string]bool{id: *on}
		}
		return change, true
	}
	var switches map[string]*bool
	if json.Unmarshal(outer["experimental"], &switches) != nil || len(switches) != 1 {
		return change, false
	}
	for id, on := range switches {
		if on == nil || !validFeatureID(id) {
			return change, false
		}
		change.Experimental = map[string]bool{id: *on}
	}
	return change, true
}

func validNightHour(key string, hour int) bool {
	if key == "night_start" {
		return hour >= 18 && hour <= 23 || hour >= 0 && hour <= 2
	}
	return hour >= 4 && hour <= 11
}

// decodeSoundChange reads {"<key>": value} with exactly one key: "enabled"
// and "night" take a boolean, "default" a sound, "length" short or long,
// "in_view" quiet or play, and "night_start"/"night_end" an hour in range.
func decodeSoundChange(raw json.RawMessage) (*soundChange, bool) {
	var one map[string]json.RawMessage
	if json.Unmarshal(raw, &one) != nil || len(one) != 1 {
		return nil, false
	}
	for key, value := range one {
		change := &soundChange{key: key}
		switch key {
		case "enabled", "night":
			var on *bool
			if json.Unmarshal(value, &on) != nil || on == nil {
				return nil, false
			}
			change.on = *on
		case "night_start", "night_end":
			var hour *int
			if json.Unmarshal(value, &hour) != nil || hour == nil || !validNightHour(key, *hour) {
				return nil, false
			}
			change.hour = *hour
		case "default", "length", "in_view":
			var text string
			if json.Unmarshal(value, &text) != nil {
				return nil, false
			}
			if key == "default" && !validSoundID(text) || key == "length" && text != "short" && text != "long" || key == "in_view" && text != "quiet" && text != "play" {
				return nil, false
			}
			change.value = text
		default:
			return nil, false
		}
		return change, true
	}
	return nil, false
}

func preferencesDir(home string, create bool) (*os.File, error) {
	return personalDir(home, create, ".config", "open-habitat")
}

// personalDir opens home/<parts...>. Use the mapped home, not the gateway's
// environment or a browser-supplied path. Open each directory without
// following symlinks and hold it across rename.
func personalDir(home string, create bool, parts ...string) (*os.File, error) {
	fd, err := unix.Open(home, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, err
	}
	for _, part := range parts {
		if create {
			if err = unix.Mkdirat(fd, part, 0700); err != nil && !errors.Is(err, unix.EEXIST) {
				unix.Close(fd)
				return nil, err
			}
		}
		next, e := unix.Openat(fd, part, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
		unix.Close(fd)
		if e != nil {
			return nil, e
		}
		fd = next
		var st unix.Stat_t
		if e = unix.Fstat(fd, &st); e != nil || st.Uid != uint32(os.Geteuid()) || st.Mode&0022 != 0 {
			unix.Close(fd)
			return nil, errors.New("unsafe configuration directory")
		}
	}
	return os.NewFile(uintptr(fd), "configuration"), nil
}

func readPreferences(home string) (accountPreferences, error) {
	result := accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{}}
	dir, err := preferencesDir(home, false)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	defer dir.Close()
	fd, err := unix.Openat(int(dir.Fd()), "preferences.json", unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	f := os.NewFile(uintptr(fd), "preferences")
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return result, err
	}
	if !st.Mode().IsRegular() || st.Size() > maxPreferencesSize || st.Mode().Perm()&0022 != 0 || st.Sys().(*syscall.Stat_t).Uid != uint32(os.Geteuid()) {
		return result, errors.New("unsafe configuration file")
	}
	result = accountPreferences{}
	dec := json.NewDecoder(io.LimitReader(f, maxPreferencesSize+1))
	dec.DisallowUnknownFields()
	if err = dec.Decode(&result); err != nil {
		return result, err
	}
	if result.Experimental == nil {
		result.Experimental = map[string]bool{}
	}
	if result.Language == "system" {
		result.Language = ""
	}
	result.RecentCount = nil
	if result.Sound != nil {
		result.Sound.Off = false
	}
	if result.Sound.empty() {
		result.Sound = nil
	}
	if result.SSHConfigMachines.empty() {
		result.SSHConfigMachines = nil
	}
	if result.WorkspaceQuickChoices != nil {
		result.WorkspaceQuickChoices.normalize()
		if result.WorkspaceQuickChoices.empty() {
			result.WorkspaceQuickChoices = nil
		}
	}
	if !result.valid() || dec.Decode(new(any)) != io.EOF {
		return result, errors.New("invalid preferences")
	}
	for id := range result.Risky {
		if !knownRiskyFeature(id) {
			delete(result.Risky, id)
		}
	}
	if len(result.Risky) == 0 {
		result.Risky = nil
	}
	return result, nil
}

func savePreferences(home string, value accountPreferences) error {
	if !value.valid() {
		return errors.New("invalid preferences")
	}
	if value.Experimental == nil {
		value.Experimental = map[string]bool{}
	}
	if value.Sound.empty() {
		value.Sound = nil
	}
	if value.SSHConfigMachines.empty() {
		value.SSHConfigMachines = nil
	}
	if value.WorkspaceQuickChoices != nil {
		value.WorkspaceQuickChoices.normalize()
		if value.WorkspaceQuickChoices.empty() {
			value.WorkspaceQuickChoices = nil
		}
	}
	dir, err := preferencesDir(home, true)
	if err != nil {
		return err
	}
	defer dir.Close()
	var random [16]byte
	if _, err = rand.Read(random[:]); err != nil {
		return err
	}
	name := ".preferences-" + hex.EncodeToString(random[:])
	fd, err := unix.Openat(int(dir.Fd()), name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	defer unix.Unlinkat(int(dir.Fd()), name, 0)
	f := os.NewFile(uintptr(fd), "preferences")
	defer f.Close()
	data, err := json.Marshal(value)
	if err != nil || len(data) > maxPreferencesSize {
		_ = f.Close()
		return errors.New("invalid preferences size")
	}
	if _, err = f.Write(data); err != nil {
		return err
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	if err = unix.Renameat(int(dir.Fd()), name, int(dir.Fd()), "preferences.json"); err != nil {
		return err
	}
	return dir.Sync()
}

// applyPreferences merges one named change into the stored document and
// returns what is now stored. Turning a feature off removes its key.
func applyPreferences(home string, change preferencesWrite) (accountPreferences, error) {
	preferencesLock.Lock()
	defer preferencesLock.Unlock()
	value, err := readPreferences(home)
	if err != nil {
		return value, err
	}
	if change.QuietSort != nil {
		value.QuietSort = *change.QuietSort
	}
	if change.QuietWorkspace != nil {
		value.QuietWorkspace = *change.QuietWorkspace
	}
	if change.Workspace != nil {
		*value.sectionWorkspace(change.Workspace.key) = change.Workspace.id
	}
	if change.Engine != nil {
		value.Engine = *change.Engine
	}
	if change.Language != nil {
		value.Language = *change.Language
		if value.Language == "system" {
			value.Language = ""
		}
	}
	if change.GitHubWorkflow != nil {
		value.GitHubWorkflow = *change.GitHubWorkflow
	}
	if on, changing := change.Experimental[worktreeRuleFeature]; changing && value.Experimental[worktreeRuleFeature] != on {
		worktreeRuleMu.Lock()
		defer worktreeRuleMu.Unlock()
		// Either transition cancels old consent. A broken policy must not
		// prevent the switch from being turned off (read failure already
		// stops scans), nor be silently replaced when it is turned back on.
		p, policyErr := readRulePolicy(home)
		if policyErr == nil {
			// Even a disabled policy can have an enable scan in flight.
			p.stop()
			policyErr = saveRulePolicy(home, p)
		}
		if on && policyErr != nil {
			return value, policyErr
		}
	}
	for id, on := range change.Experimental {
		if id == HandoffFeature && !on && value.Experimental[id] {
			if err := invalidateHandoffOffers(home); err != nil {
				return value, err
			}
		}
		if on {
			value.Experimental[id] = true
		} else {
			delete(value.Experimental, id)
		}
	}
	// A graduated or removed feature has no switch the person could turn off,
	// so its key must not take the place of one they are turning on.
	if len(value.Experimental) > maxExperimentalFeatures {
		for id := range value.Experimental {
			if _, changing := change.Experimental[id]; !changing && !experimental.Known(id) {
				delete(value.Experimental, id)
			}
		}
	}
	for id, on := range change.Risky {
		// Allowing again keeps the first time: the row says since when it
		// has been open.
		if on && value.Risky[id] == "" {
			value.Risky = maps.Clone(value.Risky)
			if value.Risky == nil {
				value.Risky = map[string]string{}
			}
			value.Risky[id] = time.Now().UTC().Format(riskyAllowedAt)
		} else if !on {
			delete(value.Risky, id)
		}
	}
	if len(value.Risky) == 0 {
		value.Risky = nil
	}
	if c := change.WorkspaceModel; c != nil {
		if c.choice == nil {
			delete(value.WorkspaceModels, c.id)
		} else {
			if value.WorkspaceModels == nil {
				value.WorkspaceModels = make(map[string]piStartupChoice)
			}
			value.WorkspaceModels[c.id] = *c.choice
		}
	}
	if change.QuickChoices != nil {
		if err := applyQuickChoicesChange(&value, change.QuickChoices); err != nil {
			return value, err
		}
	}
	if change.Sound != nil || change.WorkspaceSound != nil {
		sound := soundPreferences{}
		if value.Sound != nil {
			sound = *value.Sound
		}
		sound.Workspaces = maps.Clone(sound.Workspaces)
		if c := change.Sound; c != nil {
			switch c.key {
			case "enabled":
				sound.On, sound.Off = c.on, false
			case "night":
				sound.NightOff = !c.on
			case "night_start":
				sound.NightStart = &c.hour
				if c.hour == 22 {
					sound.NightStart = nil
				}
			case "night_end":
				sound.NightEnd = &c.hour
				if c.hour == 7 {
					sound.NightEnd = nil
				}
			case "default":
				sound.Default = c.value
				if c.value == "kalimba" {
					sound.Default = ""
				}
			case "length":
				sound.Length = c.value
				if c.value == "short" {
					sound.Length = ""
				}
			case "in_view":
				sound.InView = c.value
				if c.value == "quiet" {
					sound.InView = ""
				}
			}
		}
		if c := change.WorkspaceSound; c != nil {
			if c.sound == "" {
				delete(sound.Workspaces, c.id)
			} else {
				if sound.Workspaces == nil {
					sound.Workspaces = map[string]string{}
				}
				sound.Workspaces[c.id] = c.sound
			}
		}
		value.Sound = &sound
	}
	err = savePreferences(home, value)
	return value, err
}

// rememberGitHubWorkflow records the opt-in when the person's explicit
// GitHub reconnect installed a token that has the workflow scope. It never
// clears it: a reconnect without the scope may come from a page that could
// not read the opt-in, and the remembered wish is what makes the card say
// the permission is missing. Removing it is the person's own write, made
// before the reconnect that drops the scope.
func rememberGitHubWorkflow(home string, scopes []string) error {
	if !slices.Contains(scopes, "workflow") {
		return nil
	}
	on := true
	_, err := applyPreferences(home, preferencesWrite{GitHubWorkflow: &on})
	return err
}

// soundReply is every sound choice spelled out, defaults included.
func soundReply(s *soundPreferences) map[string]any {
	if s == nil {
		s = &soundPreferences{}
	}
	sound, length, inView := s.Default, s.Length, s.InView
	if sound == "" {
		sound = "kalimba"
	}
	if length == "" {
		length = "short"
	}
	if inView == "" {
		inView = "quiet"
	}
	workspaces := s.Workspaces
	if workspaces == nil {
		workspaces = map[string]string{}
	}
	// Old files retain NightOff; absent clock choices adopt 22–7 without a rewrite.
	start, end := 22, 7
	if s.NightStart != nil {
		start = *s.NightStart
	}
	if s.NightEnd != nil {
		end = *s.NightEnd
	}
	return map[string]any{"enabled": s.On, "default": sound, "length": length, "in_view": inView, "night": !s.NightOff, "night_start": start, "night_end": end, "workspaces": workspaces}
}

func AccountPreferencesHandler(cfg transport.Config, trusted func(*http.Request) bool) http.Handler {
	return accountPreferencesHandler(cfg, trusted, nil)
}

func accountPreferencesHandler(cfg transport.Config, trusted func(*http.Request) bool, onWrite func()) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		put := r.Method == http.MethodPut
		if r.URL.Path != AccountPreferencesPath || r.URL.EscapedPath() != AccountPreferencesPath || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 || (!put && r.Method != http.MethodGet) || (!put && r.ContentLength > 0) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		var value accountPreferences
		var err error
		if put {
			if r.ContentLength < 2 || r.ContentLength > maxPreferencesWrite || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
				snapshotError(w, 400, "invalid_request")
				return
			}
			change, ok := decodePreferencesWrite(io.LimitReader(r.Body, maxPreferencesWrite+1))
			if !ok {
				snapshotError(w, 400, "invalid_request")
				return
			}
			if refuseExperiment(w, cfg.Home, change.Experimental) {
				return
			}
			value, err = applyPreferences(cfg.Home, change)
		} else {
			value, err = readPreferences(cfg.Home)
		}
		if err != nil {
			snapshotError(w, 503, "preferences_unavailable")
			return
		}
		if put && onWrite != nil {
			onWrite()
		}
		language := value.Language
		if language == "" {
			language = "system"
		}
		sort := value.QuietSort
		if sort == "" {
			sort = "newest"
		}
		var workspace any
		if value.QuietWorkspace != "" {
			workspace = value.QuietWorkspace
		}
		experiments, paused := maskExperiments(value.Experimental, homeRules(cfg.Home).experiments())
		reply := map[string]any{"schema_version": 1, "web_identity_id": opaque("wid_", cfg.QualifiedSubject()), "engine": value.Engine, "language": language, "quiet_sort": sort, "quiet_workspace": workspace, "github_workflow": value.GitHubWorkflow, "experimental": experiments}
		if len(paused) > 0 {
			reply["experimental_paused"] = paused
		}
		for _, key := range sectionWorkspaceKeys {
			reply[key] = nil
			if id := *value.sectionWorkspace(key); id != "" {
				reply[key] = id
			}
		}
		reply["sound"] = soundReply(value.Sound)
		if len(value.WorkspaceModels) != 0 {
			reply["workspace_models"] = value.WorkspaceModels
		}
		risky := map[string]any{}
		for id, at := range value.Risky {
			risky[id] = map[string]string{"allowed_at": at}
		}
		reply["risky"] = risky
		historyJSON(w, reply)
	})
}
