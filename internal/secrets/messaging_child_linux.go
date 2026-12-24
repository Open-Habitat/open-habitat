//go:build linux

package secrets

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"os"
	"os/exec"
	"sync"
	"syscall"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/deathsig"
)

// MessagingRuntime is one app's fixed, operator-controlled adapter: an
// absolute executable and its arguments. Nothing on either listener can name
// a binary, argument, environment value or directory.
type MessagingRuntime struct {
	Path string
	Args []string
}

// A full chat window with JSON-escaped labels and display hints must fit.
const maxFrame = 1 << 20

// adapterFrame is the whole pipe vocabulary in both directions. Unknown
// fields or operations end the child: the adapter speaks this protocol or
// none, and nothing here is forwarded to a listener verbatim.
type adapterFrame struct {
	// companion → adapter
	Op         string `json:"op,omitempty"` // link | run | send
	DeviceName string `json:"device_name,omitempty"`
	// adapter → companion
	Event   string       `json:"event,omitempty"` // pairing | linked | ready | chats | message | unavailable | lost | sent
	Pairing string       `json:"pairing,omitempty"`
	Account string       `json:"account,omitempty"`
	Chats   []adapterRow `json:"chats,omitempty"`
	Peer    string       `json:"peer,omitempty"`
	Text    string       `json:"text,omitempty"`
	SentAt  int64        `json:"sent_at,omitempty"` // provider timestamp, Unix milliseconds
	Reason  string       `json:"reason,omitempty"`  // lost: relink | conflict
	ID      uint64       `json:"id,omitempty"`
	Outcome string       `json:"outcome,omitempty"` // sent: accepted | not_sent | delivery_unknown
}

type adapterRow struct {
	Peer         string `json:"peer"`
	Label        string `json:"label"`
	Group        bool   `json:"group,omitempty"`
	LastActivity int64  `json:"last_activity,omitempty"`
	ChatHints
}

func rows(r []adapterRow) []DirectChat {
	out := make([]DirectChat, 0, len(r))
	for _, c := range r {
		out = append(out, DirectChat(c))
	}
	return out
}

// adapterChild is one supervised adapter process. It runs as the companion's
// own UID in a private 0700 directory, with a scrubbed environment, its own
// process group and death signal, and only its two pipes.
type adapterChild struct {
	cmd    *exec.Cmd
	stdin  *os.File
	reaped chan struct{}

	mu      sync.Mutex
	dead    bool
	nextID  uint64
	pending map[uint64]chan MessageOutcome
}

// startAdapter launches rt in dir, writes the opening frame and delivers
// every later frame except send results to onEvent from one goroutine, then
// calls onExit once from that goroutine after the child is gone and every
// queued frame was delivered.
func startAdapter(rt MessagingRuntime, dir string, open adapterFrame, onEvent func(adapterFrame), onExit func()) (*adapterChild, error) {
	if !validRuntime(rt) {
		return nil, ErrRefused
	}
	inR, inW, err := os.Pipe()
	if err != nil {
		return nil, ErrRefused
	}
	outR, outW, err := os.Pipe()
	if err != nil {
		inR.Close()
		inW.Close()
		return nil, ErrRefused
	}
	cmd := exec.Command(rt.Path, rt.Args...)
	cmd.Dir = dir
	// No inherited environment: the companion's own variables (its pinned
	// person UID, systemd's listen variables) are none of the adapter's.
	cmd.Env = []string{"HOME=" + dir, "LANG=C.UTF-8", "PATH=/usr/bin:/bin", "TMPDIR=" + dir}
	cmd.Stdin, cmd.Stdout, cmd.Stderr = inR, outW, nil
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err := deathsig.Start(cmd, syscall.SIGKILL); err != nil {
		inR.Close()
		inW.Close()
		outR.Close()
		outW.Close()
		return nil, ErrRefused
	}
	inR.Close()
	outW.Close()
	c := &adapterChild{cmd: cmd, stdin: inW, reaped: make(chan struct{}), pending: map[uint64]chan MessageOutcome{}}
	go func() {
		_ = cmd.Wait()
		close(c.reaped)
	}()
	if c.write(open) != nil {
		c.Close()
		outR.Close()
		return nil, ErrRefused
	}
	go c.read(outR, onEvent, onExit)
	return c, nil
}

