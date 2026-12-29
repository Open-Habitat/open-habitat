package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
)

// Quota is native broker-reported quota state, never gateway-accounted usage.
type Quota struct {
	UsageBytes uint64 `json:"usage_bytes"`
	LimitBytes uint64 `json:"limit_bytes"`
}
type QuotaFilesystem struct {
	CapacityBytes uint64 `json:"capacity_bytes"`
	FreeBytes     uint64 `json:"free_bytes"`
}

// ErrQuotaNotInUse is the broker's answer on an installation without user
// quotas, where root's storage policy sets no per-user limits. Readers return
// it with the real filesystem figures; it is never an unavailable or zero quota.
var ErrQuotaNotInUse = errors.New("user quotas not in use")

// BrokerQuota accepts only authenticated provider subjects. The broker resolves
// the binding to a UID; the gateway never sends a UID or a home path.
type BrokerQuota interface {
	ReadQuota(context.Context, string) (Quota, QuotaFilesystem, error)
	SetQuota(context.Context, string, uint64) error
}

// BrokerFilesystem reads only the machine's home filesystem figures through
// the broker's fixed home capacity probe. It takes no subject and never
// resolves a person's binding.
type BrokerFilesystem interface {
	ReadFilesystem(context.Context) (QuotaFilesystem, error)
}

// RemovalDue marks a person whose removal is scheduled (ADR 0037): nothing
// of theirs runs, so the sum of limits counts their usage instead of their
// limit, which is zero once the data stage cleared it.
type QuotaRow struct {
	BoundUser
	Quota
	Unavailable bool   `json:"unavailable"`
	RemovalDue  string `json:"removal_due,omitempty"`
}
type BrokerQuotaReader interface {
	ListQuotas(context.Context) ([]QuotaRow, QuotaFilesystem, error)
}

const maxJSONQuota = uint64(9007199254740991) // exact in browser numbers
const maxNativeLimit = uint64(1 << 50)

func validQuotaLimit(n uint64) bool { return n >= 1<<20 && n <= maxNativeLimit && n%1024 == 0 }
func boolInt(b bool) int {
	if b {
		return 1
	}
	return 0
}

type quotaUser struct {
	QuotaRow
	Administrator bool `json:"administrator"`
}

// QuotaUsersReply is shared with the strict admin storage list reader.
type QuotaUsersReply struct {
	SchemaVersion int             `json:"schema_version"`
	Limits        string          `json:"limits"`
	Users         []quotaUser     `json:"users"`
	Filesystem    QuotaFilesystem `json:"filesystem"`
	Overcommitted *bool           `json:"overcommitted"`
}

