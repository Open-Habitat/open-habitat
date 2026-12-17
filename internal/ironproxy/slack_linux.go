//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/slackgrant"
	"github.com/open-habitat/open-habitat/internal/slackread"
)

const slackWorkspaceLimit = 8

var ErrSlackWorkspaceLimit = errors.New("slack_workspace_limit")
var ErrSlackDifferentUser = errors.New("slack_different_user")
var ErrSlackDisconnectPending = errors.New("slack_cutoff_unconfirmed")

type SlackWorkspace struct {
	slackgrant.Identity
	DisconnectPending bool `json:"disconnect_pending"`
	HandoffPending    bool `json:"handoff_pending,omitempty"`
}

type slackKey struct {
	slackgrant.Identity
	Sentinel       string
	Key            string
	HandoffPending bool
}

// Fsync the directory after each rename: a reported cutoff must not depend
// on whether the filesystem persists the credential's replacement on reboot.
func (d Dir) writeSlackRecord(path string, data []byte) error {
	if err := d.writeFile(path, data); err != nil {
		return err
	}
	return d.syncDir(filepath.Dir(path))
}

func (d Dir) slackPerson(who string) string {
	return filepath.Join(string(d), "slack", strings.ReplaceAll(who, ":", "_"))
}

func (d Dir) readSlackKeys(dir string) ([]slackKey, error) {
	entries, err := d.readDir(dir)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	keys := make([]slackKey, 0, len(entries))
	for _, e := range entries {
		team, ok := strings.CutSuffix(e.Name(), ".json")
		if !ok || !integrationapps.ValidSlackWorkspaceID(team) {
			continue
		}
		b, err := d.readFile(filepath.Join(dir, e.Name()))
		var fields map[string]string
		if err != nil || json.Unmarshal(b, &fields) != nil {
			return nil, errors.New("slack state unreadable")
		}
		k := slackKey{Identity: slackgrant.Identity{TeamID: team, UserID: fields["user_id"]}, Sentinel: fields["sentinel"]}
		k.Key = fields[k.Sentinel]
		disconnecting := k.Sentinel == "" && len(fields) == 1
		k.HandoffPending = fields["handoff_pending"] == "true"
		shape := len(fields) == 3 || len(fields) == 4 && k.HandoffPending
		if !k.Identity.Valid() || !disconnecting && (!slackread.ValidSentinel(k.Sentinel) || !shape || !slackgrant.ValidUserToken(k.Key)) {
			return nil, errors.New("slack state unreadable")
		}
		keys = append(keys, k)
	}
	return keys, nil
}

func (d Dir) renderSlack(b *strings.Builder, q func(string) string) (int, error) {
	root := filepath.Join(string(d), "slack")
	people, err := d.readDir(root)
	if errors.Is(err, os.ErrNotExist) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	held, err := d.readSuspended()
	if err != nil {
		return 0, err
	}
	paused := map[string]bool{}
	for u := range held {
		paused[filepath.Base(d.slackPerson(u))] = true
	}
	count := 0
	for _, p := range people {
		if !p.IsDir() || paused[p.Name()] {
			continue
		}
		dir := filepath.Join(root, p.Name())
		keys, err := d.readSlackKeys(dir)
		if err != nil {
			return 0, err
		}
		for _, k := range keys {
			if k.Sentinel == "" {
				continue
			}
			count++
			source := filepath.Join(dir, k.TeamID+".json")
			fmt.Fprintf(b, "\n        - source: {type: file, path: %s, json_key: %s}\n          replace:\n            proxy_value: %s\n            match_headers: [Authorization]\n          rules:", q(source), q(k.Sentinel), q(k.Sentinel))
			for _, route := range slackread.Routes() {
				fmt.Fprintf(b, "\n            - host: slack.com\n              require_tls: true\n              methods: [%s]\n              paths: [%s]", q(route.Method), q(route.Path))
			}
		}
	}
	return count, nil
}

