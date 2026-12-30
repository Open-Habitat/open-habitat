//go:build linux

package daemon

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const acpPath = "/api/v1/conversations/antigravity"

// FixtureSetAGY is called before the synthetic browser host publishes this controller.
func (c *ConversationController) FixtureSetAGY(path string) {
	if c.fixture {
		c.fixtureAGY = path
	}
}

func (c *ConversationController) acpEnabled() bool {
	return experimentOn(c.home, acpFeature)
}

// experimentsChanged applies what the person's experiment switches decide
// outside the browser, after a switch or a site rule changes.
func (c *ConversationController) experimentsChanged() {
	// The snapshot carries workspace sign-ins and whether their chats can send.
	if c.journal != nil {
		c.journal.appendInvalidation("")
	}
	c.stopACPIfDisabled()
	if c.syncTools != nil {
		c.syncTools()
	}
}

func (c *ConversationController) stopACPIfDisabled() {
	if c.acpEnabled() {
		return
	}
	c.agyLogin.cancelActive()
	// Turning the switch off is the person's own stop. A site rule lets a turn
	// in progress end first (watchExperimentRules looks again).
	ruled := experimentChosen(c.home, acpFeature)
	c.mu.Lock()
	if c.acpRunning == 0 || c.acpEnabled() {
		c.mu.Unlock()
		return
	}
	children := make([]*acpSession, 0, c.acpRunning)
	for _, s := range c.acpSessions {
		children = append(children, s)
	}
	c.mu.Unlock()
	for _, s := range children {
		if ruled && s.inTurn() {
			continue
		}
		s.finish()
	}
}

// acpEnding: while a site rule lets a turn in progress end, its own page still
// opens it, answers its permission requests and stops it. Signing out is always
// possible. Reading is not asked about here: it starts nothing.
func (c *ConversationController) acpEnding(r *http.Request) bool {
	if r.URL.Path == agyLogoutPath {
		return true
	}
	id, action, ok := strings.Cut(strings.TrimPrefix(r.URL.Path, acpPath+"/"), "/")
	if !ok {
		return false
	}
	c.mu.Lock()
	s := c.acpSessions[id]
	c.mu.Unlock()
	// Opening a session in its turn attaches to it and launches nothing.
	return s != nil && (action == "open" || action == "permission" || action == "cancel") && s.inTurn()
}

