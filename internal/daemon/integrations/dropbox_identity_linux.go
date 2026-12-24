//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

const dropboxIdentityKey = "habitat_account_id"
const dropboxEmailKey = "habitat_account_email"

var dropboxIDPattern = regexp.MustCompile(`^dbid:[A-Za-z0-9_-]{1,123}$`)

func validDropboxID(id string) bool { return dropboxIDPattern.MatchString(id) }

func (n dropboxNative) key() string {
	if n.accountID != "" {
		return n.accountID
	}
	return n.slot
}

// Refuse ambiguous identities rather than selecting one of their sync roots.
func dropboxInventory(env Env) (map[string]dropboxNative, error) {
	const limit = 256
	names, fd, err := listHomeDirN(env.Home, dropboxDir, limit+1)
	if err != nil || fd < 0 {
		return nil, err
	}
	defer unix.Close(fd)
	if len(names) > limit {
		// An incomplete inventory cannot tell absence from a binding outside
		// the scan; a login must never overwrite that connection's config.
		return nil, ToolFailed
	}
	accounts := make(map[string]dropboxNative)
	for _, name := range names {
		slot, ok := strings.CutSuffix(name, ".conf")
		if !ok || !(ValidAddress(slot) || validDropboxID(slot)) {
			continue
		}
		data, err := readFileAt(fd, name, 64<<10)
		if err != nil {
			return nil, err
		}
		n, err := dropboxParse(slot, data)
		if err != nil {
			return nil, err
		}
		if _, duplicate := accounts[n.key()]; duplicate {
			return nil, AccountMismatch
		}
		accounts[n.key()] = n
	}
	return accounts, nil
}

func dropboxReadNative(env Env, address string) (dropboxNative, error) {
	accounts, err := dropboxInventory(env)
	if err != nil {
		return dropboxNative{}, err
	}
	if n, ok := accounts[address]; ok {
		return n, nil
	}
	return dropboxNative{}, unix.ENOENT
}

type dropboxIdentity struct {
	ID    string `json:"account_id"`
	Email string `json:"email"`
}

func (d *dropbox) identity(ctx context.Context, access string) (dropboxIdentity, error) {
	var a dropboxIdentity
	if err := d.request(ctx, "https://api.dropboxapi.com/2/users/get_current_account", nil, access, &a); err != nil {
		return a, err
	}
	if !validDropboxID(a.ID) {
		return a, ToolFailed
	}
	a.Email = strings.ToLower(a.Email)
	if !ValidAddress(a.Email) {
		a.Email = ""
	}
	return a, nil
}

func (a dropboxIdentity) config() string {
	out := dropboxIdentityKey + " = " + a.ID + "\n"
	if a.Email != "" {
		out += dropboxEmailKey + " = " + a.Email + "\n"
	}
	return out
}

func dropboxDisplayEmail(env Env, address string) string {
	n, err := dropboxReadNative(env, address)
	if err != nil {
		return ""
	}
	return n.email
}

// migrate uses each legacy connection's own grant, not the current browser
// sign-in. One config replacement binds the ID without moving any local data,
// listings, or backups. The caller serializes catalog writes; legacy keys
// cannot start a sync while their identity is still unknown.
func (d *dropbox) migrate(ctx context.Context, env Env) []string {
	d.native.Lock()
	defer d.native.Unlock()
	accounts, err := dropboxInventory(env)
	if err != nil || len(accounts) == 0 {
		return nil
	}
	var legacy []string
	for key, n := range accounts {
		if n.accountID == "" {
			legacy = append(legacy, key)
		}
	}
	if len(legacy) == 0 {
		return nil
	}
	sort.Strings(legacy)
	fd, err := openHomeDir(env.Home, false, splitPath(dropboxDir)...)
	if err != nil {
		return nil
	}
	defer unix.Close(fd)
	var migrated []string
	for _, slot := range legacy {
		if ctx.Err() != nil {
			break
		}
		n := accounts[slot]
		rule := env.cloudRule(Dropbox)
		if !dropboxRuleAllows(rule.limit, n, rule.dropbox) {
			continue
		}
		a, err := d.legacyIdentity(ctx, n)
		if _, exists := accounts[a.ID]; err != nil || exists {
			continue
		}
		name := slot + ".conf"
		data, err := readFileAt(fd, name, 64<<10)
		if err != nil || ctx.Err() != nil {
			continue
		}
		if current, err := dropboxParse(slot, data); err != nil || current.accountID != "" || current.email != "" || current.token != n.token {
			continue
		}
		if writeFileAt(fd, name, append(data, []byte("\n"+a.config())...), 0600) != nil {
			continue
		}
		accounts[a.ID] = n
		migrated = append(migrated, a.ID)
	}
	return migrated
}

func (d *dropbox) legacyIdentity(ctx context.Context, n dropboxNative) (dropboxIdentity, error) {
	var saved struct {
		Access  string    `json:"access_token"`
		Refresh string    `json:"refresh_token"`
		Expiry  time.Time `json:"expiry"`
	}
	if json.Unmarshal([]byte(n.token), &saved) != nil {
		return dropboxIdentity{}, ToolFailed
	}
	if saved.Access != "" && (saved.Expiry.IsZero() || saved.Expiry.After(time.Now())) {
		if a, err := d.identity(ctx, saved.Access); err == nil {
			return a, nil
		}
	}
	if saved.Refresh == "" || n.clientID == "" || n.clientSecret == "" {
		return dropboxIdentity{}, ToolFailed
	}
	var fresh struct {
		Access string `json:"access_token"`
		ID     string `json:"account_id"`
	}
	if d.request(ctx, "https://api.dropboxapi.com/oauth2/token", url.Values{
		"grant_type": {"refresh_token"}, "refresh_token": {saved.Refresh}, "client_id": {n.clientID}, "client_secret": {n.clientSecret},
	}, "", &fresh) != nil || fresh.Access == "" {
		return dropboxIdentity{}, ToolFailed
	}
	a, err := d.identity(ctx, fresh.Access)
	if err == nil && fresh.ID != "" && fresh.ID != a.ID {
		return dropboxIdentity{}, AccountMismatch
	}
	return a, err
}

// Called before startup reconciliation, and retried on Settings reads if
// the network or provider did not let us bind an account at startup.
func (c *Catalog) migrateDropbox(ctx context.Context) []string {
	d, ok := c.entry(Dropbox).(*dropbox)
	if !ok || c.stopping {
		return nil
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	return d.migrate(ctx, c.env)
}

func (c *Catalog) retryDropboxMigration(ctx context.Context) {
	d, ok := c.entry(Dropbox).(*dropbox)
	if !ok || !c.write.TryLock() {
		return
	}
	defer c.write.Unlock()
	c.relay.mu.Lock()
	attempt := c.relay.attempts[Dropbox]
	c.relay.mu.Unlock()
	if attempt != nil {
		select {
		case <-attempt.done:
		default:
			return
		}
	}
	migrated := c.migrateDropbox(ctx)
	if len(migrated) == 0 {
		return
	}
	c.reconcile()
	if c.pinContext != nil {
		var queue []*pendingResume
		for _, id := range migrated {
			queue = c.queueInterrupted(queue, d, id)
		}
		if len(queue) > 0 {
			ctx := c.pinContext
			c.background.Add(1)
			go func() {
				defer c.background.Done()
				c.resumeInterrupted(ctx, queue)
			}()
		}
	}
}
