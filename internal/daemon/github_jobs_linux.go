//go:build linux

package daemon

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/storagequota"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const RepoClonesPath = "/api/v1/onboarding/github/clones"
const RepoCloneEventsPath = RepoClonesPath + "/events"

// cloneRequestLimit bounds one clone action body.
const cloneRequestLimit = 2048

// A clone job belongs to the user's daemon, not to the HTTP request that
// started it: the browser subscribes to its progress and may leave and come
// back. Jobs live in this process's memory only. A daemon restart forgets
// them and the leftover directory is recognised from the filesystem as an
// interrupted clone (github_interrupted_linux.go); nothing restarts a clone
// by itself.
const (
	cloneJobLimit   = 16
	cloneJobCeiling = 45 * time.Minute
	// A subscription ends without a terminal frame before the frame or byte
	// bounds the browser and gateway enforce; the browser resubscribes.
	cloneEventFrames   = 2048
	cloneEventInterval = time.Second
	cloneHeartbeat     = 20 * time.Second
)

var cloneJobID = regexp.MustCompile(`^[0-9a-f]{32}$`)

// extendReply lifts the daemon server's short write deadline for a finite
// reply whose native work may take longer.
func extendReply(w http.ResponseWriter, d time.Duration) {
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(d))
}

// CloneJobs serves the clone-job routes of one daemon. The job context is the
// daemon's lifetime, so a job stops only on cancel, failure, its ceiling, or
// daemon shutdown.
type CloneJobs struct {
	localGitHub     *nativegh.CodeHost
	ctx             context.Context
	cfg             transport.Config
	trusted         func(*http.Request) bool
	home            string
	gh, git         string
	run             cloneRunner
	budget          func(int) bool
	now             func() time.Time
	listProcessScan cloneProcessScan // nil uses the native scan; list-only test seam
	// gitea and gitlab are the shared native adapters for Gitea and GitLab
	// sources; nil offers none. forgeGit is the real Git such a clone runs,
	// even beside fixture programs, because its credential comes from the
	// native helper.
	gitea    *integrations.GiteaAdapter
	gitlab   *integrations.GitLabAdapter
	forgeGit string

	mu          sync.Mutex
	jobs        []*cloneJob // newest first
	planned     []*plannedClone
	planRunning bool
}

// NewCloneJobs runs every gh and git as this daemon's own user in cfg.Home.
func NewCloneJobs(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool) *CloneJobs {
	return &CloneJobs{ctx: ctx, cfg: cfg, trusted: trusted, home: cfg.Home, gh: "/usr/bin/gh", git: "/usr/bin/git", forgeGit: "/usr/bin/git", run: cloneCommand, budget: boundedCloneVolume, now: time.Now}
}

// WithGitea offers the connections of the shared Gitea adapter as clone
// sources. It is the same adapter the integrations routes use, so a clone's
// hold on a login refuses that connection's disconnect.
func (c *CloneJobs) WithGitea(g *integrations.GiteaAdapter) *CloneJobs {
	c.gitea = g
	return c
}

// WithForges offers both shared code-host adapters' connections.
func (c *CloneJobs) WithForges(f Forges) *CloneJobs {
	c.gitea, c.gitlab = f.Gitea, f.GitLab
	return c
}

func (c *CloneJobs) WithLocalGitHub(host *nativegh.CodeHost) *CloneJobs {
	c.localGitHub = host
	return c
}

// NewCloneJobsWithFixturePrograms is the offline integration seam. All
// filesystem and command homes belong to the disposable fixture, never cfg.Home,
// and quota admission is not consulted.
func NewCloneJobsWithFixturePrograms(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool, home, gh, git string) *CloneJobs {
	return &CloneJobs{ctx: ctx, cfg: cfg, trusted: trusted, home: home, gh: gh, git: git, forgeGit: "/usr/bin/git", run: func(ctx context.Context, program, _, fd string, args ...string) ([]byte, error) {
		return cloneCommand(ctx, program, home, fd, args...)
	}, budget: func(int) bool { return true }, now: time.Now}
}

type cloneJob struct {
	id, fullName, mode string
	started            time.Time
	cancel             context.CancelFunc
	userCancel         atomic.Bool
	// git is the program this job runs; source is set for a Gitea or
	// GitLab clone.
	git    string
	source *forgeCloneSource

	mu      sync.Mutex
	state   cloneJobState
	changed chan struct{}
}

type cloneJobState struct {
	State    string // running, confirmed, failed, cancelled
	Stage    string
	Percent  *int
	Received *uint64
	Reason   string
	Leftover string
	Finished time.Time
}

