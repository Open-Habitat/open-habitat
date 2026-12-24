package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"regexp"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

var (
	errMicrosoftPinBinding       = errors.New("Microsoft folder connection is not eligible")
	errMicrosoftPinLegacy        = errors.New("Microsoft drive already has a legacy sync")
	errMicrosoftPinCursorExpired = errors.New("Microsoft drive delta cursor expired")
)

type microsoftPinRetryAfter time.Duration

func (microsoftPinRetryAfter) Error() string { return "Microsoft Graph is throttling folder sync" }
func (microsoftPinRetryAfter) Unwrap() error { return errMicrosoftPinIncomplete }

func microsoftPinRetrySeconds(seconds int64) error {
	if seconds < 1 || seconds > 999999999 {
		return errMicrosoftPinIncomplete
	}
	return microsoftPinRetryAfter(time.Duration(seconds) * time.Second)
}

var microsoftPinLocalID = regexp.MustCompile("^" + microsoftSiteGUID + "$")

// A display address is not a pin identity. A subsequent inventory must match
// the same application, permission level, account, drive and folder.
type microsoftPinBinding struct {
	app           MicrosoftApp
	level         Level
	home, local   string
	drive, folder string
}

type microsoftPinNativeRecord struct {
	ID     string               `json:"id"`
	Parent string               `json:"parent_id"`
	Kind   microsoftPinItemKind `json:"kind"`
	Name   string               `json:"name"`
	ETag   string               `json:"etag"`
	Size   *uint64              `json:"size"`
}

type microsoftPinCursor struct{ root, link string }

type microsoftPinDeltaBatch struct {
	binding microsoftPinBinding
	cursor  microsoftPinCursor
	items   []microsoftPinItem
}

const microsoftPinDeltaLimit = 12000 // same private batch budget as the adapter
const microsoftPinCursorLimit = 8192

// Full inventory proves ancestry from the completed drive-root read. It is
// never a proof of write safety, and an incremental batch cannot substitute.
func (m *microsoft) microsoftPinInventory(ctx context.Context, env Env, key, drive, folder string, previous *microsoftPinBinding) (microsoftPinBinding, map[string]microsoftPinItem, error) {
	batch, err := m.microsoftPinReadDelta(ctx, env, key, drive, folder, previous, nil)
	if err != nil {
		return microsoftPinBinding{}, nil, err
	}
	members, err := batch.fullSnapshot(ctx)
	if err != nil {
		return microsoftPinBinding{}, nil, err
	}
	return batch.binding, members, nil
}

// Only a batch read without a continuation represents a complete inventory.
func (b microsoftPinDeltaBatch) fullSnapshot(ctx context.Context) (map[string]microsoftPinItem, error) {
	return microsoftPinSnapshot(ctx, b.cursor.root, b.binding.folder, 1, microsoftPinDeltaLimit, func(context.Context) (microsoftPinPage, error) {
		return microsoftPinPage{terminal: true, items: b.items}, nil
	})
}

// Only a previously verified binding may use an opaque continuation. The
// consumer must reconcile the completed batch before committing its cursor.
func (m *microsoft) microsoftPinReadDelta(ctx context.Context, env Env, key, drive, folder string, previous *microsoftPinBinding, cursor *microsoftPinCursor) (microsoftPinDeltaBatch, error) {
	var empty microsoftPinDeltaBatch
	if !microsoftDriveID.MatchString(drive) || !microsoftDriveID.MatchString(folder) {
		return empty, errMicrosoftPinBinding
	}
	if cursor != nil && (previous == nil || !microsoftDriveID.MatchString(cursor.root) || cursor.link == "" || len(cursor.link) > microsoftPinCursorLimit) {
		return empty, errMicrosoftPinIncomplete
	}
	if err := ctx.Err(); err != nil {
		return empty, err
	}
	// An interrupted legacy first pass can hold native for a long time.
	// An inventory request should retry rather than queue without a deadline.
	if !m.native.TryLock() {
		return empty, errMicrosoftPinIncomplete
	}
	defer m.native.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	binding, cmd, err := microsoftPinPrepare(ctx, env, key, drive, folder, previous)
	if err != nil {
		return empty, err
	}
	cmd.Args = []string{"pin-inventory"}
	request := binding.selectors()
	if cursor != nil {
		request["delta_link"], request["root_id"] = cursor.link, cursor.root
	}
	input, _ := json.Marshal(request)
	data, err := func() ([]byte, error) {
		resume, err := m.pauseMicrosoftPinSlot(ctx)
		if err != nil {
			return nil, err
		}
		defer resume()
		return env.runBounded(ctx, cmd, bytes.NewReader(input), 20<<20)
	}()
	if ctx.Err() != nil {
		return empty, ctx.Err()
	}
	if err != nil {
		return empty, errMicrosoftPinIncomplete
	}
	var reply struct {
		State      string                     `json:"state"`
		Local      string                     `json:"local_account_id"`
		Root       string                     `json:"root_id"`
		Link       string                     `json:"delta_link"`
		Records    []microsoftPinNativeRecord `json:"records"`
		RetryAfter int64                      `json:"retry_after_seconds"`
	}
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&reply) != nil || decoder.Decode(new(any)) != io.EOF {
		return empty, errMicrosoftPinIncomplete
	}
	switch reply.State {
	case "ok":
	case "refused", "outside_tenant", "read_only":
		return empty, errMicrosoftPinBinding
	case "throttled":
		return empty, microsoftPinRetrySeconds(reply.RetryAfter)
	case "limit":
		return empty, errMicrosoftPinScanLimit
	case "expired":
		if cursor != nil {
			return empty, errMicrosoftPinCursorExpired
		}
		return empty, errMicrosoftPinIncomplete
	default:
		return empty, errMicrosoftPinIncomplete
	}
	if !microsoftPinLocalID.MatchString(reply.Local) || (binding.local != "" && binding.local != reply.Local) || !microsoftDriveID.MatchString(reply.Root) ||
		(cursor != nil && cursor.root != reply.Root) {
		return empty, errMicrosoftPinBinding
	}
	if reply.Link == "" || len(reply.Link) > microsoftPinCursorLimit || reply.Records == nil {
		return empty, errMicrosoftPinIncomplete
	}
	if len(reply.Records) > microsoftPinDeltaLimit {
		return empty, errMicrosoftPinScanLimit
	}
	binding.local = reply.Local
	batch := microsoftPinDeltaBatch{binding: binding, cursor: microsoftPinCursor{reply.Root, reply.Link}, items: make([]microsoftPinItem, 0, len(reply.Records))}
	for _, r := range reply.Records {
		if !microsoftDriveID.MatchString(r.ID) || (r.Parent != "" && !microsoftDriveID.MatchString(r.Parent)) ||
			r.Kind < microsoftPinFile || r.Kind > microsoftPinUnsupported {
			return empty, errMicrosoftPinIncomplete
		}
		batch.items = append(batch.items, microsoftPinItem{id: r.ID, parentID: r.Parent, kind: r.Kind, name: r.Name, etag: r.ETag, size: r.Size})
	}
	return batch, nil
}

