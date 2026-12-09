package nativegh

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os/exec"
	"path/filepath"
	"regexp"
	"time"
)

const DeviceVerificationURI = "https://github.com/login/device"

const deviceLoginTime = 15 * time.Minute

var deviceCodeLine = regexp.MustCompile(`^! First copy your one-time code: ([A-Z0-9]{4}-[A-Z0-9]{4})$`)

const deviceURLLine = "Open this URL to continue in your web browser: "

// deviceTranscript is the pinned gh's noninteractive stderr protocol. No
// part of stdout, and no diagnostic text from stderr, leaves this writer.
// A code by itself is not a prompt: we require the exact verification URL.
type deviceTranscript struct {
	line    []byte
	code    string
	shown   bool
	aborted bool
	relay   func(string)
	cancel  context.CancelFunc
}

func (t *deviceTranscript) Write(p []byte) (int, error) {
	n := len(p)
	for len(p) > 0 && !t.aborted {
		line, rest, complete := bytes.Cut(p, []byte{'\n'})
		if len(t.line)+len(line) > 4096 {
			t.aborted = true
			t.cancel()
			break
		}
		t.line = append(t.line, line...)
		if !complete {
			break
		}
		t.consume(bytes.TrimSuffix(t.line, []byte{'\r'}))
		clear(t.line)
		t.line = t.line[:0]
		p = rest
	}
	return n, nil
}

func (t *deviceTranscript) consume(line []byte) {
	if match := deviceCodeLine.FindSubmatch(line); match != nil {
		if !t.shown && t.code == "" {
			t.code = string(match[1])
			return
		}
	} else if !bytes.HasPrefix(line, []byte(deviceURLLine)) {
		return
	} else if !t.shown && t.code != "" && bytes.Equal(line, []byte(deviceURLLine+DeviceVerificationURI)) {
		t.shown = true
		t.relay(t.code)
		t.code = ""
		return
	}
	// Never forward another host, an OAuth fallback URL, or a second prompt.
	t.aborted = true
	t.cancel()
}

// runDeviceLogin runs only the packaged GitHub CLI in the caller's Unix
// account. The caller must serialize its native mutations, check for existing
// accounts and private storage before launching, and reobserve state after
// gh exits. Exit success is not itself proof of a usable connection.
func runDeviceLogin(parent context.Context, home string, relay func(code string)) error {
	return runDeviceLoginProgram(parent, home, "/usr/bin/gh", relay)
}

func runDeviceLoginProgram(parent context.Context, home, program string, relay func(code string)) error {
	ctx, cancel := context.WithTimeout(parent, deviceLoginTime)
	defer cancel()
	transcript := &deviceTranscript{relay: relay, cancel: cancel}
	cmd := exec.CommandContext(ctx, program, "auth", "login", "--hostname", "github.com", "--web", "--git-protocol", "https")
	cmd.Dir = home
	cmd.Env = []string{
		"HOME=" + home, "XDG_CONFIG_HOME=" + filepath.Join(home, ".config"),
		"PATH=/usr/bin:/bin", "GH_PROMPT_DISABLED=1", "NO_COLOR=1", "GIT_TERMINAL_PROMPT=0",
	}
	cmd.Stdout = io.Discard
	cmd.Stderr = transcript
	cmd.WaitDelay = time.Second
	if err := cmd.Run(); ctx.Err() != nil || err != nil || !transcript.shown {
		if errors.Is(ctx.Err(), context.DeadlineExceeded) {
			return context.DeadlineExceeded
		}
		if parent.Err() != nil {
			return parent.Err()
		}
		return denied
	}
	return nil
}
