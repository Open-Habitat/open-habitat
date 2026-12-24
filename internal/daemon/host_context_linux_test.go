//go:build linux

package daemon

import (
	"go/ast"
	"go/parser"
	"go/token"
	"strconv"
	"strings"
	"testing"
)

// This is a documentation contract, not a source-shape assertion about runtime
// behavior. Removing a service advertised to the agent must prompt a guide
// review. Native provider tests separately prove the guide reaches the model;
// the service suites prove behavior. Route names and handler refactors remain
// free to change together with this small contract.
func TestHostContextCapabilitiesHaveRoutes(t *testing.T) {
	// Worktrees and Trash share the workspace route. Keep their advertised
	// operations tied to the actual dispatcher, not just the shared mount.
	for _, action := range []string{"worktree_list", "worktree_remove"} {
		if !worktreeAction(action) {
			t.Fatalf("advertised worktree operation %s disappeared", action)
		}
	}
	for _, action := range []string{"delete", "trash_list", "trash_restore", "trash_delete"} {
		if !deletionAction(action) {
			t.Fatalf("advertised Trash operation %s disappeared", action)
		}
	}
	for _, tc := range []struct {
		section, file, route string
	}{
		{"Workspaces", "handoff_linux.go", "WorkspacePath"},
		{"Workspaces", "handoff_linux.go", "RepoClonesPath"},
		{"Conversations", "handoff_linux.go", "/api/v1/conversations"},
		{"Conversations", "handoff_linux.go", "/api/v1/agents/"},
		{"Worktree agents", "handoff_linux.go", "WorkspacePath"},
		{"Editor and shell", "handoff_linux.go", "EditorStartPath"},
		{"Editor and shell", "handoff_linux.go", "TerminalsPath"},
		{"Integrations", "handoff_linux.go", "integrations.ListPath"},
		{"Trash and storage", "handoff_linux.go", "WorkspacePath"},
		{"Trash and storage", "../gateway/server.go", "/api/v1/account/storage"},
	} {
		t.Run(tc.section+"/"+tc.route, func(t *testing.T) {
			if !strings.Contains(hostContext, "## "+tc.section+"\n") {
				t.Fatal("guide section missing; review the advertised capabilities")
			}
			file, err := parser.ParseFile(token.NewFileSet(), tc.file, nil, 0)
			if err != nil {
				t.Fatal(err)
			}
			mounted := false
			ast.Inspect(file, func(node ast.Node) bool {
				call, ok := node.(*ast.CallExpr)
				if !ok || len(call.Args) < 2 {
					return true
				}
				method, ok := call.Fun.(*ast.SelectorExpr)
				if !ok || (method.Sel.Name != "Handle" && method.Sel.Name != "HandleFunc") {
					return true
				}
				if routeName(call.Args[0]) == tc.route {
					mounted = true
				}
				return true
			})
			// Editor and integration registrations use a range over a route
			// slice. Match only a slice whose value is actually mounted.
			ast.Inspect(file, func(node ast.Node) bool {
				loop, ok := node.(*ast.RangeStmt)
				if !ok || loop.Value == nil {
					return true
				}
				paths, ok := loop.X.(*ast.CompositeLit)
				if !ok {
					return true
				}
				contains := false
				for _, path := range paths.Elts {
					contains = contains || routeName(path) == tc.route
				}
				if contains {
					ast.Inspect(loop.Body, func(node ast.Node) bool {
						call, ok := node.(*ast.CallExpr)
						if ok && len(call.Args) >= 2 {
							method, ok := call.Fun.(*ast.SelectorExpr)
							if ok && method.Sel.Name == "Handle" && routeName(call.Args[0]) == routeName(loop.Value) {
								mounted = true
							}
						}
						return true
					})
				}
				return true
			})
			if !mounted {
				t.Fatalf("advertised %s route %s disappeared; update the host guide", tc.section, tc.route)
			}
		})
	}
}

func routeName(expr ast.Expr) string {
	switch e := expr.(type) {
	case *ast.Ident:
		return e.Name
	case *ast.SelectorExpr:
		return routeName(e.X) + "." + e.Sel.Name
	case *ast.BasicLit:
		value, _ := strconv.Unquote(e.Value)
		return value
	}
	return ""
}

// The model must be told both how to find sibling sources and how to arrange
// completion delivery; merely advertising worktrees leaves the cross-repo
// workflow undiscoverable. Runtime tests exercise these native routes.
func TestHostContextCrossWorkspaceGuidance(t *testing.T) {
	for _, want := range []string{"List `~/src`", "../api/", "cd ~/src/api && taskfleet run create", "creator-session attribution", "taskfleet run wait <run-id> --output json", "turn", "wakes you", "asked: true", "taskfleet run answer <run-id> --ask <id>", "taskfleet run escalate <run-id> --ask <id>", "--decided-by person"} {
		if !strings.Contains(hostContext, want) {
			t.Errorf("missing cross-workspace guidance: %s", want)
		}
	}
}

// The browser opens `~/src/<workspace>/path:line` links into the person's
// other workspaces; the guide must teach that form instead of naming the
// workspace in words.
func TestHostContextCrossWorkspaceFileLinks(t *testing.T) {
	guide := strings.Join(strings.Fields(hostContext), " ")
	if !strings.Contains(guide, "`~/src/<workspace>/path:42`") {
		t.Error("guide does not teach the cross-workspace file link form")
	}
	if strings.Contains(guide, "named in words.") || strings.Contains(guide, "path does not open") || strings.Contains(guide, "cannot open here") {
		t.Error("guide still says other workspaces' files cannot be linked")
	}
	// Any file the person can read links by its absolute or home path.
	if !strings.Contains(guide, "Any other file the person can read can be linked by its absolute or `~/` path") {
		t.Error("guide does not teach linking any readable file")
	}
}

