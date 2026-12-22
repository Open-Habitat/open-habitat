//go:build linux

package daemon

import (
	"encoding/json/v2"
	"errors"
	"path/filepath"
	"strconv"

	"golang.org/x/sys/unix"
)

// run capabilities is a profile preview, not proof that a conversation exists
// or that this caller owns one. Only the qualified probe can attest a store.
type taskfleetCapabilities struct {
	Schema                  int                      `json:"schema_version"`
	Profile                 string                   `json:"profile"`
	Harness                 *string                  `json:"harness"`
	NativeSignIn            string                   `json:"native_sign_in"`
	Probe                   *taskfleetSignInProbe    `json:"native_sign_in_probe"`
	Interactive             bool                     `json:"interactive"`
	Worker                  bool                     `json:"worker"`
	AutomatedInput          bool                     `json:"automated_input"`
	ConversationPolicy      string                   `json:"conversation_policy"`
	InteractiveCaps         *taskfleetFeatureFlags   `json:"interactive_features"`
	WorkerCaps              *taskfleetFeatureFlags   `json:"worker_features"`
	Model                   *string                  `json:"model"`
	ExpectedLaunchSupported bool                     `json:"expected_launch_supported"`
	ExpectedLaunch          *taskfleetExpectedLaunch `json:"expected_launch"`
	ConversationVersion     *int                     `json:"conversation_contract_version"`
}

// A preview describes the resolved profile. It is not a trusted source for
// the expectation passed to create.
type taskfleetExpectedLaunch struct {
	Harness                 string                     `json:"harness"`
	Profile                 string                     `json:"profile"`
	ExecutablePath          string                     `json:"executable_path"`
	ExecutableSHA256        string                     `json:"executable_sha256"`
	Provider                string                     `json:"provider"`
	Model                   string                     `json:"model"`
	Extensions              []taskfleetLaunchExtension `json:"extensions"`
	ExtensionLaunchIdentity *string                    `json:"extension_launch_identity"`
	NativeStorePath         string                     `json:"native_store_path"`
}

type taskfleetLaunchExtension struct {
	Path   string `json:"path"`
	SHA256 string `json:"sha256"`
}

type taskfleetFeatureFlags struct {
	Interactive    bool  `json:"interactive"`
	Worker         bool  `json:"worker"`
	AutomatedInput bool  `json:"automated_input"`
	Resume         bool  `json:"resume"`
	History        bool  `json:"history"`
	Tools          bool  `json:"tools"`
	Questions      bool  `json:"questions"`
	Interrupt      bool  `json:"interrupt"`
	Steer          bool  `json:"steer"`
	FollowUp       bool  `json:"follow_up"`
	ApproveOnce    *bool `json:"approve_once"`
	Thinking       *bool `json:"thinking"`
}

type taskfleetSignInProbe struct {
	Qualification string                `json:"qualification"`
	Store         *taskfleetNativeStore `json:"native_store"`
}

type taskfleetNativeStore struct {
	Kind         string  `json:"kind"`
	UID          *uint32 `json:"owner_uid"`
	ID           string  `json:"id"`
	RelativePath *string `json:"relative_path"`
}

func decodeTaskfleetCapabilities(b []byte, profile string) (*taskfleetCapabilities, error) {
	var reply struct {
		Schema   int                    `json:"schema_version"`
		Data     *taskfleetCapabilities `json:"data"`
		Warnings []string               `json:"warnings"`
	}
	if len(b) > 64<<10 || json.Unmarshal(b, &reply, json.RejectUnknownMembers(true)) != nil ||
		reply.Schema != 1 || reply.Data == nil || reply.Data.Schema != 1 || profile == "" || reply.Data.Profile != profile || reply.Data.Probe == nil {
		return nil, errors.New("invalid Taskfleet capabilities reply")
	}
	data := reply.Data
	p := data.Probe
	switch p.Qualification {
	case "qualified":
		if data.Harness != nil && *data.Harness != "" && (data.NativeSignIn == "present" || data.NativeSignIn == "required") &&
			p.Store != nil && p.Store.UID != nil && p.Store.Kind != "" && p.Store.ID != "" {
			return data, nil
		}
	case "unqualified", "unknown":
		if data.NativeSignIn == "unknown" && p.Store == nil {
			return data, nil
		}
	}
	return nil, errors.New("invalid Taskfleet native-store attestation")
}

// Pi Settings uses HOME/.pi/agent and ignores an inherited PI_CODING_AGENT_DIR.
// A profile name or a matching path alone cannot attest that same directory.
// This returns only a profile/model probe result, not a credential verdict.
// In particular, "required" is not proof that the person is signed out.
func (c *taskfleetCapabilities) piSettingsProbeStatus(home string, uid uint32) string {
	const unavailable = "unavailable"
	if c == nil || c.Harness == nil || *c.Harness != "pi" || c.Probe == nil || c.Probe.Qualification != "qualified" ||
		(c.NativeSignIn != "present" && c.NativeSignIn != "required") {
		return unavailable
	}
	p := c.Probe.Store
	relative := filepath.Join(".pi", "agent")
	if p == nil || p.Kind != "pi_agent_dir" || p.UID == nil || *p.UID != uid || p.RelativePath == nil || *p.RelativePath != relative {
		return unavailable
	}
	if !filepath.IsAbs(home) || filepath.Clean(home) != home {
		return unavailable
	}
	// Resolve without following symlinks and read the identity from the same
	// descriptor; checking the path and then opening it would race a rename.
	fd, err := unix.Openat2(unix.AT_FDCWD, filepath.Join(home, relative), &unix.OpenHow{
		Flags:   unix.O_PATH | unix.O_DIRECTORY | unix.O_CLOEXEC,
		Resolve: unix.RESOLVE_NO_SYMLINKS,
	})
	if err != nil {
		return unavailable
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil {
		return unavailable
	}
	id := "fs-v1:" + strconv.FormatUint(uint64(st.Dev), 10) + ":" + strconv.FormatUint(st.Ino, 10)
	if st.Uid != uid || id != p.ID {
		return unavailable
	}
	return c.NativeSignIn
}