// There is no agent or guest dispatch for this lane. In particular these IDs
// never enter the Pi catalog, sharing, sleep/recap, or worker queues.
func (c *ConversationController) antigravity(w http.ResponseWriter, r *http.Request) {
	ruled := !c.acpEnabled() && experimentChosen(c.home, acpFeature)
	if ruled && !c.acpEnding(r) && r.Method == http.MethodPost {
		snapshotError(w, 409, siterules.CapabilityOff)
		return
	}
	if !ruled && !c.acpEnabled() {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if len(r.TransferEncoding) != 0 || r.ContentLength < 0 || r.Method == http.MethodGet && r.ContentLength != 0 {
		snapshotError(w, 400, "invalid_request")
		return
	}
	switch r.URL.Path {
	case agyLoginPath, agyLogoutPath:
		c.agyAccount(w, r)
		return
	case acpPath:
		switch r.Method {
		case http.MethodGet:
			bindings, err := readACPBindings(c.home)
			if err != nil {
				snapshotError(w, 503, "acp_unavailable")
				return
			}
			items := make([]acpListing, 0, len(bindings))
			for i := len(bindings) - 1; i >= 0; i-- {
				items = append(items, bindings[i].acpListing)
			}
			historyJSON(w, map[string]any{"schema_version": 1, "sessions": items})
			return
		case http.MethodPost:
			var req struct {
				Workspace string `json:"workspace_id"`
			}
			if decodeControl(r, &req, 1024) != nil || !idPattern.MatchString(req.Workspace) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			if c.antigravityOff(w) {
				return
			}
			records, err := readACPBindings(c.home)
			if err != nil {
				snapshotError(w, 503, "acp_unavailable")
				return
			}
			id, ok := uuid()
			if !ok || len(records) >= acpCatalogLimit {
				snapshotError(w, 503, "acp_unavailable")
				return
			}
			b := acpBinding{acpListing: acpListing{ID: id, Workspace: req.Workspace, Created: time.Now().UTC().Format(time.RFC3339)}}
			c.acpOpen(w, r, b)
			return
		}
	default:
		parts := strings.Split(strings.TrimPrefix(r.URL.Path, acpPath+"/"), "/")
		if len(parts) != 2 || !sessionIDPattern.MatchString(parts[0]) {
			break
		}
		id, action := parts[0], parts[1]
		if action == "open" && r.Method == http.MethodPost {
			var req struct {
				Workspace string `json:"workspace_id"`
			}
			if decodeControl(r, &req, 1024) != nil || !idPattern.MatchString(req.Workspace) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			bindings, err := readACPBindings(c.home)
			if err != nil {
				snapshotError(w, 503, "acp_unavailable")
				return
			}
			for _, b := range bindings {
				if b.ID == id && b.Workspace == req.Workspace {
					c.acpOpen(w, r, b)
					return
				}
			}
			snapshotError(w, 404, "acp_session_missing")
			return
		}
		c.mu.Lock()
		s := c.acpSessions[id]
		c.mu.Unlock()
		if s == nil {
			break
		}
		if action == "updates" && r.Method == http.MethodGet {
			c.acpStream(w, r, s)
			return
		}
		if r.Method == http.MethodPost {
			c.acpControl(w, r, s, action)
			return
		}
	}
	snapshotError(w, 404, "resource_not_found")
}

func (c *ConversationController) acpOpen(w http.ResponseWriter, r *http.Request, b acpBinding) {
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(35 * time.Second))
	c.mu.Lock()
	existing, signingOut := c.acpSessions[b.ID], c.acpSigningOut
	c.mu.Unlock()
	if signingOut {
		snapshotError(w, 503, "acp_busy")
		return
	}
	if existing != nil {
		existing.mu.Lock()
		state := existing.view.State
		existing.mu.Unlock()
		switch state {
		case "idle", "working", "waiting", "configuring", "cancelling":
			acpOpenReply(w, b)
			return
		case "loading":
			snapshotError(w, 409, "acp_busy")
			return
		}
		select {
		case <-existing.released:
		case <-r.Context().Done():
			return
		case <-time.After(time.Second):
			snapshotError(w, 409, "acp_busy")
			return
		}
	}
	ws, cwd, err := c.workspaceFD(b.Workspace)
	if err != nil {
		snapshotError(w, 404, "acp_workspace")
		return
	}
	st, err := stat(int(ws.Fd()))
	if err != nil || b.Native != "" && (b.Device != uint64(st.Dev) || b.Inode != st.Ino) {
		ws.Close()
		snapshotError(w, 404, "acp_workspace")
		return
	}
	b.Device, b.Inode = uint64(st.Dev), st.Ino
	s, code := c.acpLaunch(ws, cwd, b, existing)
	if code != "" {
		ws.Close()
		if strings.HasPrefix(code, "subscription_") {
			subscriptionProblem(w, code)
		} else {
			snapshotError(w, 503, code)
		}
		return
	}
	go c.acpWatch(s, ws, b.ID)
	ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
	defer cancel()
	code = c.acpInitialize(ctx, s, cwd, &b)
	if code == "" && !c.acpEnabled() {
		code = "acp_unavailable"
	}
	if code == "" && b.createdHere {
		if err := c.addACPBinding(b); err != nil {
			code = "acp_unavailable"
		}
	}
	s.mu.Lock()
	if code == "" && s.view.State != "loading" {
		code = "acp_interrupted"
	}
	s.replay = false
	if code != "" {
		s.terminalLocked("interrupted", code)
		s.peer.stop()
	} else {
		s.terminalLocked("idle", "")
		s.idleLocked()
	}
	s.mu.Unlock()
	if code != "" {
		snapshotError(w, 503, code)
		return
	}
	acpOpenReply(w, b)
}

func acpOpenReply(w http.ResponseWriter, b acpBinding) {
	historyJSON(w, map[string]any{"schema_version": 1, "session": b.acpListing})
}

func (c *ConversationController) agyBinary() string {
	if c.fixture {
		return c.fixtureAGY
	}
	return os.Getenv("OPEN_HABITAT_AGY")
}

