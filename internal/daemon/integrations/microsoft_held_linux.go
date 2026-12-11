//go:build linux

package integrations

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// A held Microsoft connection (ADR 0042) lives in the person's secrets
// companion: its native cache, key and token never enter the home. The
// daemon's part of the cutover is what the person's own account owns:
//
//   - hold rewrites the connection's area entries, under the names they
//     already have, to the held relay (`mcp-relay microsoft --account
//     <name> --area <area> --held`), which reaches only the companion's use
//     socket and carries no native configuration; then it removes the
//     legacy connection exactly as a removal does: its sync stops, its rclone
//     configuration, native caches and pending and previous copies go, and
//     the shared Microsoft process lets go of it. Synced folders stay as
//     ordinary files and no longer update.
//   - unhold removes the held entries, after the companion disconnected.
//
// Before anything changes, hold asks the companion itself, over the use
// socket as the person, to initialize the connection: a connection the
// companion does not hold is never cut over, and the legacy one stays.
// Nothing the daemon does decides whether a held call runs: the companion
// asks the person in the browser, and the gateway alone carries the answer.
//
// Held entries name no token cache, so every legacy path, which owns an
// entry only by its cache (microsoftOwnsServer), leaves them alone: no
// alignment, registration or removal rewrites them into the old form, and
// nothing ever falls back to it.

const microsoftHeldFlag = "--held"

// microsoftHeldEntry is one held area entry.
func microsoftHeldEntry(env Env, relay, key, area string) map[string]any {
	hidden := map[string]string{}
	for _, t := range msmcp.SignIn {
		hidden[t] = "hidden"
	}
	return map[string]any{
		"command":      relay,
		"args":         []string{"mcp-relay", "microsoft", "--account", key, "--area", area, microsoftHeldFlag},
		"description":  fmt.Sprintf(microsoftAreaDescriptions[area], microsoftDescribed(env, key)),
		"toolExposure": hidden,
	}
}

// microsoftHeldOf reads an entry as a held one: the account it names and
// its area, ok false for anything else.
func microsoftHeldOf(raw json.RawMessage) (account, area string, ok bool) {
	var e struct {
		Command string            `json:"command"`
		Args    []string          `json:"args"`
		Env     map[string]string `json:"env"`
	}
	if json.Unmarshal(raw, &e) != nil || !filepath.IsAbs(e.Command) || len(e.Env) != 0 || len(e.Args) != 7 {
		return "", "", false
	}
	a := e.Args
	if a[0] != "mcp-relay" || a[1] != "microsoft" || a[2] != "--account" || a[4] != "--area" || a[6] != microsoftHeldFlag || !validMicrosoftName(a[3]) || msmcp.AreaTools(a[5]) == nil {
		return "", "", false
	}
	return a[3], a[5], true
}

// microsoftHeldIn are the held entries of key, by name.
func microsoftHeldIn(servers map[string]json.RawMessage, key string) []string {
	var out []string
	for name, raw := range servers {
		if account, area, ok := microsoftHeldOf(raw); ok && account == key && microsoftAreaName.MatchString(name) && name[len(name)-len(area):] == area {
			out = append(out, name)
		}
	}
	sort.Strings(out)
	return out
}

// microsoftHeldAccounts are the connections that have held entries.
func microsoftHeldAccounts(env Env) ([]string, error) {
	_, servers, err := microsoftPiServers(env)
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for name, raw := range servers {
		if account, area, ok := microsoftHeldOf(raw); ok && microsoftAreaName.MatchString(name) && name[len(name)-len(area):] == area {
			seen[account] = true
		}
	}
	out := make([]string, 0, len(seen))
	for a := range seen {
		out = append(out, a)
	}
	sort.Strings(out)
	if len(out) > 64 {
		out = out[:64]
	}
	return out, nil
}

// errNotHeld is a companion that does not serve the connection.
var errNotHeld = errors.New("the companion does not hold the connection")

// probeHeld asks the companion, over the use socket as the person, to
// initialize the connection's area. Only an MCP initialize result counts:
// the companion resolves the connection from its own state for it.
var probeHeld = func(ctx context.Context, key, area string) error {
	conn, err := msmcp.DialHeld(msmcp.Hello{Provider: "microsoft", Account: key, Area: area}, 5*time.Second)
	if err != nil {
		return errNotHeld
	}
	defer conn.Close()
	deadline := time.Now().Add(45 * time.Second)
	if d, ok := ctx.Deadline(); ok && d.Before(deadline) {
		deadline = d
	}
	_ = conn.SetDeadline(deadline)
	if _, err := conn.Write([]byte(`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"open-habitat-cutover","version":"1"}}}` + "\n")); err != nil {
		return errNotHeld
	}
	line, err := bufio.NewReaderSize(conn, 64<<10).ReadSlice('\n')
	if err != nil {
		return errNotHeld
	}
	var reply struct {
		ID     int `json:"id"`
		Result *struct {
			Protocol string `json:"protocolVersion"`
		} `json:"result"`
	}
	if json.Unmarshal(line, &reply) != nil || reply.ID != 1 || reply.Result == nil || reply.Result.Protocol == "" {
		return errNotHeld
	}
	return nil
}

