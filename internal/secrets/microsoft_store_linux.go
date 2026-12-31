//go:build linux

package secrets

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// One protected connection is one file of the companion's private state,
// named by the verified tenant and the person's object there, so an equal
// address in two organisations is two connections. Identity, personal
// policy, generation and MSAL's cache are replaced together by one synced
// rename: a policy can never be read beside another sign-in's credentials.

const (
	microsoftStoreDir  = "microsoft"
	maxMicrosoftRecord = 2 << 20
	maxMicrosoftConns  = 16
)

// The personal switches. A switch names what the agent may do, not a Graph
// permission. A later release adds switches and never widens one that a
// person may already have turned on: files_read promised names, so opening
// files came as its own.
const (
	MicrosoftFilesRead    = "files_read"    // find sites, list names
	MicrosoftFilesContent = "files_content" // search in files and open them
	MicrosoftMailRead     = "mail_read"     // read and search mail, attachments
	MicrosoftMailDrafts   = "mail_drafts"   // write drafts and change its own
	MicrosoftCalendarRead = "calendar_read" // read events and availability on the primary calendar
)

// microsoftSwitches is every switch this release can enforce, the Graph
// permissions the organisation must have granted for it to do anything (one
// of the sets), and the switch it makes no sense without.
var microsoftSwitches = []microsoftSwitch{
	{MicrosoftFilesRead, [][]string{{"Files.Read.All", "Sites.Read.All"}}, ""},
	{MicrosoftFilesContent, [][]string{{"Files.Read.All", "Sites.Read.All"}}, MicrosoftFilesRead},
	{MicrosoftMailRead, [][]string{{"Mail.Read"}, {"Mail.ReadWrite"}}, ""},
	{MicrosoftMailDrafts, [][]string{{"Mail.ReadWrite"}}, MicrosoftMailRead},
	{MicrosoftCalendarRead, microsoftCalendarScopes, ""},
}

type microsoftSwitch struct {
	name   string
	scopes [][]string
	needs  string
}

func microsoftSwitchNames() []string {
	out := []string{}
	for _, s := range microsoftSwitches {
		out = append(out, s.name)
	}
	return out
}

// grantedMicrosoftSwitches are the switches Microsoft's actual grant covers.
func grantedMicrosoftSwitches(scopes []string) []string {
	out := []string{}
	for _, s := range microsoftSwitches {
		if (&microsoftOperation{scopes: s.scopes}).covered(scopes) {
			out = append(out, s.name)
		}
	}
	return out
}

func validMicrosoftSwitches(names []string) bool {
	for i, name := range names {
		if slices.Contains(names[:i], name) || !slices.Contains(microsoftSwitchNames(), name) {
			return false
		}
	}
	return names != nil
}

// validMicrosoftChoice is a set of switches a person can have allowed: none
// without the one it needs.
func validMicrosoftChoice(allowed []string) bool {
	return validMicrosoftSwitches(allowed) && !slices.ContainsFunc(microsoftSwitches, func(s microsoftSwitch) bool {
		return s.needs != "" && slices.Contains(allowed, s.name) && !slices.Contains(allowed, s.needs)
	})
}

type microsoftRecord struct {
	Version int      `json:"version"`
	ID      string   `json:"id"`
	Tenant  string   `json:"tenant_id"`
	Client  string   `json:"client_id"`
	Home    string   `json:"home_account_id"`
	Object  string   `json:"object_id"`
	Address string   `json:"address"`
	Scopes  []string `json:"scopes"`
	Allowed []string `json:"allowed"`
	// Known are the switches that existed when the person last chose. One
	// that is not here is new to them. Records from before it was kept knew
	// only files_read.
	Known      []string  `json:"known,omitempty"`
	Generation string    `json:"generation"`
	SignedIn   time.Time `json:"signed_in"`
	// Rotating is written, synced, before a refresh token is presented to
	// Microsoft and cleared by the write that stores the answer. Found at
	// start, it means the companion died in between, so nobody knows which
	// refresh token is current.
	Rotating bool `json:"rotating"`
	// SignInRequired has no way back but a fresh sign-in; Cache is then empty.
	SignInRequired bool   `json:"sign_in_required"`
	Cache          string `json:"cache"`
}

func microsoftConnectionID(tenant, object string) string {
	sum := sha256.Sum256([]byte("open-habitat microsoft connection\x00" + tenant + "\x00" + object))
	return hex.EncodeToString(sum[:16])
}

func (r microsoftRecord) identity() microsoftIdentity {
	return microsoftIdentity{Tenant: r.Tenant, Client: r.Client, HomeAccount: r.Home, LocalObject: r.Object}
}