// Caller holds the native lock across binding validation and cache access.
func microsoftPinPrepare(ctx context.Context, env Env, key, drive, folder string, previous *microsoftPinBinding) (microsoftPinBinding, Command, error) {
	if !validMicrosoftName(key) || (drive != "" && !microsoftDriveID.MatchString(drive)) ||
		(folder != "" && (drive == "" || !microsoftDriveID.MatchString(folder))) {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	n, err := microsoftReadNative(env, key)
	if err != nil {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	app, level, reason, ok := microsoftAccountApp(env, key, n)
	if microsoftStartPaused(env, "") || ok && reason == "" && microsoftGrantPaused(env.microsoftCeiling(), level, n) {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinPaused
	}
	pin := n.pin(key)
	if !ok || reason != "" || pin.home == "" || n.mcpClient == "" || !strings.EqualFold(n.mcpTenant, app.TenantID) ||
		(level != LevelFull && level != LevelNoSend) || !microsoftWritable("onedrive", microsoftGranted(strings.Fields(n.mcpAllowed))) {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	binding := microsoftPinBinding{app: app, level: level, home: pin.home, drive: drive, folder: folder}
	if previous != nil {
		binding.local = previous.local
		if !microsoftPinLocalID.MatchString(binding.local) || *previous != binding {
			return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
		}
	}
	if drive != "" {
		if err := microsoftPinCheckLegacy(ctx, env, drive); err != nil {
			return microsoftPinBinding{}, Command{}, err
		}
	}
	cmd, ok := microsoftMCPCommand(env, app, microsoftMCPDir+"/"+key, n.mcpAllowed, pin)
	adapter, found := env.Tool("microsoft-native")
	if !ok || !found {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	cmd.Path = adapter
	return binding, cmd, nil
}

func (b microsoftPinBinding) selectors() map[string]string {
	req := map[string]string{"client_id": b.app.ClientID, "tenant_id": b.app.TenantID, "home_account_id": b.home, "drive_id": b.drive}
	if b.local != "" {
		req["local_account_id"] = b.local
	}
	return req
}

func (m *microsoft) pauseMicrosoftPinSlot(ctx context.Context) (func(), error) {
	m.muxMu.Lock()
	slot := m.mux
	m.muxMu.Unlock()
	// Only the daemon that owns the endpoint can exclude MCP cache writers.
	if slot == nil {
		return nil, errMicrosoftPinBinding
	}
	return slot.Pause(ctx)
}

// Read the actual legacy configs, not the presentation account list (which
// can hide a bare-address store during migration). A discovered alias without
// recovery selection or a first pass is not another writer.
const microsoftPinLegacyScanLimit = 256

func microsoftPinCheckLegacy(ctx context.Context, env Env, drive string) error {
	names, fd, err := listHomeDirN(env.Home, microsoftDir, microsoftPinLegacyScanLimit+1)
	if err != nil {
		return errMicrosoftPinBinding
	}
	if fd >= 0 {
		defer unix.Close(fd)
	}
	// Seeing no overlapping drive is evidence only if the listing was complete.
	if len(names) > microsoftPinLegacyScanLimit {
		return errMicrosoftPinScanLimit
	}
	for _, name := range names {
		if err := ctx.Err(); err != nil {
			return err
		}
		key, ok := strings.CutSuffix(name, ".conf")
		if !ok || !validMicrosoftAccount(key) {
			continue
		}
		data, err := readFileAt(fd, name, maxMicrosoftConfigRead)
		if err != nil {
			return errMicrosoftPinBinding
		}
		remotes, _, err := microsoftParseRoots(data, key)
		if err != nil {
			return errMicrosoftPinBinding
		}
		for _, remote := range remotes {
			if remote.DriveID == drive && microsoftKept(env, key, remote) {
				return errMicrosoftPinLegacy
			}
		}
	}
	return nil
}
