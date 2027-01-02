//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/open-habitat/open-habitat/internal/upgradenotice"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/replyblock"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/storagequota"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// ConversationController is scoped to one daemon incarnation. It is deliberately
// not a gateway route or a durable command ledger. Native history and the
// browser-origin owner lock permit explicit continuation after daemon restart;
// only words that no history shows yet are kept beside them (unsent_linux.go).
type ConversationController struct {
	answerTeams func(pi *os.Process, ticket string, allow bool) bool
	// browser is the person's server browser, shared with the agent
	// listener; nil where the daemon offers none (tests).
	browser  *browserHost
	outputs  outputWatch // offers and the gateway's waiting request
	showTabs showTabs    // foreground, opt-in browser windows; native history holds offers
	life     context.Context
	viewMu   sync.Mutex // serialize view and file offer idempotency observation and export
	noticeMu sync.Mutex // serialize native notice idempotency observation and append
	nameMu   sync.Mutex // order each name's final native check and its write
	// Other people in a conversation (membership_linux.go): memberMu orders
	// the record's read-modify-write with guest stream admission and its
	// ending; memberLineMu keeps one writer of pending Habitat lines. The
	// lock order is mu, memberMu, presenceMu. Resolve browser-origin workspace
	// admission (which can take mu) before taking memberMu.
	memberMu      sync.Mutex
	memberLineMu  sync.Mutex
	guestMu       sync.Mutex // one delivery of a participant message or release at a time
	memberStreams map[string]map[*guestStream]struct{}
	// Participants' presence, in memory only (guest_routes_linux.go).
	presenceMu     sync.Mutex
	presence       map[string]map[string]*presenceEntry
	presenceTimers map[string]*time.Timer

	mu            sync.Mutex
	sessions      map[string]*conversation
	archiving     map[string]bool        // conversations closed to new work for the length of an archive, under mu
	helperPIDs    map[int]bool           // session-less Pi helpers, each while the kernel keeps its PID for our child (ownHelper), under mu
	helperCensus  sync.RWMutex           // held for reading by a census that skips helperPIDs; a helper is forgotten and reaped only under it
	acpSessions   map[string]*acpSession // owner-only; never published as Pi IDs
	acpRunning    int                    // live-child places held until reap, under mu
	acpSigningOut bool                   // native logout fences new ACP children, under mu
	agyLogin      agyLogin
	acpCatalogMu  sync.Mutex // orders native-address binding writes
	fixtureAGY    string     // synthetic host's inert ACP executable
	// titleWork counts histories being named without a handle, by
	// conversation, for the work census (work_census_linux.go).
	titleWork map[string]int
	cfg       transport.Config
	runtime   *core.PiRuntimeConfig
	siteText  func() string // validated public policy, installed daemon only
	status    func(context.Context) string
	trusted   func(*http.Request) bool
	closed    bool
	// stopped is closed when the shutdown that set closed has finished.
	stopped chan struct{}
	// facts are the snapshot's derived native facts (snapshot_facts_linux.go).
	facts *snapshotFacts
	// home is the native root; discover resolves workspaces beneath it.
	// Only the synthetic browser host sets them apart from cfg.Home.
	home                   string
	discover               func(transport.Config) Discovery
	writerProc             string // unit fixture only; empty scans the real /proc
	fixture                bool   // untrusted synthetic runtime: never set in production
	fixtureMultiplayer     func(string) (string, string)
	subscriptionAttempt    *workspaceSubscriptionAttempt           // protected by mu
	subscriptionTerminals  *terminalHost                           // set when wiring the person's managed terminal
	subscriptionHelperWork map[string]int                          // personal workspace helpers in progress, under mu
	iconSuggester          iconSuggester                           // unit fixture only
	site                   func() (siteFacts, error)               // fixtures only; nil reads the installed site's facts
	guestParked            map[string][]guestHeld                  // participants' messages a site rule holds back; under mu
	siteRules              siteRulesReader                         // fixture only; nil reads the installed rules
	fileOfferQuota         func() (storagequota.Quota, error)      // unit fixture only
	fileOfferCapacity      func() (storagequota.Filesystem, error) // unit fixture only

	fixtureSubscriptionMode func() string // fixture only, set before serving

	// The caller's own resource sweep (account_resources_linux.go): seams
	// for tests, one shared sweep and its short numeric baselines only.
	resourcesNow       func() time.Time
	resourcesProcRoot  string
	resourcesTaskfleet func(context.Context) ([]nativeSpinoff, bool)
	resourcesMu        sync.Mutex
	resourceStops      resourceStopStore
	resourcesCache     *accountResourcesSnapshot
	resourcesFlight    *accountResourcesFlight
	resourcesCPU       map[procResourceKey]procCounterBaseline
	resourcesIO        map[procResourceKey]procCounterBaseline
	journal            *eventJournal
	// lateHandoffs names links whose proof may arrive after the opening
	// check's deadline; keyed by successor id, under mu.
	lateHandoffs map[string]*lateHandoff
	// github follows the person's GitHub connection after a failed agent
	// command (github_restrictions_linux.go); nil in fixtures without one.
	github    *githubWatch
	claudeEnd *claudeEndObservation
	// A short-lived per-daemon gate prevents continuation probes from presenting
	// each other's temporary flock as an external writer. Never hold mu across I/O.
	proofGate      chan struct{}
	recapPath      string
	recapRoot      string                                           // empty uses /var/tmp; tests supply private scratch
	recapIdleDelay time.Duration                                    // test seam; zero uses the person's recap setting
	promptTimeout  time.Duration                                    // test seam; zero sizes it to the prompt (promptRequestTimeout)
	recapGenerator func(*conversation, string, uint64) recapOutcome // synthetic test seam
	// started tells a process cut off by this daemon's restart from one cut
	// off by a Pi stop since (process_interrupted_linux.go). Unix ms.
	started int64
	// Workspace deletion fences, protected by mu (workspace_fence_linux.go).
	fences         map[workspaceInode]int
	fileFences     map[workspaceInode]*os.File
	fileOperations map[*os.File]bool
	editorSlots    chan struct{}
	editorSaves    chan struct{}
	editorFileTest *editorFileTestHooks
	// Automatic wakes (wake_linux.go), protected by mu: when each
	// conversation was last woken, and the conversations a cut-off wait from
	// before this daemon started may wake, found once by its first check.
	autoWoke             map[string]time.Time
	workerAttention      map[string]workerAttentionSample // under mu
	workerAttentionScan  sync.Mutex
	workerAttentionEnded map[string]time.Time // terminal timestamps, under workerAttentionScan
	// Scheduled wakes (scheduled_wake_linux.go): wakeFire serializes firing,
	// wakeSync serializes timer reconciles, wakeMu guards the in-process
	// timer's next time and kick, wakeTimer is the person's user timer (nil
	// writes none), and wakeClock and wakeDeliver stand in for the clock
	// and the delivery in unit tests. wakeWork counts the reconciles and
	// firings started without a caller to wait for them; the daemon's exit
	// ends those, and a test joins them before its home goes.
	wakeWork  sync.WaitGroup
	wakeFire  sync.Mutex
	wakeSync  sync.Mutex
	wakeMu    sync.Mutex
	wakeNext  time.Time
	wakeKick  chan struct{}
	wakeTimer *wakeTimerEnv
	// syncTools makes Pi's MCP entries follow the experiment switches; nil
	// where a test runs no daemon.
	syncTools   func()
	wakeClock   func() time.Time
	wakeDeliver func(scheduledWake, int64) (string, bool)
	// Scheduled runs (schedules_linux.go) share the wakes' timers:
	// scheduleFire serializes starting runs; scheduleStart and runOutcomeOf
	// stand in for starting a run's conversation and reading its outcome in
	// unit tests.
	scheduleFire sync.Mutex
	// Only synthetic tests select continuation until its public option is ready.
	scheduleContinues func(schedule) bool
	// Serialize selection edits while native model validation runs outside the file lock.
	scheduleEdit sync.Mutex
	// scheduleStarting holds the runs reserved and still being started
	// (schedule id#n), so settling outcomes elsewhere never takes one for
	// a run this daemon abandoned. Guarded by scheduleStartingMu.
	scheduleStartingMu sync.Mutex
	scheduleStarting   map[string]bool
	scheduleStart      func(schedule, scheduleRun) (string, string)
	runOutcomeOf       func(string) (string, string, string)
	// scheduleSettle serializes settling run outcomes and starting a
	// fallback, so two readers cannot both resend the same instruction.
	scheduleSettle sync.Mutex
	restartWaits   map[string]bool
	restartScanned bool
	// maxLive overrides the live-child limit; zero uses the default
	// (liveLimit). Protected by mu.
	maxLive int
	// Startup recovery selects at most maxRestingRecaps. Refusals before a
	// handle exists live only for this daemon, like conversation.recapFailure.
	recapRecoveryFailures map[string]*recapFailure
	// The background queue (background_linux.go), protected by mu: owed
	// recaps by conversation, the server's wake-up and its cancel, which is
	// nil while no server runs.
	background       map[string]backgroundJob
	backgroundWake   chan struct{}
	backgroundCancel context.CancelFunc
	// fixtureLimits stands in for root's live-limits file in the synthetic
	// browser host only. Protected by mu.
	fixtureLimits func() ([]byte, error)
	// The synthetic model lookup defaults to accepting arbitrary fixture IDs.
	fixtureCatalogModel  func(provider, id, thinking string) (string, bool, error)
	fixtureAIAlternative func(siterules.AI) string
	// fixtureSnapshotGate, in the synthetic browser host only, runs inside
	// a snapshot read after it has begun observing and before it takes its
	// journal cursor: a test lands a write inside that window with it.
	// Protected by mu.
	fixtureSnapshotGate func()
	// version is this daemon's own release, told to a woken agent. Protected
	// by mu.
	version string
	// The upgrade announcement (upgrade_notice_linux.go), protected by
	// upgradeMu; never hold mu while taking it. upgradePath and upgradeRead
	// are test seams: empty and nil read root's record.
	upgradeMu   sync.Mutex
	upgrade     upgradeState
	upgradePath string
	upgradeRead func(string) (upgradenotice.Record, error)
}

// A continued native session retains spent browser IDs within this daemon
// incarnation so a lost earlier receipt cannot be replayed after continuation.
// Bound that protection separately from the smaller native event/queue limits.
const maxConversationCommands = 4096

type piStartupChoice struct {
	Provider string `json:"provider,omitempty"`
	Model    string `json:"model"`
	Thinking string `json:"thinking,omitempty"`
	Source   string `json:"source,omitempty"`
}

