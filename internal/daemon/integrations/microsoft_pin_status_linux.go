package integrations

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"sort"
	"time"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinStatusFile  = "last-pass.json"
	microsoftPinDetailLimit = 32
	microsoftPinStatusLimit = 512 * 1024
)

// Counts describe the inputs observed at the start of the last successful
// reconciliation. A pass that did work does not prove that the work is finished.
type microsoftPinPassSummary struct {
	complete      bool                       // A pass can fail before it has a usable observation.
	Pending       int                        `json:"pending"`
	Separate      int                        `json:"separate"`
	PendingFiles  []microsoftPinPendingFile  `json:"pending_files,omitempty"`
	SeparateFiles []microsoftPinSeparateFile `json:"separate_files,omitempty"`
}

type microsoftPinPendingFile struct {
	Path   string `json:"path"`
	Reason string `json:"reason"`
}

type microsoftPinSeparateFile struct {
	Path string `json:"path"`
	Name string `json:"name"`
}

func microsoftPinSummarize(observed microsoftPinObservation, local microsoftPinLocalTree, common map[string]microsoftPinCommonFile, retained []microsoftPinRetained) microsoftPinPassSummary {
	pending := make(map[string]string)
	for _, p := range local.Blocked {
		pending[p] = "blocked"
	}
	matched := make(map[string]bool, len(observed.Entries))
	for _, entry := range observed.Entries {
		p := entry.Path
		file, isFile := local.Files[p]
		name := local.Names[microsoftPinPathKey(p)]
		if name == p {
			matched[p] = true
		}
		if pending[p] != "" {
			continue
		}
		baseline := common[entry.ID]
		switch {
		case name != "" && name != p, name == p && (entry.Version != "") != isFile:
			pending[p] = "blocked"
		case name == "":
			pending[p] = "missing_local"
		case entry.Version == "":
			continue
		case baseline.receiptOnly:
			pending[p] = "unverified_upload"
		case baseline.entry != entry:
			pending[p] = "cloud_changed"
		case file.Digest != baseline.digest:
			pending[p] = "local_edit"
		}
	}
	commonPaths := microsoftPinCommonPathKeys(common)
	for key, p := range local.Names {
		if matched[p] || pending[p] != "" {
			continue
		}
		_, isFile := local.Files[p]
		if isFile && microsoftPinEditorTemp(path.Base(p)) && !commonPaths[key] {
			continue // a local artifact is not unsynced work
		}
		if !isFile || path.Dir(p) != "." {
			pending[p] = "local_only_tree"
		} else {
			pending[p] = "local_only"
		}
	}
	return microsoftPinSummarizePending(pending, retained)
}

func microsoftPinCommonPathKeys(common map[string]microsoftPinCommonFile) map[string]bool {
	keys := make(map[string]bool, len(common))
	for _, c := range common {
		keys[microsoftPinPathKey(c.entry.Path)] = true
	}
	return keys
}

func microsoftPinSummarizePending(pending map[string]string, retained []microsoftPinRetained) microsoftPinPassSummary {
	summary := microsoftPinPassSummary{complete: true, Pending: len(pending)}
	paths := make([]string, 0, len(pending))
	for p := range pending {
		if len(p) <= 1024 && utf8.ValidString(p) {
			paths = append(paths, p)
		}
	}
	sort.Strings(paths)
	for _, p := range paths[:min(len(paths), microsoftPinDetailLimit)] {
		summary.PendingFiles = append(summary.PendingFiles, microsoftPinPendingFile{p, pending[p]})
	}
	for _, copy := range retained {
		if copy.Changed {
			summary.Separate++
			summary.SeparateFiles = append(summary.SeparateFiles, microsoftPinSeparateFile{copy.Path, copy.Name})
		}
	}
	sort.Slice(summary.SeparateFiles, func(i, j int) bool { return summary.SeparateFiles[i].Name < summary.SeparateFiles[j].Name })
	summary.SeparateFiles = summary.SeparateFiles[:min(len(summary.SeparateFiles), microsoftPinDetailLimit)]
	return summary
}

type microsoftPinStatusRecord struct {
	Transaction string    `json:"transaction"`
	LastPass    time.Time `json:"last_pass,omitzero"`
	ObservedAt  time.Time `json:"observed_at"`
	microsoftPinPassSummary
}

// Replace the previous report only once the new report is complete. An
// incomplete scan or a full disk cannot erase the last usable observation.
func microsoftPinWriteStatus(state int, record microsoftPinStatusRecord) error {
	data, err := json.Marshal(record)
	if err != nil || len(data) > microsoftPinStatusLimit {
		return errMicrosoftPinScanLimit
	}
	const pending = "reporting.json"
	if err := unix.Unlinkat(state, pending, 0); err != nil && !errors.Is(err, unix.ENOENT) {
		return err
	}
	if err := microsoftPinLinkComplete(state, pending, func(f *os.File) error {
		_, err := f.Write(data)
		return err
	}); err != nil {
		return err
	}
	if err := unix.Renameat(state, pending, state, microsoftPinStatusFile); err != nil {
		return err
	}
	return unix.Fsync(state)
}

func microsoftPinReadStatus(state int, transaction string) (microsoftPinStatusRecord, error) {
	var r microsoftPinStatusRecord
	f, err := microsoftPinReadAt(state, microsoftPinStatusFile)
	if err != nil {
		return r, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, microsoftPinStatusLimit+1))
	if err != nil {
		return r, err
	}
	if len(data) > microsoftPinStatusLimit || decodeStrict(data, &r) != nil || r.Transaction != transaction || r.ObservedAt.IsZero() ||
		r.Pending < len(r.PendingFiles) || r.Separate < len(r.SeparateFiles) || len(r.PendingFiles) > microsoftPinDetailLimit || len(r.SeparateFiles) > microsoftPinDetailLimit {
		return microsoftPinStatusRecord{}, errMicrosoftPinLocal
	}
	for _, file := range r.PendingFiles {
		switch file.Reason {
		case "blocked", "missing_local", "unverified_upload", "cloud_changed", "local_edit", "local_only_tree", "local_only":
		default:
			return microsoftPinStatusRecord{}, errMicrosoftPinLocal
		}
		if len(file.Path) == 0 || len(file.Path) > 1024 {
			return microsoftPinStatusRecord{}, errMicrosoftPinLocal
		}
	}
	for _, file := range r.SeparateFiles {
		if len(file.Path) == 0 || len(file.Path) > 1024 || !microsoftPinComponent(file.Name) {
			return microsoftPinStatusRecord{}, errMicrosoftPinLocal
		}
	}
	return r, nil
}