func (j *cloneJob) snapshot() (cloneJobState, <-chan struct{}) {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.state, j.changed
}

func (j *cloneJob) update(change func(*cloneJobState)) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.state.State != "running" {
		return
	}
	change(&j.state)
	close(j.changed)
	j.changed = make(chan struct{})
}

func (j *cloneJob) stage(stage string) {
	j.update(func(s *cloneJobState) { s.Stage, s.Percent = stage, nil })
}

// progressMeasured makes the job a sink for parsed native progress. Only
// this job's own process writes it; subscribers read the latest state.
func (j *cloneJob) progressMeasured(stage string, percent int, received *uint64) bool {
	j.update(func(s *cloneJobState) {
		if s.Stage != stage {
			s.Received = nil
		}
		s.Stage = stage
		if percent >= 0 && percent <= 100 {
			p := percent
			s.Percent = &p
		}
		if received != nil {
			r := *received
			s.Received = &r
		}
	})
	return true
}

func (j *cloneJob) view(now cloneJobState) map[string]any {
	v := map[string]any{"job_id": j.id, "full_name": j.fullName, "mode": j.mode, "state": now.State, "started_at": j.started.UTC().Format(time.RFC3339)}
	if j.source != nil {
		v["source"] = map[string]any{"provider": j.source.Provider, "connection_id": j.source.ConnectionID, "repository_id": j.source.RepositoryID}
	}
	if now.State == "running" {
		v["stage"] = now.Stage
		if now.Percent != nil {
			v["percent"] = *now.Percent
		}
		if now.Received != nil {
			v["received_bytes"] = *now.Received
		}
		return v
	}
	v["finished_at"] = now.Finished.UTC().Format(time.RFC3339)
	if now.State != "confirmed" {
		v["reason"], v["leftover"] = now.Reason, now.Leftover
	}
	return v
}

func (c *CloneJobs) find(id string) *cloneJob {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, j := range c.jobs {
		if j.id == id {
			return j
		}
	}
	return nil
}

// runningName is the destination name of the running job, if any.
func (c *CloneJobs) runningName() (string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, j := range c.jobs {
		if s, _ := j.snapshot(); s.State == "running" {
			return cloneDirName(j.fullName), true
		}
	}
	return "", false
}

// Handler serves GET (list) and POST (one action) on RepoClonesPath.
func (c *CloneJobs) Handler() http.Handler { return c.handlerAt(RepoClonesPath, c.trusted) }
func (c *CloneJobs) handlerAt(path string, trusted func(*http.Request) bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != path || r.URL.EscapedPath() != path || r.URL.RawQuery != "" || r.RequestURI != path || r.Host != "unix" || r.ProtoMajor != 1 || r.ProtoMinor != 1 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		switch r.Method {
		case "GET":
			if r.ContentLength > 0 {
				snapshotError(w, 400, "invalid_request")
				return
			}
			if !historyAuthorized(c.cfg, trusted, r) {
				snapshotError(w, 403, "cross_user_denied")
				return
			}
			extendReply(w, 30*time.Second)
			c.list(w, r)
		case "POST":
			// The longest action is a GitLab remove naming a 1024-character
			// project path.
			if r.ContentLength < 1 || r.ContentLength > cloneRequestLimit {
				snapshotError(w, 400, "invalid_request")
				return
			}
			if !historyAuthorized(c.cfg, trusted, r) {
				snapshotError(w, 403, "cross_user_denied")
				return
			}
			body, err := io.ReadAll(io.LimitReader(r.Body, cloneRequestLimit+1))
			// Admission (60 s) plus a restart's removal (2 min) outlast the
			// server's short default write deadline.
			extendReply(w, 3*time.Minute+30*time.Second)
			var in struct {
				Action           string `json:"action"`
				FullName         string `json:"full_name"`
				Mode             string `json:"mode"`
				JobID            string `json:"job_id"`
				Source           string `json:"source"`
				ConnectionID     string `json:"connection_id"`
				RepositoryID     int64  `json:"repository_id"`
				GitHubConnection string `json:"github_connection"`
			}
			if err == nil && int64(len(body)) == r.ContentLength && jsoncheck.NoDuplicates(body) && strictCloneJSON(body, &in) == nil && in.Source != "" {
				g := forgeCloneRequest{Provider: in.Source, Action: in.Action, ConnectionID: in.ConnectionID, FullName: in.FullName, Mode: in.Mode, RepositoryID: in.RepositoryID}
				if in.JobID != "" || in.GitHubConnection != "" || !validForgeRequest(body, g) {
					snapshotError(w, 400, "invalid_request")
					return
				}
				switch {
				case g.Action == "remove":
					c.remove(w, r, g.FullName, true)
				case g.Provider == "gitlab":
					c.startForge(w, r, func(ctx context.Context) (cloneTarget, int, string) {
						return c.resolveGitLab(ctx, g.ConnectionID, g.RepositoryID, g.Action == "restart")
					})
				default:
					c.startForge(w, r, func(ctx context.Context) (cloneTarget, int, string) {
						return c.resolveGitea(ctx, g.ConnectionID, g.RepositoryID, g.Action == "restart")
					})
				}
				return
			}
			if err != nil || int64(len(body)) != r.ContentLength || !jsoncheck.NoDuplicates(body) || strictCloneJSON(body, &in) != nil || in.ConnectionID != "" || in.RepositoryID != 0 || !validCloneAction(body, in.Action, in.FullName, in.Mode, in.JobID, in.GitHubConnection) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			switch in.Action {
			case "start", "restart":
				if c.localGitHub != nil && path != RepoClonesPath {
					snapshotError(w, 409, "github_auth_unavailable")
					return
				}
				c.start(w, r, in.FullName, in.Mode, in.Action == "restart", in.GitHubConnection)
			case "remove":
				c.remove(w, r, in.FullName, false)
			case "cancel":
				c.cancelJob(w, in.JobID)
			case "dismiss":
				c.dismiss(w, in.JobID)
			}
		default:
			snapshotError(w, 400, "invalid_request")
		}
	})
}