// microsoftHoldEntries rewrites key's area entries to the held form, under
// their names, and drops entries of an earlier form, in one write of
// mcp.json. With no legacy entries left and held ones present it changes
// nothing, so a repeated hold continues with the removal. It returns the
// areas held.
func microsoftHoldEntries(ctx context.Context, env Env, key string) ([]string, error) {
	if env.Relay == "" || !filepath.IsAbs(env.Relay) || !validMicrosoftName(key) {
		return nil, ToolFailed
	}
	piMCPNative.Lock()
	defer piMCPNative.Unlock()
	root, servers, err := microsoftPiServers(env)
	if err != nil {
		return nil, err
	}
	s := microsoftServerIn(env, servers, key)
	if len(s.areas) == 0 {
		var areas []string
		for _, name := range microsoftHeldIn(servers, key) {
			_, area, _ := microsoftHeldOf(servers[name])
			areas = append(areas, area)
		}
		if len(areas) == 0 {
			return nil, AccountMissing
		}
		return areas, nil
	}
	var areas []string
	for area, name := range s.areas {
		entry, _ := json.Marshal(microsoftHeldEntry(env, env.Relay, key, area))
		servers[name] = entry
		areas = append(areas, area)
	}
	for _, name := range s.old {
		delete(servers, name)
	}
	slices.Sort(areas)
	return areas, writePiServers(ctx, env, "register", root, servers)
}

// microsoftUnholdEntries removes key's held entries.
func microsoftUnholdEntries(ctx context.Context, env Env, key string) (bool, error) {
	piMCPNative.Lock()
	defer piMCPNative.Unlock()
	root, servers, err := microsoftPiServers(env)
	if err != nil {
		return false, err
	}
	names := microsoftHeldIn(servers, key)
	if len(names) == 0 {
		return false, nil
	}
	for _, name := range names {
		delete(servers, name)
	}
	return true, writePiServers(ctx, env, "unregister", root, servers)
}

// HoldEntry is a provider whose connections can be cut over to the
// person's secrets companion: the native Microsoft entry, and the synthetic
// host's stand-in.
type HoldEntry interface {
	// HoldEntries rewrites the connection's entries to the held form and
	// returns the area to ask the companion about; with no legacy entries
	// and held ones present it changes nothing. AccountMissing when there
	// are neither. probe runs before anything is written.
	HoldEntries(ctx context.Context, env Env, name string, probe func(area string) error) error
	// UnholdEntries removes the held entries, false when there were none.
	UnholdEntries(ctx context.Context, env Env, name string) (bool, error)
	// HeldAccounts are the connections with held entries.
	HeldAccounts(env Env) ([]string, error)
}

func (*microsoft) HoldEntries(ctx context.Context, env Env, name string, probe func(area string) error) error {
	_, servers, err := microsoftPiServers(env)
	if err != nil {
		return err
	}
	s := microsoftServerIn(env, servers, name)
	held := microsoftHeldIn(servers, name)
	area := ""
	if s.areas["files"] != "" {
		area = "files"
	}
	for a := range s.areas {
		if area == "" {
			area = a
		}
	}
	if area == "" && len(held) > 0 {
		_, area, _ = microsoftHeldOf(servers[held[0]])
	}
	if area == "" {
		return AccountMissing
	}
	if err := probe(area); err != nil {
		return err
	}
	_, err = microsoftHoldEntries(ctx, env, name)
	return err
}

func (*microsoft) UnholdEntries(ctx context.Context, env Env, name string) (bool, error) {
	return microsoftUnholdEntries(ctx, env, name)
}

func (*microsoft) HeldAccounts(env Env) ([]string, error) { return microsoftHeldAccounts(env) }

