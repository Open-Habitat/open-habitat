//go:build linux

package daemon

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

// Only the installer-selected guard is used in production. The command
// methods below select each verb and its argv; no string from a browser is a
// verb, a native run reference, a path, or an arbitrary option.
type taskfleetOwnerCLI struct {
	guard, home string
	uid         int
}

type taskfleetOwnerOutput struct {
	data     []byte
	limit    int
	overflow bool
}

func (b *taskfleetOwnerOutput) Write(p []byte) (int, error) {
	if len(p) > b.limit-len(b.data) {
		b.overflow = true
		return 0, errTaskfleetOwnerUnavailable
	}
	b.data = append(b.data, p...)
	return len(p), nil
}

// Error text and details are private, potentially including provider or
// filesystem data. Only the small set of codes we act on leaves this decoder.
type taskfleetOwnerRefusal string

func (e taskfleetOwnerRefusal) Error() string { return string(e) }

type taskfleetOwnerReserved struct{ Run string }

func (taskfleetOwnerReserved) Error() string { return "conversation_reserved" }

func (c taskfleetOwnerCLI) invoke(ctx context.Context, workspace *os.File, input []byte, limit int, args ...string) ([]byte, error) {
	if !filepath.IsAbs(c.guard) || filepath.Clean(c.guard) != c.guard || !taskfleetOwnerHome(c.home, c.uid) || ctx.Err() != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	ctx, cancel := context.WithTimeout(ctx, 7*time.Second)
	defer cancel()
	argv := make([]string, 0, len(args)+2)
	argv = append(argv, "run")
	argv = append(argv, args...)
	argv = append(argv, "--json")
	cmd := exec.CommandContext(ctx, c.guard, argv...)
	cmd.Dir = c.home
	if workspace != nil {
		cmd.Dir = fmt.Sprintf("/proc/%d/fd/%d", os.Getpid(), workspace.Fd())
	}
	cmd.Env = []string{"HOME=" + c.home, "TASKFLEET_HOME=" + filepath.Join(c.home, ".taskfleet"), "PATH=/usr/bin:/bin", "LANG=C"}
	cmd.WaitDelay = 100 * time.Millisecond
	if input != nil {
		cmd.Stdin = bytes.NewReader(input)
	}
	out, diagnostic := taskfleetOwnerOutput{limit: limit}, taskfleetOwnerOutput{limit: 16 << 10}
	cmd.Stdout, cmd.Stderr = &out, &diagnostic
	err := cmd.Run()
	if err == nil && !out.overflow && !diagnostic.overflow {
		// A completed command may have returned a receipt just as the
		// request ended. Preserve it; callers still fence browser delivery.
		return out.data, nil
	}
	var exit *exec.ExitError
	if ctx.Err() != nil || len(out.data) != 0 || out.overflow || diagnostic.overflow || !errors.As(err, &exit) || exit.ExitCode() != 1 {
		return nil, errTaskfleetOwnerUnavailable
	}
	var refused struct {
		Schema int `json:"schema_version"`
		Error  *struct {
			Code    string         `json:"code"`
			Details jsontext.Value `json:"details"`
		} `json:"error"`
	}
	if json.Unmarshal(diagnostic.data, &refused) != nil || refused.Schema != 1 || refused.Error == nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	switch refused.Error.Code {
	case "conversation_reserved":
		var details struct {
			Run   string `json:"run_id"`
			Phase string `json:"phase"`
		}
		if json.Unmarshal(refused.Error.Details, &details, json.RejectUnknownMembers(true)) != nil || details.Phase != "reserved" || !taskfleetIDPattern.MatchString(details.Run) {
			return nil, errTaskfleetOwnerUnavailable
		}
		return nil, taskfleetOwnerReserved{Run: details.Run}
	case "expected_launch_mismatch", "expected_checkout_mismatch", "idempotency_key_conflict",
		"conversation_target_stale", "conversation_inactive", "conversation_not_busy", "conversation_not_parked",
		"conversation_policy_denied", "dialog_closed", "delivery_key_conflict", "receipt_not_found",
		"delivery_queue_full", "delivery_unavailable", "merge_in_progress", "run_closed":
		return nil, taskfleetOwnerRefusal(refused.Error.Code)
	default:
		return nil, errTaskfleetOwnerUnavailable
	}
}

func decodeTaskfleetOwnerData(b []byte, dst any, strict bool) error {
	var env struct {
		Schema   int            `json:"schema_version"`
		Data     jsontext.Value `json:"data"`
		Warnings *[]string      `json:"warnings"`
		Dropped  uint64         `json:"dropped_log_events"`
	}
	if json.Unmarshal(b, &env, json.RejectUnknownMembers(true)) != nil || env.Schema != 1 || env.Warnings == nil || env.Data.Kind() != '{' ||
		json.Unmarshal(env.Data, dst, json.RejectUnknownMembers(strict)) != nil {
		return errTaskfleetOwnerUnavailable
	}
	return nil
}

