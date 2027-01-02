//go:build linux

package integrations

import (
	"github.com/open-habitat/open-habitat/internal/msmcp"

	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"
)

// These remain outside the approved surface, particularly batch, which could
// bypass the individual tools' scope and confirmation checks.
var microsoftExcludedFileTools = []string{
	"delete-drive-item-permission", "create-drive-item-preview", "graph-batch",
}

// The pinned server's mail, calendar and contacts presets name these too, but
// they stay outside the Outlook surface: the sign-in tools belong to Settings,
// skipping Deleted Items is a permanent deletion no agent is offered, and
// list-rooms is a read not placed in an area. New-message and reply drafts
// go through the keyed command, not the native unkeyed tools.
var microsoftExcludedOutlookTools = slices.Concat(msmcp.SignIn, []string{
	"delete-mail-message-skip-deleted-items", "list-rooms", "create-draft-email", "create-reply-draft",
})

// The level's files grant is the one the server may request: write levels
// name the ReadWrite.All permissions they consented to, read levels the
// Read.All ones, never the narrow Files.Read the upstream metadata names.
func TestMicrosoftMCPArgsPerLevel(t *testing.T) {
	enabled := regexp.MustCompile(microsoftMCPTools)
	for level, files := range map[Level]string{
		LevelFull:   "Files.ReadWrite.All Sites.ReadWrite.All",
		LevelNoSend: "Files.ReadWrite.All Sites.ReadWrite.All",
		LevelDrafts: "Files.Read.All Sites.Read.All",
		LevelRead:   "Files.Read.All Sites.Read.All",
	} {
		consented := strings.Fields(microsoftLevelScopes[level])
		allowed := microsoftAllowed(microsoftGranted(consented))
		if !strings.Contains(allowed, " "+files+" ") {
			t.Errorf("%s: allowed %q lacks %q", level, allowed, files)
		}
		for _, s := range strings.Fields(allowed) {
			if !slices.Contains(consented, s) {
				t.Errorf("%s: allowed names %s, which the level's application does not hold", level, s)
			}
		}
		args := microsoftMCPArgs(allowed)
		if !slices.Equal(args, []string{"--org-mode", "--enabled-tools", microsoftMCPTools, "--allowed-scopes", allowed}) {
			t.Errorf("%s: %q", level, args)
		}
	}
	for _, name := range slices.Concat(microsoftOutlookTools, microsoftFileTools, microsoftFileWriteTools) {
		if !enabled.MatchString(name) {
			t.Errorf("%s not enabled", name)
		}
	}
	for _, name := range microsoftExcludedFileTools {
		if enabled.MatchString(name) {
			t.Errorf("write tool %s enabled", name)
		}
	}
	// A grant without files leaves the file tools to --allowed-scopes to hide.
	if got := microsoftAllowed(microsoftGranted([]string{"User.Read", "Mail.Read"})); got != "User.Read Mail.Read" {
		t.Error(got)
	}
}

// writeMicrosoftRegistration writes the account's Pi registration as an
// earlier or the current release would have.
func writeMicrosoftRegistration(t *testing.T, env Env, address string, args []string) {
	t.Helper()
	writeMicrosoftRegistrationAt(t, env, address, testTenant, args)
}

