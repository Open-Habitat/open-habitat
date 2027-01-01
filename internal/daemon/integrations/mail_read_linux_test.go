//go:build linux

package integrations

import (
	"bufio"
	"context"
	"crypto/tls"
	"encoding/base64"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestReadMailboxesOverNativeTLS(t *testing.T) {
	binary := os.Getenv("OH_TEST_HIMALAYA")
	if binary == "" {
		t.Skip("OH_TEST_HIMALAYA is not set")
	}
	env := microsoftEnv(t)
	home := env.Home
	ca, cert := syntheticTLS(t, t.TempDir())
	extraToolEnv = []string{"SSL_CERT_FILE=" + ca}
	defer func() { extraToolEnv = nil }()
	env.Config.Tools["himalaya"] = binary
	adapter := filepath.Join(t.TempDir(), "microsoft-native")
	if err := os.WriteFile(adapter, []byte(`#!/usr/bin/python3
import json, os, sys
assert sys.argv[1:] == ['mail-read']
req = json.load(sys.stdin)
assert req['home_account_id'] == os.environ['MS365_MCP_EXPECTED_HOME_ACCOUNT_ID']
assert req['tenant_id'] == os.environ['MS365_MCP_TENANT_ID']
if req['folders']:
    print(json.dumps({'state':'ok', 'folders':[{'id':'outlook-drafts=', 'name':'Luonnokset', 'roles':['drafts']}]}))
else:
    print(json.dumps({'state':'ok', 'messages':[{'id':'outlook-id=', 'subject':'Päivää', 'read':False}]}))
`), 0700); err != nil {
		t.Fatal(err)
	}
	env.Config.Tools["microsoft-native"] = adapter
	if err := os.MkdirAll(filepath.Join(home, microsoftMCPDir, testName), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, microsoftMCPDir, testName, ".token-cache.json"), []byte("native synthetic cache"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := microsoftRegister(t.Context(), env, *env.Config.Microsoft, testName, "User.Read Mail.Read", microsoftPin{home: testHome}, false, false); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(home, himalayaDir), 0700); err != nil {
		t.Fatal(err)
	}
	fastRead := make(chan struct{})
	var finished sync.Once
	var mailWrite atomic.Bool
	arrivals := []string{"a-slow@example.test", "b-bad@example.test", "c-fast@example.test"}
	for i, addr := range arrivals {
		ln, err := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: []tls.Certificate{cert}})
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = ln.Close() })
		a := PasswordAccount{Address: addr, Server: "localhost", Port: ln.Addr().(*net.TCPAddr).Port, Security: "tls", Username: addr, Password: "fixture-only"}
		if err := os.WriteFile(filepath.Join(home, himalayaDir, addr+".toml"), himalayaConfig(a), 0600); err != nil {
			t.Fatal(err)
		}
		go func() {
			for {
				conn, err := ln.Accept()
				if err != nil {
					return
				}
				go func() {
					defer conn.Close()
					conn.SetDeadline(time.Now().Add(5 * time.Second))
					var fetched func()
					if i == 2 {
						fetched = func() { finished.Do(func() { close(fastRead) }) }
					}
					var authWait <-chan struct{}
					if i == 0 {
						authWait = fastRead
					}
					serveReadIMAP(conn, a.Username, i != 1, authWait, fetched, &mailWrite)
				}()
			}
		}()
	}
	c := New(env, []Entry{&himalaya{}, &microsoft{}}, nil)
	ctx, cancel := context.WithTimeout(t.Context(), 4*time.Second)
	defer cancel()
	rows := c.readMailboxes(ctx, false)
	if len(rows) != 4 || rows[0].Failure != "" || rows[1].Failure != "credentials_rejected" || rows[2].Failure != "" {
		native, err := env.run(t.Context(), Command{Path: binary, Args: []string{"--config", filepath.Join(home, himalayaDir, arrivals[2]+".toml"), "envelope", "list", "--json"}}, nil)
		t.Fatalf("inboxes did not complete independently: %+v; native synthetic result: %s (%v)", rows, native, err)
	}
	for _, row := range []mailboxRead{rows[0], rows[2]} {
		if row.Messages == nil || len(*row.Messages) != 1 {
			t.Fatalf("missing envelope: %+v", row)
		}
		m := (*row.Messages)[0]
		if m.ID != "28" || m.Read == nil || *m.Read != (row.Address == arrivals[2]) || m.Subject != "Päivää" || len(m.From) != 1 || m.From[0].Email != "other@example.test" {
			t.Fatalf("wrong envelope: %+v", m)
		}
	}
	if row := rows[3]; row.Provider != Microsoft || row.Tenant != testTenant || row.Failure != "" || row.Messages == nil || len(*row.Messages) != 1 || (*row.Messages)[0].ID != "outlook-id=" {
		t.Fatalf("Microsoft mailbox was not returned beside the IMAP accounts: %+v", row)
	}
	browse := c.AgentHandler(allow, ListPath, AccountsPath, LoginPath, GiteaPath, GitLabPath)
	denied := c.AgentHandler(func(*http.Request) bool { return false }, ListPath, AccountsPath, LoginPath, GiteaPath, GitLabPath)
	if code, _, _ := call(t, denied, http.MethodGet, AgentMailInboxesPath, "", nil); code != 403 {
		t.Fatal("mail read did not require own UID")
	}
	if code, _, _ := call(t, browse, http.MethodPost, AgentMailInboxesPath, "", nil); code != 400 {
		t.Fatal("mail read accepted a write verb")
	}
	code, folders, _ := call(t, browse, http.MethodGet, AgentMailFoldersPath, "", nil)
	if code != 200 {
		t.Fatalf("browse: %d %v", code, folders)
	}
	edit := map[string]any{"action": "mailbox", "provider": "imap", "address": arrivals[2], "mailbox_role": "drafts", "mailbox": "Ébauches"}
	if code, out, _ := call(t, browse, http.MethodPost, AccountsPath, "", edit); code != 200 {
		t.Fatalf("save folder choice: %d %v (folders %v)", code, out, folders)
	}
	saved, err := (&himalaya{}).read(env, arrivals[2])
	if err != nil || saved.Mailboxes["drafts"] != "Ébauches" {
		t.Fatalf("missing folder alias: %v", err)
	}
	if code, out, _ := call(t, browse, http.MethodPost, AccountsPath, "", map[string]any{"action": "password", "provider": "imap", "address": arrivals[2], "password": "fixture-only"}); code != 200 {
		t.Fatalf("renew login after choosing a folder: %d %v", code, out)
	}
	roles := c.readMailboxes(t.Context(), true)
	if roles[2].Folders == nil || !slices.ContainsFunc(*roles[2].Folders, func(f mailFolder) bool { return f.Name == "Ébauches" && slices.Contains(f.Roles, "drafts") }) ||
		!slices.ContainsFunc(*roles[2].Folders, func(f mailFolder) bool { return f.Name == "Enviados" && slices.Contains(f.Roles, "sent") }) {
		t.Fatalf("missing native or stored folder role: %+v", roles[2])
	}
	if roles[3].Folders == nil || (*roles[3].Folders)[0].Name != "Luonnokset" {
		t.Fatalf("Microsoft role missing: %+v", roles[3])
	}
	edit["mailbox_role"] = "sent"
	if code, out, _ := call(t, browse, http.MethodPost, AccountsPath, "", edit); code != 400 {
		t.Fatalf("overrode a server role: %d %v", code, out)
	}
	if mailWrite.Load() {
		t.Fatal("read or local alias update sent a mailbox mutation")
	}
}

