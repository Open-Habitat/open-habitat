// Package sitekeys owns installation service-key records, their distribution
// and the gateway process's side of the iron lifecycle. It does not decide
// who may administer the site or which Unix account a person may reach.
package sitekeys

import (
	"context"
	"crypto/rand"
	"errors"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// Config describes this installation. StateLock serializes updates with the
// caller's onboarding offer and administrator changes. Callbacks that run
// under it must not acquire it again.
type Config struct {
	ModelFile, IronDir string
	ModelOffered       bool
	AllowsModel        func(string) bool
	StateLock          sync.Locker
	Healthy            func() bool // checked under StateLock before distribution snapshots
	Now                func() time.Time
	Random             io.Reader
	Log                *slog.Logger
}

type Manager struct {
	mu          sync.Locker
	healthy     func() bool
	now         func() time.Time
	random      io.Reader
	log         *slog.Logger
	siteKeyFile string
	siteKey     *siteKeyRecord
	ledger      siteKeyLedger
	modelOps    chan struct{}
	search      siteSearch
	speech      siteSpeech
	iron        *ironproxy.Store
}

func Open(c Config) (*Manager, error) {
	if c.StateLock == nil {
		c.StateLock = new(sync.Mutex)
	}
	if c.AllowsModel == nil {
		c.AllowsModel = func(string) bool { return true }
	}
	if c.Healthy == nil {
		c.Healthy = func() bool { return true }
	}
	if c.Now == nil {
		c.Now = time.Now
	}
	if c.Random == nil {
		c.Random = rand.Reader
	}
	if c.Log == nil {
		c.Log = slog.Default()
	}
	a := &Manager{mu: c.StateLock, healthy: c.Healthy, now: c.Now, random: c.Random, log: c.Log,
		siteKeyFile: c.ModelFile, modelOps: make(chan struct{}, 1)}
	if c.ModelFile != "" {
		state := filepath.Dir(c.ModelFile)
		if c.IronDir == "" {
			c.IronDir = filepath.Join(state, "iron")
		}
		a.iron = ironproxy.NewMirroringStore(c.IronDir, state)
	}
	for _, load := range []func() error{
		func() error { return a.loadSiteKey(c.ModelOffered, c.AllowsModel) }, a.loadSiteKeyLedger, a.loadSiteSpeechKey, a.loadSiteSearchKey,
	} {
		if err := load(); err != nil {
			return nil, err
		}
	}
	return a, nil
}

func (a *Manager) Configured() bool { return a != nil && a.siteKeyFile != "" }

// Guard validates a caller's authority while the shared state lock is held.
type Guard func() error

// Person represents a daemon route that the caller has already bound to this
// subject. Post must distinguish an unsent request from an uncertain reply.
type Person struct {
	Subject, Username string
	Post              func(ctx context.Context, path string, body []byte, replyLimit int64) ([]byte, error)
}

func (p Person) post(ctx context.Context, path string, body []byte) ([]byte, error) {
	return p.Post(ctx, path, body, 1024)
}

// Route reports a failure as definite only if the caller knows the subject
// cannot be reached. Joined lists candidate subjects, not daemon routes.
type Route func(context.Context, string) (Person, bool, error)
type Joined func(context.Context) ([]string, error)

type Error struct{ Reason string }

func (e *Error) Error() string { return "onboarding: " + e.Reason }

var (
	ErrState               = errors.New("invalid site key state")
	ErrInvalidKey          = &Error{"invalid_key"}
	ErrUnavailable         = &Error{"site_key_unavailable"}
	ErrIronDown            = &Error{"key_proxy_unavailable"}
	ErrIronAbsent          = &Error{"key_proxy_none"}
	ErrSuspensionUncertain = errors.New("iron suspension unconfirmed")
)

const DaemonDeadline = 20 * time.Second

func lockOps(ctx context.Context, ops chan struct{}) (func(), error) {
	wait := time.NewTimer(DaemonDeadline + 5*time.Second)
	defer wait.Stop()
	select {
	case ops <- struct{}{}:
		return func() { <-ops }, nil
	case <-ctx.Done():
	case <-wait.C:
	}
	return nil, ErrBusy
}

func privateFile(info os.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	return ok && info.Mode().IsRegular() && info.Mode().Perm() == 0600 && stat.Uid == uint32(os.Getuid())
}

func actorFor(caller string) string {
	if caller == "" {
		return "root"
	}
	return caller
}