func (c *ConversationController) acpLaunch(ws *os.File, cwd string, b acpBinding, existing *acpSession) (*acpSession, string) {
	binary := c.agyBinary()
	if binary == "" {
		return nil, "acp_missing"
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.acpSigningOut || !c.acpEnabled() || c.acpSessions[b.ID] != existing || c.liveCount() >= c.liveLimit() || (existing == nil && len(c.acpSessions) >= acpCatalogLimit) {
		return nil, "acp_busy"
	}
	if !c.admits(ws, cwd) {
		return nil, "acp_workspace"
	}
	if route, problem := c.subscriptionRoute(b.Workspace, ws); problem != "" {
		return nil, problem
	} else if route.assigned() {
		return nil, subscriptionUnsupported
	}
	for _, fence := range c.fileFences {
		if editorOverlap(ws, fence) {
			return nil, "acp_workspace"
		}
	}
	instance, ok := uuid()
	if !ok {
		return nil, "acp_unavailable"
	}
	p, err := launchACP(binary, c.home, c.cfg.Username, cwd, ws)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) || errors.Is(err, os.ErrPermission) {
			return nil, "acp_missing"
		}
		return nil, "acp_unavailable"
	}
	s := newACPSession(b.Native, instance)
	s.peer, s.workspace = p, b.Workspace
	if c.acpSessions == nil {
		c.acpSessions = map[string]*acpSession{}
	}
	c.acpSessions[b.ID] = s
	c.acpRunning++
	if c.fileOperations == nil {
		c.fileOperations = map[*os.File]bool{}
	}
	c.fileOperations[ws] = true
	return s, ""
}

func (c *ConversationController) acpWatch(s *acpSession, ws *os.File, id string) {
	s.peer.read(s.incoming)
	<-s.peer.reaped
	s.peer.stop()
	s.mu.Lock()
	if s.idle != nil {
		s.idle.Stop()
	}
	switch s.view.State {
	case "idle":
		s.terminalLocked("closed", s.view.Problem) // a settled turn stays settled
	case "closed", "interrupted":
	default:
		s.terminalLocked("interrupted", "acp_interrupted")
	}
	s.mu.Unlock()
	c.mu.Lock()
	c.acpRunning--
	delete(c.fileOperations, ws)
	ws.Close()
	close(s.released)
	c.mu.Unlock()
	// Keep in-flight subscribers on their final projection, not a catalog of
	// stopped children. New tabs can explicitly load the native session.
	time.AfterFunc(60*time.Second, func() {
		c.mu.Lock()
		defer c.mu.Unlock()
		if c.acpSessions[id] == s {
			delete(c.acpSessions, id)
		}
	})
}

func acpProblem(err error, loading bool) string {
	var fault *acpFault
	if errors.As(err, &fault) {
		if fault.Code == -32000 && fault.Message == "Authentication required" {
			return "acp_signed_out"
		}
		// ACP's resource-not-found error, or a pinned agent's session-not-found
		// diagnostic. Do not send native errors or their data to the browser.
		if loading && (fault.Code == -32002 || strings.Contains(strings.ToLower(fault.Message), "session not found")) {
			return "acp_session_missing"
		}
	}
	return "acp_unavailable"
}