func validRuntime(rt MessagingRuntime) bool {
	if len(rt.Path) < 2 || rt.Path[0] != '/' || len(rt.Args) > 16 {
		return false
	}
	var st unix.Stat_t
	return unix.Stat(rt.Path, &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFREG && st.Mode&0111 != 0
}

func (c *adapterChild) write(f adapterFrame) error {
	b, err := json.Marshal(f)
	if err != nil || len(b) >= maxFrame {
		return ErrRefused
	}
	_ = c.stdin.SetWriteDeadline(time.Now().Add(2 * time.Second))
	_, err = c.stdin.Write(append(b, '\n'))
	return err
}

// read settles send results itself and hands every other frame to one
// dispatcher goroutine. A send holds the slot lock while it waits, so its
// result must never queue behind an event that needs that lock. An adapter
// that outruns the bounded queue is ended like any protocol violation.
func (c *adapterChild) read(out *os.File, onEvent func(adapterFrame), onExit func()) {
	events := make(chan adapterFrame, 256)
	go func() {
		for f := range events {
			onEvent(f)
		}
		onExit()
	}()
	defer close(events)
	defer out.Close()
	defer c.fail()
	r := bufio.NewReaderSize(out, maxFrame)
	for {
		line, err := r.ReadSlice('\n')
		if err != nil {
			// EOF, a read error or an over-long frame all end this child.
			return
		}
		var f adapterFrame
		d := json.NewDecoder(bytes.NewReader(line))
		d.DisallowUnknownFields()
		if d.Decode(&f) != nil || d.Decode(new(json.RawMessage)) != io.EOF || f.Op != "" || f.Event == "" {
			return
		}
		if f.Event == "sent" {
			c.settle(f.ID, f.Outcome)
			continue
		}
		select {
		case events <- f:
		default:
			return
		}
	}
}

func (c *adapterChild) settle(id uint64, outcome string) {
	c.mu.Lock()
	ch := c.pending[id]
	delete(c.pending, id)
	c.mu.Unlock()
	if ch == nil {
		return
	}
	switch MessageOutcome(outcome) {
	case MessageAccepted, MessageRejected:
		ch <- MessageOutcome(outcome)
	default:
		ch <- MessageUnknown
	}
}

// fail kills the child and settles every in-flight send as delivery unknown:
// each was written to the adapter, so none may be reported as not sent.
func (c *adapterChild) fail() {
	c.Close()
	c.mu.Lock()
	pending := c.pending
	c.pending = map[uint64]chan MessageOutcome{}
	c.mu.Unlock()
	for _, ch := range pending {
		ch <- MessageUnknown
	}
}

// Send writes one frame and waits for its result. It never retries: a child
// that dies or a deadline that passes after the write is delivery unknown.
func (c *adapterChild) Send(ctx context.Context, account, peer, text string) MessageOutcome {
	c.mu.Lock()
	if c.dead {
		c.mu.Unlock()
		return MessageRejected
	}
	c.nextID++
	id := c.nextID
	ch := make(chan MessageOutcome, 1)
	c.pending[id] = ch
	err := c.write(adapterFrame{Op: "send", ID: id, Account: account, Peer: peer, Text: text})
	c.mu.Unlock()
	if err != nil {
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		// A partial frame may have reached the adapter, so a failed write
		// is delivery unknown, and the child is not trusted further.
		c.Close()
		return MessageUnknown
	}
	select {
	case outcome := <-ch:
		return outcome
	case <-ctx.Done():
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		return MessageUnknown
	}
}

// Close stops and reaps the child. It never waits for the event goroutine,
// so it is safe while that goroutine is blocked inside Messaging.
func (c *adapterChild) Close() {
	c.mu.Lock()
	first := !c.dead
	c.dead = true
	c.mu.Unlock()
	if first {
		_ = c.stdin.Close()
		_ = syscall.Kill(-c.cmd.Process.Pid, syscall.SIGKILL)
	}
	<-c.reaped
}