func serveReadIMAP(conn net.Conn, username string, authed bool, authWait <-chan struct{}, fetched func(), writeSeen *atomic.Bool) {
	r := bufio.NewReader(conn)
	write := func(s string) { _, _ = io.WriteString(conn, s+"\r\n") }
	write("* OK [CAPABILITY IMAP4rev1 AUTH=PLAIN SASL-IR] synthetic")
	for {
		line, err := r.ReadString('\n')
		if err != nil {
			return
		}
		args := strings.Fields(line)
		if len(args) < 2 {
			return
		}
		tag, command := args[0], strings.ToUpper(args[1])
		if command == "UID" && len(args) > 2 {
			command = strings.ToUpper(args[2])
		}
		switch command {
		case "CAPABILITY":
			write("* CAPABILITY IMAP4rev1 AUTH=PLAIN SASL-IR")
		case "AUTHENTICATE":
			if authWait != nil {
				select {
				case <-authWait:
				case <-time.After(5 * time.Second):
					return
				}
			}
			var encoded string
			if len(args) >= 4 {
				encoded = args[3]
			} else {
				write("+ ")
				encoded, _ = r.ReadString('\n')
			}
			decoded, _ := base64.StdEncoding.DecodeString(strings.TrimSpace(encoded))
			if !authed || string(decoded) != "\x00"+username+"\x00fixture-only" {
				write(tag + " NO [AUTHENTICATIONFAILED] synthetic")
				continue
			}
		case "SELECT", "EXAMINE":
			write("* FLAGS (\\Seen)")
			write("* 1 EXISTS")
			write("* OK [UIDVALIDITY 1] synthetic")
			write("* OK [UIDNEXT 29] synthetic")
		case "LIST":
			write(`* LIST () "/" INBOX`)
			write(`* LIST () "/" "&AMk-bauches"`)
			write(`* LIST (\Sent) "/" "Enviados"`)
		case "SEARCH":
			write("* SEARCH 28")
		case "FETCH":
			if strings.Contains(strings.ToUpper(line), "BODY[") || strings.Contains(strings.ToUpper(line), "RFC822.TEXT") {
				writeSeen.Store(true)
			}
			flag := ""
			if fetched != nil {
				flag = `\Seen`
			}
			write(`* 1 FETCH (UID 28 FLAGS (` + flag + `) ENVELOPE ("Fri, 1 Jan 2027 12:00:00 +0000" "=?UTF-8?B?UMOkaXbDpMOk?=" (("Other" NIL "other" "example.test")) NIL NIL NIL NIL NIL NIL "<m@example.test>"))`)
			if fetched != nil {
				fetched()
			}
		case "LOGOUT":
			write("* BYE synthetic")
			write(tag + " OK logout")
			return
		case "STORE", "APPEND", "EXPUNGE", "MOVE", "COPY", "CREATE", "DELETE":
			writeSeen.Store(true)
		}
		write(tag + " OK synthetic")
	}
}