// Teach the exception, not an extra command on every progress turn.
func TestHostContextRunningSection(t *testing.T) {
	guide := strings.Join(strings.Fields(hostContext), " ")
	for _, want := range []string{
		"verified live waits",
		"A wake-only turn defaults to",
		"effective_section",
		"open-habitat agent section update --current --section yours --json",
		"with the `open_questions` tool",
		"Choose `yours` before your final reply if you have a separate offer or result",
		"Write updates for someone who may read them together",
		"Ask once; repeat only a changed or blocking question",
		"Never announce read status, treat it as approval, or suppress an important warning",
	} {
		if !strings.Contains(guide, want) {
			t.Errorf("missing rail guidance: %s", want)
		}
	}
	for _, context := range []string{hostContext, helpersContext} {
		if strings.Contains(context, "set the conversation `running`") {
			t.Error("wait recipe still requires an explicit running choice")
		}
	}
}

// Shared-path advice must distinguish the daemon's temporary directories from
// the home and workspaces visible to terminals and user-manager workers.
func TestHostContextSharedFileGuidance(t *testing.T) {
	guide := strings.Join(strings.Fields(hostContext), " ")
	for _, want := range []string{
		"Your `/tmp` and `/var/tmp` are private to the daemon",
		"not shared with the person's terminal, Taskfleet workers or SSH sessions",
		"Put files the person or another process should use in the home directory or a workspace instead",
		"Write its output to a file in the home directory or a workspace",
	} {
		if !strings.Contains(guide, want) {
			t.Errorf("missing shared-file guidance: %s", want)
		}
	}
}

func TestHostContextOfferGuidance(t *testing.T) {
	for _, want := range []string{"Only the person can share", "globe button", "*Julkinen* / *Public*", "Each offer command's `--help` has the limits"} {
		if !strings.Contains(hostContext, want) {
			t.Errorf("missing offer guidance: %s", want)
		}
	}
	for _, stale := range []string{"Jaa linkillä", "The agent skill has the limits"} {
		if strings.Contains(hostContext, stale) {
			t.Errorf("stale offer guidance: %s", stale)
		}
	}
}

// A key made inside the command is lost with its shell, and a retry with a new
// key publishes a second card; the guide keeps the key, says where the list
// is checked first and where every offer reports persistence.
func TestHostContextKeepsIdempotencyKeys(t *testing.T) {
	guide := strings.Join(strings.Fields(hostContext), " ")
	for _, want := range []string{
		`KEY=$(cat /proc/sys/kernel/random/uuid); echo "key $KEY"`,
		`--idempotency-key "$KEY" --text`,
		"notice list --current",
		"`view list` or `file list`",
		"data.result.notice.persistence",
		"data.result.offer.persistence",
	} {
		if !strings.Contains(guide, want) {
			t.Errorf("missing key guidance: %s", want)
		}
	}
	for _, stale := range []string{`--idempotency-key "$(`, "--idempotency-key UUID"} {
		if strings.Contains(guide, stale) {
			t.Errorf("guide makes or names a key inline: %s", stale)
		}
	}
}

// The guide says a waiting message can be quoted and that the result must be
// printed whole for the browser and a later quote to read it.
func TestHostContextAgentMessageQuoteGuidance(t *testing.T) {
	guide := strings.Join(strings.Fields(hostContext), " ")
	for _, want := range []string{
		"A waiting message (still pending, queued or held for Pi) can be quoted too",
		"Print the command's result whole, without filtering it (no `jq`, `head` or `grep`)",
		"both the view and a later `--quote` read the message from that printed result",
	} {
		if !strings.Contains(guide, want) {
			t.Errorf("missing agent message quote guidance: %s", want)
		}
	}
}

// Every conversation launch gets the helper recipe; auxiliary launches do not.
func TestLaunchContextHelperRecipe(t *testing.T) {
	home := t.TempDir()
	if got := launchContext(home, ""); got != hostContext {
		t.Fatal("helper recipe given to an auxiliary launch")
	}
	got := launchContext(home, "ws_0123456789")
	if !strings.HasPrefix(got, hostContext) || !strings.Contains(got, "\n## Helpers\n") {
		t.Fatal("helper recipe missing for a new account")
	}
	for _, want := range []string{"--resident --name", "resident_name_in_use", "48 bytes", "round_reported: true", "taskfleet run interrupt <name>", "round_interrupted: true", "taskfleet run land <run-id>", "taskfleet run message <run-id>", "taskfleet run merge <run-id>", "taskfleet run list --creator-session current --json", "archives this conversation"} {
		if !strings.Contains(helpersContext, want) {
			t.Errorf("helper recipe lacks %q", want)
		}
	}
}

// How other people's messages reach the agent is told only while the
// person has the multiplayer switch on, and never to an auxiliary launch.
func TestLaunchContextMultiplayer(t *testing.T) {
	home := t.TempDir()
	conversationContext := hostContext + helpersContext + agentTitleContext
	if got := launchContext(home, "ws_0123456789"); got != conversationContext {
		t.Fatal("conversation without multiplayer should still get title guidance")
	}
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{MultiplayerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	if got := launchContext(home, ""); got != hostContext {
		t.Fatal("multiplayer context given to an auxiliary launch")
	}
	if got := launchContext(home, "ws_0123456789"); got != conversationContext+multiplayerContext || !strings.Contains(got, "oh-participant-message") {
		t.Fatal("multiplayer context missing with the switch on")
	}
}
