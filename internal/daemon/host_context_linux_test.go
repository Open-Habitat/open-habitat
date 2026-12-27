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
		{"Files and places", "handoff_linux.go", "WorkspacePath"},
		{"Files and places", "handoff_linux.go", "RepoClonesPath"},
		{"Files and places", "handoff_linux.go", "EditorStartPath"},
		{"Files and places", "handoff_linux.go", "TerminalsPath"},
		{"Files and places", "../gateway/server.go", "/api/v1/account/storage"},
		{"The person's other conversations", "handoff_linux.go", "/api/v1/agents/"},
		{"Worktrees and Taskfleet workers", "handoff_linux.go", "WorkspacePath"},
		{"Connected accounts and secrets", "handoff_linux.go", "integrations.ListPath"},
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

// Every launch delivers each whole part in order, with the person's interface
// last. The interfaces of the guide and the conditional parts are the files
// embedded above, so a dropped or reordered part changes this exact text.
func TestLaunchTextComposition(t *testing.T) {
	home := t.TempDir()
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Language: "ja"}); err != nil {
		t.Fatal(err)
	}
	interfacePart := interfaceContext(home)
	if !strings.HasPrefix(interfacePart, "\n## The person's interface\n") || !strings.Contains(interfacePart, "あなたの番") {
		t.Fatalf("interface part = %q", interfacePart)
	}
	workspace := "ws_0123456789"
	conversation := hostContext + helpersContext + agentTitleContext + multiplayerContext + questionPagesContext + handoffContext + interfacePart
	if got := personalHandoffContext(home, workspace, false); got != conversation {
		t.Fatal("conversation launch does not carry every whole part in order")
	}
	withoutHandoff := hostContext + helpersContext + agentTitleContext + multiplayerContext + questionPagesContext + interfacePart
	if got := personalHandoffContext(home, workspace, true); got != withoutHandoff {
		t.Fatal("multiplayer launch carries the personal handoff part")
	}
	if got := personalHandoffContext(home, workspace, true); got != withoutHandoff {
		t.Fatal("conversation launch misses or reorders a part")
	}
	if got := personalHandoffContext(home, "", false); got != hostContext+interfacePart {
		t.Fatal("auxiliary launch is not the guide and interface part")
	}
}

func TestLaunchContextConditions(t *testing.T) {
	home := t.TempDir()
	workspace := "ws_0123456789"
	interfacePart := interfaceContext(home)
	if got, want := personalHandoffContext(home, workspace, false), hostContext+helpersContext+agentTitleContext+multiplayerContext+questionPagesContext+handoffContext+interfacePart; got != want {
		t.Fatal("default conversation launch has an unexpected part or order")
	}
	if got, want := personalHandoffContext(home, "", false), hostContext+interfacePart; got != want {
		t.Fatal("auxiliary launch must carry no helper, title or feature part")
	}
	if got, want := personalHandoffContext(home, workspace, true), hostContext+helpersContext+agentTitleContext+multiplayerContext+questionPagesContext+interfacePart; got != want {
		t.Fatal("multiplayer launch carries the personal handoff part")
	}
}