// unseen are the switches that came after the person last chose.
func (r microsoftRecord) unseen() []string {
	known := r.Known
	if known == nil {
		known = []string{MicrosoftFilesRead}
	}
	return slices.DeleteFunc(microsoftSwitchNames(), func(name string) bool { return slices.Contains(known, name) })
}

func (r microsoftRecord) valid(id string) bool {
	return r.Version == 1 && r.ID == id && r.ID == microsoftConnectionID(r.Tenant, r.Object) && r.identity().valid() && validMicrosoftHome(r.Home) &&
		len(r.Address) <= 254 && microsoftText(r.Address) && r.Scopes != nil && len(r.Scopes) <= 64 && validMicrosoftChoice(r.Allowed) && len(r.Known) <= 64 && hexID(r.Generation) &&
		!r.SignedIn.IsZero() && (r.Cache == "") == r.SignInRequired && len(r.Cache) <= maxMSALCache
}

// microsoftStore writes records; its callers serialize per connection.
type microsoftStore struct{ root string }

func newMicrosoftStore(state string) (*microsoftStore, error) {
	root := filepath.Join(state, microsoftStoreDir)
	if err := unix.Mkdir(root, 0700); err != nil && !errors.Is(err, unix.EEXIST) {
		return nil, ErrRefused
	}
	var st unix.Stat_t
	if unix.Lstat(root, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != os.Geteuid() || st.Mode&07777 != 0700 {
		return nil, ErrRefused
	}
	return &microsoftStore{root: root}, nil
}

// load reads every record. An unreadable one is returned with only its ID:
// it can be disconnected or replaced by a fresh sign-in, never used.
// Anything else in the directory, an interrupted write included, goes: no
// other writer exists and only a complete record is a connection.
func (s *microsoftStore) load() ([]microsoftRecord, error) {
	entries, err := os.ReadDir(s.root)
	if err != nil {
		return nil, ErrRefused
	}
	var out []microsoftRecord
	for _, e := range entries {
		id, ok := strings.CutSuffix(e.Name(), ".json")
		if !ok || !hexID(id) {
			_ = os.RemoveAll(filepath.Join(s.root, e.Name()))
			continue
		}
		r, ok := s.read(id)
		if !ok {
			r = microsoftRecord{ID: id}
		}
		out = append(out, r)
	}
	return out, nil
}

func (s *microsoftStore) path(id string) string { return filepath.Join(s.root, id+".json") }

func (s *microsoftStore) read(id string) (microsoftRecord, bool) {
	f, err := os.OpenFile(s.path(id), os.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if err != nil {
		return microsoftRecord{}, false
	}
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || int(st.Uid) != os.Geteuid() || st.Mode&0077 != 0 || st.Nlink != 1 {
		return microsoftRecord{}, false
	}
	b, err := io.ReadAll(io.LimitReader(f, maxMicrosoftRecord+1))
	if err != nil || len(b) > maxMicrosoftRecord {
		return microsoftRecord{}, false
	}
	var r microsoftRecord
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&r) != nil || d.Decode(new(json.RawMessage)) != io.EOF || !r.valid(id) {
		return microsoftRecord{}, false
	}
	return r, true
}

// write replaces r's record durably. After an error the old or the new
// record may be the one on disk, so a caller fails closed on it.
func (s *microsoftStore) write(r microsoftRecord) error {
	b, err := json.Marshal(r)
	if err != nil || len(b) > maxMicrosoftRecord || !r.valid(r.ID) {
		return ErrRefused
	}
	tmp := filepath.Join(s.root, "."+r.ID+".next")
	_ = os.Remove(tmp)
	f, err := os.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL|unix.O_NOFOLLOW, 0600)
	if err != nil {
		return ErrRefused
	}
	_, werr := f.Write(b)
	serr := f.Sync()
	if cerr := f.Close(); werr != nil || serr != nil || cerr != nil || os.Rename(tmp, s.path(r.ID)) != nil {
		_ = os.Remove(tmp)
		return ErrRefused
	}
	return s.sync()
}

func (s *microsoftStore) remove(id string) error {
	if !hexID(id) {
		return ErrRefused
	}
	if err := os.Remove(s.path(id)); err != nil && !errors.Is(err, os.ErrNotExist) {
		return ErrRefused
	}
	return s.sync()
}

func (s *microsoftStore) sync() error {
	d, err := os.Open(s.root)
	if err != nil {
		return ErrRefused
	}
	defer d.Close()
	if d.Sync() != nil {
		return ErrRefused
	}
	return nil
}

func randomMicrosoftID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
