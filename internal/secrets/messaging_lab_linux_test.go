//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msgmcp"
)

// asLabUser re-runs this test binary in a messaging lab role, as uid:gid
// with no supplementary group and an empty environment.
func asLabUser(uid, gid int, role string, env ...string) *exec.Cmd {
	self, err := os.Executable()
	if err != nil {
		self = os.Args[0]
	}
	cmd := exec.Command(self, "-test.run=^TestMessagingDistinctUIDs$", "-test.count=1")
	cmd.Dir = "/"
	cmd.Env = append([]string{"PATH=/usr/bin:/bin", "SECRETS_UID_CONTAINER=1", "SECRETS_ROLE=" + role}, env...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: uint32(uid), Gid: uint32(gid), Groups: []uint32{}}}
	return cmd
}

const labCtl = "/run/oh-lab/ctl"

// TestMessagingDistinctUIDs runs the installed messaging path under real,
// distinct kernel UIDs in scripts/test-secrets-companion-uids.sh: the
// production companion Run with a fake adapter child, the gateway's typed
// control client, and the agent's MCP tools as the person, another person
// and the gateway.
func TestMessagingDistinctUIDs(t *testing.T) {
	if os.Getenv("SECRETS_UID_CONTAINER") != "1" {
		t.Skip("requires scripts/test-secrets-companion-uids.sh disposable container")
	}
	switch os.Getenv("SECRETS_ROLE") {
	case "messaging-companion":
		if os.Getenv("LISTEN_PID") == "self" {
			os.Setenv("LISTEN_PID", strconv.Itoa(os.Getpid()))
		}
		self, _ := os.Executable()
		// The lab replaces discovery with a fake adapter child.
		discoverMessaging = func() (map[MessagingApp]MessagingRuntime, []MessagingApp) {
			return map[MessagingApp]MessagingRuntime{Signal: {Path: self, Args: []string{"-test.run=^TestFakeMessagingAdapter$", "--", "fake-messaging-adapter", labCtl, "signal"}}}, nil
		}
		ctx, stop := context.WithTimeout(context.Background(), 120*time.Second)
		defer stop()
		if err := Run(ctx, "alice", nil, nil); err != nil {
			t.Fatal("companion refused", err)
		}
		return
	case "messaging-gateway":
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		call := MessagingCall{App: Signal, Operation: os.Getenv("MSG_OP"), Session: os.Getenv("MSG_SESSION")}
		if call.Operation == "select-all" {
			view, err := CallMessagingControl(ctx, "alice", 21001, MessagingCall{App: Signal, Operation: "status", Session: call.Session})
			if err != nil {
				t.Fatal(err)
			}
			call.Operation, call.Generation, call.Chats = "select", view.Generation, []string{}
			for _, c := range view.Chats {
				call.Chats = append(call.Chats, c.ID)
			}
		}
		reply, err := CallMessagingControl(ctx, "alice", 21001, call)
		if err != nil {
			fmt.Printf("LAB {\"refused\":true}\n")
			return
		}
		b, _ := json.Marshal(reply)
		fmt.Printf("LAB %s\n", b)
		return
	case "messaging-agent":
		// The person's own tools, then the companion's state from the
		// same UID: the device keys must stay out of reach.
		var out strings.Builder
		msgmcp.Serve("signal", strings.NewReader(os.Getenv("MSG_RPC")+"\n"), &out)
		for _, line := range strings.Split(strings.TrimSpace(out.String()), "\n") {
			fmt.Printf("LAB %s\n", line)
		}
		for _, dir := range []string{StatePath("alice"), filepath.Join(StatePath("alice"), "messaging")} {
			if _, err := os.ReadDir(dir); !errors.Is(err, os.ErrPermission) {
				t.Fatal("reached the companion's messaging state", dir, err)
			}
		}
		return
	case "control-from-person":
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		if _, err := CallMessagingControl(ctx, "alice", 21001, MessagingCall{App: Signal, Operation: "disconnect", Session: sessionA}); err == nil {
			t.Fatal("a non-gateway UID reached messaging control")
		}
		return
	case "use-denied":
		conn, err := net.DialTimeout("unix", messagingUseSocket("alice"), time.Second)
		if err == nil {
			conn.Close()
			t.Fatal("connected to another person's use socket")
		}
		if !errors.Is(err, os.ErrPermission) {
			t.Fatal("refused for another reason:", err)
		}
		return
	}
	if os.Geteuid() != 0 {
		t.Fatal("container root required")
	}
	const alice, companion, gateway, bob = 21001, 21101, 21900, 21002
	for _, dir := range []string{"/run/open-habitat", "/run/open-habitat/users", "/run/open-habitat/users/alice"} {
		if err := os.MkdirAll(dir, 0710); err != nil {
			t.Fatal(err)
		}
		os.Chown(dir, 0, gateway)
		os.Chmod(dir, 0710)
	}
	state := StatePath("alice")
	os.RemoveAll(state)
	if err := os.MkdirAll(state, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chmod("/var/lib/oh-secrets", 0755)
	os.Chown(state, companion, companion)
	// The broker's use directory as activation leaves it.
	use := filepath.Dir(messagingUseSocket("alice"))
	os.RemoveAll(use)
	if err := os.Mkdir(use, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chown(use, companion, alice)
	// os.Chmod does not take the setgid bit from an octal mode.
	if err := syscall.Chmod(use, 02750); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Dir(labCtl), 0711); err != nil {
		t.Fatal(err)
	}
	os.Remove(labCtl)
	ctl := fakeControllerAt(t, labCtl, Signal)
	os.Chmod(labCtl, 0666)

	startCompanion := func() *exec.Cmd {
		path := SocketPath("alice")
		os.Remove(path)
		ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
		if err != nil {
			t.Fatal(err)
		}
		ln.SetUnlinkOnClose(false)
		os.Chown(path, companion, gateway)
		os.Chmod(path, 0660)
		f, err := ln.File()
		if err != nil {
			t.Fatal(err)
		}
		srv := asLabUser(companion, companion, "messaging-companion", "LISTEN_PID=self", "LISTEN_FDS=1", "LISTEN_FDNAMES=secrets", "OH_SECRETS_PERSON_UID=21001")
		srv.ExtraFiles = []*os.File{f}
		srv.Stdout, srv.Stderr = os.Stderr, os.Stderr
		if err := srv.Start(); err != nil {
			t.Fatal(err)
		}
		f.Close()
		ln.Close()
		eventually(t, "use socket", func() bool {
			st, err := os.Lstat(messagingUseSocket("alice"))
			return err == nil && st.Mode()&os.ModeSocket != 0
		})
		return srv
	}
	srv := startCompanion()
	defer func() { srv.Process.Kill(); srv.Wait() }()

	var st syscall.Stat_t
	if err := syscall.Lstat(messagingUseSocket("alice"), &st); err != nil || st.Uid != companion || st.Gid != alice || st.Mode&07777 != 0660 {
		t.Fatalf("use socket metadata %+v %v", st, err)
	}
	labOut := func(cmd *exec.Cmd) []string {
		t.Helper()
		b, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("%v: %v\n%s", cmd.Env, err, b)
		}
		var lines []string
		for _, l := range strings.Split(string(b), "\n") {
			if strings.HasPrefix(l, "LAB ") {
				lines = append(lines, strings.TrimPrefix(l, "LAB "))
			}
		}
		return lines
	}
	control := func(op, session string) MessagingControlReply {
		t.Helper()
		lines := labOut(asLabUser(gateway, gateway, "messaging-gateway", "MSG_OP="+op, "MSG_SESSION="+session))
		var r MessagingControlReply
		if len(lines) != 1 || json.Unmarshal([]byte(lines[0]), &r) != nil || r.Version != 1 {
			t.Fatalf("control %s: %v", op, lines)
		}
		return r
	}
	tool := func(uid int, rpc string) map[string]any {
		t.Helper()
		lines := labOut(asLabUser(uid, uid, "messaging-agent", "MSG_RPC="+rpc))
		var reply struct {
			Result struct {
				Content []struct{ Text string }
				IsError bool
			}
		}
		if len(lines) != 1 || json.Unmarshal([]byte(lines[0]), &reply) != nil || len(reply.Result.Content) != 1 {
			t.Fatalf("tool uid %d: %v", uid, lines)
		}
		var v map[string]any
		if err := json.Unmarshal([]byte(reply.Result.Content[0].Text), &v); err != nil {
			t.Fatal(err)
		}
		v["is_error"] = reply.Result.IsError
		return v
	}
	const listCall = `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_chats","arguments":{}}}`
	sendCall := func(handle string) string {
		return fmt.Sprintf(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"send_message","arguments":{"handle":%q,"text":"lab"}}}`, handle)
	}

	// Link through the gateway's control client; the stage child runs as
	// the companion in its private stage directory.
	if r := control("link", sessionA); r.State != MessagingLinking {
		t.Fatal("link", r)
	}
	stage := ctl.next()
	if stage.uid != strconv.Itoa(companion) || !strings.HasPrefix(stage.dir, filepath.Join(state, "messaging", "signal", "stage-")) || stage.env != "4" {
		t.Fatalf("stage child identity: %+v", stage)
	}
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.emit(`{"event":"pairing","pairing":"sgnl://linkdevice?lab=1"}`)
	eventually(t, "pairing", func() bool { return control("pairing", sessionA).Pairing != "" })
	if r := control("pairing", sessionB); r.Pairing != "" {
		t.Fatal("pairing reached another session")
	}
	stage.command("state lab-account")
	stage.emit(`{"event":"linked","account":"lab-account"}`)
	live := ctl.next()
	if live.uid != strconv.Itoa(companion) || live.state != "lab-account" {
		t.Fatalf("live child: %+v", live)
	}
	live.expect(`{"op":"run"}`)
	live.emit(chatsFrame("ready", "lab-account"))
	eventually(t, "linked", func() bool { return control("status", sessionB).State == MessagingEmpty })
	if v := tool(alice, listCall); v["is_error"] != false || len(v["chats"].([]any)) != 0 {
		t.Fatal("link granted chats", v)
	}
	if r := control("select-all", sessionB); r.State != MessagingReady {
		t.Fatal("select", r)
	}

	// The person's tools read and send; nobody else's do.
	v := tool(alice, listCall)
	chats, _ := v["chats"].([]any)
	if len(chats) != 2 {
		t.Fatal("person list", v)
	}
	handle := chats[0].(map[string]any)["handle"].(string)
	send := asLabUser(alice, alice, "messaging-agent", "MSG_RPC="+sendCall(handle))
	done := make(chan []string, 1)
	go func() {
		b, _ := send.CombinedOutput()
		done <- strings.Split(string(b), "\n")
	}()
	if got := live.line(); !strings.HasPrefix(got, `got {"op":"send","account":"lab-account","peer":"peer-`) || !strings.HasSuffix(got, `"text":"lab","id":1}`) {
		t.Fatal("send frame", got)
	}
	live.emit(`{"event":"sent","id":1,"outcome":"accepted"}`)
	if out := strings.Join(<-done, "\n"); !strings.Contains(out, `\"outcome\":\"accepted\"`) {
		t.Fatal("person send", out)
	}
	if v := tool(bob, listCall); v["is_error"] != true {
		t.Fatal("another person listed chats", v)
	}
	if v := tool(bob, sendCall(handle)); v["outcome"] != "not_sent" {
		t.Fatal("another person sent", v)
	}
	if v := tool(gateway, sendCall(handle)); v["outcome"] != "not_sent" {
		t.Fatal("the gateway sent", v)
	}
	for _, uid := range []int{gateway, bob} {
		labOut(asLabUser(uid, uid, "use-denied"))
	}
	for _, uid := range []int{alice, bob} {
		labOut(asLabUser(uid, uid, "control-from-person"))
	}

	// Restart keeps the device and restores no grant; a killed companion
	// takes its child with it.
	srv.Process.Kill()
	srv.Wait()
	live.gone()
	srv = startCompanion()
	restored := ctl.next()
	if restored.state != "lab-account" || restored.uid != strconv.Itoa(companion) {
		t.Fatalf("restore: %+v", restored)
	}
	restored.expect(`{"op":"run"}`)
	restored.emit(chatsFrame("ready", "lab-account"))
	eventually(t, "restored", func() bool { return control("status", sessionB).State == MessagingEmpty })
	if v := tool(alice, listCall); len(v["chats"].([]any)) != 0 {
		t.Fatal("restart restored a grant", v)
	}

	// Disconnect stops the child and deletes the device's state.
	if r := control("disconnect", sessionB); r.State != MessagingUnlinked {
		t.Fatal("disconnect", r)
	}
	restored.gone()
	if entries, err := os.ReadDir(filepath.Join(state, "messaging", "signal")); err != nil || len(entries) != 0 {
		t.Fatal("disconnect kept native state", entries, err)
	}
}
