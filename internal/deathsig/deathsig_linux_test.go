//go:build linux

package deathsig

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"time"
)

// Each goroutine starts a child and then ends the thread it is running on,
// as any goroutine that returns locked does. With a plain cmd.Start on that
// thread the kernel kills the child at once.
func TestChildOutlivesTheThreadOfItsCaller(t *testing.T) {
	const n = 16
	exited := make([]chan error, n)
	threads := make(chan struct{}, n)
	for i := range exited {
		exited[i] = make(chan error, 1)
		go func() {
			runtime.LockOSThread() // never unlocked: the thread ends here
			defer func() { threads <- struct{}{} }()
			cmd := exec.Command("/bin/sleep", "60")
			cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
			if err := Start(cmd, syscall.SIGKILL); err != nil {
				exited[i] <- err
				return
			}
			if !cmd.SysProcAttr.Setpgid || cmd.SysProcAttr.Pdeathsig != syscall.SIGKILL {
				t.Error("Start lost the caller's process attributes")
			}
			t.Cleanup(func() { _ = cmd.Process.Kill() })
			go func() { exited[i] <- cmd.Wait() }()
		}()
	}
	for range exited {
		<-threads
	}
	time.Sleep(300 * time.Millisecond) // the thread ends just after its goroutine
	for i, done := range exited {
		select {
		case err := <-done:
			t.Fatalf("child %d ended with its caller's thread: %v", i, err)
		default:
		}
	}
}

// The parent-death signal is safe only when the fork happens on the kept
// thread, so no other non-test code may set it.
func TestOnlyThisPackageSetsTheParentDeathSignal(t *testing.T) {
	root, err := filepath.Abs("../..")
	if err != nil {
		t.Fatal(err)
	}
	own, _ := filepath.Abs(".")
	files := 0
	for _, tree := range []string{"internal", "cmd"} {
		err := filepath.WalkDir(filepath.Join(root, tree), func(path string, d fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") || filepath.Dir(path) == own {
				return nil
			}
			file, err := parser.ParseFile(token.NewFileSet(), path, nil, parser.SkipObjectResolution)
			if err != nil {
				return err
			}
			files++
			ast.Inspect(file, func(n ast.Node) bool {
				if id, ok := n.(*ast.Ident); ok && id.Name == "Pdeathsig" {
					rel, _ := filepath.Rel(root, path)
					t.Errorf("%s sets Pdeathsig itself; start the child with deathsig.Start or deathsig.Run", rel)
				}
				return true
			})
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	if files < 100 {
		t.Fatalf("read only %d source files; the walk no longer covers the tree", files)
	}
}