// create returns publication, not authority to send. The caller must sync
// the reservation before running this and bind only the returned full ID.
func (c taskfleetOwnerCLI) create(ctx context.Context, ws *os.File, route taskfleetOwnerRoute) (string, error) {
	if ws == nil || !route.validFor(route.ID, route.Subject, c.uid) || route.Run != "" {
		return "", errTaskfleetOwnerUnavailable
	}
	checkout, err := taskfleetOwnerCheckoutAt(ws, route.Checkout.Path)
	if err != nil || checkout != route.Checkout {
		return "", errTaskfleetOwnerUnavailable
	}
	a := route.Create
	tuple, err := json.Marshal(a.Launch)
	if err != nil {
		return "", errTaskfleetOwnerUnavailable
	}
	binding, err := json.Marshal(route.Checkout.native())
	if err != nil {
		return "", errTaskfleetOwnerUnavailable
	}
	b, err := c.invoke(ctx, ws, nil, 64<<10, "create", "--kind=conversation", "--interactive", "--profile="+a.Launch.Profile, "--title="+a.Title, "--idempotency-key="+a.Key, "--expected-launch="+string(tuple), "--expected-checkout="+string(binding))
	if err != nil {
		return "", err
	}
	var accepted struct {
		Run       string                 `json:"run_id"`
		Directory string                 `json:"dir"`
		Kind      string                 `json:"kind"`
		Lifecycle string                 `json:"lifecycle"`
		Transport string                 `json:"transport"`
		Node      string                 `json:"node_id"`
		Phase     string                 `json:"phase"`
		Replay    *bool                  `json:"idempotent_replay"`
		Version   *int                   `json:"conversation_contract_version"`
		Startup   *taskfleetOwnerStartup `json:"startup"`
	}
	if decodeTaskfleetOwnerData(b, &accepted, true) != nil || !taskfleetIDPattern.MatchString(accepted.Run) || accepted.Replay == nil ||
		accepted.Kind != "conversation" || accepted.Lifecycle != "interactive" || accepted.Transport != "structured" || accepted.Node != "n-0001" ||
		(accepted.Phase != "published" && accepted.Phase != "supervisor-confirmed") ||
		!taskfleetOwnerV2(accepted.Version) || !accepted.Startup.valid() {
		return "", errTaskfleetOwnerUnavailable
	}
	return accepted.Run, nil
}

type taskfleetOwnerTarget struct {
	Epoch struct {
		Home       string `json:"state_home_digest"`
		Run        string `json:"run_id"`
		Node       string `json:"node_id"`
		Attempt    uint32 `json:"attempt"`
		Generation string `json:"generation"`
	} `json:"epoch"`
	Revision uint64 `json:"revision"`
}

func (t *taskfleetOwnerTarget) UnmarshalJSON(b []byte) error {
	// Attempt zero is valid, but an absent or null attempt does not identify
	// the first invocation. Keep the decoded value comparable across cuts.
	var required struct {
		Epoch struct {
			Attempt *uint32 `json:"attempt"`
		} `json:"epoch"`
	}
	type value taskfleetOwnerTarget
	if json.Unmarshal(b, &required) != nil || required.Epoch.Attempt == nil || json.Unmarshal(b, (*value)(t), json.RejectUnknownMembers(true)) != nil {
		return errTaskfleetOwnerUnavailable
	}
	return nil
}

func (t taskfleetOwnerTarget) matches(run, home string) bool {
	isolated := sha256.Sum256([]byte(filepath.Join(home, ".taskfleet", "formats", "5")))
	return taskfleetIDPattern.MatchString(run) && t.Epoch.Run == run && t.Epoch.Node == "n-0001" &&
		sessionIDPattern.MatchString(t.Epoch.Generation) && t.Revision > 0 &&
		t.Epoch.Home == hex.EncodeToString(isolated[:])
}

type taskfleetOwnerState struct {
	Phase       string  `json:"phase"`
	Instruction string  `json:"instruction"`
	Turn        *string `json:"turn"`
	Dialog      *struct {
		ID       string    `json:"request"`
		Deadline time.Time `json:"expires_at"`
	} `json:"dialog"`
	ResumeGeneration string `json:"generation"`
}