// validCloneAction admits exactly the request shapes of github-clone.schema.json.
var githubSelection = regexp.MustCompile(`^[0-9a-f]{64}$`)

func validCloneAction(body []byte, action, name, mode, id string, binding ...string) bool {
	var keys map[string]json.RawMessage
	if json.Unmarshal(body, &keys) != nil {
		return false
	}
	switch action {
	case "start", "restart":
		valid := validCloneName(name) && id == ""
		if len(binding) != 0 && binding[0] != "" {
			return valid && len(keys) == 4 && mode == "full" && githubSelection.MatchString(binding[0])
		}
		return valid && len(keys) == 3 && (mode == "full" || mode == "blobless")
	case "remove":
		return len(keys) == 2 && validCloneName(name) && mode == "" && id == ""
	case "cancel", "dismiss":
		return len(keys) == 2 && cloneJobID.MatchString(id) && name == "" && mode == ""
	}
	return false
}

// takeWriter takes the ~/src writer for one of the person's clone writes. A
// running clone refuses it at once. Any other holder, a checkout observation
// most often (the browser observes a name just before starting it, and
// another tab may be polling it), is brief, so the write queues behind it as
// the other short writes do: a start that met one would otherwise be refused
// as checkout_unavailable, which the client takes as final. It answers the
// refusal itself and returns false.
func (c *CloneJobs) takeWriter(w http.ResponseWriter, r *http.Request) bool {
	if cloneWriter.TryLock("workspace_clone_running") {
		return true
	}
	if _, running := c.runningName(); !running && cloneWriter.waitBriefly(r.Context(), "workspace_clone_running") == "" {
		return true
	}
	c.busy(w)
	return false
}

// busy answers a write refused because ~/src has another writer.
func (c *CloneJobs) busy(w http.ResponseWriter) {
	if _, running := c.runningName(); running {
		snapshotError(w, 409, "clone_running")
		return
	}
	snapshotError(w, 409, "checkout_unavailable")
}

// start admits one job. Admission runs within the request, so its refusals
// are ordinary errors; after the destination is reserved, the job owns the
// writer lock, the descriptors and the process until it settles.
func (c *CloneJobs) start(w http.ResponseWriter, r *http.Request, fullName, mode string, restart bool, binding string) {
	if !c.takeWriter(w, r) {
		return
	}
	job, status, code := c.admit(r.Context(), fullName, mode, restart, binding)
	if job == nil {
		snapshotError(w, status, code)
		return
	}
	now, _ := job.snapshot()
	historyJSON(w, map[string]any{"schema_version": 1, "job": job.view(now)})
}

// cloneTarget is a repository a provider resolved for one job.
type cloneTarget struct {
	// fullName is the provider's own spelling; requested is what was asked.
	fullName, requested, cloneURL, mode string
	restart                             bool
	git                                 string
	// pre are Git options before the clone command, config the values the
	// new repository is created with (git clone --config).
	pre, config []string
	local       *nativegh.CodeHostUse
	source      *forgeCloneSource
	// release ends the job's hold on native state when it settles.
	release func()
	// check, when set, runs once the destination exists and before the job
	// starts; a refusal removes the directory again and answers its code.
	check func(context.Context) (int, string)
}

