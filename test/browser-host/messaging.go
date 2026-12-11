package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// Only the synthetic host can compose a fixture caller. The real gateway
// uses the companion socket, including its independent peer UID check.
type fixtureMessagingCaller = func(context.Context, string, int, secrets.MessagingCall) (secrets.MessagingControlReply, error)

func fixtureMessaging(ctx context.Context, tmp, self string) (fixtureMessagingCaller, error) {
	root := filepath.Join(tmp, "fixture-messaging")
	if err := os.Mkdir(root, 0700); err != nil {
		return nil, err
	}
	h, err := secrets.NewMessagingHost(ctx, root, os.Getuid(), map[secrets.MessagingApp]secrets.MessagingRuntime{
		secrets.Signal: {Path: self, Args: []string{"fake-messaging", root}},
	})
	if err != nil {
		return nil, err
	}
	return func(_ context.Context, person string, _ int, c secrets.MessagingCall) (secrets.MessagingControlReply, error) {
		if person != "alice" {
			return secrets.MessagingControlReply{}, errors.New("no messaging fixture for this person")
		}
		var err error
		switch c.Operation {
		case "session-end":
			h.EndSession(c.Session)
			return secrets.MessagingControlReply{}, nil
		case "link":
			err = h.Begin(c.App, c.Session)
		case "cancel":
			h.Cancel(c.App, c.Session)
		case "disconnect":
			err = h.Disconnect(c.App)
		case "select":
			err = h.Select(c.App, c.Generation, c.Chats)
		}
		if err != nil {
			return secrets.MessagingControlReply{}, secrets.ErrMessagingRefused
		}
		var session string
		if c.Operation == "link" || c.Operation == "pairing" {
			session = c.Session
		}
		v := h.Control(c.App, session)
		reply := secrets.MessagingControlReply{Version: 1, App: c.App, State: v.State, Generation: v.Generation, Chats: v.Chats, Pairing: v.Pairing}
		if v.Pairing != "" {
			reply.ExpiresAt = &v.Expires
		}
		return reply, nil
	}, nil
}

var fixtureStage = regexp.MustCompile(`^stage-[0-9a-f]{16}$`)

func fixtureMessagingScan(tmp string, w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("stage")
	if r.Method != http.MethodPost || !fixtureStage.MatchString(id) {
		http.Error(w, "invalid stage", 400)
		return
	}
	if err := os.WriteFile(filepath.Join(tmp, "fixture-messaging", "scan-"+id), nil, 0600); err != nil {
		http.Error(w, "fixture not ready", 500)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func runFakeMessaging(root string) int {
	var start struct {
		Op string `json:"op"`
	}
	d := json.NewDecoder(os.Stdin)
	if d.Decode(&start) != nil {
		return 1
	}
	switch start.Op {
	case "link":
		dir, err := os.Getwd()
		if err != nil {
			return 1
		}
		id := filepath.Base(dir)
		if !strings.HasPrefix(id, "stage-") {
			return 1
		}
		fmt.Printf("{\"event\":\"pairing\",\"pairing\":\"sgnl://linkdevice?fixture=%s\"}\n", id)
		for i := 0; i < 1300; i++ {
			if _, err := os.Stat(filepath.Join(root, "scan-"+id)); err == nil {
				fmt.Println(`{"event":"linked","account":"fixture-account"}`)
				break
			}
			time.Sleep(100 * time.Millisecond)
		}
	case "run":
		fmt.Println(`{"event":"ready","account":"fixture-account","chats":[{"peer":"fixture-number","label":"+15550109"},{"peer":"fixture-group","label":"Fixture group","group":true},{"peer":"fixture-older","label":"Ada Example","last_activity":1767268799000},{"peer":"fixture-direct","label":"Zoë Example","last_activity":1767268800000}]}`)
	default:
		return 1
	}
	_, _ = io.Copy(io.Discard, os.Stdin)
	return 0
}