func writeMicrosoftRegistrationAt(t *testing.T, env Env, address, tenant string, args []string) {
	t.Helper()
	server := map[string]any{"mcpServers": map[string]any{microsoftPlainServer(address): map[string]any{
		"command": "/x", "args": args,
		"env": map[string]string{"MS365_MCP_CLIENT_ID": "00000000-0000-0000-0000-000000000001", "MS365_MCP_TENANT_ID": tenant, "MS365_MCP_TOKEN_CACHE_PATH": microsoftTestCache(env, address)},
	}}}
	data, _ := json.Marshal(server)
	if err := os.MkdirAll(filepath.Join(env.Home, ".pi/agent"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(env.Home, ".pi/agent/mcp.json"), data, 0600); err != nil {
		t.Fatal(err)
	}
}

// The skill tells the agent to search and fetch only when the registration
// offers the file tools: a files grant and the current tool list.
func TestMicrosoftSearchSkill(t *testing.T) {
	const address = "person@example.test"
	outlook := "User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Contacts.ReadWrite"
	for _, tc := range []struct {
		name   string
		args   []string
		search bool
		write  bool
	}{
		{"files", microsoftMCPArgs(outlook + " Files.Read.All Sites.Read.All"), true, false},
		{"sites only", microsoftMCPArgs(outlook + " Sites.Read.All"), true, false},
		{"write files", microsoftMCPArgs(outlook + " Files.ReadWrite.All"), true, true},
		{"write sites", microsoftMCPArgs(outlook + " Sites.ReadWrite.All"), true, true},
		{"outlook only", microsoftMCPArgs(outlook), false, false},
		{"earlier release", []string{"--preset", "mail,calendar,contacts", "--allowed-scopes", outlook + " Files.ReadWrite.All"}, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			env := microsoftEnv(t)
			writeMicrosoftRegistration(t, env, address, tc.args)
			body := (&microsoft{}).Skill(env, address).Body
			for _, want := range []string{
				"Outlook mail, calendars, contacts and Microsoft 365 files are reached",
				"`search-query` with the entity type `driveItem`",
				"every SharePoint site and team, followed or not, and files shared with the person",
				"`download-bytes-to-file` (path `/drives/{driveId}/items/{itemId}/content`) to `~/cloud/microsoft-fetched/person@example.test/`",
				"A recursive grep or find over `~/cloud/` as a whole is the thing to avoid",
				"use its exact active path from Settings › Data for agents",
				"A stopped or archived folder is no longer synced",
			} {
				if strings.Contains(body, want) != tc.search {
					t.Errorf("search %v, but %q in body:\n%s", tc.search, want, body)
				}
			}
			// The instructions must not offer unavailable writes or tell a
			// writable account that it must upload manually in the browser.
			for _, tool := range slices.Concat(microsoftFileWriteTools, []string{msmcp.UploadTool}) {
				// Legacy sessions remain callable, but only the managed tool
				// belongs in the guide for new files.
				if strings.Contains(body, "`"+tool+"`") != (tc.write && tool != "create-upload-session") {
					t.Errorf("%s: wrong write guidance for %s", tc.name, tool)
				}
			}
			// Conditional pin guidance does not imply a legacy library is synced.
			if strings.Contains(body, "Synced directories:") || strings.Contains(body, "~/cloud/onedrive") {
				t.Error(body)
			}
			if !tc.search && (!strings.Contains(body, "`ms-mail`") || strings.Contains(body, "`ms-files`")) {
				t.Error(body)
			}
			rendered := string(renderSkill([]SkillAccount{(&microsoft{}).Skill(env, address)}))
			if strings.Contains(rendered, "%!") {
				t.Fatal(rendered)
			}
		})
	}
}

