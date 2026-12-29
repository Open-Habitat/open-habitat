package procreader

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func mockStat(pid int, program string, ticks, born uint64) string {
	return fmt.Sprintf("%d (%s) S 0 0 0 0 0 0 0 0 0 0 %d 1 4000 3000 0 0 0 0 %d 4096 12\n", pid, program, ticks, born)
}

func TestSampleProjectsOnlyFixedLabels(t *testing.T) {
	dir := t.TempDir()
	file := func(pid int, name, data string) {
		t.Helper()
		p := filepath.Join(dir, fmt.Sprint(pid), name)
		if err := os.MkdirAll(filepath.Dir(p), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	uid := "Name:\tcanary-status\nUid:\t21001\t21001\t21001\t21001\n"
	for _, pid := range []int{10, 11, 12} {
		file(pid, "status", uid)
		file(pid, "cgroup", "0::/user.slice/example.scope\n")
		file(pid, "cmdline", "canary-command\x00")
	}
	file(10, "stat", mockStat(10, "node)\ncanary", 100, 1))
	file(11, "stat", mockStat(11, "cargo", 100, 2))
	file(11, "cgroup", "0::/system.slice/canary-service.service\n")
	file(12, "stat", mockStat(12, "python3.12", 100, 3))
	file(12, "status", strings.Replace(uid, "21001", "21002", 1))
	file(13, "stat", mockStat(13, "esbuild", 100, 4)) // vanished before status read
	root, err := os.Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	s := sampler{root: root}
	read := func() (Snapshot, map[uint32]Row) {
		t.Helper()
		snap, err := s.sweep(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		byPID := map[uint32]Row{}
		for _, row := range snap.Rows {
			byPID[row.PID] = row
		}
		return snap, byPID
	}
	snap, rows := read()
	if !snap.Partial || len(rows) != 3 || rows[10].Program != "unknown" || rows[10].Service || rows[11].Program != "cargo" || !rows[11].Service || rows[12].Program != "python" || rows[12].UID != 21001 || rows[12].UniformUID {
		t.Fatalf("bad projection: %+v", snap)
	}
	b, err := json.Marshal(snap)
	if err != nil || strings.Contains(string(b), "canary") {
		t.Fatalf("unexpected bytes: %s (%v)", b, err)
	}
	if rows[11].CPUBP != nil || rows[11].RSSBytes == nil || *rows[11].RSSBytes != uint64(12*os.Getpagesize()) {
		t.Fatal("first read should have approximate RSS but no CPU delta")
	}
	// Use a real monotonic timestamp but a synthetic earlier counter, avoiding
	// a scheduler-sensitive sleep in the process identity check.
	s.previous[identity{11, 2, [4]uint32{21001, 21001, 21001, 21001}}] = counter{1, time.Now().Add(-time.Second)}
	file(10, "stat", mockStat(10, "node", 120, 9))
	_, rows = read()
	if rows[10].CPUBP != nil || rows[11].CPUBP == nil || *rows[11].CPUBP > 10100 || *rows[11].CPUBP < 8000 {
		t.Fatalf("did not reset CPU for recycled PID or preserve the other baseline: %+v", rows)
	}
}

func TestMountMustMatchPinnedMountAndExemption(t *testing.T) {
	const under = "22 1 0:27 / /proc rw,nosuid - proc proc rw\n"
	const line = "45 22 0:70 / /proc rw shared:1 - proc proc rw,gid=21004,hidepid=invisible\n"
	if !mountHasPolicy([]byte(under+line), "45", "21004") {
		t.Fatal("refused qualified overmount")
	}
	for _, tc := range []struct{ line, mount, gid string }{
		{under + line, "22", "21004"}, {line, "45", "21002"},
		{line + line, "45", "21004"},
		{strings.Replace(line, "hidepid=invisible", "hidepid=1", 1), "45", "21004"},
		{strings.Replace(line, "rw,gid=21004", "rw,gid=21004,gid=21004", 1), "45", "21004"},
	} {
		if mountHasPolicy([]byte(tc.line), tc.mount, tc.gid) {
			t.Fatalf("accepted mount drift: %+v", tc)
		}
	}
}

func TestContractUsesFixedProgramLabels(t *testing.T) {
	b, err := os.ReadFile("../../contracts/v1/server-processes.schema.json")
	if err != nil {
		t.Fatal(err)
	}
	var contract struct {
		Defs map[string]struct {
			Properties map[string]struct{ Enum []string }
		} `json:"$defs"`
	}
	if err := json.Unmarshal(b, &contract); err != nil {
		t.Fatal(err)
	}
	programs := contract.Defs["row"].Properties["program"].Enum
	if len(programs) < 40 {
		t.Fatal("expected browser dictionary")
	}
	for _, program := range programs {
		if !ValidProgram(program) {
			t.Errorf("%q is not a reader label", program)
		}
	}
	for name, want := range map[string]string{"podman": "podman", "npm run build": "npm", "Xtigervnc": "tigervnc", "cat": "shell-tools", "head": "shell-tools"} {
		if label(name) != want || !ValidProgram(want) {
			t.Errorf("%q not projected as %q", name, want)
		}
	}
	for _, unknown := range []string{"private-canary", "node-client", "node (private)", "node\n", "/bin/bash", "npm run private"} {
		if label(unknown) != "unknown" || ValidProgram(unknown) {
			t.Errorf("not a whole-name match: %q", unknown)
		}
	}
}
