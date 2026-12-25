//go:build linux

package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/cli"
)

const handoffFixtureModel = "gpt-6-astra"

// Only the synthetic Pi invokes this. Reading the generated launch extension
// proves the real launch delivered the instructions; the fixture is not a
// model, and does not prove that a model would follow them unprompted.
func syntheticHandoffOffer(args []string, home string, chooseModel bool) {
	for i := 1; i < len(args); i++ {
		if args[i-1] != "--extension" || filepath.Base(args[i]) != "host-context.mjs" {
			continue
		}
		script, _ := os.ReadFile(args[i])
		// The handoff guide is its own part of the launch, identified by its
		// heading rather than a command example the guide may rewrite.
		if !bytes.Contains(script, []byte("## Conversation handoff")) {
			continue
		}
		f, err := os.CreateTemp(home, "fixture-handoff-")
		if err != nil {
			return
		}
		defer os.Remove(f.Name())
		_, err = f.WriteString("Tarkista Kalliojärven puhelinnäkymä. Kartta ja reittiohje ovat valmiit. Älä julkaise mitään.")
		_ = f.Close()
		if err != nil {
			return
		}
		key := strings.ToLower(randomFakeID())
		flags := []string{"--current", "--title", "Puhelinnäkymän tarkistus", "--preview", "Tarkista valmis reittisivu puhelimella.", "--text-file", f.Name(), "--idempotency-key", key}
		if chooseModel {
			flags = append(flags, "--provider", "openai-codex", "--model", handoffFixtureModel, "--thinking", "xhigh")
		}
		transport := &http.Transport{DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(home, "agent.sock"))
		}}
		defer transport.CloseIdleConnections()
		client := &http.Client{Transport: transport, Timeout: 5 * time.Second}
		exchange := func(method, path string, body []byte) (json.RawMessage, error) {
			req, err := http.NewRequest(method, "http://unix"+path, bytes.NewReader(body))
			if err != nil {
				return nil, err
			}
			req.Header.Set("Content-Type", "application/json")
			res, err := client.Do(req)
			if err != nil {
				return nil, err
			}
			defer res.Body.Close()
			data, err := io.ReadAll(io.LimitReader(res.Body, 4096))
			if res.StatusCode != 200 {
				return nil, fmt.Errorf("synthetic handoff offer refused (%d)", res.StatusCode)
			}
			return data, err
		}
		_ = cli.FixtureHandoffOffer(flags, exchange)
		// Exercise an actual replay on the same socket, while the same offer is live.
		_ = cli.FixtureHandoffOffer(flags, exchange)
		return
	}
}

func randomFakeID() string {
	// The test uses a cryptographic UUID rather than making one key reusable
	// across all turns of its source conversation.
	var id [16]byte
	_, _ = rand.Read(id[:])
	return fmt.Sprintf("%x-%x-%x-%x-%x", id[0:4], id[4:6], id[6:8], id[8:10], id[10:16])
}