// A registration an earlier release wrote follows the current tool list with
// the tenant's current grant; an outage leaves it to the next check, and a
// refused grant keeps its Outlook scopes until the next sign-in.
func TestMicrosoftOutdatedRegistrationAligns(t *testing.T) {
	const address = testName
	outlook := "User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Contacts.ReadWrite"
	for _, tc := range []struct {
		name, reply, allowed, tenant string
		err                          error
	}{
		{"granted", `{"state":"ok","scopes":["openid","User.Read","Mail.ReadWrite","Mail.Send","Calendars.ReadWrite","Contacts.ReadWrite","Files.ReadWrite.All","Sites.ReadWrite.All"]}`, outlook + " Files.ReadWrite.All Sites.ReadWrite.All", testTenant, nil},
		{"read files", `{"state":"ok","scopes":["User.Read","Mail.Read","Files.Read.All","Sites.Read.All"]}`, "User.Read Mail.Read Files.Read.All Sites.Read.All", testTenant, nil},
		{"shared reads require reconnect", `{"state":"ok","scopes":["User.Read","Mail.Read","Mail.Read.Shared","Files.Read.All"]}`, "User.Read Mail.Read Files.Read.All", testTenant, nil},
		{"refused", `{"state":"refused"}`, outlook, testTenant, nil},
		{"unreachable", `{"state":"unreachable"}`, "", testTenant, ServerUnreachable},
	} {
		t.Run(tc.name, func(t *testing.T) {
			env := microsoftEnv(t)
			m := &microsoft{}
			writeMicrosoftRegistrationAt(t, env, address, tc.tenant, []string{"--preset", "mail,calendar,contacts", "--allowed-scopes", outlook})
			cache := filepath.Join(env.Home, microsoftMCPDir, address)
			if err := os.MkdirAll(cache, 0700); err != nil {
				t.Fatal(err)
			}
			os.WriteFile(filepath.Join(cache, ".token-cache.json"), []byte("native"), 0600)
			os.WriteFile(filepath.Join(env.Home, "mcp-status-result"), []byte(tc.reply), 0600)
			if !m.Misaligned(env, address) {
				t.Fatal("earlier registration not seen")
			}
			before, _ := os.ReadFile(filepath.Join(env.Home, ".pi/agent/mcp.json"))
			if err := m.Align(context.Background(), env, address, func() { t.Error("sync stopped") }); !errors.Is(err, tc.err) {
				t.Fatal(err)
			}
			if tc.err != nil {
				if after, _ := os.ReadFile(filepath.Join(env.Home, ".pi/agent/mcp.json")); string(after) != string(before) || !m.Misaligned(env, address) {
					t.Fatalf("registered during an outage:\n%s", after)
				}
				return
			}
			if _, registered := registeredEntry(t, env, address); registered[microsoftAllowedEnv] != tc.allowed {
				t.Fatalf("registration: %v", registered)
			}
			if b, err := microsoftBinding(env, address); err != nil || !slices.Equal(b.Args, microsoftMCPArgs(tc.allowed)) {
				t.Fatalf("binding: %+v %v", b, err)
			}
			if m.Misaligned(env, address) {
				t.Fatal("still misaligned")
			}
		})
	}
	// A current single entry only changes form (TestMicrosoftSingleEntryMigrates);
	// current area entries are left alone.
	env := microsoftEnv(t)
	writeMicrosoftRegistration(t, env, address, microsoftMCPArgs(outlook+" Files.Read.All"))
	if n, err := microsoftReadNative(env, address); err != nil || n.mcpOutdated() || !n.mcpReshape {
		t.Fatalf("current single entry: %+v %v", n, err)
	}
	if err := microsoftRegister(context.Background(), env, *env.Config.Microsoft, address, outlook+" Files.Read.All", microsoftPin{username: microsoftAddressOf(address)}, false, false); err != nil {
		t.Fatal(err)
	}
	if (&microsoft{}).Misaligned(env, address) {
		t.Fatal("current registration misaligned")
	}
}

