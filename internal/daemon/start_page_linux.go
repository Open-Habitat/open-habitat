//go:build linux

package daemon

import (
	"bytes"
	_ "embed"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"go.yaml.in/yaml/v3"
)

//go:embed start-page-skill/SKILL.md
var startPageSkill []byte

type startPageRead struct {
	*startPage
	State string `json:"state,omitempty"`
}

func startPageUnavailable(workspace, reason string) *startPageRead {
	diagnostic.New(os.Stderr, "daemon").Warn("start_page_read", "outcome", "needs_update", "workspace_id", workspace, "reason", reason)
	return &startPageRead{State: "needs_update"}
}

type startPage struct {
	Title string      `json:"title" yaml:"title"`
	Body  string      `json:"body" yaml:"-"`
	Goals []startGoal `json:"goals" yaml:"goals"`
}
type startGoal struct {
	Title  string   `json:"title" yaml:"title"`
	When   string   `json:"when,omitempty" yaml:"when"`
	What   string   `json:"what,omitempty" yaml:"what"`
	Steps  []string `json:"steps,omitempty" yaml:"steps"`
	Guide  string   `json:"guide,omitempty" yaml:"guide,omitempty"`
	Prompt string   `json:"prompt" yaml:"prompt"`
	Skill  string   `json:"skill,omitempty" yaml:"skill,omitempty"`
	// The name of a conversation the goal starts; the title when absent.
	Name         string    `json:"name,omitempty" yaml:"name,omitempty"`
	Start        string    `json:"start,omitempty" yaml:"start,omitempty"`
	Model        string    `json:"model,omitempty" yaml:"-"`
	Thinking     string    `json:"thinking,omitempty" yaml:"-"`
	ModelYAML    yaml.Node `json:"-" yaml:"model"`
	ThinkingYAML yaml.Node `json:"-" yaml:"thinking"`
}

const WorkspaceStartPagePath = "/api/v1/workspaces/start_page"

// File-only observation: command discovery must not delay authored reading.
// Skill references are authored data here; clients resolve them against Pi
// before preparing an invocation.
func (c *ConversationController) WorkspaceStartPage() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(c.cfg, c.trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		q := r.URL.Query()
		id := q.Get("workspace_id")
		if r.Method != http.MethodGet || r.URL.Path != WorkspaceStartPagePath || r.URL.EscapedPath() != WorkspaceStartPagePath || r.ContentLength > 0 || len(r.TransferEncoding) != 0 || len(q) != 1 || len(q["workspace_id"]) != 1 || !idPattern.MatchString(id) || r.URL.RawQuery != "workspace_id="+id {
			snapshotError(w, 400, "invalid_request")
			return
		}
		ws, _, err := c.workspaceFD(id)
		if err != nil {
			snapshotError(w, 404, "resource_not_found")
			return
		}
		defer ws.Close()
		historyJSON(w, map[string]any{"schema_version": 1, "start_page": readStartPageFile(id, ws, c.cfg.UID)})
	})
}

func (c *ConversationController) readStartPage(workspace string, commands []piCommand) *startPageRead {
	page := c.readAuthoredStartPage(workspace)
	if page == nil || page.startPage == nil {
		return page
	}
	for i := range page.Goals {
		goal := &page.Goals[i]
		found := false
		for _, command := range commands {
			if command.Source == "skill" && command.Name == "skill:"+goal.Skill {
				found = true
				break
			}
		}
		if !found {
			goal.Skill = ""
		}
	}
	return page
}

// The workspace is held by the existing admission proof. OpenRoot confines
// symlinks to it, not merely to the home: a repository cannot borrow a page
// from another workspace. Reads never accept a browser-supplied path.
func (c *ConversationController) readAuthoredStartPage(workspace string) *startPageRead {
	ws, _, err := c.workspaceFD(workspace)
	if err != nil {
		return startPageUnavailable(workspace, "workspace_unavailable")
	}
	defer ws.Close()
	return readStartPageFile(workspace, ws, c.cfg.UID)
}

func readStartPageFile(workspace string, ws *os.File, uid int) *startPageRead {
	root, err := os.OpenRoot(filepath.Join("/proc/self/fd", strconv.Itoa(int(ws.Fd()))))
	if err != nil {
		return startPageUnavailable(workspace, "workspace_unavailable")
	}
	defer root.Close()
	f, err := root.OpenFile(".agents/start-page.md", os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		if os.IsNotExist(err) {
			// A dangling page symlink exists but cannot be read.
			if _, statErr := root.Lstat(".agents/start-page.md"); os.IsNotExist(statErr) {
				return nil
			}
		}
		return startPageUnavailable(workspace, "open_failed")
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return startPageUnavailable(workspace, "stat_failed")
	}
	if !info.Mode().IsRegular() {
		return startPageUnavailable(workspace, "not_regular")
	}
	if info.Size() > 32*1024 {
		return startPageUnavailable(workspace, "too_large")
	}
	st, ok := info.Sys().(*syscall.Stat_t)
	if !ok || st.Uid != uint32(uid) {
		return startPageUnavailable(workspace, "owner_mismatch")
	}
	data, err := io.ReadAll(io.LimitReader(f, 32*1024+1))
	if err != nil {
		return startPageUnavailable(workspace, "read_failed")
	}
	if len(data) > 32*1024 {
		return startPageUnavailable(workspace, "too_large")
	}
	page, reason := parseStartPageDocument(data)
	if page == nil {
		return startPageUnavailable(workspace, reason.Code)
	}
	return &startPageRead{startPage: page}
}

