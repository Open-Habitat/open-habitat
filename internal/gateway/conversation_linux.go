//go:build linux

package gateway

import (
	"net/http"
	"regexp"
	"strings"

	"github.com/open-habitat/open-habitat/internal/experimental"
)

var conversationPath = regexp.MustCompile(`^/api/v1/conversations(?:/capacity|/([0-9a-fA-F-]{36})/(send|steer|follow_up|clear_queue|name|recap|presence|show-presence|show-history|turn|wake|question|abort|status|eligibility|rest|receipt|stop|continue|cancel_held|undelivered|close|commands|bash|abort_bash|rewind|compact|schedule-memory|reload|side-answer|requests|shared|handoff))?$`)
var conversationStreamCursor = regexp.MustCompile(`^ev1:[0-9a-fA-F-]{36}:[0-9]{1,20}$`)
var conversationUUID = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

const conversationBase = "/api/v1/conversations"

var compactPath = regexp.MustCompile(`^/api/v1/conversations/[0-9a-fA-F-]{36}/compact$`)
var reloadPath = regexp.MustCompile(`^/api/v1/conversations/[0-9a-fA-F-]{36}/reload$`)
var sideAnswerPath = regexp.MustCompile(`^/api/v1/conversations/[0-9a-fA-F-]{36}/side-answer$`)

func (a *Auth) conversation(w http.ResponseWriter, r *http.Request) {
	path := r.URL.EscapedPath()
	if r.URL.Path == taskfleetOwnerBase || strings.HasPrefix(r.URL.Path, taskfleetOwnerBase+"/") {
		a.taskfleetOwnerConversation(w, r)
		return
	}
	if path == antigravityBase || strings.HasPrefix(path, antigravityBase+"/") {
		a.antigravityConversation(w, r, path)
		return
	}
	if strings.Contains(path, "/processes") {
		a.processConversation(w, r)
		return
	}
	if m := conversationMembersPath.FindStringSubmatch(path); m != nil && path == r.URL.Path {
		a.conversationMembers(w, r, m)
		return
	}
	events := path == "/api/v1/events"
	match := conversationPath.FindStringSubmatch(path)
	if events {
		match = []string{path, "", "events"}
	}
	if (path == conversationBase+"/capacity" && r.Method != http.MethodGet) ||
		(match != nil && match[2] == experimental.SideAnswerID && experimental.Withheld(experimental.SideAnswerID)) {
		match = nil
	}
	eventsQueryOK := a.exact(r, path, "after") || (a.exact(r, path, "after", "additions") && r.URL.Query().Get("additions") == "1")
	if match == nil || path != r.URL.Path || (events && (r.Method != http.MethodGet || !eventsQueryOK || !conversationStreamCursor.MatchString(r.URL.Query().Get("after")))) || (!events && match[2] == "status" && !(a.exact(r, path) || (a.exact(r, path, "continuation") && r.URL.Query().Get("continuation") == "true"))) || (!events && match[2] == "receipt" && (!a.exact(r, path, "command_id") || !conversationUUID.MatchString(r.URL.Query().Get("command_id")))) || (!events && match[2] != "receipt" && match[2] != "status" && !(match[2] == "rewind" && r.Method == http.MethodGet) && !a.exact(r, path)) || (!events && match[2] == "rewind" && r.Method == http.MethodGet && !a.exact(r, path, "entry") && !a.exact(r, path, "branch") && !a.exact(r, path, "turn") && !a.exact(r, path, "turn", "path")) || (r.Method != http.MethodGet && r.Method != http.MethodPost) || (match[1] != "" && match[2] != "rewind" && match[2] != "handoff" && (match[2] == "status" || match[2] == "eligibility" || match[2] == "rest" || match[2] == "receipt" || match[2] == "commands" || match[2] == "shared") != (r.Method == http.MethodGet)) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method == http.MethodPost {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	kind := "list"
	if events {
		kind = "events"
	} else if match[1] != "" {
		kind = match[2]
	} else if r.Method == http.MethodPost {
		kind = "create"
	}
	stream := kind == "events"
	if stream {
		last := r.Header.Get("Last-Event-ID")
		if len(r.Header.Values("Last-Event-ID")) > 1 || len(last) > 100 || last != "" && !conversationStreamCursor.MatchString(last) {
			safe(w, 400, "invalid_request")
			return
		}
	}
	if match[1] != "" && !conversationUUID.MatchString(match[1]) {
		safe(w, 404, "resource_not_found")
		return
	}
	// The daemon is the single validator of control input. Cap request bytes at
	// the transport boundary, without interpreting its JSON or rejecting extensions.
	if r.ContentLength > proxyRequestLimit {
		safe(w, 400, "invalid_request")
		return
	}
	a.proxy(w, r, s, stream)
}

const taskfleetOwnerBase = conversationBase + "/taskfleet-pi"

var taskfleetOwnerPath = regexp.MustCompile(`^/api/v1/conversations/taskfleet-pi(?:/(tfpi_[0-9a-f]{32})/(open|send|reply|stop|end|resume|replace-supervisor|reconcile))?$`)

func (a *Auth) taskfleetOwnerConversation(w http.ResponseWriter, r *http.Request) {
	path := r.URL.EscapedPath()
	m := taskfleetOwnerPath.FindStringSubmatch(path)
	if m == nil || !a.exact(r, path) || len(r.TransferEncoding) != 0 || !((r.Method == http.MethodGet && r.ContentLength == 0 && (m[1] == "" || m[2] == "open")) ||
		(r.Method == http.MethodPost && r.ContentLength > 0 && r.ContentLength <= 128<<10 && m[2] != "open")) {
		safe(w, 404, "resource_not_found")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method == http.MethodPost {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}

const antigravityBase = conversationBase + "/antigravity"

var antigravityPath = regexp.MustCompile(`^/api/v1/conversations/antigravity(?:/([0-9a-fA-F-]{36})/(open|updates|prompt|permission|cancel|config))?$`)

func (a *Auth) antigravityConversation(w http.ResponseWriter, r *http.Request, path string) {
	m := antigravityPath.FindStringSubmatch(path)
	if m == nil || !a.exact(r, path) || r.ContentLength < 0 || r.ContentLength > proxyRequestLimit || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	stream := m[2] == "updates"
	get := r.Method == http.MethodGet && r.ContentLength == 0 && (m[1] == "" || stream)
	post := r.Method == http.MethodPost && !stream
	if (!get && !post) || m[1] != "" && !conversationUUID.MatchString(m[1]) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if post {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, stream)
}

var processConversationPath = regexp.MustCompile(`^/api/v1/conversations/([0-9a-fA-F-]{36})/processes(?:/(clear-finished)|/(proc_[a-f0-9]{4})/(output|stop))?$`)

func (a *Auth) processConversation(w http.ResponseWriter, r *http.Request) {
	path := r.URL.EscapedPath()
	m := processConversationPath.FindStringSubmatch(path)
	if m == nil || path != r.URL.Path || !conversationUUID.MatchString(m[1]) {
		safe(w, 400, "invalid_request")
		return
	}
	output := m[4] == "output"
	read := m[2] == "" && (m[3] == "" || output)
	if (read && r.Method != http.MethodGet) || (!read && r.Method != http.MethodPost) || (output && !a.exact(r, path, "owner_generation", "process_token", "tail_lines")) || (!output && !a.exact(r, path)) || r.ContentLength > proxyRequestLimit {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !read {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}