// admit runs with cloneWriter held. A refusal releases it; an admitted job
// owns it from then on.
func (c *CloneJobs) admit(parent context.Context, fullName, mode string, restart bool, binding ...string) (*cloneJob, int, string) {
	ctx, cancel := context.WithTimeout(parent, 60*time.Second)
	defer cancel()
	var t cloneTarget
	var status int
	var code string
	switch {
	case c.localGitHub != nil && len(binding) == 1 && binding[0] != "" && mode == "full":
		t, status, code = c.resolveLocalGitHub(ctx, fullName, restart, binding[0])
	case c.localGitHub == nil && (len(binding) == 0 || binding[0] == ""):
		t, status, code = c.resolveGitHub(ctx, fullName, mode, restart)
	default:
		status, code = 409, "github_auth_unavailable"
	}
	if status != 0 {
		cloneWriter.Unlock()
		return nil, status, code
	}
	return c.reserve(ctx, t)
}

// resolveGitHub binds the job to the person's own GitHub subject and reads
// the repository with their gh.
func (c *CloneJobs) resolveGitHub(ctx context.Context, fullName, mode string, restart bool) (cloneTarget, int, string) {
	parts := strings.Split(fullName, "/")
	identity, err := c.run(ctx, c.gh, c.home, "", "api", "--method", "GET", "/user")
	var user struct {
		ID json.Number `json:"id"`
	}
	if err != nil || strictRepoJSON(identity, &user) != nil || string(user.ID) != c.cfg.Subject {
		return cloneTarget{}, 409, "github_auth_unavailable"
	}
	raw, err := c.run(ctx, c.gh, c.home, "", "api", "--method", "GET", "/repos/"+fullName)
	return c.githubTarget(parts, fullName, mode, restart, raw, err)
}

func (c *CloneJobs) resolveLocalGitHub(ctx context.Context, fullName string, restart bool, binding string) (cloneTarget, int, string) {
	u, err := c.localGitHub.Use(ctx)
	if err != nil {
		return cloneTarget{}, 409, "github_auth_unavailable"
	}
	if u.Binding() != binding {
		u.Release()
		return cloneTarget{}, 409, "github_auth_unavailable"
	}
	raw, err := u.RepositoryAPI(ctx, "/repos/"+fullName, false)
	t, status, code := c.githubTarget(strings.Split(fullName, "/"), fullName, "full", restart, raw, err)
	if status != 0 {
		u.Release()
		return t, status, code
	}
	t.local, t.release = u, u.Release
	return t, 0, ""
}

func (c *CloneJobs) githubTarget(parts []string, fullName, mode string, restart bool, raw []byte, err error) (cloneTarget, int, string) {
	var repo struct {
		Name     string `json:"name"`
		FullName string `json:"full_name"`
		CloneURL string `json:"clone_url"`
		Owner    struct {
			Login string `json:"login"`
		} `json:"owner"`
	}
	// GitHub names compare case-insensitively; the job and its destination
	// take GitHub's own spelling, whichever spelling was asked for.
	if err != nil || strictRepoJSON(raw, &repo) != nil || !strings.EqualFold(repo.Owner.Login, parts[0]) || !strings.EqualFold(repo.Name, parts[1]) || repo.FullName != repo.Owner.Login+"/"+repo.Name || !validCloneName(repo.FullName) || repo.CloneURL != "https://github.com/"+repo.FullName+".git" {
		return cloneTarget{}, 503, "native_source_unavailable"
	}
	return cloneTarget{fullName: repo.FullName, requested: fullName, cloneURL: repo.CloneURL, mode: mode, restart: restart, git: c.git}, 0, ""
}

