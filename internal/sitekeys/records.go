package sitekeys

import (
	"encoding/json"
	"os"
	"path/filepath"
)

// openPrivateRecord keeps file validation separate from each record's schema.
// A missing file is allowed by the caller; any other unreadable record is not.
func openPrivateRecord(path string, maxSize int64) (*os.File, error) {
	f, err := os.Open(path)
	if os.IsNotExist(err) {
		return nil, err
	}
	if err != nil {
		return nil, ErrState
	}
	info, err := f.Stat()
	if err != nil || !privateFile(info) || info.Size() > maxSize {
		f.Close()
		return nil, ErrState
	}
	return f, nil
}

// replacePrivateRecord writes the record atomically without exposing its
// contents in directory entries or permissive intermediate files. Rename
// is the commit point; directory sync is best effort after that point.
func (a *Manager) replacePrivateRecord(path, tempPattern, event string, record any) error {
	b, err := json.Marshal(record)
	if err != nil {
		return err
	}
	dir := filepath.Dir(path)
	f, err := os.CreateTemp(dir, tempPattern)
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if err = f.Chmod(0600); err == nil {
		_, err = f.Write(b)
	}
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	if err := os.Rename(f.Name(), path); err != nil {
		return err
	}
	if syncDir(dir) != nil {
		a.log.Warn(event, "outcome", "degraded", "reason", "directory_sync_failed")
	}
	return nil
}

func syncDir(dir string) error {
	d, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer d.Close()
	return d.Sync()
}