// holdMicrosoft is the hold action. The caller checked the request.
func (c *Catalog) holdMicrosoft(w http.ResponseWriter, r *http.Request, e Entry, name string) {
	he, ok := e.(HoldEntry)
	if !ok {
		fail(w, 409, "provider_unavailable")
		return
	}
	if !c.write.TryLock() {
		fail(w, 503, "native_unavailable")
		return
	}
	defer c.write.Unlock()
	legacy, err := c.has(e, name)
	if err != nil {
		fail(w, 503, "native_unavailable")
		return
	}
	held, err := he.HeldAccounts(c.env)
	if err != nil {
		fail(w, 503, "native_unavailable")
		return
	}
	if !legacy && !slices.Contains(held, name) {
		fail(w, 409, string(AccountMissing))
		return
	}
	c.relay.mu.Lock()
	a := c.relay.attempts[Microsoft]
	sibling := a != nil && a.passRunning() && a.address != name
	c.relay.mu.Unlock()
	if sibling || !c.abandonFor(Microsoft, name) {
		fail(w, 503, "native_unavailable")
		return
	}
	var dirs []SyncDirectory
	if se, ok := e.(SyncEntry); ok {
		dirs = se.Directories(c.env, name)
	}
	refused := false
	err = he.HoldEntries(r.Context(), c.env, name, func(area string) error {
		probe, cancel := context.WithTimeout(r.Context(), 50*time.Second)
		defer cancel()
		if err := c.heldProbe(probe, name, area); err != nil {
			refused = true
			return err
		}
		// The legacy client stops before anything it reads changes: no
		// sync may run on with a configuration about to go.
		c.sync.stop(key{Microsoft, name})
		return nil
	})
	switch {
	case refused:
		c.log.Warn("integration_hold", "provider", string(Microsoft), "outcome", "refused", "reason", "not_held")
		fail(w, 409, "not_held")
		return
	case errors.Is(err, AccountMissing):
		fail(w, 409, string(AccountMissing))
		return
	case err != nil:
		c.reconcile()
		c.log.Warn("integration_hold", "provider", string(Microsoft), "outcome", "failed", "reason", "native_failure")
		fail(w, 503, "native_unavailable")
		return
	}
	if legacy {
		if err := e.Remove(r.Context(), c.env, name); err != nil {
			// The entries are held already; a repeated hold finishes the
			// removal.
			c.reconcile()
			c.log.Warn("integration_hold", "provider", string(Microsoft), "outcome", "failed", "reason", "legacy_remains")
			fail(w, 503, "native_unavailable")
			return
		}
	}
	c.forgetRefusal(key{Microsoft, name})
	skill := c.reconcile()
	view := changeView{SchemaVersion: 1, Removed: &removed{Microsoft, microsoftAddressOf(name), microsoftTenantOf(name)}, Held: true, Skill: skill}
	for _, d := range dirs {
		if st, err := os.Lstat(filepath.Join(c.env.Home, d.Path)); err == nil && st.IsDir() {
			view.KeptDirectories = append(view.KeptDirectories, "~/"+d.Path)
		}
	}
	c.log.Info("integration_hold", "provider", string(Microsoft), "outcome", "held")
	reply(w, view)
}

// unholdMicrosoft removes a held connection's entries.
func (c *Catalog) unholdMicrosoft(w http.ResponseWriter, r *http.Request, e Entry, name string) {
	he, ok := e.(HoldEntry)
	if !ok {
		fail(w, 409, "provider_unavailable")
		return
	}
	if !c.write.TryLock() {
		fail(w, 503, "native_unavailable")
		return
	}
	defer c.write.Unlock()
	found, err := he.UnholdEntries(r.Context(), c.env, name)
	if err != nil {
		fail(w, 503, "native_unavailable")
		return
	}
	if !found {
		fail(w, 409, string(AccountMissing))
		return
	}
	skill := c.reconcile()
	reply(w, changeView{SchemaVersion: 1, Removed: &removed{Microsoft, microsoftAddressOf(name), microsoftTenantOf(name)}, Skill: skill})
}

// heldRequest checks a hold or unhold: POST naming one connection by its
// address and organisation, and nothing else.
func (c *Catalog) heldRequest(w http.ResponseWriter, r *http.Request, e Entry, in accountRequest) {
	tenant, ok := requestTenant(e, in.TenantID)
	name := microsoftName(in.Address, tenant)
	if r.Method != http.MethodPost || !ok || name == "" || in.DeleteDirectories != nil || in.Services != nil || in.MailAddress != "" || in.Server != "" || in.Port != 0 || in.Security != "" || in.Username != "" || in.Password != "" || in.SMTPServer != "" || in.SMTPPort != 0 || in.SMTPSecurity != "" || in.URL != "" {
		fail(w, 400, "invalid_request")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(90 * time.Second))
	if in.Action == "hold" {
		c.holdMicrosoft(w, r, e, name)
		return
	}
	c.unholdMicrosoft(w, r, e, name)
}