// reserve admits a resolved target: it reserves ~/src/<name> and hands the
// writer lock, the descriptors and t.release to the job. A refusal releases
// both.
func (c *CloneJobs) reserve(ctx context.Context, t cloneTarget) (*cloneJob, int, string) {
	handedOff := false
	defer func() {
		if !handedOff {
			cloneWriter.Unlock()
			if t.release != nil {
				t.release()
			}
		}
	}()
	fullName, requested, mode, restart := t.fullName, t.requested, t.mode, t.restart
	name := cloneDirName(fullName)
	if reservedWorkspaceName(name) {
		return nil, 409, "checkout_unavailable"
	}
	src, err := cloneSource(c.cfg, c.home, true)
	if err != nil {
		return nil, 409, "checkout_unavailable"
	}
	srcOwned := true
	defer func() {
		if srcOwned {
			unix.Close(src)
		}
	}()
	if restart {
		child, e := dir(unix.Openat2, src, name, true)
		if e != nil {
			return nil, 409, "not_interrupted"
		}
		// Only an unfinished download of this very address is replaced.
		_, _, interrupted := interruptedClone(ctx, c.home, t.git, c.run, c.cfg.UID, child, name, func(o cloneOrigin) bool {
			return o.URL == t.cloneURL && o.Forge == (t.source != nil)
		})
		removed := interrupted && removeCreated(c.ctx, src, child, name)
		unix.Close(child)
		if !interrupted {
			return nil, 409, "not_interrupted"
		}
		if !removed {
			return nil, 409, "interrupted_remaining"
		}
	}
	srcMode, modeErr := stat(src)
	if modeErr != nil || srcMode.Mode&0777 != 0700 || !c.budget(src) || ctx.Err() != nil {
		// Only report quota_full when a fresh native read confirms it.
		// All other admission errors stay generic: an unreadable quota,
		// unsafe source or cancellation does not establish fullness.
		var homeStat unix.Stat_t
		if ctx.Err() == nil && modeErr == nil && srcMode.Mode&0777 == 0700 && srcMode.Uid == uint32(os.Geteuid()) && unix.Stat("/home", &homeStat) == nil && srcMode.Dev == homeStat.Dev {
			if q, err := storagequota.Read(uint32(os.Geteuid())); err == nil && q.Usage >= q.Limit {
				return nil, 409, "quota_full"
			}
		}
		return nil, 409, "checkout_unavailable"
	}
	// GitHub repo names are case insensitive. Never conflate an existing tree
	// (including a partial prior attempt) with a successful import.
	conflict := false
	if eachSourceEntry(src, func(entry os.DirEntry) {
		if strings.EqualFold(entry.Name(), name) {
			conflict = true
		}
	}) != nil {
		return nil, 409, "checkout_unavailable"
	}
	if conflict {
		return nil, 409, "checkout_exists"
	}
	if ctx.Err() != nil {
		return nil, 409, "checkout_uncertain"
	}
	if unix.Mkdirat(src, name, 0700) != nil {
		return nil, 409, "checkout_exists"
	}
	child, e := dir(unix.Openat2, src, name, true)
	initial, e2 := stat(child)
	if e != nil || e2 != nil || initial.Uid != uint32(c.cfg.UID) {
		if e == nil {
			unix.Close(child)
		}
		return nil, 409, "checkout_uncertain"
	}
	srcInitial, _ := stat(src)
	if t.check != nil {
		if status, code := t.check(ctx); status != 0 {
			removeCreated(c.ctx, src, child, name)
			unix.Close(child)
			return nil, status, code
		}
	}
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		removeCreated(c.ctx, src, child, name)
		unix.Close(child)
		return nil, 503, "checkout_unavailable"
	}
	jobCtx, jobCancel := context.WithTimeout(c.ctx, cloneJobCeiling)
	job := &cloneJob{id: hex.EncodeToString(id), fullName: fullName, mode: mode, started: c.now(), cancel: jobCancel, git: t.git, source: t.source, state: cloneJobState{State: "running", Stage: "reserving"}, changed: make(chan struct{})}
	c.mu.Lock()
	kept := []*cloneJob{job}
	for _, old := range c.jobs {
		if len(kept) < cloneJobLimit {
			kept = append(kept, old)
		}
	}
	c.jobs = kept
	// In the same hold, so a list never shows the name in neither place.
	// The plan holds GitHub defaults only; a forge namesake is another repo.
	if t.source == nil {
		c.dropPlannedLocked(requested)
	}
	c.mu.Unlock()
	handedOff, srcOwned = true, false
	go c.runJob(jobCtx, job, src, child, srcInitial, name, t)
	return job, 0, ""
}

// runJob owns cloneWriter, src, child and t.release from start until it
// settles. The final state is published only after they are released, so a
// terminal job never refuses the next start as busy or a disconnect as in use.
func (c *CloneJobs) runJob(ctx context.Context, job *cloneJob, src, child int, srcInitial unix.Stat_t, name string, t cloneTarget) {
	state, reason, leftover := c.clone(ctx, job, src, child, srcInitial, name, t)
	job.cancel()
	unix.Close(child)
	unix.Close(src)
	cloneWriter.Unlock()
	if t.release != nil {
		t.release()
	}
	c.finish(job, state, reason, leftover)
}

