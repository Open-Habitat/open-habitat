//go:build linux

package daemon

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"time"

	"golang.org/x/sys/unix"
)

const acpFeature = "antigravity-conversations"
const acpCatalogLimit = 256
const acpCatalogFile = "antigravity-sessions.json"

type acpListing struct {
	ID        string `json:"id"`
	Workspace string `json:"workspace_id"`
	Created   string `json:"created_at"`
}

type acpBinding struct {
	acpListing
	Native      string `json:"native_id"`
	Device      uint64 `json:"device"`
	Inode       uint64 `json:"inode"`
	createdHere bool
}

// This is an address book, not a second history source. Native IDs and the
// workspace identity never go to the browser. History is session/load only.
func readACPBindings(home string) ([]acpBinding, error) {
	dir, err := preferencesDir(home, false)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	fd, err := unix.Openat(int(dir.Fd()), acpCatalogFile, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), acpCatalogFile)
	defer f.Close()
	st, err := stat(fd)
	if err != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0077 != 0 || st.Uid != uint32(os.Geteuid()) || st.Size > 262144 {
		return nil, errors.New("unsafe ACP binding file")
	}
	dec := json.NewDecoder(io.LimitReader(f, 262145))
	dec.DisallowUnknownFields()
	var bindings []acpBinding
	if dec.Decode(&bindings) != nil || dec.Decode(new(any)) != io.EOF || len(bindings) > acpCatalogLimit {
		return nil, errors.New("invalid ACP bindings")
	}
	seen := map[string]bool{}
	for _, b := range bindings {
		_, err := time.Parse(time.RFC3339, b.Created)
		if !sessionIDPattern.MatchString(b.ID) || seen[b.ID] || !idPattern.MatchString(b.Workspace) || !acpOpaque(b.Native) || b.Inode == 0 || err != nil {
			return nil, errors.New("invalid ACP binding")
		}
		seen[b.ID] = true
	}
	return bindings, nil
}

func (c *ConversationController) addACPBinding(b acpBinding) error {
	c.acpCatalogMu.Lock()
	defer c.acpCatalogMu.Unlock()
	records, err := readACPBindings(c.home)
	if err != nil {
		return err
	}
	if len(records) >= acpCatalogLimit {
		return errors.New("ACP catalog full")
	}
	for _, existing := range records {
		if existing.ID == b.ID || existing.Native == b.Native {
			return errors.New("duplicate ACP binding")
		}
	}
	data, err := json.Marshal(append(records, b))
	if err != nil {
		return err
	}
	dir, err := preferencesDir(c.home, true)
	if err != nil {
		return err
	}
	defer dir.Close()
	id, ok := uuid()
	if !ok {
		return errors.New("cannot name ACP binding write")
	}
	name := ".antigravity-" + id
	fd, err := unix.Openat(int(dir.Fd()), name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	defer unix.Unlinkat(int(dir.Fd()), name, 0)
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	if _, err = f.Write(data); err != nil {
		return err
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	if err = unix.Renameat(int(dir.Fd()), name, int(dir.Fd()), acpCatalogFile); err != nil {
		return err
	}
	return dir.Sync()
}