func (a *Auth) quotaUsers(ctx context.Context) ([]byte, error) {
	if !a.administrationAvailable() {
		return nil, ErrAdministrationState
	}
	reader, ok := a.broker.(BrokerQuotaReader)
	if !ok {
		return nil, errBrokerRead
	}
	users, fs, err := reader.ListQuotas(ctx)
	if errors.Is(err, ErrQuotaNotInUse) && fs.CapacityBytes != 0 && fs.CapacityBytes <= maxJSONQuota && fs.FreeBytes <= fs.CapacityBytes {
		return json.Marshal(QuotaUsersReply{1, "not_in_use", []quotaUser{}, fs, nil})
	}
	if err != nil || fs.CapacityBytes == 0 || fs.CapacityBytes > maxJSONQuota || fs.FreeBytes > fs.CapacityBytes {
		return nil, errBrokerRead
	}
	rows := make([]quotaUser, 0, len(users))
	var sum uint64
	complete := true
	seen := map[string]bool{}
	for _, u := range users {
		if !canonicalSubject(u.ID) || seen[u.ID] {
			return nil, errBrokerRead
		}
		seen[u.ID] = true
		if u.Unavailable {
			if u.UsageBytes != 0 || u.LimitBytes != 0 {
				return nil, errBrokerRead
			}
			complete = false
		} else {
			counted := u.LimitBytes
			if u.RemovalDue != "" {
				counted = u.UsageBytes
				if u.LimitBytes != 0 && !validQuotaLimit(u.LimitBytes) || !validRFC3339(u.RemovalDue) || u.UsageBytes > maxJSONQuota {
					return nil, errBrokerRead
				}
			} else if !validQuotaLimit(u.LimitBytes) || u.UsageBytes > maxJSONQuota {
				return nil, errBrokerRead
			}
			if math.MaxUint64-sum < counted {
				sum = math.MaxUint64
			} else {
				sum += counted
			}
		}
		rows = append(rows, quotaUser{QuotaRow: u, Administrator: a.isAdministrator(u.ID)})
	}
	var overcommitted *bool
	if complete {
		value := sum > fs.CapacityBytes
		overcommitted = &value
	}
	return json.Marshal(QuotaUsersReply{1, "enforced", rows, fs, overcommitted})
}
func (a *Auth) setQuota(ctx context.Context, caller, subject string, limit uint64) error {
	if !canonicalSubject(subject) || !validQuotaLimit(limit) {
		return errors.New("invalid quota request")
	}
	// Hold the writer lock across authorization and the broker write so that a
	// concurrent role removal cannot leave a stale administrator with write access.
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.administrationHealthy() {
		return ErrAdministrationState
	}
	if caller != "" && !a.isAdministratorLocked(caller) {
		return errAdminDenied
	}
	broker, ok := a.broker.(BrokerQuota)
	if !ok {
		return errBrokerRead
	}
	if err := broker.SetQuota(ctx, subject, limit); err != nil {
		if errors.Is(err, ErrBoundUserNotFound) {
			return errBindingNotFound
		}
		if errors.Is(err, ErrQuotaNotInUse) {
			return ErrQuotaNotInUse
		}
		return errBrokerRead
	}
	return nil
}
func (a *Auth) quotaHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	if !a.exact(r, r.URL.Path) {
		safe(w, 400, "invalid_request")
		return
	}
	if r.URL.Path == "/api/v1/account/storage" {
		if r.Method != http.MethodGet {
			safe(w, 405, "method_not_allowed")
			return
		}
		broker, ok := a.broker.(BrokerQuota)
		if !ok {
			safe(w, 503, "broker_unavailable")
			return
		}
		q, fs, err := broker.ReadQuota(r.Context(), s.identity.Subject)
		if errors.Is(err, ErrQuotaNotInUse) && fs.CapacityBytes != 0 && fs.CapacityBytes <= maxJSONQuota && fs.FreeBytes <= fs.CapacityBytes {
			// Only the shared filesystem bounds this person's files.
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(struct {
				SchemaVersion int             `json:"schema_version"`
				Limits        string          `json:"limits"`
				Filesystem    QuotaFilesystem `json:"filesystem"`
			}{1, "not_in_use", fs})
			return
		}
		if err != nil || !validQuotaLimit(q.LimitBytes) || q.UsageBytes > maxJSONQuota {
			safe(w, 503, "broker_unavailable")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(struct {
			SchemaVersion int    `json:"schema_version"`
			Limits        string `json:"limits"`
			Quota
		}{1, "enforced", q})
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	if r.Method == http.MethodGet {
		b, err := a.quotaUsers(r.Context())
		if err != nil {
			safe(w, 503, "broker_unavailable")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(b)
		return
	}
	if r.Method != http.MethodPut {
		safe(w, 405, "method_not_allowed")
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		safe(w, 400, "invalid_request")
		return
	}
	var input struct {
		Subject    string  `json:"subject"`
		LimitBytes *uint64 `json:"limit_bytes"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 1025))
	dec.DisallowUnknownFields()
	if dec.Decode(&input) != nil || dec.Decode(new(any)) != io.EOF || input.LimitBytes == nil || !canonicalSubject(input.Subject) || !validQuotaLimit(*input.LimitBytes) {
		safe(w, 400, "invalid_request")
		return
	}
	auditTarget(r, qualifiedSubject(input.Subject))
	err := a.setQuota(r.Context(), s.identity.Subject, input.Subject, *input.LimitBytes)
	if errors.Is(err, errAdminDenied) {
		safe(w, 403, "admin_required")
		return
	}
	if errors.Is(err, errBindingNotFound) {
		safe(w, 404, "not_found")
		return
	}
	if errors.Is(err, ErrQuotaNotInUse) {
		safe(w, 409, "storage_limits_not_in_use")
		return
	}
	if err != nil {
		safe(w, 503, "broker_unavailable")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