func (c *CloneJobs) clone(ctx context.Context, job *cloneJob, src, child int, srcInitial unix.Stat_t, name string, t cloneTarget) (string, string, string) {
	job.stage("connecting")
	// An open cwd, not a pathname, pins Git inside the reserved destination.
	var err error
	if t.local == nil {
		err = cloneProgressCommand(ctx, t.git, c.home, child, t.cloneURL, job.mode, job, t.pre, t.config)
	} else if !t.local.Unchanged(ctx) {
		err = errCloneAuth
	} else {
		err = cloneProgressCommand(ctx, t.git, c.home, child, t.cloneURL, job.mode, job, nil, nil, t.local.Program())
		if err == nil && !t.local.Unchanged(ctx) {
			err = errCloneAuth
		}
	}
	reason := cloneReason(err)
	if err == nil {
		job.stage("verifying")
		// Git finished; what it wrote may be a whole repository that only
		// fails the checks (a dirty checkout after line-ending conversion).
		// It is kept for the person to inspect.
		if (!c.verify(ctx, t.git, src, child, srcInitial, name, t.cloneURL) || t.source != nil && clonedRewritten(ctx, c.run, t.git, c.home, child, t.cloneURL)) && ctx.Err() == nil {
			return "failed", "verification_failed", "kept"
		}
	}
	if reason == "" && ctx.Err() == nil {
		return "confirmed", "", ""
	}
	if reason == "" {
		reason = cloneReason(ctx.Err())
	}
	// A stopping daemon keeps the directory: after the restart it is an
	// interrupted clone the person explicitly removes or starts again.
	if c.ctx.Err() != nil && !job.userCancel.Load() {
		return "failed", "daemon_stopping", "kept"
	}
	state := "failed"
	if job.userCancel.Load() {
		state, reason = "cancelled", "cancelled"
	}
	leftover := "kept"
	if removeCreated(context.Background(), src, child, name) {
		leftover = "removed"
	}
	return state, reason, leftover
}

func (c *CloneJobs) finish(job *cloneJob, state, reason, leftover string) {
	job.update(func(s *cloneJobState) {
		s.State, s.Reason, s.Leftover, s.Finished = state, reason, leftover, c.now()
	})
}

// verify establishes the checkout natively: the expected repository and
// origin and a clean work tree, still at the reserved name. A successful
// empty clone gets a native empty index so discovery can distinguish it from
// an interrupted transfer, without a Habitat completion record.
func (c *CloneJobs) verify(ctx context.Context, git string, src, child int, srcInitial unix.Stat_t, name, cloneURL string) bool {
	initial, e := stat(child)
	if e != nil {
		return false
	}
	gd, e := dir(unix.Openat2, child, ".git", true)
	if e != nil {
		return false
	}
	unix.Close(gd)
	fd := strconv.Itoa(child)
	top, e1 := c.run(ctx, git, c.home, fd, "rev-parse", "--is-inside-work-tree")
	remote, e2 := c.run(ctx, git, c.home, fd, "remote", "get-url", "origin")
	status, e3 := c.run(ctx, git, c.home, fd, "status", "--porcelain")
	head, e5 := c.run(ctx, git, c.home, fd, "rev-parse", "--verify", "HEAD^{commit}")
	validHead := e5 == nil && validCloneCommit(head)
	if !validHead && e3 == nil && len(status) == 0 && cloneUnborn(ctx, c.run, git, c.home, fd) {
		_, err := c.run(ctx, git, c.home, fd, "read-tree", "--empty")
		validHead = err == nil
	}
	named, e4 := dir(unix.Openat2, src, name, true)
	var now unix.Stat_t
	if e4 == nil {
		now, e4 = stat(named)
		unix.Close(named)
	}
	return e1 == nil && e2 == nil && e3 == nil && e4 == nil && validHead && cloneSourceStillNamed(c.home, srcInitial) && same(initial, now) && string(top) == "true\n" && string(remote) == cloneURL+"\n" && len(status) == 0 && ctx.Err() == nil
}

// cancelJob stops a running job and waits briefly for it to settle, so the
// reply usually already says whether its directory was removed.
func (c *CloneJobs) cancelJob(w http.ResponseWriter, id string) {
	job := c.find(id)
	if job == nil {
		snapshotError(w, 404, "job_not_found")
		return
	}
	now, changed := job.snapshot()
	if now.State == "running" {
		job.userCancel.Store(true)
		job.cancel()
		deadline := time.NewTimer(10 * time.Second)
		defer deadline.Stop()
		for now.State == "running" {
			select {
			case <-changed:
			case <-deadline.C:
				historyJSON(w, map[string]any{"schema_version": 1, "job": job.view(now)})
				return
			}
			now, changed = job.snapshot()
		}
	}
	historyJSON(w, map[string]any{"schema_version": 1, "job": job.view(now)})
}