func parseStartPage(data []byte) *startPage {
	page, _ := parseStartPageDocument(data)
	return page
}

func parseStartPageDocument(data []byte) (*startPage, *startPageProblem) {
	fail := func(code, path string) (*startPage, *startPageProblem) {
		return nil, &startPageProblem{Code: code, Path: path}
	}
	if len(data) > 32*1024 {
		return fail("too_large", "")
	}
	if !utf8.Valid(data) {
		return fail("invalid_utf8", "")
	}
	text := strings.ReplaceAll(string(data), "\r\n", "\n")
	if !strings.HasPrefix(text, "---\n") {
		return fail("missing_frontmatter", "")
	}
	// A closing delimiter at EOF is valid too. Search with a virtual LF,
	// but preserve the authored Markdown body exactly.
	end := strings.Index(text[3:]+"\n", "\n---\n")
	if end < 0 {
		return fail("missing_frontmatter_end", "")
	}
	var page startPage
	front := ""
	if end > 0 {
		front = text[4 : 3+end]
	}
	decoder := yaml.NewDecoder(bytes.NewBufferString(front))
	decoder.KnownFields(true)
	if decoder.Decode(&page) != nil || decoder.Decode(new(any)) != io.EOF {
		return fail("invalid_frontmatter", "")
	}
	valid := func(s string, max int, required bool) bool {
		return len(s) <= max && (!required || strings.TrimSpace(s) != "")
	}
	if bodyOffset := 3 + end + 5; bodyOffset < len(text) {
		page.Body = text[bodyOffset:]
	}
	if page.Goals == nil {
		page.Goals = []startGoal{}
	}
	if !valid(page.Title, 256, true) {
		return fail("invalid_page_fields", "title")
	}
	if !valid(page.Body, 16384, false) {
		return fail("invalid_page_fields", "body")
	}
	if len(page.Goals) > 8 {
		return fail("invalid_page_fields", "goals")
	}
	for i := range page.Goals {
		goal := &page.Goals[i]
		path := "goals[" + strconv.Itoa(i) + "]."
		if goal.Guide != "" && goal.Guide != "none" {
			return fail("invalid_goal_fields", path+"guide")
		}
		if goal.Guide == "none" {
			// An explicit opt-out ignores stale guide copy, never infers intent
			// from missing fields on an ordinary goal.
			goal.When, goal.What, goal.Steps = "", "", nil
		}
		for _, field := range []struct {
			name, value string
			max         int
		}{
			{"title", goal.Title, 256}, {"when", goal.When, 1024}, {"what", goal.What, 2048}, {"prompt", goal.Prompt, 2048},
		} {
			required := goal.Guide != "none" || field.name == "title" || field.name == "prompt"
			if !valid(field.value, field.max, required) {
				return fail("invalid_goal_fields", path+field.name)
			}
		}
		if (goal.Guide != "none" && len(goal.Steps) < 1) || len(goal.Steps) > 8 {
			return fail("invalid_goal_fields", path+"steps")
		}
		for j, step := range goal.Steps {
			if !valid(step, 1024, true) {
				return fail("invalid_step", path+"steps["+strconv.Itoa(j)+"]")
			}
		}
		if goal.Start != "" && goal.Start != "immediate" {
			return fail("invalid_goal_fields", path+"start")
		}
		if node := goal.ModelYAML; node.Kind != 0 {
			if node.Kind != yaml.ScalarNode || node.ShortTag() != "!!str" || !scheduleModel.MatchString(node.Value) {
				return fail("invalid_goal_fields", path+"model")
			}
			goal.Model, goal.ModelYAML = node.Value, yaml.Node{}
		}
		if node := goal.ThinkingYAML; node.Kind != 0 {
			if goal.Model == "" || node.Kind != yaml.ScalarNode || node.ShortTag() != "!!str" || node.Value == "" || !validThinking(node.Value) {
				return fail("invalid_goal_fields", path+"thinking")
			}
			goal.Thinking, goal.ThinkingYAML = node.Value, yaml.Node{}
		}
		if goal.Name != "" && !validTitle(goal.Name) {
			return fail("invalid_goal_fields", path+"name")
		}
		if goal.Skill != "" && (!piCommandName.MatchString(goal.Skill) || len(goal.Skill) > 122 || strings.Contains(goal.Skill, ":")) {
			return fail("invalid_skill", path+"skill")
		}
	}
	return &page, nil
}

func installStartPageSkill(dir string) (string, error) {
	path := filepath.Join(dir, "open-habitat-start-page", "SKILL.md")
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return "", err
	}
	return path, os.WriteFile(path, startPageSkill, 0600)
}