// SlackWorkspaces never returns a key or its use capability.
func (s *Store) SlackWorkspaces(who string) ([]SlackWorkspace, error) {
	if err := validUser(who); err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	keys, err := s.dir.readSlackKeys(s.dir.slackPerson(who))
	out := make([]SlackWorkspace, 0, len(keys))
	for _, k := range keys {
		out = append(out, SlackWorkspace{Identity: k.Identity, DisconnectPending: k.Sentinel == "", HandoffPending: k.HandoffPending})
	}
	return out, err
}

// SetSlack replaces one verified workspace grant. A new random capability
// keeps a previous or uncertain handoff from using the newly installed key.
// publish receives only this capability, after iron confirms its reload.
func (s *Store) SetSlack(ctx context.Context, who string, id slackgrant.Identity, key string, publish func(string) error) error {
	if !validSubject(who) || !id.Valid() || !slackgrant.ValidUserToken(key) {
		return errors.New("invalid slack grant")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	dir := s.dir.slackPerson(who)
	keys, err := s.dir.readSlackKeys(dir)
	if err != nil {
		return err
	}
	var previous *slackKey
	for _, k := range keys {
		if k.TeamID == id.TeamID {
			if k.Sentinel == "" {
				return ErrSlackDisconnectPending
			}
			if k.UserID != id.UserID {
				return ErrSlackDifferentUser
			}
			previous = &k
			break
		}
	}
	if previous == nil && len(keys) >= slackWorkspaceLimit {
		return ErrSlackWorkspaceLimit
	}
	sentinel, err := NewToken()
	if err != nil {
		return err
	}
	path := filepath.Join(dir, id.TeamID+".json")
	save := func(k slackKey) error {
		// A generation-specific source field keeps an old rendered rule from
		// ever reading a new grant, even when the file source is re-read.
		fields := map[string]string{"user_id": k.UserID, "sentinel": k.Sentinel, k.Sentinel: k.Key}
		if k.HandoffPending {
			fields["handoff_pending"] = "true"
		}
		b, _ := json.Marshal(fields)
		return s.dir.writeSlackRecord(path, b)
	}
	current := slackKey{Identity: id, Sentinel: sentinel, Key: key, HandoffPending: true}
	if err := save(current); err != nil {
		return err
	}
	if err := s.applyLocked(ctx); err != nil {
		var restore error
		if previous == nil {
			restore = s.dir.remove(path)
		} else {
			restore = save(*previous)
		}
		if restore == nil {
			restore = s.applyLocked(context.WithoutCancel(ctx))
		}
		return errors.Join(err, restore)
	}
	// An uncertain daemon reply may mean the capability was already installed.
	// Keep this generation, but never report the handoff as confirmed.
	if err := publish(sentinel); err != nil {
		return err
	}
	current.HandoffPending = false
	return save(current)
}

// RemoveSlack always reloads, even on retry after a failed reload: absence
// on disk does not mean a running iron has stopped using the key.
func (s *Store) RemoveSlack(ctx context.Context, who, team string, clear func() error) error {
	if !validSubject(who) || !integrationapps.ValidSlackWorkspaceID(team) {
		return errors.New("invalid slack grant")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	dir := s.dir.slackPerson(who)
	keys, err := s.dir.readSlackKeys(dir)
	if err != nil {
		return err
	}
	path := filepath.Join(dir, team+".json")
	for _, k := range keys {
		if k.TeamID != team || k.Sentinel == "" {
			continue
		}
		// Keep nonsecret metadata for retry, but withdraw the credential before
		// reloading. A restart can never republish this grant.
		b, _ := json.Marshal(map[string]string{"user_id": k.UserID})
		if err := s.dir.writeSlackRecord(path, b); err != nil {
			return err
		}
		break
	}
	if err := s.applyLocked(ctx); err != nil {
		return err
	}
	if err := clear(); err != nil {
		return err
	}
	if err := s.dir.remove(path); err == nil {
		return s.dir.syncDir(dir)
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