func (c *CloneJobs) dismiss(w http.ResponseWriter, id string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for i, j := range c.jobs {
		if j.id != id {
			continue
		}
		if s, _ := j.snapshot(); s.State == "running" {
			snapshotError(w, 409, "job_running")
			return
		}
		c.jobs = append(c.jobs[:i:i], c.jobs[i+1:]...)
		historyJSON(w, map[string]any{"schema_version": 1, "state": "dismissed", "job_id": id})
		return
	}
	snapshotError(w, 404, "job_not_found")
}

// remove deletes the interrupted clone of fullName: the daemon itself
// recognises ~/src/<name> as one before touching it. A Gitea or GitLab one is
// named by the path its own origin ends with, so it can be removed after its
// connection is gone; nothing else about it comes from the browser.
func (c *CloneJobs) remove(w http.ResponseWriter, r *http.Request, fullName string, forge bool) {
	if !c.takeWriter(w, r) {
		return
	}
	defer cloneWriter.Unlock()
	name := cloneDirName(fullName)
	src, err := cloneSource(c.cfg, c.home, false)
	if err != nil {
		snapshotError(w, 409, "not_interrupted")
		return
	}
	defer unix.Close(src)
	child, err := dir(unix.Openat2, src, name, true)
	if err != nil {
		snapshotError(w, 409, "not_interrupted")
		return
	}
	defer unix.Close(child)
	ctx, cancel := context.WithTimeout(c.ctx, 30*time.Second)
	defer cancel()
	expect, git := githubOrigin(fullName), c.git
	if forge {
		expect, git = func(o cloneOrigin) bool { return o.Forge && strings.HasSuffix(o.URL, "/"+fullName+".git") }, c.forgeGit
	}
	if _, _, ok := interruptedClone(ctx, c.home, git, c.run, c.cfg.UID, child, name, expect); !ok {
		snapshotError(w, 409, "not_interrupted")
		return
	}
	state := "partial"
	if removeCreated(c.ctx, src, child, name) {
		state = "removed"
	}
	historyJSON(w, map[string]any{"schema_version": 1, "state": state, "full_name": fullName})
}

// list reports the jobs and the interrupted clones under ~/src. It reads
// without the writer lock; the running job's own directory is skipped.
func (c *CloneJobs) list(w http.ResponseWriter, r *http.Request) {
	c.mu.Lock()
	jobs := make([]map[string]any, 0, len(c.jobs))
	for _, j := range c.jobs {
		now, _ := j.snapshot()
		jobs = append(jobs, j.view(now))
	}
	planned := c.plannedViewLocked()
	c.mu.Unlock()
	running, _ := c.runningName()
	interrupted := []map[string]any{}
	complete := true
	src, err := cloneSource(c.cfg, c.home, false)
	if errors.Is(err, unix.ENOENT) {
		historyJSON(w, map[string]any{"schema_version": 1, "jobs": jobs, "planned": planned, "interrupted": interrupted, "interrupted_complete": true})
		return
	}
	if err != nil {
		historyJSON(w, map[string]any{"schema_version": 1, "jobs": jobs, "planned": planned, "interrupted": interrupted, "interrupted_complete": false})
		return
	}
	defer unix.Close(src)
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	names := []string{}
	var sources forgeSources
	if eachSourceEntry(src, func(entry os.DirEntry) {
		if entry.IsDir() || entry.Type() == 0 {
			names = append(names, entry.Name())
		}
	}) != nil {
		complete = false
	}
	for _, name := range names {
		if name == running || !repoName.MatchString(name) || name == "." || name == ".." {
			continue
		}
		child, err := dir(unix.Openat2, src, name, true)
		if err != nil {
			continue
		}
		found, ok := interruptedCloneOwner(unix.Openat2, child, name)
		if ok {
			if len(interrupted) == 64 || ctx.Err() != nil {
				complete = false
			} else {
				scan := c.listProcessScan
				if scan == nil {
					scan = settledProcessScan
				}
				observe := func(proc, path string, uid int, exclude map[int]bool) ([]workspaceProcess, []workspaceProcess, bool) {
					inside, unreadable, scanned := scan(proc, path, uid, exclude)
					if len(inside) > 0 || len(unreadable) > 0 || !scanned {
						complete = false
					}
					// A concurrent Git inspector can briefly be inside the directory.
					// Process activity makes idleness uncertain, not the candidate
					// absent. Explicit writes still require the strict native scan.
					return nil, nil, true
				}
				git := c.git
				if found.Forge {
					git = c.forgeGit
				}
				if size, origin, ok := interruptedCloneWithScan(ctx, c.home, git, c.run, c.cfg.UID, child, name, func(o cloneOrigin) bool { return o == found }, observe); ok {
					item := map[string]any{"full_name": origin.Owner + "/" + name, "size_bytes": size}
					if origin.Forge {
						item["full_name"], item["source"] = c.forgeInterruptedSource(origin, name, &sources)
					}
					interrupted = append(interrupted, item)
				}
			}
		}
		unix.Close(child)
	}
	historyJSON(w, map[string]any{"schema_version": 1, "jobs": jobs, "planned": planned, "interrupted": interrupted, "interrupted_complete": complete})
}