func (c *ConversationController) acpInitialize(ctx context.Context, s *acpSession, cwd string, b *acpBinding) string {
	var init struct {
		Version int `json:"protocolVersion"`
		Caps    struct {
			Load   bool                                  `json:"loadSession"`
			Prompt struct{ Image, EmbeddedContext bool } `json:"promptCapabilities"`
		} `json:"agentCapabilities"`
	}
	c.mu.Lock()
	version := c.version
	c.mu.Unlock()
	if version == "" {
		version = "dev"
	}
	if err := s.peer.call(ctx, "initialize", map[string]any{"protocolVersion": acpVersion, "clientCapabilities": map[string]any{}, "clientInfo": map[string]string{"name": "open-habitat", "version": version}}, func(raw json.RawMessage) error { return json.Unmarshal(raw, &init) }); err != nil {
		return acpProblem(err, false)
	}
	if init.Version != acpVersion || !init.Caps.Load {
		return "acp_incompatible"
	}
	params := map[string]any{"cwd": cwd, "mcpServers": []any{}}
	method := "session/new"
	loading := b.Native != ""
	if loading {
		method = "session/load"
		params["sessionId"] = b.Native
		s.mu.Lock()
		s.replay = true
		s.mu.Unlock()
	}
	var native string
	if err := s.peer.call(ctx, method, params, func(raw json.RawMessage) error {
		var session struct {
			ID     string      `json:"sessionId"`
			Config []acpChoice `json:"configOptions"`
		}
		if json.Unmarshal(raw, &session) != nil || (!loading && !acpOpaque(session.ID)) {
			return errACPEnded
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		if s.view.State != "loading" || (loading && session.ID != "" && session.ID != s.native) {
			return errACPEnded
		}
		if !loading {
			s.native = session.ID
		}
		native = s.native
		s.replay = false
		if session.Config != nil {
			s.view.Settings = acpSettings(session.Config)
		}
		s.view.Images, s.view.TextFiles = init.Caps.Prompt.Image, init.Caps.Prompt.EmbeddedContext
		return nil
	}); err != nil {
		return acpProblem(err, loading)
	}
	if !loading {
		b.Native, b.createdHere = native, true
	}
	return ""
}

func (c *ConversationController) acpControl(w http.ResponseWriter, r *http.Request, s *acpSession, action string) {
	switch action {
	case "prompt":
		var req struct {
			Command  string `json:"command_id"`
			Message  string `json:"message"`
			Instance string `json:"instance"`
		}
		if decodeControl(r, &req, 66000) != nil || !sessionIDPattern.MatchString(req.Command) || strings.TrimSpace(req.Message) == "" || len(req.Message) > acpBlockBytes || strings.HasPrefix(strings.TrimSpace(req.Message), "/") || strings.HasPrefix(strings.TrimSpace(req.Message), "!") {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if c.antigravityOff(w) {
			return
		}
		if req.Instance != s.view.Instance {
			snapshotError(w, 409, "acp_stale_view")
			return
		}
		s.mu.Lock()
		images, text := s.view.Images, s.view.TextFiles
		s.mu.Unlock()
		blocks, err := acpPromptBlocks(c.home, req.Message, images, text)
		if err != nil {
			snapshotError(w, 400, "acp_attachments")
			return
		}
		limit := acpTurnLimit
		if c.fixture {
			c.mu.Lock()
			if c.promptTimeout > 0 {
				limit = c.promptTimeout
			}
			c.mu.Unlock()
		}
		s.mu.Lock()
		ok := s.promptLocked(req.Command, req.Message, blocks, limit)
		s.mu.Unlock()
		if !ok {
			snapshotError(w, 409, "acp_busy")
			return
		}
	case "permission":
		var req struct{ Token, Decision string }
		if decodeControl(r, &req, 1024) != nil || !sessionIDPattern.MatchString(req.Token) || req.Decision != "allow" && req.Decision != "deny" {
			snapshotError(w, 400, "invalid_request")
			return
		}
		s.mu.Lock()
		ok := s.answerLocked(req.Token, req.Decision)
		s.mu.Unlock()
		if !ok {
			snapshotError(w, 409, "acp_stale_permission")
			return
		}
	case "cancel":
		var req struct {
			Turn string `json:"turn"`
		}
		if decodeControl(r, &req, 1024) != nil || !sessionIDPattern.MatchString(req.Turn) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		s.mu.Lock()
		ok := s.cancelLocked(req.Turn)
		s.mu.Unlock()
		if !ok {
			snapshotError(w, 409, "acp_busy")
			return
		}
	case "config":
		var req struct{ ID, Value, Instance string }
		if decodeControl(r, &req, 8192) != nil || !acpOpaque(req.ID) || !acpOpaque(req.Value) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if req.Instance != s.view.Instance {
			snapshotError(w, 409, "acp_stale_view")
			return
		}
		if code := s.configure(r.Context(), req.ID, req.Value); code != "" {
			snapshotError(w, 409, code)
			return
		}
	default:
		snapshotError(w, 404, "resource_not_found")
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1})
}

func (s *acpSession) configure(ctx context.Context, id, value string) string {
	s.mu.Lock()
	offered := false
	for _, setting := range s.view.Settings {
		if setting.ID == id {
			for _, opt := range setting.Options {
				offered = offered || opt.Value == value
			}
		}
	}
	if !offered || s.view.State != "idle" {
		s.mu.Unlock()
		return "acp_busy"
	}
	s.view.State = "configuring"
	s.changedLocked()
	native := s.native
	s.mu.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	err := s.peer.call(ctx, "session/set_config_option", map[string]string{"sessionId": native, "configId": id, "value": value}, func(raw json.RawMessage) error {
		var result struct {
			Config []acpChoice `json:"configOptions"`
		}
		if json.Unmarshal(raw, &result) != nil || result.Config == nil {
			return errACPEnded
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		if s.view.State != "configuring" {
			return errACPEnded
		}
		s.view.Settings = acpSettings(result.Config)
		s.terminalLocked("idle", "")
		s.idleLocked()
		return nil
	})
	if err == nil {
		return ""
	}
	code := acpProblem(err, false)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.view.State == "configuring" {
		s.terminalLocked("interrupted", code)
		s.peer.stop()
	}
	return code
}

func (c *ConversationController) acpStream(w http.ResponseWriter, r *http.Request, s *acpSession) {
	s.mu.Lock()
	if s.streams >= 8 {
		s.mu.Unlock()
		snapshotError(w, 429, "acp_busy")
		return
	}
	s.streams++
	s.mu.Unlock()
	defer func() { s.mu.Lock(); s.streams--; s.mu.Unlock() }()
	ctl := http.NewResponseController(w)
	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	for {
		s.mu.Lock()
		payload, err := json.Marshal(s.view)
		changed := s.changed
		terminal := s.view.State == "closed" || s.view.State == "interrupted"
		s.mu.Unlock()
		if err != nil {
			return
		}
		_ = ctl.SetWriteDeadline(time.Now().Add(5 * time.Second))
		if _, err = fmt.Fprintf(w, "data: %s\n\n", payload); err != nil || ctl.Flush() != nil {
			return
		}
		if terminal {
			return
		}
		if !c.acpWaitChange(w, r, ctl, changed) {
			return
		}
	}
}

func (c *ConversationController) acpWaitChange(w http.ResponseWriter, r *http.Request, ctl *http.ResponseController, changed <-chan struct{}) bool {
	heartbeat := time.NewTicker(15 * time.Second)
	defer heartbeat.Stop()
	for {
		select {
		case <-r.Context().Done():
			return false
		case <-heartbeat.C:
			if !experimentChosen(c.home, acpFeature) {
				return false
			}
			_ = ctl.SetWriteDeadline(time.Now().Add(5 * time.Second))
			if _, err := io.WriteString(w, ": heartbeat\n\n"); err != nil || ctl.Flush() != nil {
				return false
			}
		case <-changed:
			// Coalesce bursty token updates. Each snapshot is self-contained on reload.
			select {
			case <-r.Context().Done():
				return false
			case <-time.After(150 * time.Millisecond):
				return experimentChosen(c.home, acpFeature)
			}
		}
	}
}

func acpPromptBlocks(home, message string, images, text bool) ([]map[string]any, error) {
	blocks := []map[string]any{{"type": "text", "text": message}}
	refs := attachmentRef.FindAllStringSubmatch(message, -1)
	if len(refs) == 0 {
		return blocks, nil
	}
	if len(refs) > 8 {
		return nil, errTooManyAttachments
	}
	root, err := attachmentRoot(home)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	seen := map[string]bool{}
	remaining := int64(4 << 20)
	for _, ref := range refs {
		id := ref[1]
		if seen[id] {
			continue
		}
		seen[id] = true
		f, err := attachmentFile(root, id)
		if err != nil {
			return nil, err
		}
		data, err := io.ReadAll(io.LimitReader(f, remaining+1))
		f.Close()
		if err != nil || int64(len(data)) > remaining {
			return nil, errAttachmentsTooLarge
		}
		remaining -= int64(len(data))
		typ := attachmentType(data)
		switch {
		case attachmentImage(typ) && images:
			blocks = append(blocks, map[string]any{"type": "image", "data": base64.StdEncoding.EncodeToString(data), "mimeType": typ})
		case strings.HasPrefix(typ, "text/plain") && utf8.Valid(data) && len(data) <= 128<<10 && text:
			blocks = append(blocks, map[string]any{"type": "resource", "resource": map[string]string{"uri": "habitat-attachment:" + id, "mimeType": "text/plain", "text": string(data)}})
		default:
			return nil, errors.New("unsupported ACP attachment")
		}
	}
	return blocks, nil
}