type conversation struct {
	teamsTicket string // current permission question, never on the browser wire
	// Native startup/first-message settings until Pi persists its history. This is
	// per-child, in-memory control state, never a second default or history store.
	handoff            *handoffAttempt
	handoffTurnUnknown bool // a native turn began but its durable offer retirement failed
	handoffTitle       string
	// The successor has no person-authored opening message. Reserve its first
	// turn for the handoff, even if another tab visits it during startup.
	handoffOpening bool
	// From creation until its opening turn begins, the successor is shown as
	// working: the handoff owns its first turn, so it is never the person's.
	handoffStarting                      bool
	startupChoice                        *piStartupChoice
	goalModelUnavailable                 bool // one startup notice, independent of the selected fallback
	id, workspace, cwd                   string
	rpc                                  *piRPC
	owner                                *piOwnership
	state                                string // idle, pending, accepted, rejected, uncertain, stopping
	pendingKind                          string // the native write while state is pending; steer/follow_up can precede a Stop
	ack                                  string // last command: pending, accepted, rejected, uncertain
	runInitial                           bool
	runActive                            bool
	settled                              bool
	dead                                 bool
	recordEvicted                        bool // under c.mu; a proved continuation may restore this handle's facts
	startupCancelled                     bool // per-child fence: stop/cancel wins over late readiness publication
	queueSteering, queueFollowUp         []string
	questionWrites                       map[string]heldMessage // writes not yet seen in Pi's events, keyed by question
	questionHandoffs                     map[string]string      // answers off the queue, until Pi settles
	turnEnded                            bool                   // after turn_end until the next assistant message or settle
	deferredQuestionHandoffs             map[string]string      // clear-returned answers held while Pi may still deliver them
	queueRevision                        uint64
	queueTaken, queueCleared, unanswered []string // pi_unanswered_linux.go
	clearStop                            bool     // the clear in flight is a Stop's
	clearReturn                          []string // what that Stop gives back, set by the drain
	commands                             map[string]bool
	agentSent                            map[string]*agentSentRecord // agent_message_linux.go: what a spent agent key carried
	command                              string
	events                               []json.RawMessage
	cursor                               uint64
	historyPath                          string
	lost                                 bool
	aborting                             bool
	abortDialogs                         chan struct{}     // pending dialog changes while this abort owns the turn
	receipts                             map[string]string // bounded to spent send IDs; no durable acceptance claim
	turnArchive                          *turnArchive
	archiveActivity                      uint64 // admits new input while an archive request checks consent
	turnGeneration                       uint64 // increments on each new prompt, fences slow native settlement reads
	acceptedMessages                     uint64
	recapping                            bool
	rewinding                            bool // a Palaa tähän is in flight (rewind_linux.go)
	compacting                           bool // Pi compacts at the person's request (compaction_linux.go)
	reloading                            bool // the child is changing its extension runtime
	recapTimer                           *time.Timer
	recapDue                             time.Time // when recapTimer fires; kept by the idle stop only for a timer it cancelled
	recapActivity                        uint64    // activity fence, protected by c.mu
	recapLastActivity                    time.Time
	recapReschedule                      bool
	recapAttemptedThrough                string        // at most one automatic request per native message
	recapFailure                         *recapFailure // the newest attempt's failure, shown on the card
	firstText                            string
	settlement                           map[string]string // observed_at, native_key, state; nil means unknown
	authError                            string            // fixed code only; cleared on a new prompt
	question                             map[string]any    // bounded plain-text pending UI request
	questionID                           string            // native ID; never trust a browser-supplied native identity
	questionKind                         string
	questionChoices                      []string
	queuedQuestions                      []pendingQuestion // bounded native requests waiting behind the visible one
	spentQuestions                       map[string]bool   // native IDs already answered or cancelled
	publishedHistory                     map[string]bool   // bounded to this native session; JSONL is authoritative
	// A name the person gave before Pi was ready (pendingName, written once it
	// is), and the last one Pi accepted (givenName), which stands in for the
	// title only while Pi has not yet written its session file. Pi's
	// session_info is the name's only record (conversation_name_linux.go).
	pendingName, givenName string
	// Messages sent before Pi is ready. The daemon holds them in order, keyed by
	// the browser's command ID, and gives Pi their joined text as one prompt.
	// unsent has them on disk until Pi's history does.
	held []heldMessage
	// The words of this conversation that native history does not show yet, as
	// they are on disk (unsent_linux.go), and that one of them may be there now.
	unsent           *unsentRecord
	unsentSeen       bool
	unsentRead       *sync.Mutex              // taken before c.mu, never under it
	running          map[string]bool          // tool calls under way, by Pi's events
	runAborted       bool                     // the last run ended by a Stop, as Pi said when it settled
	scheduleTurn     *scheduleNativeAdmission // only the native attempt this process is admitting
	scheduleRecovery *scheduleModelRecovery   // one explicit retry after a refused owner choice
	scheduleLease    *continuedScheduleLease  // admission through owner-model restoration
	// restored: a planned stop left messages waiting here, which go on by
	// themselves. wakeFirst: this Pi was started to finish a turn the stop
	// cut, which comes before them.
	restored, wakeFirst bool
	// Participants' messages and the owner's releases held for an idle Pi
	// (turn_modes_linux.go), in one order with held.
	guestHeld      []guestHeld
	heldSeq        uint64
	heldChoice     *piStartupChoice // first-message intent travelling with the held prompt
	bash           *bashRun         // the one `!` command: held, running, or its last outcome (bash_linux.go)
	startProblem   string           // fixed code of the last failed start; held messages are kept
	created        bool             // started fresh in this incarnation, so no native file is required yet
	creationKey    string           // live catalog proof before native discovery sees the creation
	worktreeOf     string           // parent workspace when creation opened a worktree
	lazy           bool             // Pi was started by a held send; it is closed again if nothing is left to deliver
	launchChoice   *piStartupChoice // explicit model flags of a created conversation, reused if its first start fails
	interrupted    bool             // the child ended during a turn; its end is unconfirmed until the next prompt
	promptIDs      []string         // every command ID the outstanding native prompt carries
	promptStopTurn bool             // promptIDs still name this turn even if a queue write changes s.command
	idleSince      time.Time        // first consecutive idle observation; reset by busy observations
	lastUsed       time.Time        // last start or prompt; makeRoom stops the longest unused idle child first
	presentAt      time.Time        // the browser's latest report that the person is here (POST .../presence)

	// A scheduled prompt must not be delivered if Pi picked a different model.
	scheduledModel bool
	// Why and when this child stopped, and the stop it was started from: the
	// facts of the rest card (rest_linux.go). Daemon memory only, like
	// receipts; a daemon restart is itself the cause of every later rest.
	stopCause  string
	stopDetail string // crashDetail, for a crash only
	stoppedAt  time.Time
	wokeFrom   restFact
	told       bool // a prompt reached Pi, which gave the agent its catch-up
	// This stopped handle has no cut-off wait left to wake it for
	// (wake_linux.go); a new handle looks again.
	waitChecked bool
	// Habitat's own wake is handing the agent its catch-up: a message sent
	// meanwhile is held for after that turn, as for a starting Pi.
	waking bool
	// Started by Habitat's own wake: a failed start is nobody's problem
	// and the conversation simply rests on, as for a recap.
	autoWake bool
	// Started only for an owed recap and stopped after it; the person's
	// first wake, send or command makes the Pi theirs (recap_resting_linux.go).
	recapOnly bool
	// backgroundSlot: this recap-only Pi was started in the reserved
	// background place and its job has not finished (background_linux.go).
	backgroundSlot bool
}

type heldMessage struct {
	id, text      string
	seq           uint64 // shared order with guestHeld (turn_modes_linux.go)
	questionReply bool
	// kind is steer or follow_up for a message that waited in Pi's queue
	// when a planned stop ended that Pi; it goes to the queue again while a
	// turn runs (feedQueue). Empty is a send.
	kind string
	// alone is never joined with another message into one prompt.
	alone bool
}

type pendingQuestion struct {
	id, kind    string
	choices     []string
	view        map[string]any
	teamsTicket string
}

// Caller holds c.mu. Only one request is visible at a time, but Pi can have
// multiple outstanding native resolvers (including after an earlier timeout).
func (c *ConversationController) showQuestion(s *conversation, q pendingQuestion) {
	s.questionID, s.questionKind, s.questionChoices = q.id, q.kind, q.choices
	s.question = q.view
	s.teamsTicket = q.teamsTicket
	if c.journal != nil {
		c.journal.appendEvent("question.requested", "pi:"+s.id, q.view)
	}
}

func (c *ConversationController) siteTextForLaunch() string {
	if c.siteText == nil {
		return ""
	}
	return c.siteText()
}

func newConversationController(ctx context.Context, cfg transport.Config, runtime *core.PiRuntimeConfig, trusted func(*http.Request) bool, status func(context.Context) string) *ConversationController {
	c := &ConversationController{life: ctx, started: time.Now().UnixMilli(), cfg: cfg, runtime: runtime, trusted: trusted, status: status, sessions: make(map[string]*conversation), home: cfg.Home, discover: Discover, facts: newSnapshotFacts(ctx)}
	go func() { <-ctx.Done(); c.shutdown() }()
	go c.watchIdlePi(ctx)
	return c
}

// ConversationHandlerWithFixtureRuntime is only for test/browser-host. It
// runs the real controller against a synthetic native root and an untrusted
// fake Pi program, which production must never accept.
func ConversationHandlerWithFixtureRuntime(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool, status func(context.Context) string, root string, runtime *core.PiRuntimeConfig) *ConversationController {
	c := newConversationController(ctx, cfg, runtime, trusted, status)
	c.home = root
	c.discover = func(transport.Config) Discovery { return scan(root, cfg.UID, unix.Openat2, true) }
	c.fixture = true
	// A synthetic site that declares nothing: schedules get the product default.
	// Without it the fixture would follow whatever is installed on this machine.
	c.site = func() (siteFacts, error) { return siteFacts{}, nil }
	// The browser-host exercises the controller's real event publisher. Without
	// its journal the fake Pi RPC stream can never reach /api/v1/events.
	c.journal = newEventJournal()
	c.restoreUnsent()
	c.recoverHandoffs(ctx)
	go c.watchWaitingRests(ctx)
	watchCfg := c.nativeCfg()
	startWorkspaceWatch(ctx, watchCfg, c.journal)
	go watchNativeHistory(ctx, watchCfg, c.journal, nil)
	return c
}

// FixtureSetCatalogModel installs synthetic model availability before serving requests.
func (c *ConversationController) FixtureSetCatalogModel(lookup func(provider, id, thinking string) (string, bool, error)) {
	if c.fixture {
		c.fixtureCatalogModel = lookup
	}
}

// FixtureShutdown reaps native children before a browser-host incarnation is
// replaced. Cancelling its context only schedules shutdown in another goroutine.
func (c *ConversationController) FixtureShutdown() {
	if c.fixture {
		c.shutdown()
		// A start that was still proving ownership holds the lock until it
		// notices. In production its process is gone.
		if release, ok := c.proofPermit(context.Background()); ok {
			release()
		}
	}
}

// FixtureSetRecapIdleDelay compresses the daemon timer in the synthetic host only.
func (c *ConversationController) FixtureSetRecapIdleDelay(delay time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.fixture {
		c.recapIdleDelay = delay
	}
}

// FixtureSetPromptTimeout shortens the synthetic host's budget for handing
// a prompt to Pi, so a browser test can let a slow Pi miss it; zero restores
// the budget sized to the prompt.
func (c *ConversationController) FixtureSetPromptTimeout(timeout time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.fixture {
		c.promptTimeout = timeout
	}
}

// FixtureSetLiveLimits stands in for root's live-limits file in the
// synthetic host only, where every identity shares one UID.
func (c *ConversationController) FixtureSetLiveLimits(read func() ([]byte, error)) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.fixture {
		c.fixtureLimits = read
	}
}

// FixtureSetSnapshotGate runs gate inside every later snapshot read of the
// synthetic host, between the read's first observations and its journal
// cursor; nil removes it. FixtureSnapshotNotice then asks every page to read.
func (c *ConversationController) FixtureSetSnapshotGate(gate func()) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.fixture {
		c.fixtureSnapshotGate = gate
	}
}

// fixtureSnapshotPause runs the synthetic host's snapshot gate, if any.
func (c *ConversationController) fixtureSnapshotPause() {
	if !c.fixture {
		return
	}
	c.mu.Lock()
	gate := c.fixtureSnapshotGate
	c.mu.Unlock()
	if gate != nil {
		gate()
	}
}

// FixtureSnapshotNotice tells every page of the synthetic host to read the
// snapshot again.
func (c *ConversationController) FixtureSnapshotNotice() {
	if c.fixture && c.journal != nil {
		c.journal.appendSnapshotNotice()
	}
}

// FixtureRecapResting makes the recaps a restarted synthetic daemon owes,
// as the production daemon does when it starts (recap_resting_linux.go).
func (c *ConversationController) FixtureRecapResting(ctx context.Context) {
	if c.fixture {
		go c.recapRestingConversations(ctx)
	}
}

// FixtureSnapshot exposes the same controller/journal snapshot handoff as the
// production daemon, using only the browser-host's disposable native root.
func (c *ConversationController) FixtureSnapshot() http.Handler {
	return c.FixtureSnapshotWithForges(Forges{})
}

// FixtureSnapshotWithForges also matches workspace origins to the fixture's
// Gitea and GitLab connections, as the production snapshot does.
func (c *ConversationController) FixtureSnapshotWithForges(forges Forges) http.Handler {
	if !c.fixture {
		return http.NotFoundHandler()
	}
	listing := func(transport.Config) Discovery { return DiscoverFixtureRoot(c.home, c.cfg.UID) }
	return snapshotHandlerWithForges(c.cfg, c.trusted, listing, observeNativeSessions, c.home, unknownGitHub, c.journal, c, forges)
}

// FixtureReadPositions exposes the real read-position handler and its journal
// to the browser-host, against the fixture's own home.
func (c *ConversationController) FixtureReadPositions() http.Handler {
	if !c.fixture {
		return http.NotFoundHandler()
	}
	return ReadPositionsHandler(c.nativeCfg(), c.trusted, c.journal)
}

// FixtureEvents exposes the real bounded journal stream to the browser-host.
func (c *ConversationController) FixtureEvents() http.Handler {
	if !c.fixture {
		return http.NotFoundHandler()
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c.journal.stream(w, r, func() bool { return c.trusted(r) })
	})
}

// FixtureGuestHandler is the guest socket's real route table for the
// browser-host, which serves it on its own synthetic guest socket. peer is
// that listener's check, as production passes transport.GuestPeer.
func (c *ConversationController) FixtureGuestHandler(peer func(*http.Request) bool) http.Handler {
	if !c.fixture {
		return http.NotFoundHandler()
	}
	return guestHandlerFor(c, peer)
}

// nativeCfg names the native root for history reads without changing the
// identity that authorizes requests.
func (c *ConversationController) nativeCfg() transport.Config {
	n := c.cfg
	n.Home = c.home
	return n
}

// shutdown stops every Pi through its companion and returns when that is
// done, for every caller. The stop begins when the daemon's context ends,
// on a goroutine of its own, and the serving function's deferred call is
// what the process waits for before it exits: a call that returned while
// the first was still at work let the daemon exit at once whenever no open
// connection held its listeners (an upgrade stops the gateway first), and
// systemd then killed each Pi before its companion had recorded the stop.
// A turn cut that way has no restart mark and is never woken (wake_linux.go).
func (c *ConversationController) shutdown() {
	c.mu.Lock()
	if c.closed {
		done := c.stopped
		c.mu.Unlock()
		if done != nil {
			<-done
		}
		return
	}
	c.closed = true
	done := make(chan struct{})
	c.stopped = done
	defer close(done)
	if c.backgroundCancel != nil {
		c.backgroundCancel()
	}
	list := make([]*conversation, 0, len(c.sessions))
	personal := make(map[*conversation]bool)
	for _, s := range c.sessions {
		if s.handoff != nil && len(s.handoff.pendingAnswers) > 0 {
			target := c.sessions[s.handoff.to]
			if target == nil {
				target = s
			}
			c.keepHandoffAnswersLocked(target, s.handoff.pendingAnswers)
			s.handoff.pendingAnswers = nil
		}
		// So is a queue that outlived a stopped turn: Pi keeps it for the
		// person's next message, and a restart is not one.
		personal[s] = s.stopCause == "person" || s.aborting ||
			s.runAborted && s.state == "idle" && !s.runActive && len(s.queueSteering)+len(s.queueFollowUp) > 0
		if s.recapTimer != nil {
			s.recapTimer.Stop()
		}
		s.state = "uncertain"
		stopFor(s, "restart")
		if personal[s] {
			s.rpc.restartStop.Store(false) // the turn was stopped by the person
		}
		if c.journal != nil {
			c.journal.appendInvalidation("pi:" + s.id)
		}
		if s.ack == "pending" {
			s.ack = "uncertain"
		}
		c.uncertainPrompt(s)
		list = append(list, s)
	}
	for _, entry := range c.lateHandoffs {
		if len(entry.pendingAnswers) == 0 {
			continue
		}
		c.keepHandoffAnswersLocked(c.sessions[entry.link.From], entry.pendingAnswers)
		entry.pendingAnswers = nil
	}
	acp := make([]*acpSession, 0, c.acpRunning)
	for _, s := range c.acpSessions {
		acp = append(acp, s)
	}
	c.mu.Unlock()
	if released := c.agyLogin.cancelActive(); released != nil {
		<-released
	}
	for _, s := range acp {
		s.finish()
	}
	for _, s := range acp {
		<-s.released
	}
	// Side by side: each close is bounded by itself (pi_rpc_linux.go close),
	// so the whole stop is too, however many conversations are live, and
	// stays well inside the unit's stop timeout.
	var wg sync.WaitGroup
	for _, s := range list {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_ = s.rpc.close()
			_ = s.owner.release()
			c.stopUnsent(s, personal[s])
		}()
	}
	wg.Wait()
}