type taskfleetOwnerRunCapabilities struct {
	Schema      int                        `json:"schema_version"`
	Profile     string                     `json:"profile"`
	SignIn      string                     `json:"native_sign_in"`
	Policy      string                     `json:"policy"`
	Features    taskfleetFeatureFlags      `json:"features"`
	Model       string                     `json:"model"`
	Launch      *taskfleetExpectedLaunch   `json:"expected_launch"`
	Extensions  []taskfleetLaunchExtension `json:"pinned_extensions"`
	Target      taskfleetOwnerTarget       `json:"target"`
	State       taskfleetOwnerState        `json:"state"`
	LastOutcome *string                    `json:"last_outcome"`
	Ready       *bool                      `json:"ready_for_input"`
	Version     *int                       `json:"conversation_contract_version"`
	Startup     *taskfleetOwnerStartup     `json:"startup"`
	Recovery    *taskfleetOwnerRecovery    `json:"recovery"`
}

type taskfleetOwnerRun struct {
	Run        string `json:"run_id"`
	Kind       string `json:"kind"`
	Lifecycle  string `json:"lifecycle"`
	Transport  string `json:"transport"`
	Harness    string `json:"harness"`
	Status     string `json:"status"`
	Supervisor struct {
		State string `json:"state"`
	} `json:"supervisor"`
	Lost            *bool                         `json:"transport_lost"`
	Reconnect       *bool                         `json:"reconnect_unverified"`
	Unresolved      []string                      `json:"unresolved_delivery"`
	RawCapabilities jsontext.Value                `json:"capabilities"`
	Caps            taskfleetOwnerRunCapabilities `json:"-"`
}

func decodeTaskfleetOwnerRun(b []byte, home string, r taskfleetOwnerRoute) (*taskfleetOwnerRun, error) {
	var run taskfleetOwnerRun
	// run show carries ancillary worker, git and diagnostics metadata. Ignore
	// it deliberately; the conversation capabilities we act on are strict.
	if decodeTaskfleetOwnerData(b, &run, false) != nil || run.Run != r.Run || run.Kind != "conversation" || run.Lifecycle != "interactive" ||
		run.Transport != "structured" || run.Harness != "pi" || run.Lost == nil || run.Reconnect == nil || run.RawCapabilities.Kind() != '{' ||
		json.Unmarshal(run.RawCapabilities, &run.Caps, json.RejectUnknownMembers(true)) != nil || run.Caps.Schema != 1 ||
		run.Caps.Profile != r.Create.Launch.Profile || !sameTaskfleetOwnerLaunch(run.Caps.Launch, &r.Create.Launch) || !run.Caps.Target.matches(r.Run, home) {
		return nil, errTaskfleetOwnerUnavailable
	}
	if !taskfleetOwnerV2(run.Caps.Version) ||
		!(&taskfleetOwnerWindowProof{&run.Caps.Target, run.Caps.Ready, run.Caps.Startup, run.Caps.Recovery}).valid(r.Run, home) {
		return nil, errTaskfleetOwnerUnavailable
	}
	if run.Caps.Policy != "permitted" && run.Caps.Policy != "revoked" {
		return nil, errTaskfleetOwnerUnavailable
	}
	switch run.Status {
	case "pending", "running", "blocked", "failed", "done", "cancelled":
	default:
		return nil, errTaskfleetOwnerUnavailable
	}
	switch run.Supervisor.State {
	case "alive", "dead", "not-recorded", "unreadable", "unknown":
	default:
		return nil, errTaskfleetOwnerUnavailable
	}
	switch run.Caps.State.Phase {
	case "starting", "idle", "busy", "stopping", "parking", "parked", "resuming", "ending", "ended":
	default:
		return nil, errTaskfleetOwnerUnavailable
	}
	return &run, nil
}

func (c taskfleetOwnerCLI) show(ctx context.Context, r taskfleetOwnerRoute) (*taskfleetOwnerRun, error) {
	if !taskfleetIDPattern.MatchString(r.Run) {
		return nil, errTaskfleetOwnerUnavailable
	}
	b, err := c.invoke(ctx, nil, nil, 256<<10, "show", r.Run)
	if err != nil {
		return nil, err
	}
	return decodeTaskfleetOwnerRun(b, c.home, r)
}

// Enrollment cannot depend on supervisor liveness or an idle conversation
// phase: neither proves the exact native invocation can consume input.
func (s *taskfleetOwnerRun) inputReady() bool {
	return s.Caps.Ready != nil && *s.Caps.Ready && s.Caps.State.Phase == "idle" && s.Caps.Policy == "permitted" &&
		s.Status == "running" && s.Supervisor.State == "alive" && !*s.Lost && !*s.Reconnect && len(s.Unresolved) == 0
}