// The pinned server, with the build's scope patch, offers writes only for
// writable grants and reads at every file level; it requests only
// the permissions the level's application holds; and its Outlook tools are
// the same as the presets an earlier release enabled. Set
// OH_TEST_MICROSOFT_RUNTIME to a built integrations payload's runtime/.
func TestMicrosoftMCPToolsPinnedServer(t *testing.T) {
	runtime := os.Getenv("OH_TEST_MICROSOFT_RUNTIME")
	if runtime == "" {
		t.Skip("OH_TEST_MICROSOFT_RUNTIME not set")
	}
	node := filepath.Join(runtime, "bin/node")
	server := filepath.Join(runtime, "bin/ms-365-mcp-server")
	home := t.TempDir()
	env := []string{"HOME=" + home, "PATH=/usr/bin:/bin", "MS365_MCP_CLIENT_ID=00000000-0000-0000-0000-000000000001", "MS365_MCP_TENANT_ID=" + testTenant,
		"MS365_MCP_USE_KEYTAR=false", "MS365_MCP_TOKEN_CACHE_PATH=" + filepath.Join(home, ".token-cache.json"), "MS365_MCP_SELECTED_ACCOUNT_PATH=" + filepath.Join(home, ".selected-account.json")}

	fixture := exec.Command(node, "testdata/microsoft-file-writes.mjs", runtime, microsoftMCPTools)
	fixture.Env = env
	if out, err := fixture.CombinedOutput(); err != nil {
		t.Fatalf("pinned write adapters: %v\n%s", err, out)
	}

	presets := exec.Command(node, "--input-type=module", "-e", fmt.Sprintf("import {getCombinedPresetPattern} from %q; console.log(getCombinedPresetPattern(['mail','calendar','contacts']))",
		filepath.Join(runtime, "node_modules/@softeria/ms-365-mcp-server/dist/tool-categories.js")))
	presets.Env = env
	out, err := presets.Output()
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, group := range regexp.MustCompile(`\^\(\?:([^)]*)\)\$`).FindAllStringSubmatch(string(out), -1) {
		for _, n := range strings.Split(group[1], "|") {
			if !slices.Contains(names, n) && !slices.Contains(microsoftExcludedOutlookTools, n) {
				names = append(names, n)
			}
		}
	}
	slices.Sort(names)
	if want := slices.Sorted(slices.Values(microsoftOutlookTools)); !slices.Equal(names, want) {
		t.Fatalf("the pinned presets changed; review microsoftOutlookTools:\n%q", names)
	}

	deltaTools := []string{"list-mail-folder-messages-delta", "list-calendar-events-delta", "list-calendar-view-delta"}
	tools := func(args []string, refused ...string) []string {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, server, args...)
		cmd.Env = env
		stdin, _ := cmd.StdinPipe()
		stdout, _ := cmd.StdoutPipe()
		if err := cmd.Start(); err != nil {
			t.Fatal(err)
		}
		defer func() { stdin.Close(); _ = cmd.Wait() }()
		fmt.Fprintln(stdin, `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"t","version":"1"}}}`)
		fmt.Fprintln(stdin, `{"jsonrpc":"2.0","method":"notifications/initialized"}`)
		fmt.Fprintln(stdin, `{"jsonrpc":"2.0","id":2,"method":"tools/list"}`)
		lines := bufio.NewScanner(stdout)
		lines.Buffer(nil, 16<<20)
		for lines.Scan() {
			var reply struct {
				ID     int `json:"id"`
				Result struct {
					Tools []struct {
						Name        string `json:"name"`
						InputSchema struct {
							Properties map[string]struct {
								Type string `json:"type"`
							} `json:"properties"`
							Required []string `json:"required"`
						} `json:"inputSchema"`
					} `json:"tools"`
				} `json:"result"`
			}
			if json.Unmarshal(lines.Bytes(), &reply) == nil && reply.ID == 2 {
				var out []string
				for _, tool := range reply.Result.Tools {
					out = append(out, tool.Name)
					props, required := tool.InputSchema.Properties, tool.InputSchema.Required
					if tool.Name == "update-mail-message" && (props["If-Match"].Type != "string" || slices.Contains(required, "If-Match")) {
						t.Error("update-mail-message must offer an optional If-Match header")
					}
					if !slices.Contains(deltaTools, tool.Name) {
						continue
					}
					for _, cursor := range []string{"token", "skiptoken"} {
						if props[cursor].Type != "string" || slices.Contains(required, cursor) {
							t.Errorf("%s: %s must be an optional string cursor", tool.Name, cursor)
						}
					}
					if tool.Name == deltaTools[0] {
						for _, removed := range []string{"search", "skip", "count"} {
							if _, present := props[removed]; present {
								t.Errorf("%s: offers ignored argument %s", tool.Name, removed)
							}
						}
					} else if slices.Contains(required, "startDateTime") || slices.Contains(required, "endDateTime") {
						t.Errorf("%s: resuming with a cursor must not require dates", tool.Name)
					}
				}
				slices.Sort(out)
				for _, name := range refused {
					call, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": map[string]any{"name": name, "arguments": map[string]any{"driveId": "drive-A", "driveItemId": "item-B", "body": map[string]any{}}}})
					fmt.Fprintln(stdin, string(call))
					var denied struct {
						ID     int `json:"id"`
						Result struct {
							IsError bool `json:"isError"`
							Content []struct {
								Text string `json:"text"`
							} `json:"content"`
						} `json:"result"`
					}
					for lines.Scan() {
						if json.Unmarshal(lines.Bytes(), &denied) == nil && denied.ID == 3 {
							break
						}
					}
					if denied.ID != 3 || !denied.Result.IsError || len(denied.Result.Content) != 1 || !strings.Contains(denied.Result.Content[0].Text, "Tool "+name+" is not available in this server configuration") {
						t.Fatalf("%s: unavailable tool did not refuse dispatch: %s", name, lines.Text())
					}
				}
				return out
			}
		}
		t.Fatal("no tools/list reply", args)
		return nil
	}
	// Even if an existing grant carries Tasks.ReadWrite, a new upstream To Do
	// delta tool must not become visible or callable without explicit approval.
	const todoDelta = "list-todo-task-lists-delta"
	offered := tools(microsoftMCPArgs("User.Read Mail.Read Calendars.Read Tasks.ReadWrite"), todoDelta)
	for _, name := range deltaTools {
		if !slices.Contains(offered, name) {
			t.Errorf("%s not offered with a read grant", name)
		}
	}
	if slices.Contains(offered, todoDelta) {
		t.Errorf("unapproved To Do tool %s offered", todoDelta)
	}

	// The native server and the daemon both have an exact shared-mail
	// surface. Even a full personal grant must not expose shared tools.
	for _, scopes := range []string{microsoftLevelScopes[LevelFull], "User.Read Mail.Read Mail.Read.Shared", "User.Read Mail.Read.Shared"} {
		want := strings.Contains(scopes, msmcp.SharedMailScope)
		refused := []string{"send-shared-mailbox-mail", "update-shared-mailbox-message", "create-shared-mailbox-draft", "create-draft-email", "create-reply-draft"}
		if !want {
			refused = append(refused, msmcp.SharedMailTools...)
		}
		offered := tools(microsoftMCPArgs(scopes), refused...)
		for _, name := range offered {
			if strings.Contains(name, "shared-mailbox") && !slices.Contains(msmcp.SharedMailTools, name) {
				t.Errorf("unapproved shared-mail tool %s", name)
			}
		}
		for _, name := range msmcp.SharedMailTools {
			if slices.Contains(offered, name) != want {
				t.Errorf("%s: unexpected availability of %s", scopes, name)
			}
		}
		if slices.Contains(offered, "list-mail-folders") != (scopes != "User.Read Mail.Read.Shared") {
			t.Errorf("%s: shared scope changed personal mail availability", scopes)
		}
	}

	// Teams: a grant of one read scope offers that half's reads and search,
	// sending needs its send scope, and an organisation that consented
	// before Teams messages (the names of teams alone) gets none of the
	// message tools. list-chat-members runs on Chat.Read (the build's patch;
	// the server's own ChatMember.Read needs an administrator).
	for _, c := range []struct {
		scopes          string
		offered, absent []string
	}{
		{"User.Read Team.ReadBasic.All Channel.ReadBasic.All", nil, append([]string{"list-chats", "list-chat-messages", "list-channel-messages", "list-chat-members", "search-query"}, microsoftTeamsSendTools...)},
		{"User.Read Chat.Read", []string{"list-chats", "get-chat", "list-chat-members", "list-chat-messages", "get-chat-message", "search-query"}, append([]string{"list-channel-messages"}, microsoftTeamsSendTools...)},
		{"User.Read Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All", []string{"list-joined-teams", "list-team-channels", "list-channel-messages", "list-channel-message-replies", "search-query"}, append([]string{"list-chat-messages"}, microsoftTeamsSendTools...)},
		{"User.Read Chat.Read ChatMessage.Send", []string{"send-chat-message"}, []string{"send-channel-message", "reply-to-channel-message"}},
	} {
		offered := tools(microsoftMCPArgs(c.scopes))
		for _, name := range c.offered {
			if !slices.Contains(offered, name) {
				t.Errorf("%s: %s not offered", c.scopes, name)
			}
		}
		for _, name := range c.absent {
			if slices.Contains(offered, name) {
				t.Errorf("%s: %s offered", c.scopes, name)
			}
		}
	}
	// Either broad write grant suffices; neither a read-only nor an absent
	// files grant exposes any mutator, regardless of the application name.
	for _, scopes := range []string{"Files.ReadWrite.All", "Sites.ReadWrite.All", "Files.Read.All Sites.Read.All", "User.Read"} {
		want := strings.Contains(scopes, "ReadWrite")
		var refused []string
		if !want {
			refused = microsoftFileWriteTools
		}
		offered := tools(microsoftMCPArgs(scopes), refused...)
		for _, name := range microsoftFileWriteTools {
			if slices.Contains(offered, name) != want {
				t.Errorf("%s: unexpected availability of %s", scopes, name)
			}
		}
	}
	for _, level := range microsoftLevels {
		consented := strings.Fields(microsoftLevelScopes[level])
		allowed := microsoftAllowed(microsoftGranted(consented))
		offered := tools(microsoftMCPArgs(allowed))
		for _, name := range microsoftFileTools {
			if !slices.Contains(offered, name) {
				t.Errorf("%s: %s not offered", level, name)
			}
		}
		for _, name := range microsoftFileWriteTools {
			want := level == LevelFull || level == LevelNoSend
			if slices.Contains(offered, name) != want {
				t.Errorf("%s: write tool %s offered = %v, want %v", level, name, !want, want)
			}
		}
		for _, name := range microsoftExcludedFileTools {
			if slices.Contains(offered, name) {
				t.Errorf("%s: excluded tool %s offered", level, name)
			}
		}
		// Every level reads Teams; only the full one sends.
		for _, name := range microsoftTeamsTools {
			if !slices.Contains(offered, name) {
				t.Errorf("%s: Teams tool %s not offered", level, name)
			}
		}
		for _, name := range microsoftTeamsSendTools {
			if want := level == LevelFull; slices.Contains(offered, name) != want {
				t.Errorf("%s: Teams send tool %s offered = %v, want %v", level, name, !want, want)
			}
		}
		// Every tool the account's level offers sits in an area (ADR 0039);
		// only the sign-in tools are in none.
		for _, name := range offered {
			placed := slices.Contains(msmcp.SignIn, name)
			for _, area := range msmcp.Areas {
				placed = placed || slices.Contains(area.Tools, name)
			}
			if !placed {
				t.Errorf("%s: %s is in no Microsoft area", level, name)
			}
		}

		// The Outlook surface is what the earlier preset arguments gave, plus
		// two reads: organisation mode adds free/busy (get-schedule), and the
		// scope-free get-download-url fails without a files grant.
		outlook := microsoftAllowed(microsoftGranted(slices.DeleteFunc(slices.Clone(consented), func(s string) bool {
			return strings.HasPrefix(s, "Files.") || strings.HasPrefix(s, "Sites.") || slices.Contains(microsoftTeamsScopeNames, s)
		})))
		before := append(tools([]string{"--preset", "mail,calendar,contacts", "--allowed-scopes", outlook}), "get-download-url", "get-schedule")
		before = slices.DeleteFunc(before, func(n string) bool { return slices.Contains(microsoftExcludedOutlookTools, n) })
		slices.Sort(before)
		if now := tools(microsoftMCPArgs(outlook)); !slices.Equal(before, now) {
			t.Errorf("%s: Outlook tools changed:\n%q\n%q", level, before, now)
		}

		cmd := exec.Command(server, append(microsoftMCPArgs(allowed), "--list-permissions")...)
		cmd.Env = env
		data, err := cmd.Output()
		if err != nil {
			t.Fatal(err)
		}
		var permissions struct {
			Effective []string `json:"effectivePermissions"`
		}
		if err := json.Unmarshal(data, &permissions); err != nil {
			t.Fatal(err, string(data))
		}
		for _, s := range permissions.Effective {
			if !slices.Contains(consented, s) {
				t.Errorf("%s: the server would request %s, which the level's application does not hold", level, s)
			}
		}
		if !slices.ContainsFunc(permissions.Effective, func(s string) bool { return strings.HasPrefix(s, "Files.") }) {
			t.Errorf("%s: no files permission requested: %q", level, permissions.Effective)
		}
	}
}
