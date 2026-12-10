package secrets

import (
	"encoding/json"
	"errors"
	"io"
)

// ErrRefused carries no local diagnostic details.
var ErrRefused = errors.New("secrets companion refused")

const StatusPath = "/api/v1/account/secrets/status"

// ControlStatus is the public, deliberately non-secret status vocabulary.
// Adapters must extend the contract explicitly; no untyped fields pass through.
type ControlStatus struct {
	Version int    `json:"schema_version"`
	State   string `json:"state"`
}

// DecodeStatus bounds the input and returns only a closed status value. Error
// strings from the wire or parser must never reach callers or diagnostics.
func DecodeStatus(r io.Reader, companion bool) (ControlStatus, error) {
	const limit = 1024
	b, err := io.ReadAll(io.LimitReader(r, limit+1))
	if err != nil || len(b) > limit {
		return ControlStatus{}, ErrRefused
	}
	var status ControlStatus
	if companion {
		var reply struct {
			Version     int      `json:"version"`
			State       string   `json:"state"`
			Connections []string `json:"connections"`
		}
		if json.Unmarshal(b, &reply) != nil || reply.Connections == nil || len(reply.Connections) != 0 {
			return ControlStatus{}, ErrRefused
		}
		status = ControlStatus{Version: reply.Version, State: reply.State}
	} else if json.Unmarshal(b, &status) != nil {
		return ControlStatus{}, ErrRefused
	}
	if status.Version != 1 || (status.State != "ready" && status.State != "state_unavailable") {
		return ControlStatus{}, ErrRefused
	}
	return status, nil
}
