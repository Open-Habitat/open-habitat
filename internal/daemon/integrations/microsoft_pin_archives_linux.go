package integrations

import (
	"errors"
	"sort"
	"strings"

	"golang.org/x/sys/unix"
)

type microsoftPinArchiveView struct {
	Directory   string `json:"directory"`
	Folder      string `json:"folder,omitempty"`
	StoppedCopy string `json:"stopped_copy,omitempty"`
}

type microsoftPinArchivesView struct {
	Items []microsoftPinArchiveView `json:"items"`
	More  bool                      `json:"more"`
}

func (c *Catalog) listMicrosoftPinArchives(key string) (microsoftPinArchivesView, error) {
	view := microsoftPinArchivesView{Items: []microsoftPinArchiveView{}}
	if !c.pinPolicy.configured() || !validMicrosoftName(key) {
		return view, errMicrosoftPinBinding
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return view, err
	}
	defer unix.Close(home)
	items, more, err := microsoftPinArchives(home, key)
	view.Items, view.More = append(view.Items, items...), more
	return view, err
}

// Read the actual retired transactions rather than remembering the HTTP
// reply: the rename can be durable even when the browser never sees it.
func microsoftPinArchives(home int, key string) ([]microsoftPinArchiveView, bool, error) {
	base, err := microsoftPinDir(home, microsoftPinStateBase, 0o077)
	if errors.Is(err, unix.ENOENT) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	defer unix.Close(base)
	const scanLimit, viewLimit = 4096, 12
	entries, err := microsoftPinDirEntries(base, scanLimit+1)
	if err != nil {
		return nil, false, err
	}
	prefix := "archive-" + microsoftPinDestination(key) + "-"
	type candidate struct {
		name string
		when unix.Timespec // rename updates ctime, not directory mtime
	}
	var matching []candidate
	for _, e := range entries[:min(len(entries), scanLimit)] {
		if token, ok := strings.CutPrefix(e.Name(), prefix); ok && microsoftPinToken.MatchString(token) && e.IsDir() {
			var st unix.Stat_t
			if unix.Fstatat(base, e.Name(), &st, unix.AT_SYMLINK_NOFOLLOW) == nil {
				matching = append(matching, candidate{e.Name(), st.Ctim})
			}
		}
	}
	sort.Slice(matching, func(i, j int) bool {
		a, b := matching[i], matching[j]
		if a.when != b.when {
			return a.when.Sec > b.when.Sec || (a.when.Sec == b.when.Sec && a.when.Nsec > b.when.Nsec)
		}
		return a.name < b.name
	})
	var views []microsoftPinArchiveView
	more := len(entries) > scanLimit || len(matching) > viewLimit
	for _, entry := range matching[:min(len(matching), viewLimit)] {
		name := entry.name
		dir, err := microsoftPinDir(base, name, 0o077)
		if err != nil {
			more = true
			continue
		}
		// The anchored archive directory remains useful even when its
		// confirmation or stop record is no longer readable.
		v := microsoftPinReadArchive(dir, key)
		unix.Close(dir)
		v.Directory = "~/" + microsoftPinStateBase + "/" + name
		views = append(views, v)
	}
	return views, more, nil
}

func microsoftPinReadArchive(dir int, key string) microsoftPinArchiveView {
	var view microsoftPinArchiveView
	p, err := microsoftPinReadConfirmationAt(dir, microsoftPinRetired)
	if errors.Is(err, unix.ENOENT) {
		p, err = microsoftPinReadConfirmationAt(dir, microsoftPinDetached)
		if err != nil {
			return view
		}
		mode, err := microsoftPinReadStopAt(dir, microsoftPinStopped)
		if err == nil && mode == microsoftPinStopRemove {
			j, err := microsoftPinReadJournal(dir)
			target := p.destination(key)
			if err == nil && microsoftPinValidDestination(key, target) {
				view.StoppedCopy = "~/cloud/" + microsoftPinStoppedCopy(target, j.Nonce)
			}
		}
	} else if err != nil {
		return view
	}
	if microsoftPinComponent(p.Label) {
		view.Folder = p.Label
	}
	return view
}
