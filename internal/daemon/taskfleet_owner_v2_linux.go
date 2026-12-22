//go:build linux

package daemon

import "time"

const taskfleetOwnerConversationVersion = 2

func taskfleetOwnerV2(version *int) bool {
	return version != nil && *version == taskfleetOwnerConversationVersion
}

type taskfleetOwnerNativeCheckout struct {
	CWD     string    `json:"cwd"`
	Device  uint64    `json:"dev"`
	Inode   uint64    `json:"ino"`
	Created time.Time `json:"created"`
}

func (c taskfleetOwnerCheckout) native() taskfleetOwnerNativeCheckout {
	return taskfleetOwnerNativeCheckout{c.Path, c.Device, c.Inode, time.Unix(c.BirthSeconds, int64(c.BirthNanos)).UTC()}
}

func (c *taskfleetOwnerNativeCheckout) matches(want taskfleetOwnerCheckout) bool {
	expected := want.native()
	return c != nil && c.CWD == expected.CWD && c.Device == expected.Device && c.Inode == expected.Inode && c.Created.Equal(expected.Created)
}

type taskfleetOwnerStartup struct {
	Phase  string  `json:"phase"`
	Reason *string `json:"reason"`
}

func (s *taskfleetOwnerStartup) valid() bool {
	if s == nil {
		return false
	}
	switch s.Phase {
	case "published", "starting", "ready", "active", "parking", "parked":
		return s.Reason == nil
	case "refused", "uncertain", "retired":
		return s.Reason != nil && *s.Reason != ""
	}
	return false
}

type taskfleetOwnerRecovery struct {
	Kind             string  `json:"kind"`
	ResumeGeneration *string `json:"resume_generation"`
}

func (r *taskfleetOwnerRecovery) valid() bool {
	if r == nil || (r.ResumeGeneration != nil && !sessionIDPattern.MatchString(*r.ResumeGeneration)) {
		return false
	}
	switch r.Kind {
	case "retired", "parked_resume", "parked_refused", "parking_reconcile", "same_live_invocation", "invocation_dead", "invocation_uncertain":
		return true
	}
	return false
}

type taskfleetOwnerWindowProof struct {
	Target   *taskfleetOwnerTarget   `json:"target"`
	Ready    *bool                   `json:"ready_for_input"`
	Startup  *taskfleetOwnerStartup  `json:"startup"`
	Recovery *taskfleetOwnerRecovery `json:"recovery"`
}

func (p *taskfleetOwnerWindowProof) valid(run, home string) bool {
	return p != nil && p.Target != nil && p.Target.matches(run, home) && p.Ready != nil && p.Startup.valid() && p.Recovery.valid() &&
		(*p.Ready == (p.Startup.Phase == "ready")) && (!*p.Ready || p.Recovery.Kind == "same_live_invocation")
}