// cloneEventFrame is one github-clone-progress.schema.json frame.
type cloneEventFrame struct {
	SchemaVersion int     `json:"schema_version"`
	Sequence      int     `json:"sequence"`
	JobID         string  `json:"job_id"`
	Kind          string  `json:"kind"`
	Stage         string  `json:"stage,omitempty"`
	Percent       *int    `json:"percent,omitempty"`
	ReceivedBytes *uint64 `json:"received_bytes,omitempty"`
	Outcome       string  `json:"outcome,omitempty"`
	Reason        string  `json:"reason,omitempty"`
	Leftover      string  `json:"leftover,omitempty"`
}

// Events streams one job. Each subscription starts with the job's current
// state; closing it leaves the job running.
func (c *CloneJobs) Events() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" || r.URL.Path != RepoCloneEventsPath || r.URL.EscapedPath() != RepoCloneEventsPath || r.Host != "unix" || r.ProtoMajor != 1 || r.ProtoMinor != 1 || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		q, err := url.ParseQuery(r.URL.RawQuery)
		id := q.Get("job_id")
		if err != nil || len(q) != 1 || len(q["job_id"]) != 1 || !cloneJobID.MatchString(id) || r.RequestURI != RepoCloneEventsPath+"?job_id="+id {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if !historyAuthorized(c.cfg, c.trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		job := c.find(id)
		if job == nil {
			snapshotError(w, 404, "job_not_found")
			return
		}
		flusher, ok := w.(http.Flusher)
		if !ok {
			snapshotError(w, 503, "checkout_unavailable")
			return
		}
		w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.WriteHeader(200)
		controller := http.NewResponseController(w)
		sequence := 0
		send := func(f cloneEventFrame) bool {
			sequence++
			f.SchemaVersion, f.Sequence, f.JobID = 1, sequence, job.id
			b, _ := json.Marshal(f)
			if err := controller.SetWriteDeadline(time.Now().Add(10 * time.Second)); err != nil && !errors.Is(err, http.ErrNotSupported) {
				return false
			}
			if _, err := io.WriteString(w, "event: "+f.Kind+"\ndata: "+string(b)+"\n\n"); err != nil {
				return false
			}
			flusher.Flush()
			return true
		}
		heartbeat := time.NewTicker(cloneHeartbeat)
		defer heartbeat.Stop()
		var last time.Time
		for sequence < cloneEventFrames {
			now, changed := job.snapshot()
			if now.State != "running" {
				send(cloneEventFrame{Kind: "terminal", Outcome: now.State, Reason: now.Reason, Leftover: now.Leftover})
				return
			}
			if !send(cloneEventFrame{Kind: "progress", Stage: now.Stage, Percent: now.Percent, ReceivedBytes: now.Received}) {
				return
			}
			last = time.Now()
			select {
			case <-r.Context().Done():
				return
			case <-heartbeat.C:
				continue
			case <-changed:
			}
			// Coalesce native progress to at most one frame a second; a
			// terminal state is never held back.
			for {
				s, ch := job.snapshot()
				remaining := time.Until(last.Add(cloneEventInterval))
				if s.State != "running" || remaining <= 0 {
					break
				}
				t := time.NewTimer(remaining)
				select {
				case <-r.Context().Done():
					t.Stop()
					return
				case <-ch:
					t.Stop()
					continue
				case <-t.C:
				}
				break
			}
		}
	})
}

// observeRunning reports whether name's destination is this daemon's running job.
func (c *CloneJobs) observeRunning(fullName string) bool {
	running, ok := c.runningName()
	return ok && strings.EqualFold(running, strings.Split(fullName, "/")[1])
}