// workspaceFD resolves only a freshly discovered immediate child or a
// worktree place of one, using the kernel's beneath/no-symlink/no-mount
// constraints. The open descriptor is
// carried into the child for chdir, so rename cannot redirect execution.
func (c *ConversationController) workspaceFD(id string) (*os.File, string, error) {
	ws, cwd, err := c.pinWorkspace(id)
	if err != nil {
		return nil, "", err
	}
	c.mu.Lock()
	admitted := c.admits(ws, cwd)
	c.mu.Unlock()
	if !admitted {
		ws.Close()
		return nil, "", errors.New("workspace busy")
	}
	return ws, cwd, nil
}

// pinWorkspace returns a pinned descriptor without taking the admission lock.
// A launch must still check admits under mu.
func (c *ConversationController) pinWorkspace(id string) (*os.File, string, error) {
	observation := c.discover(c.cfg)
	if observation.State != "present" {
		return nil, "", errors.New("workspace unavailable")
	}
	name := ""
	var selected Workspace
	for _, w := range observation.Entries {
		wid := w.WorkspaceID
		if wid == "" {
			wid = opaque("ws_", c.cfg.QualifiedSubject()+":"+w.Name)
		}
		if wid == id && w.Error == "" && w.Kind != "unknown" && w.Metadata != "error" {
			if name != "" {
				return nil, "", errors.New("ambiguous workspace")
			}
			name = w.Name
			selected = w
		}
	}
	if name == "" {
		// Not a workspace: a worktree place of one (ADR 0025), or nothing.
		return c.placeFD(observation, id)
	}
	root, err := unix.Open("/", unix.O_PATH|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, "", err
	}
	defer unix.Close(root)
	home, err := dir(unix.Openat2, root, strings.TrimPrefix(c.home, "/"), false)
	if err != nil {
		return nil, "", err
	}
	defer unix.Close(home)
	h, err := stat(home)
	if err != nil || h.Uid != uint32(c.cfg.UID) {
		return nil, "", errors.New("home owner changed")
	}
	src, err := dir(unix.Openat2, home, "src", false)
	if err != nil {
		return nil, "", err
	}
	defer unix.Close(src)
	fd, err := dir(unix.Openat2, src, name, true)
	if err != nil {
		return nil, "", err
	}
	if !workspaceMatches(fd, selected) {
		unix.Close(fd)
		return nil, "", errors.New("workspace changed after discovery")
	}
	return os.NewFile(uintptr(fd), "workspace"), filepath.Join(c.home, "src", name), nil
}
func (c *ConversationController) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == taskfleetOwnerBase || strings.HasPrefix(r.URL.Path, taskfleetOwnerBase+"/") {
		c.taskfleetOwnerHTTP(w, r)
		return
	}
	if !historyAuthorized(c.cfg, c.trusted, r) {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	// Process operations have their own exact query grammar.
	processParts := strings.Split(strings.TrimPrefix(strings.TrimPrefix(r.URL.Path, "/api/v1/conversations"), "/"), "/")
	if len(processParts) >= 2 && processParts[1] == "processes" {
		c.processRoutes(w, r, processParts)
		return
	}
	if (r.URL.RawQuery != "" && !(r.Method == http.MethodGet && ((strings.HasSuffix(r.URL.Path, "/receipt") && len(r.URL.Query()) == 1 && len(r.URL.Query()["command_id"]) == 1 && sessionIDPattern.MatchString(r.URL.Query().Get("command_id"))) || (strings.HasSuffix(r.URL.Path, "/status") && len(r.URL.Query()) == 1 && r.URL.Query().Get("continuation") == "true" && len(r.URL.Query()["continuation"]) == 1) || (strings.HasSuffix(r.URL.Path, "/rewind") && rewindQuery(r.URL.Query()))))) || r.URL.EscapedPath() != r.URL.Path || r.RequestURI != r.URL.RequestURI() {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if r.URL.Path == acpPath || strings.HasPrefix(r.URL.Path, acpPath+"/") {
		if r.URL.RawQuery != "" {
			snapshotError(w, 400, "invalid_request")
			return
		}
		c.antigravity(w, r)
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/api/v1/conversations")
	if path == "" {
		if r.Method == http.MethodPost {
			c.create(w, r)
			return
		}
		if r.Method == http.MethodGet && r.ContentLength <= 0 && len(r.TransferEncoding) == 0 {
			c.list(w)
			return
		}
	}
	if path == "/capacity" && r.Method == http.MethodGet && r.ContentLength <= 0 && len(r.TransferEncoding) == 0 {
		c.capacity(w, r)
		return
	}
	parts := strings.Split(strings.TrimPrefix(path, "/"), "/")
	if len(parts) != 2 || !sessionIDPattern.MatchString(parts[0]) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	switch {
	case parts[1] == "handoff" && (r.Method == http.MethodGet || r.Method == http.MethodPost):
		c.browserHandoff(w, r, parts[0])
	case r.Method == http.MethodGet && parts[1] == "receipt":
		c.readReceipt(w, r, parts[0])
	case r.Method == http.MethodGet && parts[1] == "status":
		c.observe(w, r, parts[0])
	case r.Method == http.MethodGet && parts[1] == "rest":
		c.restReport(w, r, parts[0])
	case r.Method == http.MethodGet && parts[1] == "eligibility":
		c.historyEligibility(w, r, parts[0])
	case r.Method == http.MethodGet && parts[1] == "commands":
		c.conversationCommands(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "bash":
		c.startCommand(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "abort_bash":
		c.abortCommand(w, r, parts[0])
	case r.Method == http.MethodPost && (parts[1] == "send" || parts[1] == "steer" || parts[1] == "follow_up" || parts[1] == "clear_queue"):
		if parts[1] == "clear_queue" {
			c.clearQueue(w, r, parts[0])
		} else {
			c.admitMessage(w, r, parts[0], parts[1], true, nil)
		}
	case r.Method == http.MethodPost && parts[1] == "name":
		c.nameByHand(w, r, parts[0], false)
	case r.Method == http.MethodGet && parts[1] == "rewind":
		c.rewindRead(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "rewind":
		c.rewind(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == SideAnswerFeature && experimentOn(c.home, SideAnswerFeature):
		c.sideAnswer(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "compact":
		c.compact(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "schedule-memory":
		c.reviseScheduleNote(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "reload":
		c.reload(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "recap":
		c.requestRecap(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "show-presence":
		c.showPresence(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "show-history":
		c.showHistory(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "presence":
		c.notePresence(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "turn":
		c.markTurn(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "wake":
		c.personWake(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "question":
		c.answerQuestion(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "abort":
		c.abort(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "undelivered":
		c.resolveUndelivered(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "cancel_held":
		c.cancelHeld(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "continue":
		c.continueEnded(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "stop":
		c.stop(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "close":
		c.closeEmpty(w, r, parts[0])
	case (r.Method == http.MethodGet || r.Method == http.MethodPost) && parts[1] == "members":
		c.members(w, r, parts[0])
	case r.Method == http.MethodGet && parts[1] == "shared":
		c.sharedState(w, r, parts[0])
	case r.Method == http.MethodPost && parts[1] == "requests":
		c.releaseRequest(w, r, parts[0])
	default:
		snapshotError(w, 404, "resource_not_found")
	}
}
func decodeControl(r *http.Request, target any, limit int64) error {
	if r.Header.Get("Content-Type") != "application/json" || len(r.TransferEncoding) != 0 || r.ContentLength <= 0 || r.ContentLength > limit {
		return errors.New("invalid body")
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, limit+1))
	dec.DisallowUnknownFields()
	if dec.Decode(target) != nil || dec.Decode(new(any)) != io.EOF {
		return errors.New("invalid json")
	}
	return nil
}

func workspaceMatches(fd int, selected Workspace) bool {
	opened, err := stat(fd)
	return err == nil && opened.Mode&unix.S_IFMT == unix.S_IFDIR && uint64(opened.Dev) == selected.dev && opened.Ino == selected.ino
}

// list recovers an in-memory handle when the create response was lost. After a
// daemon crash only Pi's native read-only history survives; no takeover occurs.
func (c *ConversationController) list(w http.ResponseWriter) {
	c.mu.Lock()
	items := make([]map[string]any, 0, len(c.sessions))
	for _, s := range c.sessions {
		title, _ := sessionTitle(s.inMemoryTitleInputs())
		item := map[string]any{"agent_id": "pi:" + s.id, "workspace_id": s.workspace, "state": s.state, "startup_choice": s.startupChoice, "goal_model_unavailable": s.goalModelUnavailable, "title": title}
		if s.creationKey != "" {
			item["creation_key"] = s.creationKey
		}
		if s.worktreeOf != "" {
			item["worktree_of"] = s.worktreeOf
		}
		items = append(items, item)
	}
	c.mu.Unlock()
	if len(items) > 0 {
		read := nativeSessions
		title := func(s nativeSession) (string, string) {
			return firstPrompt(s, c.cfg.UID), nativeNameDisplay(s, c.cfg.UID)
		}
		if c.facts != nil {
			read = c.facts.sessions.read
			title = func(s nativeSession) (string, string) { return c.facts.sessions.title(s, c.cfg.UID) }
		}
		// Like the rail, retain controller-only names when history is unavailable.
		// Handle discovery must still work after a lost create reply.
		if sessions, err := read(c.nativeCfg()); err == nil {
			byID := make(map[string]nativeSession, len(sessions))
			for _, s := range sessions {
				if s.state == "readable" {
					byID["pi:"+s.id] = s
				}
			}
			for _, item := range items {
				if s, ok := byID[item["agent_id"].(string)]; ok {
					prompt, name := title(s)
					item["title"], _ = sessionTitle(c.titleWithLiveFallback(s, prompt, name))
				}
			}
		}
	}
	historyJSON(w, map[string]any{"schema_version": 1, "sessions": items})
}

func (c *ConversationController) create(w http.ResponseWriter, r *http.Request) {
	c.createConversation(w, r, nil)
}

type conversationCreateBody struct {
	WorkspaceID string          `json:"workspace_id"`
	Multiplayer *bool           `json:"multiplayer"`
	Provider    string          `json:"provider"`
	Model       string          `json:"model"`
	GoalModel   json.RawMessage `json:"goal_model"`
	Thinking    string          `json:"thinking"`
	NewWorktree *struct {
		Name string `json:"name"`
	} `json:"new_worktree"`
	// The conversation's name from the start, such as a start-page goal's.
	Name string `json:"name"`
	// The browser's optional proof of which creation attempt made this
	// conversation, kept with its browser-origin marker.
	CreationKey                string  `json:"creation_key"`
	ExpectedAssignmentRevision *uint64 `json:"expected_assignment_revision,omitempty"`
	// A handoff successor carries its offer's title from its first listing,
	// so no observer sees it as an unnamed conversation while Pi starts.
	handoffTitle string
}

func (c *ConversationController) createConversation(w http.ResponseWriter, r *http.Request, scheduled *scheduleModelChoice) {
	var body conversationCreateBody
	if decodeControl(r, &body, 1024) != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.createInput(w, r.Context(), body, scheduled, "")
}

// Scheduled and handoff starts supply a concrete observed model, never a
// default that might have changed. Only handoff reserves a specific new ID.
func (c *ConversationController) createInput(w http.ResponseWriter, ctx context.Context, body conversationCreateBody, scheduled *scheduleModelChoice, handoffID string) {
	if !idPattern.MatchString(body.WorkspaceID) || len(body.Model) > 160 || (body.Thinking != "" && (!validThinking(body.Thinking) || body.Model == "" && body.GoalModel == nil)) || body.NewWorktree != nil && !worktreeNameHint.MatchString(body.NewWorktree.Name) || body.Name != "" && !validTitle(body.Name) || body.CreationKey != "" && !validCreationKey(body.CreationKey) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	var goalModel string
	if body.GoalModel != nil && (json.Unmarshal(body.GoalModel, &goalModel) != nil || !scheduleModel.MatchString(goalModel) || body.Model != "" || body.Provider != "" || body.Multiplayer != nil || body.NewWorktree != nil) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	multiplayer := body.Multiplayer != nil
	if multiplayer && (!*body.Multiplayer || body.Provider != "" || body.Thinking != "") {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if multiplayer && c.sharedMode() == siterules.SharedOff {
		snapshotError(w, 409, siterules.CapabilityOff)
		return
	}
	if body.Provider == "" {
		body.Provider = "openai-codex"
	}
	if !piConversationProvider(body.Provider) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if c.runtime == nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	route, problem := c.subscriptionRouteForWorkspace(body.WorkspaceID)
	if problem == "" && route.assigned() {
		problem = c.subscriptionPause()
		if problem == "" && ((scheduled != nil && handoffID == "") || multiplayer || goalModel != "" || body.Provider != "openai-codex") {
			problem = subscriptionUnsupported
		}
	}
	if problem == "" {
		problem = route.revisionProblem(body.ExpectedAssignmentRevision)
	}
	if problem != "" {
		subscriptionProblem(w, problem)
		return
	}
	// The socket server's default write deadline is five seconds. Native catalog
	// validation can take twelve seconds; retain the create reply instead of
	// losing an already-created session to that shorter transport deadline.
	// Stay below the gateway's sixty-second finite-request ceiling.
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
	source := ""
	var multiplayerSelected multiplayerLaunch
	if multiplayer {
		var problem string
		multiplayerSelected, problem = c.multiplayerPolicy(ctx, body.Model)
		if refusal := multiplayerSelected.refusal(c.home); refusal != nil {
			writeAIRuleRefusal(w, refusal)
			return
		}
		if problem != "" {
			snapshotError(w, 503, problem)
			return
		}
	}
	goalModelUnavailable := false
	if route.assigned() {
		if body.Model == "" {
			if choice := storedPiStartupChoice(c.home); choice != nil && choice.Provider == body.Provider {
				body.Model, body.Thinking = choice.Model, choice.Thinking
			}
		}
	} else if scheduled != nil {
		if body.Provider != scheduled.Provider || body.Model != scheduled.Model || body.Thinking != scheduled.thinking || multiplayer || goalModel != "" || body.NewWorktree != nil {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if refusal := c.aiRefusal(ctx, scheduled.Provider, scheduled.Model, handoffID == ""); refusal != nil {
			writeAIRuleRefusal(w, refusal)
			return
		}
		if scheduled.Source == "workspace_default" {
			source = "workspace"
		}
	} else if !multiplayer {
		var requested *piStartupChoice
		if goalModel != "" {
			provider, model, _ := strings.Cut(goalModel, "/")
			requested = &piStartupChoice{Provider: provider, Model: model, Thinking: body.Thinking, Source: "goal"}
		} else if body.Model != "" {
			requested = &piStartupChoice{Provider: body.Provider, Model: body.Model, Thinking: body.Thinking}
		}
		if requested != nil && goalModel == "" {
			if refusal := c.aiRefusal(ctx, requested.Provider, requested.Model, false); refusal != nil {
				writeAIRuleRefusal(w, refusal)
				return
			}
		}
		choice, missedGoal, code := resolveConversationModel(ctx, requested, func() (*piStartupChoice, error) {
			return c.workspaceModel(body.WorkspaceID)
		}, c.conversationModelAvailable)
		if code == "workspace_model_unavailable" {
			// A rule pauses the workspace's own choice; it is not broken.
			if saved, err := c.workspaceModel(body.WorkspaceID); err == nil && saved != nil {
				if refusal := c.aiRefusal(ctx, saved.Provider, saved.Model, false); refusal != nil {
					writeAIRuleRefusal(w, refusal)
					return
				}
			}
		}
		if code != "" {
			status := 400
			if code == "native_source_unavailable" {
				status = 503
			}
			snapshotError(w, status, code)
			return
		}
		goalModelUnavailable = missedGoal
		if choice == nil {
			var refusal *aiRuleRefusal
			var err error
			if choice, refusal, err = c.defaultStandIn(ctx); err != nil {
				snapshotError(w, 503, "native_source_unavailable")
				return
			} else if refusal != nil {
				writeAIRuleRefusal(w, refusal)
				return
			}
		}
		if choice == nil {
			if c.fixture {
				choice = storedPiStartupChoice(c.home)
			} else {
				var err error
				choice, err = c.defaultStartupChoice(ctx)
				if errors.Is(err, errModelUnavailable) {
					snapshotError(w, 409, "model_unavailable")
					return
				}
				if err != nil {
					snapshotError(w, 503, "native_source_unavailable")
					return
				}
			}
		}
		body.Model = ""
		if choice != nil {
			body.Provider, body.Model, body.Thinking, source = choice.Provider, choice.Model, choice.Thinking, choice.Source
		}
	}
	// A worktree agent's first message creates its branch and worktree from
	// the workspace's current branch; Pi then starts there like anywhere.
	worktreeOf := ""
	if body.NewWorktree != nil {
		place, status, code := c.createWorktree(ctx, w, body.WorkspaceID, body.NewWorktree.Name)
		if code != "" {
			snapshotError(w, status, code)
			return
		}
		worktreeOf, body.WorkspaceID = body.WorkspaceID, place
	}
	// Native discovery and durable origin sync can block on disk I/O. Do not
	// stall event drains for other Pi children while preparing a new one.
	ws, cwd, err := c.workspaceFD(body.WorkspaceID)
	if err != nil {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	defer ws.Close()
	id := handoffID
	if id == "" {
		var ok bool
		id, ok = uuid()
		if !ok {
			snapshotError(w, 503, "daemon_unavailable")
			return
		}
	}
	owner, err := acquirePiOwnership(c.home, id)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	releaseOwner := true
	defer func() {
		if releaseOwner {
			_ = owner.release()
		}
	}()
	if multiplayer && saveMultiplayerModel(c.home, id, multiplayerSelected.model) != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	// Inherit only a bounded, explicit environment. Pi reads credentials itself.
	if err := owner.markBrowser(body.WorkspaceID, cwd); err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if body.CreationKey != "" {
		if err := owner.markCreationKey(body.CreationKey); err != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
	}
	c.makeRoom(ctx)
	c.mu.Lock()
	if problem := c.admissionProblem(); problem != "" {
		c.mu.Unlock()
		snapshotError(w, 429, problem)
		return
	}
	if !c.admits(ws, cwd) {
		c.mu.Unlock()
		snapshotError(w, 409, "workspace_busy")
		return
	}
	prefix, err := c.piArgs()
	if err != nil {
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if !multiplayer && body.Model != "" {
		prefix = append(prefix, "--provider", body.Provider, "--model", body.Model)
		if body.Thinking != "" {
			prefix = append(prefix, "--thinking", body.Thinking)
		}
	}
	p, problem, err := c.launchWorkspacePi(ctx, prefix, cwd, []string{agentPath(c.home), "USER=" + c.cfg.Username}, owner, ws, "", body.WorkspaceID, multiplayerSelected, true, (scheduled == nil || handoffID != "") && goalModel == "", body.ExpectedAssignmentRevision)
	if problem != "" {
		c.mu.Unlock()
		subscriptionProblem(w, problem)
		return
	}
	if err != nil {
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	s := &conversation{id: id, workspace: body.WorkspaceID, cwd: cwd, rpc: p, owner: owner, state: "starting", created: true, creationKey: body.CreationKey, worktreeOf: worktreeOf, lastUsed: time.Now(), events: make([]json.RawMessage, 0, 64), commands: make(map[string]bool), pendingName: body.Name, handoffTitle: body.handoffTitle, handoffStarting: body.handoffTitle != "", goalModelUnavailable: goalModelUnavailable}
	if !multiplayer && body.Model != "" {
		s.startupChoice = &piStartupChoice{Provider: body.Provider, Model: body.Model, Thinking: body.Thinking, Source: source}
		s.launchChoice = s.startupChoice
		s.scheduledModel = scheduled != nil && handoffID == ""
	} else if multiplayer {
		s.startupChoice = multiplayerSelected.choice()
	}
	s.handoffOpening = handoffID != ""
	s.scheduleLease, _ = ctx.Value(continuedCreationKey{}).(*continuedScheduleLease)
	c.sessions[id] = s
	releaseOwner = false
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
	choice := s.startupChoice
	c.mu.Unlock()
	// The daemon retains the advisory lock until the direct child is reaped;
	// stopped sessions stay as tombstones for lost-request lookup.
	go c.watch(s)
	go c.drain(s)
	go c.watchProcesses(s)
	// Reply as soon as the child exists. Pi's own start can take many seconds;
	// messages sent meanwhile are held and delivered once it is ready.
	go c.awaitReady(s)
	reply := map[string]any{"schema_version": 1, "agent_id": "pi:" + id, "workspace_id": body.WorkspaceID, "state": "starting", "startup_choice": choice, "goal_model_unavailable": goalModelUnavailable}
	if worktreeOf != "" {
		reply["worktree_of"] = worktreeOf
	}
	historyJSON(w, reply)
}

// createWorktree makes a new worktree agent's branch and worktree. It holds
// the ~/src writer lock, as workspace deletion does for its checks and move,
// so a worktree cannot appear in a repository that deletion has already
// checked; and it refuses at capacity before anything is created.
func (c *ConversationController) createWorktree(ctx context.Context, w http.ResponseWriter, workspaceID, name string) (string, int, string) {
	// A checkout observation or a state-file fsync may overlap a send. Wait
	// briefly before doing any work, rather than making the person resubmit.
	// Long operations still return a definite refusal identifying the holder.
	if code := cloneWriter.waitBriefly(ctx, "workspace_worktree_create_running"); code != "" {
		return "", 409, code
	}
	defer cloneWriter.Unlock()
	// The workspace must be one a conversation could start in now (not
	// fenced by a deletion).
	parent, _, err := c.workspaceFD(workspaceID)
	if err != nil {
		return "", 404, "resource_not_found"
	}
	parent.Close()
	c.makeRoom(ctx)
	c.mu.Lock()
	problem := c.admissionProblem()
	c.mu.Unlock()
	if problem != "" {
		return "", 429, problem
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(55 * time.Second))
	ctx, cancel := context.WithTimeout(ctx, worktreeAddLimit+5*time.Second)
	defer cancel()
	place, err := createWorktreePlace(ctx, c.cfg, c.home, c.discover(c.cfg), workspaceID, name)
	if err != nil {
		switch code := err.Error(); code {
		case "resource_not_found":
			return "", 404, code
		case "invalid_request":
			return "", 400, code
		case "native_source_unavailable":
			return "", 503, code
		default:
			return "", 409, code
		}
	}
	return place, 0, ""
}

// piWatchReaped runs after the direct child is reaped, before the exit
// watcher records its state. Tests use it to force the reader's ordering.
var piWatchReaped = func(*conversation) {}

func (c *ConversationController) watch(s *conversation) {
	<-s.rpc.exited
	piWatchReaped(s)
	// Pi is reaped: a cause recorded after this, such as the reader seeing
	// the close below, cannot have ended it.
	inputCause := s.rpc.inputEndCause()
	_ = s.rpc.in.Close()
	_ = s.rpc.out.Close()
	c.mu.Lock()
	s.dead = true
	if s.stoppedAt.IsZero() { // restOf may have seen the reap first
		s.stoppedAt = time.Now()
	}
	stopFor(s, "crash") // nobody here asked it to stop
	if s.stopCause == "crash" && s.stopDetail == "" {
		var state *os.ProcessState
		if s.rpc.cmd != nil {
			state = s.rpc.cmd.ProcessState
		}
		s.stopDetail = crashDetail(inputCause, state)
		diagnostic.New(os.Stderr, "daemon").Warn("conversation_pi_ended", "outcome", "unasked", "agent_id", "pi:"+s.id, "detail", s.stopDetail, "stderr_class", s.rpc.stderrDiagnostics.lastClass(), "stderr_recency", s.rpc.stderrDiagnostics.freshness())
	}
	preparingSchedule := s.scheduleLease != nil && s.scheduleTurn == nil
	s.interrupted = s.runActive || !preparingSchedule && (s.state == "pending" || s.state == "accepted")
	s.runActive = false // a reaped child runs nothing, whatever its last event said
	// The lease belongs to this writer, not to whichever handle next opens
	// the history. No later scheduler read can obtain a replaced handle's
	// completion channel. Native startup repairs any leftover model scope.
	if lease := s.scheduleLease; lease != nil {
		s.scheduleLease = nil
		close(lease.done)
	}
	s.handoffStarting = false
	if s.recapTimer != nil {
		s.recapTimer.Stop()
	}
	// No child means no control, not uncertainty: the last command's own
	// receipt keeps any uncertainty. awaitReady owns startup failure so an
	// old child's watcher cannot overwrite a retry's starting state.
	switch s.state {
	case "starting", "start_failed":
	default:
		s.state = "stopped"
	}
	if s.ack == "pending" {
		s.ack = "uncertain"
	}
	c.uncertainPrompt(s)
	writes := s.unsentWritesLocked()
	if c.sessions[s.id] == s && c.journal != nil {
		c.journal.reset("pi:"+s.id, "unknown")
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	_ = s.owner.release()
	c.endUnsent(s.id, writes)
	c.flushLateAnswersOnExit(s.id)
}

// uncertainPrompt resolves every still-pending command of the outstanding
// prompt, including all IDs a joined held prompt carries. Caller holds c.mu.
func (c *ConversationController) uncertainPrompt(s *conversation) {
	for _, id := range append(append([]string{}, s.promptIDs...), s.command) {
		if s.receipts != nil && s.receipts[id] == "pending" {
			c.receipt(s, id, "uncertain")
		}
	}
}

// receipt records the Pi RPC acknowledgement, never completion of the turn.
// Caller holds c.mu. A missing entry after restart is unknown, never accepted.
func (c *ConversationController) receipt(s *conversation, id, outcome string) {
	if s.receipts == nil {
		s.receipts = make(map[string]string)
	}
	s.receipts[id] = outcome
	if c.journal != nil {
		payload := map[string]string{"client_command_id": id, "acceptance": outcome, "execution": "unknown"}
		switch outcome {
		case "held", "kept": // the daemon has it; Pi has not received it (kept: shown as not delivered)
			payload["acceptance"], payload["execution"] = "pending", "not_started"
		case "cancelled": // removed before Pi ran; its text went back to the person
			payload["acceptance"], payload["execution"], payload["error_code"] = "rejected", "not_started", "cancelled_before_start"
		case "undelivered": // its frame was cut off on the way: Pi received nothing
			payload["acceptance"], payload["execution"], payload["error_code"] = "rejected", "not_started", "not_delivered"
		}
		c.journal.appendEvent("command.changed", "pi:"+s.id, payload)
	}
}

func (c *ConversationController) send(w http.ResponseWriter, r *http.Request, id string) {
	c.sendKind(w, r, id, "send")
}

// sendKind admits a message without the browser's idle start and without an
// agent's sender block; the agent route's own send is sendAgentMessage.
func (c *ConversationController) sendKind(w http.ResponseWriter, r *http.Request, id, kind string) {
	c.admitMessage(w, r, id, kind, false, nil)
}

// admitMessage takes one send, steer or follow-up. idleStarts is the
// browser's: its page steers while it sees the agent working, so the kind is
// a guess at Pi's state made for the person, not their choice. An agent
// asking for steering explicitly (agent message create) is told the turn
// has ended instead.
//
// agent is set on the agent route only: the message is an agent's, and the
// daemon writes its sender block (internal/agentblock) in front of the text
// whatever the person's experimental switches say. The browser route never
// accepts the agent's fields.
func (c *ConversationController) admitMessage(w http.ResponseWriter, r *http.Request, id, kind string, idleStarts bool, agent *agentMessage) {
	var body struct {
		Message     string           `json:"message"`
		CommandID   string           `json:"command_id"`
		FirstChoice *piStartupChoice `json:"first_choice,omitempty"`
		// Old pages still send reply_display_hint; it is ignored.
		ReplyDisplay json.RawMessage `json:"reply_display_hint,omitempty"`
		ReplyTo      *struct {
			EntryKey string `json:"entry_key"`
			Path     string `json:"path,omitempty"`
			Clarify  bool   `json:"clarify,omitempty"`
		} `json:"reply_to,omitempty"`
		From                       *agentFrom `json:"from,omitempty"`
		Quote                      string     `json:"quote,omitempty"`
		Replaces                   []string   `json:"replaces,omitempty"`
		ExpectedAssignmentRevision *uint64    `json:"expected_assignment_revision,omitempty"`
	}
	if decodeControl(r, &body, 66000) != nil || body.Message == "" || len(body.Message) > 65536 || !sessionIDPattern.MatchString(body.CommandID) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	replacesValid := len(body.Replaces) <= 128 && (agent == nil || len(body.Replaces) == 0)
	seenReplaces := map[string]bool{}
	for _, rid := range body.Replaces {
		if !sessionIDPattern.MatchString(rid) || seenReplaces[rid] {
			replacesValid = false
		}
		seenReplaces[rid] = true
	}
	if !replacesValid {
		snapshotError(w, 400, "invalid_request")
		return
	}
	route, routeProblem := c.subscriptionConversation(id)
	if routeProblem == "" {
		if agent != nil {
			from := ""
			if body.From != nil {
				from = body.From.AgentID
			}
			routeProblem = c.subscriptionTransfer(from, id)
		} else {
			routeProblem = route.revisionProblem(body.ExpectedAssignmentRevision)
		}
	}
	if routeProblem == "" && route.assigned() {
		if body.FirstChoice != nil || body.ReplyTo != nil && body.ReplyTo.Clarify || strings.HasPrefix(body.Message, recapCommand) {
			routeProblem = subscriptionUnsupported
		} else {
			_, routeProblem = c.subscriptionAgent(r.Context(), route)
		}
	}
	if routeProblem != "" {
		subscriptionProblem(w, routeProblem)
		return
	}
	var agentStatus int
	var agentCode string
	shared, problem := c.multiplayerContinuation(r.Context(), id)
	model := shared.model
	// Read before the lock, answered after a repeat: a message that was already
	// taken stays what it was, whatever the rules say now.
	paused := shared.refusal(c.home)
	if problem != "" && paused == nil {
		snapshotError(w, 503, problem)
		return
	}
	if model != "" && body.FirstChoice != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if agent == nil && (body.From != nil || body.Quote != "") || agent != nil && (body.ReplyTo != nil || body.FirstChoice != nil) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if agent != nil {
		if !body.From.valid() || body.Quote != "" && !agentblock.ValidMessage(body.Quote) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		// Read the sender and the quote from native files before taking the
		// lock. Like a reply's, their refusals come only below, after a
		// repeat has been answered as the message it is.
		from, status, code := c.agentSender(body.From)
		agent.from = from
		agent.history, agent.historyText, agent.inHistory = c.agentMessageInHistory(id, body.CommandID)
		if status != 0 {
			agentStatus, agentCode = status, code
		} else if body.Quote != "" {
			quote, ok := c.agentQuote(from.Agent, body.Quote)
			if from.Agent == agentblock.Outside || !ok {
				agentStatus, agentCode = 400, "quote_not_found"
			}
			agent.quote = quote
		}
	}
	excerpt, questionSource := "", ""
	originalID := id
	clarify := body.ReplyTo != nil && body.ReplyTo.Clarify
	if clarify && (!clarificationID.MatchString(body.CommandID) || body.ReplyTo.Path != "" || body.FirstChoice != nil || !boundedQuestionText(body.Message, clarificationLimit)) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if body.ReplyTo != nil {
		if !replyblock.ValidKey(body.ReplyTo.EntryKey) || body.ReplyTo.Path != "" && !validViewPath(body.ReplyTo.Path) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if agent == nil && c.handoffAnswerRoute(w, &id, &kind, body.CommandID, body.Message, body.ReplyTo.EntryKey, body.ReplyTo.Path, body.ReplyTo.Clarify) {
			return
		}
		// Read before taking the lock. Refuse a missing target only after
		// answering a repeat as the message it already is.
		excerpt, _, questionSource = c.replyTarget(id, body.ReplyTo.EntryKey, body.ReplyTo.Path)
	}
	// A question answer is always wrapped in a reply block before Pi sees it.
	// Keep the ordinary quote rule: a command cannot be sent with a quote.
	if body.ReplyTo != nil && (clarify || questionSource == "") && strings.HasPrefix(body.Message, "/") {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if body.ReplyTo == nil && strings.HasPrefix(body.Message, recapCommand) && c.aiLimits().Limited() {
		// The daemon's own command, which names the paused routes with it.
		snapshotError(w, 400, "invalid_request")
		return
	}
	if model == "" {
		paused = c.turnRefusal(r.Context(), id, body.FirstChoice)
	}
	if body.FirstChoice != nil && paused == nil {
		if kind != "send" || !c.validFirstChoice(r.Context(), body.FirstChoice) {
			snapshotError(w, 400, "invalid_request")
			return
		}
	}
	// A conversation without a handle in this incarnation can still be resumed
	// on send if the browser started it. Read that proof before taking the lock.
	var origin *browserOrigin
	if kind == "send" || agent != nil && kind == "follow_up" {
		c.mu.Lock()
		missing := c.sessions[id] == nil
		c.mu.Unlock()
		if missing {
			if o, err := c.resumableOrigin(id); err == nil {
				origin = &o
			}
		}
	}
	// The branch scan may read a long history. Keep it outside the controller
	// lock, but don't admit against a version superseded during the read.
	for attempt := 0; ; attempt++ {
		var read os.FileInfo
		if questionSource != "" {
			read, _ = os.Lstat(questionSource)
			excerpt = openQuestionExcerpt(questionSource, c.cfg.UID, body.ReplyTo.EntryKey)
		}
		c.mu.Lock()
		if questionSource == "" || questionVersionMatches(questionSource, read) {
			break
		}
		if attempt == 2 {
			excerpt = "" // Refuse only after answering a repeated command.
			break
		}
		c.mu.Unlock()
	}
	currentRoute, finalProblem := c.subscriptionConversation(id)
	if finalProblem == "" && currentRoute.choice != route.choice {
		finalProblem = "subscription_checkout_changed"
	}
	if finalProblem == "" && agent != nil && agentStatus == 0 {
		finalProblem = c.subscriptionTransfer(agent.from.Agent, id)
	}
	if finalProblem != "" {
		c.mu.Unlock()
		subscriptionProblem(w, finalProblem)
		return
	}
	s := c.sessions[id]
	if agent != nil {
		receipt, err := readAgentMessageReceipt(c.home, id, body.CommandID)
		if err != nil {
			c.mu.Unlock()
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		if receipt.Outcome == messageWithdrawn || receipt.Outcome == messageHandedOff && (s == nil || !s.commands[body.CommandID]) && !agent.inHistory {
			c.mu.Unlock()
			if receipt.Digest != agentDigest(agent.delivery, body.Message, body.Quote) {
				snapshotError(w, 409, "idempotency_conflict")
				return
			}
			state, outcome := "pending", "uncertain"
			if receipt.Outcome == messageWithdrawn {
				state, outcome = "held", "cancelled"
			}
			agent.replay = &agentReplay{commandID: body.CommandID, state: state, outcome: outcome, quote: agent.quote}
			agent.text, agent.workspace = body.Message, receipt.Workspace
			return
		}
	}
	if s == nil && c.archivingLocked(id) {
		c.mu.Unlock()
		snapshotError(w, 409, "archive_in_progress")
		return
	}
	if s == nil && origin != nil && !c.closed {
		if !c.makeRecordRoom() {
			c.mu.Unlock()
			snapshotError(w, 429, "session_records_exhausted")
			return
		}
		s = &conversation{id: id, workspace: origin.Workspace, cwd: origin.Cwd, rpc: stoppedRPC(), state: "stopped", dead: true, events: make([]json.RawMessage, 0, 64), commands: make(map[string]bool)}
		c.sessions[id] = s
	}
	if s == nil {
		c.mu.Unlock()
		if kind == "send" || agent != nil && kind == "follow_up" {
			// Definitely not held: terminal history and unknown IDs are not controllable.
			snapshotError(w, 409, "read_only_history")
		} else {
			snapshotError(w, 404, "resource_not_found")
		}
		return
	}
	// A key a restart restored as delivered has no digest here; its history
	// answers below.
	if s.commands[body.CommandID] && agent != nil && (s.agentSent[body.CommandID] != nil || !agent.inHistory) {
		// An agent's key is the message: the same key with the same text
		// answers with the message it was and how it went, so an agent that
		// lost the reply can learn it. Another text under that key is
		// refused; it would be a second message passed off as the first.
		rec := s.agentSent[body.CommandID]
		if rec == nil || rec.digest != agentDigest(agent.delivery, body.Message, body.Quote) {
			c.mu.Unlock()
			snapshotError(w, 409, "idempotency_conflict")
			return
		}
		agent.replay = c.agentReplayLocked(s, body.CommandID, rec)
		agent.text = body.Message
		c.mu.Unlock()
		diagnostic.New(os.Stderr, "daemon").Info("conversation_message_repeated", "agent_id", "pi:"+id, "kind", kind, "command_id", body.CommandID, "receipt", agent.replay.outcome, "request_id", diagnostic.RequestID(r.Context()))
		return
	}
	if agent != nil && agent.inHistory {
		// Spent before this handle: the receiver's history has it. Its
		// delivery is not recorded there, so the text and quote decide.
		quote := ""
		if agent.history.Quote != nil {
			quote = agent.history.Quote.Message
		}
		c.mu.Unlock()
		if !historyCarries(agent.historyText, body.Message) || quote != body.Quote {
			snapshotError(w, 409, "idempotency_conflict")
			return
		}
		agent.replay = &agentReplay{commandID: body.CommandID, state: "pending", outcome: "accepted", quote: agent.history.Quote}
		agent.text = body.Message
		diagnostic.New(os.Stderr, "daemon").Info("conversation_message_repeated", "agent_id", "pi:"+id, "kind", kind, "command_id", body.CommandID, "receipt", "history", "request_id", diagnostic.RequestID(r.Context()))
		return
	}
	if s.handoffOpening || s.handoff != nil && s.handoff.claimed {
		// Once the click owns dispatch, neither conversation can take an
		// overlapping prompt until the handoff's relevant fence is released.
		c.mu.Unlock()
		snapshotError(w, 409, "message_not_admitted")
		return
	}
	// A spent command ID is this message arriving again, as a resend of a
	// POST whose reply was lost (the browser makes a new ID for every message
	// it sends, so the text is not compared). It is observed, never replayed,
	// and never refused either: a refusal says nothing was written, and the
	// page would put a delivered message back in the field as rejected. The
	// receipt (or Pi's queue) tells the outcome. The log line names the ID so
	// a repeat can be told from a second message in the gateway's log.
	if s.commands[body.CommandID] {
		state := "pending"
		receipt := s.receipts[body.CommandID]
		if kind == "send" && receipt == "held" {
			state = "held"
		}
		c.mu.Unlock()
		diagnostic.New(os.Stderr, "daemon").Info("conversation_message_repeated", "agent_id", "pi:"+id, "kind", kind, "command_id", body.CommandID, "receipt", receipt, "request_id", diagnostic.RequestID(r.Context()))
		historyJSON(w, map[string]any{"schema_version": 1, "command_id": body.CommandID, "state": state})
		return
	}
	if c.archivingLocked(id) {
		c.mu.Unlock()
		snapshotError(w, 409, "archive_in_progress")
		return
	}
	if paused != nil {
		c.mu.Unlock()
		writeAIRuleRefusal(w, paused)
		return
	}
	reply := body.ReplyTo != nil
	if reply {
		if questionSource != "" {
			key := body.ReplyTo.EntryKey
			if _, exists := pendingReplies(c.home, s)[key]; exists {
				c.mu.Unlock()
				snapshotError(w, 409, "reply_target_gone")
				return
			}
		}
		if excerpt == "" || clarify && questionSource == "" {
			c.mu.Unlock()
			snapshotError(w, 409, "reply_target_gone")
			return
		}
		if clarify {
			body.Message = clarificationPrompt(body.ReplyTo.EntryKey, body.CommandID, excerpt, body.Message)
		} else {
			body.Message = replyblock.Build(body.ReplyTo.EntryKey, excerpt, body.Message)
		}
	}
	if agent != nil && agentStatus != 0 {
		c.mu.Unlock()
		snapshotError(w, agentStatus, agentCode)
		return
	}
	if agent != nil {
		agent.text, agent.marked = body.Message, true
		c.rememberAgentMessageLocked(s, body.CommandID, agentDigest(agent.delivery, body.Message, body.Quote), agent.quote)
		body.Message = agentblock.Build(agent.from, body.CommandID, agent.quote, body.Message)
	}
	archiveState := "active"
	if c.home != "" {
		annotations, annotationErr := loadVisibility(c.home)
		archiveState = archiveFact(annotations, annotationErr, "pi:"+id)
	}
	// Held messages form one native prompt: admit a new message only if the
	// combined attachment and expanded-text budget still fits, preserving the
	// previous held messages when it does not.
	// An agent's message is never joined with them (below), so its budget
	// is its own.
	texts := make([]string, 0, len(s.held)+1)
	if agent == nil {
		for _, h := range s.held {
			texts = append(texts, h.text)
		}
	}
	texts = append(texts, body.Message)
	if expanded, _, err := promptAttachments(c.home, strings.Join(texts, "\n\n"), false); err != nil || len(expanded) > 65536 {
		c.mu.Unlock()
		code := "message_too_long"
		if err != nil {
			code = promptAttachmentRefusal(err)
		}
		snapshotError(w, 400, code)
		return
	}
	// The archived source only names the destination. Decide whether this
	// answer goes beside a running turn using the successor's state at
	// admission, not the state we saw while finding the moved question.
	forwardedAnswer := id != originalID && questionSource != ""
	if forwardedAnswer {
		kind = "send"
		if liveChild(s) && (s.runActive || s.state == "accepted" || s.state == "pending") {
			kind = "follow_up"
		}
	}
	// Ordinary words sent during a scheduled turn wait as a new turn, even
	// if the UI sent them as a steer/follow-up. A blocking answer uses the
	// separate question path and stays with the turn that requested it.
	if s.scheduleLease != nil {
		kind = "send"
	}
	// A turn that ended after the page last looked would refuse the message
	// and give it back as if the person had done something wrong (Jari
	// 31.10.). A browser steer or follow-up that finds Pi live and idle
	// starts the next turn instead, as Pi's own prompt would. Pi's queue
	// never shows it; native history does.
	if idleStarts && kind != "send" && !notRunning(s) && !s.waking && !s.runActive && (s.state == "idle" || s.state == "rejected") {
		diagnostic.New(os.Stderr, "daemon").Info("conversation_message_started", "agent_id", "pi:"+id, "kind", kind, "command_id", body.CommandID, "request_id", diagnostic.RequestID(r.Context()))
		kind = "send"
	}
	// An agent's follow-up waits for the turn that runs; when none runs,
	// because it ended while the agent wrote or Pi rests, it starts the next
	// one, as a send would. Refusing it would tell the agent nothing it
	// could act on except to send the same message again.
	if agent != nil && kind == "follow_up" && !s.runActive && !s.waking && (notRunning(s) || s.state == "idle" || s.state == "rejected") {
		diagnostic.New(os.Stderr, "daemon").Info("conversation_message_started", "agent_id", "pi:"+id, "kind", kind, "command_id", body.CommandID, "request_id", diagnostic.RequestID(r.Context()))
		kind = "send"
	}
	// Held messages reach Pi joined as one prompt, and the block is read only
	// at the start of a message: a reply never joins behind others. Checked
	// after a browser steer may have become a send.
	if kind == "send" && len(s.held) > 0 && (reply || heldHasQuestionReply(s.held)) {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	// An agent's message is never joined with another held message, in
	// either order (heldHasAgentMessage).
	if kind == "send" && len(s.held) > 0 && (agent != nil || heldHasAgentMessage(s.held)) {
		// The held messages wait for a start that failed or that someone
		// stopped: an agent's message tries it again, as a person's send
		// would, so that what waits is delivered and a follow-up asked again
		// (sendAgentMessage) can queue behind its turn.
		// Once for a request: a start that fails again is its answer.
		retry := agent != nil && !agent.startRetried && archiveState == "active" && !c.closed && c.runtime != nil && (s.state == "start_failed" || s.state == "stopped") && !liveChild(s) && !s.waking && !s.compacting
		if retry {
			agent.startRetried = true
			s.state, s.startProblem, s.lazy = "starting", "", true
			if c.journal != nil {
				c.journal.appendInvalidation("pi:" + s.id)
			}
		}
		if agent != nil {
			agent.refusal = "undelivered_messages"
		}
		c.mu.Unlock()
		if retry {
			go c.startHeld(s)
		}
		snapshotError(w, 409, "control_uncertain")
		return
	}
	// A plain send to a conversation whose Pi is not running (yet) is held by
	// the daemon and starts Pi if nothing is starting it already. Pi refuses
	// a prompt while it compacts, so a send then is held until it is done.
	if agent != nil && archiveState == "archived" {
		agent.refusal = "conversation_archived"
	}
	if kind == "send" && (s.scheduleLease != nil || notRunning(s) || s.waking || s.compacting || s.reloading) {
		if archiveState != "active" {
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
		c.holdLocked(w, s, body.Message, body.CommandID, body.FirstChoice, questionSource != "", agentDelivery(agent), body.Replaces)
		return
	}
	// A participant's message or a release still waits for this live Pi:
	// the owner's send queues behind it, in arrival order, and is never
	// joined with it (turn_modes_linux.go).
	if kind == "send" && (len(s.guestHeld) > 0 || heldAlone(s.held)) {
		if archiveState != "active" || body.FirstChoice != nil {
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
		c.holdBehindGuestLocked(w, s, body.Message, body.CommandID, questionSource != "", agentDelivery(agent), body.Replaces)
		return
	}
	// Messages from before a restart are on their way into Pi's queue again:
	// a newer one does not overtake them. A moved answer also waits here
	// when the successor's new turn is visible before Pi acknowledges it.
	waitingForQueue := len(s.held) > 0 && s.held[0].kind != ""
	waitingForPrompt := forwardedAnswer && s.state == "pending" && s.pendingKind == "send"
	if kind != "send" && (waitingForQueue || waitingForPrompt) && (s.state == "accepted" || s.state == "pending") && archiveState == "active" && !c.closed && !s.aborting && len(s.commands) < maxConversationCommands && len(s.held) < maxHeldMessages {
		h := heldMessage{id: body.CommandID, text: body.Message, seq: s.nextHeldSeq(), questionReply: questionSource != "", kind: kind, alone: true}
		if err := c.keepAdmittedUnsentLocked(s, unsentMessage{ID: h.id, Kind: kind, Text: h.text, Seq: h.seq, QuestionReply: h.questionReply, Delivery: agentDelivery(agent)}, nil, body.Replaces); err != nil {
			c.mu.Unlock()
			if errors.Is(err, errReplacesGone) {
				snapshotError(w, 409, "replaces_gone")
			} else {
				snapshotError(w, 503, "native_source_unavailable")
			}
			return
		}
		s.commands[h.id] = true
		// Behind the ones that also go to the queue, ahead of later sends.
		at := 0
		for at < len(s.held) && s.held[at].kind != "" {
			at++
		}
		s.held = append(s.held[:at:at], append([]heldMessage{h}, s.held[at:]...)...)
		c.receipt(s, h.id, "held")
		c.invalidateLocked(s)
		c.mu.Unlock()
		go c.feedQueue(s)
		historyJSON(w, map[string]any{"schema_version": 1, "command_id": body.CommandID, "state": "pending"})
		return
	}
	// A child whose input this daemon has closed (a cut-off write) is ending:
	// a message now would reach no Pi.
	if archiveState != "active" || c.closed || s.aborting || (kind == "send" && s.state != "idle" && s.state != "rejected") || (kind != "send" && s.state != "accepted") || s.rpc.overflow.Load() || s.rpc.inputEndCause() != "" || len(s.commands) >= maxConversationCommands {
		state := s.state
		c.mu.Unlock()
		diagnostic.New(os.Stderr, "daemon").Info("conversation_message_refused", "agent_id", "pi:"+id, "kind", kind, "command_id", body.CommandID, "state", state, "archive", archiveState, "request_id", diagnostic.RequestID(r.Context()))
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if body.FirstChoice != nil && (s.state != "idle" || len(s.commands) != 0 || s.acceptedMessages != 0 || s.dead || s.recapping || s.questionID != "") {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	oldState := s.state
	wasSettled := s.settled
	previousSettlement := s.settlement
	ids, message, choice := []string{body.CommandID}, body.Message, body.FirstChoice
	if kind == "send" && len(s.held) > 0 {
		// Messages still held reach Pi first, joined with this one: a direct
		// send never overtakes them. Over Pi's prompt limit, refuse only this
		// message and keep what is held.
		texts := make([]string, 0, len(s.held)+1)
		ids = make([]string, 0, len(s.held)+1)
		for _, h := range s.held {
			ids = append(ids, h.id)
			texts = append(texts, h.text)
		}
		ids = append(ids, body.CommandID)
		message = strings.Join(append(texts, body.Message), "\n\n")
		if len(message) > maxHeldBytes {
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
		if choice == nil {
			choice = s.heldChoice
		}
	}
	if kind == "send" {
		if c.retireHandoffLocked(s.id) != nil {
			c.mu.Unlock()
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
	}
	kept := unsentMessage{ID: body.CommandID, Kind: kind, Text: body.Message, Seq: s.nextHeldSeq(), QuestionReply: questionSource != "", Delivery: agentDelivery(agent), Choice: body.FirstChoice}
	if err := c.keepAdmittedUnsentLocked(s, kept, &message, body.Replaces, ids[:len(ids)-1]...); err != nil {
		c.mu.Unlock()
		if errors.Is(err, errReplacesGone) {
			snapshotError(w, 409, "replaces_gone")
		} else {
			snapshotError(w, 503, "native_source_unavailable")
		}
		return
	}
	if kind == "send" {
		s.held, s.heldChoice, s.lazy = nil, nil, false
	}
	s.commands[body.CommandID] = true
	if questionSource != "" {
		s.beginQuestionWrite(body.CommandID, message)
	}
	c.beginPrompt(s, kind, ids)
	c.mu.Unlock()
	// A disconnect must not cancel the native request. Never retry ambiguous writes.
	go c.finishPrompt(s, kind, ids, message, choice, oldState, wasSettled, previousSettlement)
	historyJSON(w, map[string]any{"schema_version": 1, "command_id": body.CommandID, "state": "pending"})
}

// beginPrompt marks a native message write as pending. Caller holds c.mu and
// has spent the command IDs. A send starts a new turn; steer/follow_up do not.
func (c *ConversationController) beginPrompt(s *conversation, kind string, ids []string) {
	s.cancelTurnArchive()
	s.recapOnly, s.autoWake = false, false
	s.state = "pending"
	s.pendingKind = kind
	s.lastUsed = time.Now()
	s.ack = "pending"
	if kind == "send" {
		s.turnGeneration++
		s.interrupted = false
		s.settled = false
		s.settlement = nil
		s.authError = ""
		s.question = nil
		s.questionID = ""
		s.queuedQuestions = nil
		for _, id := range ids {
			c.receipt(s, id, "pending")
		}
		s.promptIDs, s.promptStopTurn = ids, true
	}
	s.command = ids[len(ids)-1]
	c.pauseRecap(s)
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
}

// finishPrompt performs one correlated native write and records its receipt
// for every command ID it carries. A held prompt carries several IDs: their
// texts reached Pi together, so they share one outcome.
func (c *ConversationController) finishPrompt(s *conversation, kind string, ids []string, message string, choice *piStartupChoice, oldState string, wasSettled bool, previousSettlement map[string]string) {
	rpcKind := kind
	if rpcKind == "send" {
		rpcKind = "prompt"
	}
	var reply piReply
	var err error
	var told []string
	// The agent's section choice made before this message was sent belongs
	// to the reply the person answers; one made after it, while Pi already
	// works on the message, stands even if Pi's receipt arrives later.
	sentAt := time.Now()
	expanded, images, attachmentErr := promptAttachments(c.home, message, true)
	// A file removed since admission is a definite rejection: Pi received
	// nothing. Do not turn this local pre-send failure into an uncertain write.
	if attachmentErr == nil {
		if choice != nil {
			err = c.applyFirstChoice(s, choice)
		}
		if err == nil {
			timeout := promptRequestTimeout(images)
			c.mu.Lock()
			if c.promptTimeout > 0 {
				timeout = c.promptTimeout
			}
			c.mu.Unlock()
			// A cancelled scheduled wake the agent has not heard of goes
			// with the person's message, never as a turn of its own.
			if rpcKind == "prompt" {
				told = c.tellCancelledWakes(s)
				showSession := ""
				c.mu.Lock()
				if showOwnerPrompt(s, ids) {
					showSession = s.id
				}
				c.mu.Unlock()
				reply, err = s.rpc.requestReceiptWithContext("prompt", expanded, timeout, true, nil, showSession, images...)
			} else {
				reply, err = s.rpc.requestQueue(rpcKind, expanded, timeout, images...)
			}
		}
	}
	accepted := reply.Accepted
	// A frame cut off before its end never reached Pi: a definite outcome,
	// told to the person as such, never an uncertain write.
	undelivered := errors.Is(err, errPiNotReceived) || errors.Is(err, errPiRequestBusy)
	if undelivered {
		err = nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	s.pendingKind = ""
	c.unsentOutcomeLocked(s, ids, accepted, reply.Handled, err)
	if err == nil && !accepted {
		for key, write := range s.questionWrites {
			if write.id == ids[len(ids)-1] {
				delete(s.questionWrites, key)
				if c.journal != nil {
					c.journal.appendInvalidation("pi:" + s.id)
				}
			}
		}
	}
	// An agent's steer or follow-up keeps Pi's answer for a repeat of its
	// key (a send's is its receipt).
	if kind != "send" {
		c.agentOutcomeLocked(s, ids, accepted, err, undelivered)
	}
	// A prompt Pi may have taken carries the catch-up of the rest it woke
	// from; the card has said its piece.
	if err != nil || accepted {
		s.told = true
	}
	if err == nil && accepted {
		// The person replied: a raise or Ei nyt has served its purpose, and
		// so has the agent's choice for the reply they answered.
		c.supersedeAgentSection(s.id, sentAt)
		if len(told) > 0 {
			go c.wakesTold(told)
		}
		go func() {
			if c.clearTurnMark(s.id, sentAt) && c.journal != nil {
				c.journal.appendInvalidation("pi:" + s.id)
			}
		}()
	}
	if undelivered && s.state != "pending" && s.command == ids[len(ids)-1] {
		// The ending child's watcher came first and made the prompt
		// uncertain; that Pi never received it is known here. A send started
		// no turn, but a steer or follow-up came during one that the ending
		// child may have cut off.
		s.ack = "rejected"
		if kind == "send" {
			s.interrupted = false
			for _, id := range ids {
				if s.receipts[id] != "kept" { // the conversation shows it already
					c.receipt(s, id, "undelivered")
				}
			}
		}
		return
	}
	if s.state != "pending" {
		return
	}
	switch {
	case err != nil:
		s.state = "uncertain"
		s.ack = "uncertain"
	case !accepted:
		s.state = "rejected"
		if kind == "send" && wasSettled {
			s.settled = true // No new native message reached Pi.
			s.settlement = previousSettlement
			c.scheduleAutomaticRecap(s)
		}
		if kind != "send" {
			s.state = oldState
			if s.settled {
				s.state = "idle"
			}
		}
		s.ack = "rejected"
		if !s.runActive && len(s.held) > 0 && s.held[0].kind != "" {
			// The rejected prompt never took the turn that these messages
			// were waiting beside. They still own their places in line.
			go c.deliverHeld(s)
		}
	default:
		s.state = "accepted"
		s.ack = "accepted"
		// An extension command can finish without starting a turn. In that
		// case Pi sends a handled receipt, not an agent_settled event. Work
		// the extension starts independently still has its own run events.
		if s.settled || (reply.Handled && !s.runActive) {
			s.state = "idle"
			// Settlement cannot drain held work while the receipt is pending;
			// a handled command may have no settlement event at all.
			if len(s.held)+len(s.guestHeld)+len(c.strandedLocked(s)) > 0 {
				go c.deliverHeld(s)
			} else {
				go c.deliverMemberLines(s)
			}
		} else if len(s.held) > 0 && s.held[0].kind != "" {
			go c.feedQueue(s)
		}
	}
	if kind == "send" && s.state != "accepted" {
		// Refused, uncertain or handled without a turn: whatever Pi runs
		// next is not the turn a deferred Stop named.
		s.promptStopTurn = false
	}
	// Native settlement can publish before this acknowledgement takes the
	// lock. It could not schedule while pending. A rejected queue message
	// also returns to idle without another native event to schedule for it.
	if s.state == "idle" && s.settled && s.settlement["native_key"] != "" {
		c.scheduleAutomaticRecap(s)
	}
	if kind == "send" {
		outcome := s.ack
		if undelivered {
			outcome = "undelivered"
		}
		for _, id := range ids {
			if s.receipts[id] != "kept" { // the conversation shows it already
				c.receipt(s, id, outcome)
			}
		}
		if s.ack == "accepted" {
			s.acceptedMessages++
			if s.acceptedMessages == 1 {
				// Use what the person wrote, not a reply quote.
				s.firstText = prefixBytes(agentblock.Strip(replyblock.Strip(message)), 2048)
				if s.acceptedPromptTitle() != "" && c.journal != nil {
					c.journal.appendInvalidation("pi:" + s.id)
				}
			}
		}
	} else if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
}

// journalPosition is the journal cursor a status reply carries. Caller holds
// c.mu: a conversation's state changes and the events that publish them are
// made under c.mu, so a status read together with this position reflects
// every event up to it, and a browser can order status replies against each
// other and against the event stream ("" without a journal).
func (c *ConversationController) journalPosition() string {
	if c.journal == nil {
		return ""
	}
	return c.journal.position()
}
func (c *ConversationController) readReceipt(w http.ResponseWriter, r *http.Request, id string) {
	if r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	result := ""
	if s != nil {
		result = s.receipts[r.URL.Query().Get("command_id")]
	}
	c.mu.Unlock()
	if result == "" {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "command_id": r.URL.Query().Get("command_id"), "state": result})
}
func (c *ConversationController) observe(w http.ResponseWriter, r *http.Request, id string) {
	if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	position := c.journalPosition()
	c.mu.Unlock()
	if s == nil {
		// No handle in this incarnation. A browser-started conversation is still
		// readable and resumable on send; opening it never starts Pi.
		c.stoppedStatus(w, id, position)
		return
	}
	c.mu.Lock()
	position = c.journalPosition()
	// Pi may await a dialog in agent_start before publishing that event.
	// An accepted turn waiting there still needs the browser's Stop control.
	runActive := s.shownActive() || (s.state == "accepted" && (s.questionID != "" || s.aborting))
	held, heldOthers, undelivered := heldView(s.held), heldOthersView(s.held), s.undeliveredView(c.home)
	startProblem, interrupted := s.startProblem, s.interrupted
	_, awake, resting := c.restOf(s)
	var recapFailed map[string]string
	if f := s.recapFailure; f != nil {
		recapFailed = map[string]string{"reason": f.Reason, "through": f.Through, "trigger": f.Trigger}
	}
	startupChoice, authError := s.startupChoice, s.authError
	var activeScheduleModel *piStartupChoice
	if s.scheduleTurn != nil && s.scheduleLease != nil && s.scheduleTurn.ID == s.scheduleLease.id &&
		(s.state == "accepted" || runActive) && s.scheduleLease.model != nil {
		choice := *s.scheduleLease.model
		activeScheduleModel = &choice
	}
	state, command, ack, cursor, lost := s.state, s.command, s.ack, s.cursor, s.lost
	settlement := s.settlement
	question := s.question
	receipt := ""
	if s.receipts != nil {
		receipt = s.receipts[s.command]
	}
	// The latest command can wait here again (a press on an undelivered one,
	// or one taken back from Pi's queue): its outcome is still to come, and
	// the held list says that it waits.
	if receipt == "held" {
		receipt = "pending"
	}
	queueSteering, queueFollowUp, queueRevision := writtenTexts(c.home, s.queueSteering), writtenTexts(c.home, s.queueFollowUp), s.queueRevision
	bash := s.bash.view()
	events := append([]json.RawMessage{}, s.events...)
	cwd, path := s.cwd, s.historyPath
	// A lost frame makes a live child's control uncertain. A reaped child's
	// stream always ends in a read error; its receipts already say what is
	// uncertain, and the conversation is simply stopped.
	if s.rpc.overflow.Load() && !s.dead {
		state = "uncertain"
		lost = true
		s.state = state
		if s.ack == "pending" {
			s.ack = "uncertain"
			ack = "uncertain"
		}
		if receipt == "pending" {
			receipt = "uncertain"
		}
		c.uncertainPrompt(s)
	}
	c.mu.Unlock()
	// Discovery checks the native header only until this conversation's path is
	// known. Thereafter status uses metadata, not a JSONL read. A present file
	// is only a change hint; the history endpoint decides readability.
	discoveryUnavailable := false
	if path == "" {
		if sessions, err := nativeSessions(c.nativeCfg()); err == nil {
			for _, n := range sessions {
				if n.id != id {
					continue
				}
				if n.cwd != cwd || n.state != "readable" {
					discoveryUnavailable = true
				} else {
					path = n.path
					c.mu.Lock()
					if c.sessions[id] == s {
						s.historyPath = path
					}
					c.mu.Unlock()
				}
				break
			}
		} else {
			discoveryUnavailable = true
		}
	}
	revision := ""
	history := "missing"
	if discoveryUnavailable {
		history = "unavailable"
	}
	if path != "" {
		info, err := os.Lstat(path)
		switch {
		case errors.Is(err, os.ErrNotExist):
			// A removed file is not readable; do not continue to trust its hint.
		case err != nil || !info.Mode().IsRegular():
			history = "unavailable"
		default:
			if owner, ok := fileOwner(info); !ok || owner != c.cfg.UID {
				history = "unavailable"
			} else {
				history = "present"
				revision = opaque("rev_", fmt.Sprintf("%d:%d:%d", info.Size(), info.ModTime().UnixNano(), info.Mode()))
			}
		}
	}
	// A resting Pi cannot be finishing its turn, so a branch that ends
	// mid-turn says the turn was cut when Pi stopped.
	interruptedTurn := resting && !awake && history == "present" && c.turnCut(path)
	continuation := "unproven"
	if r.URL.Query().Get("continuation") == "true" {
		if releasePermit, ok := c.proofPermit(r.Context()); ok {
			func() {
				defer releasePermit()
				owner, _, ws, _, _, _, proof := c.continuationProof(id)
				if ws != nil {
					_ = ws.Close()
				}
				if owner != nil {
					_ = owner.release()
				}
				if proof != "source_unavailable" {
					continuation = continuationView(proof)
				}
			}()
		}
	}
	// A concurrent continuation can change the handle while the probe runs.
	// Never advertise eligibility for a superseded handle.
	c.mu.Lock()
	hasHandle := !c.closed && c.sessions[id] == s
	if !hasHandle {
		continuation = "unproven"
	}
	c.mu.Unlock()
	reply := map[string]any{"schema_version": 1, "agent_id": "pi:" + id, "workspace_id": s.workspace, "state": state, "run_active": runActive, "presence_available": hasHandle, "startup_choice": startupChoice, "goal_model_unavailable": s.goalModelUnavailable, "continuation": continuation, "command_id": command, "ack": ack, "send_receipt": receipt, "turn_settled": settlement, "auth_error": authError, "pending_question": question, "event_cursor": cursor, "journal_cursor": position, "events": events, "event_loss": lost, "native_history": history, "native_revision": revision, "history_query": "/api/v1/agents/pi:" + id + "/history", "queue": map[string]any{"revision": queueRevision, "steering": queueSteering, "follow_up": queueFollowUp}, "held": held, "held_others": heldOthers, "undelivered": undelivered, "start_problem": startProblem, "interrupted": interrupted, "interrupted_turn": interruptedTurn, "bash": bash, "recap_failure": recapFailed}
	if hasHandle && activeScheduleModel != nil && r.Header.Get(scheduleContinuationHeader) == "1" && c.scheduleContinuationEnabled() {
		reply["active_schedule_model"] = activeScheduleModel
	}
	if successor := c.archivedSuccessor(id); successor != nil {
		reply["successor"] = successor
	}
	historyJSON(w, reply)
}

// answerQuestion spends the native request ID before touching Pi. This uncorrelated
// native write has no receipt: delivery is always uncertain, never retryable.
func (c *ConversationController) answerQuestion(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		RequestID string          `json:"request_id"`
		Action    string          `json:"action"`
		Value     json.RawMessage `json:"value"`
	}
	if decodeControl(r, &body, 66000) != nil || len(body.RequestID) < 1 || len(body.RequestID) > 200 || (body.Action != "answer" && body.Action != "cancel") {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if c.closed || s.dead || s.rpc.overflow.Load() || s.questionID != body.RequestID || s.spentQuestions[body.RequestID] || s.state == "uncertain" || s.state == "stopping" || s.abortDialogs != nil {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	kind := s.questionKind
	value := any(nil)
	if body.Action == "cancel" {
		if len(body.Value) != 0 {
			c.mu.Unlock()
			snapshotError(w, 400, "invalid_request")
			return
		}
	} else {
		switch kind {
		case "confirm", "permission":
			var b bool
			if string(body.Value) != "true" && string(body.Value) != "false" {
				c.mu.Unlock()
				snapshotError(w, 400, "invalid_request")
				return
			}
			_ = json.Unmarshal(body.Value, &b)
			value = b
		case "input", "select", "approval", "editor":
			if kind == "editor" {
				editor, ok := s.question["editor"].(editorQuestionView)
				// An incomplete draft isn't safe to return as a whole document.
				if !ok || editor.Truncated || string(body.Value) == "null" {
					c.mu.Unlock()
					snapshotError(w, 400, "invalid_request")
					return
				}
			}
			var text string
			if json.Unmarshal(body.Value, &text) != nil || len(text) > 65536 || !utf8.ValidString(text) {
				c.mu.Unlock()
				snapshotError(w, 400, "invalid_request")
				return
			}
			if kind == "select" || kind == "approval" {
				found := false
				for _, choice := range s.questionChoices {
					if choice == text {
						found = true
					}
				}
				if !found {
					c.mu.Unlock()
					snapshotError(w, 400, "invalid_request")
					return
				}
			}
			value = text
		default:
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
	}
	if text, ok := value.(string); ok && kind != "approval" && strings.TrimSpace(text) != "" && s.runActive {
		// The tool that asked may be cut off before its result is in
		// history; the words are the person's all the same. A yes or no, and
		// an approval, are not kept: they are asked again.
		prompt, _ := s.question["prompt"].(string)
		if answerID, ok := uuid(); ok {
			_ = c.keepUnsentLocked(s, unsentMessage{ID: answerID, Kind: "answer", Text: text, Question: prompt, Calls: s.runningCalls()}, &text)
		}
	}
	if s.teamsTicket != "" {
		allow, _ := value.(bool)
		if c.answerTeams == nil || s.rpc.cmd == nil || s.rpc.cmd.Process == nil || !c.answerTeams(s.rpc.cmd.Process, s.teamsTicket, allow) {
			value = false
		}
	}
	s.spentQuestions[body.RequestID] = true
	s.questionID = ""
	s.question = nil
	s.teamsTicket = ""
	if len(s.queuedQuestions) > 0 {
		c.showQuestion(s, s.queuedQuestions[0])
		s.queuedQuestions = s.queuedQuestions[1:]
	} else if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	// The request is spent: a failed write may still have reached Pi in
	// part or whole, so the answer is uncertain, never refused (a refusal
	// tells the browser nothing was written and it may answer again).
	_ = s.rpc.respondUI(body.RequestID, kind, value, body.Action == "cancel")
	historyJSON(w, map[string]any{"schema_version": 1, "request_id": body.RequestID, "state": "uncertain"})
}

// startAbortLocked begins interrupting the accepted turn under command. The
// caller has already checked that command's own spent-ID and target rules.
// Caller holds c.mu.
func (c *ConversationController) startAbortLocked(s *conversation, command string) bool {
	if c.closed || s.dead || s.state != "accepted" || s.settled || s.aborting || s.rpc.overflow.Load() {
		return false
	}
	s.command = command
	s.ack = "pending"
	c.beginAbort(s, func(accepted bool, err error) {
		if s.command != command || c.closed || s.state == "uncertain" || s.state == "stopping" {
			return
		}
		switch {
		case err != nil:
			s.ack = "uncertain"
			s.state = "uncertain"
		case !accepted:
			s.ack = "rejected"
		default:
			s.ack = "accepted"
		}
	})
	return true
}

// clearQueue returns only Pi's correlated clear_queue response. No local queue
// snapshot is interpreted as proof of removal: delivery may race the clear.
// A Stop also asks for the queued messages Pi delivered that the model has not
// answered (pi_unanswered_linux.go); the turn it stops will never answer them.
// With stop, the same request interrupts the turn after the clear: a browser
// that closes right after the press still stops the turn, and the returned
// texts stay as undelivered messages for the next page.
func (c *ConversationController) clearQueue(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		CommandID  string          `json:"command_id"`
		Unanswered bool            `json:"unanswered"`
		Stop       bool            `json:"stop"`
		Target     *heldStopTarget `json:"stop_target"`
	}
	if decodeControl(r, &body, 4096) != nil || !sessionIDPattern.MatchString(body.CommandID) || !body.Target.valid() || (body.Target != nil && !body.Unanswered) || (body.Stop && !body.Unanswered) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	// A message's native write can still be waiting for Pi to accept it
	// when Stop arrives from the same page, another tab, or a closing tab.
	// Let that write settle under its own state, then clear and stop rather
	// than refusing the Stop and leaving the turn running.
	deadline := time.Now().Add(16 * time.Second)
	for body.Stop && s.state == "pending" && (s.pendingKind == "send" || s.pendingKind == "steer" || s.pendingKind == "follow_up") && !c.closed && !s.aborting && !s.commands[body.CommandID] && time.Now().Before(deadline) {
		c.mu.Unlock()
		time.Sleep(5 * time.Millisecond)
		c.mu.Lock()
		s = c.sessions[id]
		if s == nil {
			c.mu.Unlock()
			snapshotError(w, 404, "resource_not_found")
			return
		}
	}
	if c.closed || s.aborting || s.state == "pending" || s.state == "uncertain" || s.state == "stopping" || s.rpc.overflow.Load() || s.commands[body.CommandID] || len(s.commands) >= maxConversationCommands {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if body.Target != nil && !body.Target.matchesTurn(c, s) {
		c.mu.Unlock()
		snapshotError(w, 409, "stop_target_changed")
		return
	}
	if !body.Unanswered && s.clarificationInPiQueue() {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	s.commands[body.CommandID] = true
	oldState := s.state
	s.state = "pending"
	s.pendingKind = ""
	s.ack = "pending"
	s.command = body.CommandID
	s.clearStop, s.clearReturn = body.Unanswered, nil
	// Asked back: whatever happens to this request, they do not go by
	// themselves after a restart.
	taken := []string{}
	fedIDs := map[string]bool{}
	// Those from before a restart that are not in Pi's queue again yet are
	// part of the queue the person sees and takes back.
	var fed, rest []heldMessage
	for _, h := range s.held {
		if h.kind != "" {
			fed, taken = append(fed, h), append(taken, h.id)
			fedIDs[h.id] = true
			if m := s.unsent.find(h.id); m != nil {
				m.Taken = true
			}
		} else {
			rest = append(rest, h)
		}
	}
	s.held = rest
	if !s.unsent.empty() {
		for i := range s.unsent.Messages {
			if m := &s.unsent.Messages[i]; m.Sent != nil && (m.Kind == "steer" || m.Kind == "follow_up") && m.Problem == "" && s.commands[m.ID] {
				m.Taken = true
				taken = append(taken, m.ID)
			}
		}
		_ = c.saveUnsentLocked(s)
	}
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
	c.mu.Unlock()
	reply, err := s.rpc.requestQueue("clear_queue", "", 4*time.Second)
	c.mu.Lock()
	if s.state == "pending" {
		if err != nil {
			s.state = "uncertain"
			s.ack = "uncertain"
		} else if !reply.Accepted {
			s.state = oldState
			s.ack = "rejected"
		} else {
			s.state = oldState
			if s.settled && oldState == "accepted" {
				s.state = "idle"
			}
			s.ack = "accepted"
		}
		if err == nil && s.settled && s.scheduleLease != nil {
			s.state = "pending" // native settled, not handed back to ordinary work yet
		}
	}
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
	accepted := err == nil && reply.Accepted
	if len(fed) > 0 && !c.closed {
		if accepted {
			for _, h := range fed {
				c.receipt(s, h.id, "cancelled")
				if h.kind == "steer" {
					reply.Steering = append(reply.Steering, h.text)
				} else {
					reply.FollowUp = append(reply.FollowUp, h.text)
				}
			}
		} else {
			s.held = append(fed, s.held...)
			go c.feedQueue(s)
		}
	}
	unanswered := s.clearReturn
	var returned []returnedMessage
	if !c.closed && accepted {
		if c.home == "" {
			c.dropUnsentLocked(s, taken...)
		} else {
			converted := map[string]bool{}
			changed := false
			for _, group := range []struct {
				raw     []string
				kind    string
				problem string
			}{
				{unanswered, "send", unsentUnknown},
				{reply.Steering, "steer", unsentUndelivered},
				{reply.FollowUp, "follow_up", unsentUndelivered},
			} {
				refs, ok := c.keepReturnedLocked(s, group.raw, group.kind, group.problem)
				if ok {
					changed = true
				}
				for _, ref := range refs {
					converted[ref.MessageID] = true
				}
				returned = append(returned, refs...)
			}
			var drop, reset []string
			for _, msgID := range taken {
				if converted[msgID] {
					continue
				}
				if fedIDs[msgID] {
					drop = append(drop, msgID)
				} else {
					reset = append(reset, msgID)
				}
			}
			for _, msgID := range reset {
				if m := s.unsent.find(msgID); m != nil {
					m.Taken = false
				}
			}
			if len(drop) > 0 {
				c.dropUnsentLocked(s, drop...)
			}
			if changed || len(reset) > 0 {
				_ = c.saveUnsentLocked(s)
			}
		}
	} else if !c.closed && err == nil {
		for _, msgID := range taken {
			if m := s.unsent.find(msgID); m != nil {
				m.Taken = false
			}
		}
	}
	stopStarted := false
	if body.Stop && !c.closed && (body.Target == nil || body.Target.matchesTurn(c, s)) && (accepted || err == nil) {
		stopStarted = c.startAbortLocked(s, body.CommandID)
	}
	s.clearStop, s.clearReturn = false, nil
	// A correlated clear receipt remains valid even if Pi exits or a stop races
	// after the native removal. Never discard the only copy of these texts.
	c.mu.Unlock()
	if !accepted {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	// What goes back to the person's field is theirs: an agent's message
	// removed from the queue is not put there, as a held one is not
	// (heldView). The sending agent keeps its own copy in its tool result.
	written := func(texts []string) []string {
		own := make([]string, 0, len(texts))
		for _, text := range texts {
			if _, _, ok := agentblock.Parse(text); !ok {
				own = append(own, text)
			}
		}
		return writtenTexts(c.home, own)
	}
	result := map[string]any{"schema_version": 1, "command_id": body.CommandID, "state": "accepted", "removed_queue": map[string]any{"steering": written(reply.Steering), "follow_up": written(reply.FollowUp)}}
	if body.Unanswered {
		result["unanswered"] = written(unanswered)
	}
	if len(returned) > 0 {
		result["returned"] = returned
	}
	if body.Stop {
		if stopStarted {
			result["stop"] = "pending"
		} else {
			result["stop"] = "rejected"
		}
	}
	historyJSON(w, result)
}

// abort interrupts the current Pi turn, not the Pi process or its detached tools.
// A command ID is spent before writing so an uncertain receipt cannot be retried.
func (c *ConversationController) abort(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		CommandID string          `json:"command_id"`
		Target    *heldStopTarget `json:"stop_target"`
	}
	if decodeControl(r, &body, 4096) != nil || !sessionIDPattern.MatchString(body.CommandID) || !body.Target.valid() {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if body.Target != nil && !body.Target.matchesTurn(c, s) {
		c.mu.Unlock()
		snapshotError(w, 409, "stop_target_changed")
		return
	}
	if c.closed || s.dead || s.state != "accepted" || s.settled || s.aborting || s.rpc.overflow.Load() || s.commands[body.CommandID] || len(s.commands) >= maxConversationCommands {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	s.commands[body.CommandID] = true
	c.startAbortLocked(s, body.CommandID)
	c.mu.Unlock()
	historyJSON(w, map[string]any{"schema_version": 1, "command_id": body.CommandID, "state": "pending"})
}

func (c *ConversationController) stop(w http.ResponseWriter, r *http.Request, id string) {
	if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if s.state != "stopping" {
		s.startupCancelled = true
		s.state = "stopping"
		stopFor(s, "person")
		if c.journal != nil {
			c.journal.appendInvalidation("pi:" + id)
		}
		go func() {
			_ = s.rpc.close()
			c.mu.Lock()
			settleStoppedLocked(s)
			if c.journal != nil {
				c.journal.appendInvalidation("pi:" + id)
			}
			c.mu.Unlock()
		}()
	}
	c.mu.Unlock()
	historyJSON(w, map[string]any{"schema_version": 1, "state": "termination_unknown"})
}

// A completed Pi device login has been checked against native credentials.
// Clearing only login failures leaves unrelated provider/model failures intact.
func (c *ConversationController) ClearPiAuthFailures() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, s := range c.sessions {
		if s.authError == "pi_auth_failed" && (s.rpc == nil || !s.rpc.assigned) && !insidePath(s.historyPath, filepath.Join(c.home, subscriptionHistoryRoot)) {
			s.authError = ""
		}
	}
}

// Pi's native error stays in history; expose only a fixed classification.
// An unsupported account model cannot be repaired by signing in again.
func modelUnsupported(text string) bool {
	lower := strings.ToLower(text)
	return strings.Contains(lower, "model") && strings.Contains(lower, "not supported") && strings.Contains(lower, "account")
}

// Match authentication failures, not arbitrary provider errors. Claude's
// bridge words an expired subscription "Failed to authenticate: OAuth session
// expired and could not be refreshed" (recorded with Pi 1.3.0, bridge 0.9.3).
// Pi words a Google AI Ultra plan sign-in that Google ended "Your Google AI
// Ultra plan sign-in is no longer valid. Run /login to sign in again."
// Pi's HTTP adapters emit a leading status, a normalized "Provider (status):"
// prefix, or an explicit HTTP status. Unmarked numbers may be request IDs or
// how many minutes a quota still has to run.
var providerStatusPattern = regexp.MustCompile(`(?i)^(?:error:\s*)?([45]\d\d)\b|^[A-Za-z][A-Za-z0-9 ._/-]{0,80}\s+\(([45]\d\d)\):|\bHTTP(?:/\d(?:\.\d)?)?\s+([45]\d\d)\b`)

func providerHTTPStatus(text string) string {
	m := providerStatusPattern.FindStringSubmatch(strings.TrimSpace(text))
	if len(m) == 0 {
		return ""
	}
	return m[1] + m[2] + m[3]
}

func modelAuthFailure(text string) bool {
	// The Gemini SDK can pass the raw Google error envelope. Classify its
	// status and reason, not digits in a retry delay or other details.
	body := strings.TrimSpace(text)
	if strings.HasPrefix(body, "got status: ") {
		if _, rest, ok := strings.Cut(body, ". "); ok {
			body = strings.TrimSpace(rest)
		}
	}
	if strings.HasPrefix(body, "{") {
		var reply struct {
			Error struct {
				Code    int    `json:"code"`
				Status  string `json:"status"`
				Details []struct {
					Reason string `json:"reason"`
				} `json:"details"`
			} `json:"error"`
		}
		if json.Unmarshal([]byte(body), &reply) == nil && reply.Error.Code >= 400 && reply.Error.Status != "" {
			for _, detail := range reply.Error.Details {
				if detail.Reason == "API_KEY_INVALID" {
					return true
				}
			}
			return reply.Error.Code == 401 || reply.Error.Code == 403
		}
	}
	// Some providers report expiry without an HTTP status. Match an
	// authentication-token diagnostic, not expiry of arbitrary resources.
	switch strings.ToLower(body) {
	case "your authentication token has expired.", "your authentication token has expired. please try refreshing it.":
		return true
	}
	lower := strings.ToLower(text)
	status := providerHTTPStatus(text)
	return status == "401" || status == "403" || strings.Contains(lower, "unauthorized") || strings.Contains(lower, "authentication failed") || strings.Contains(lower, "failed to authenticate") || strings.Contains(lower, "sign-in is no longer valid") || strings.Contains(lower, "invalid api key") || strings.Contains(lower, "invalid_api_key")
}
